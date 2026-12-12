// Exact-child native launch and private shared-cell transfer (row 8.2).
//
// The admitted native addon creates one unnamed, bounded, non-executable section,
// publishes the complete 8.1 effect-claim image body-before-magic, starts the
// exact broker child detached, duplicates only the section handle and a
// SYNCHRONIZE-only parent process handle into that child, and writes one bounded
// bootstrap frame to the child's stdin. The receipt names the transferred handles
// and exposes the parent-side cell read and interlocked decision operations.
//
// This module owns the portable request, the cell image and the frame contract. It
// builds the cell image from the 8.1 layout, validates the native receipt and
// refuses with a secret-free portable error when the export is absent. Preparation
// creates only the closeable claim cell; the blocking CreateProcessW and bootstrap
// transfer are scheduled afterwards through the addon's asynchronous launch, so a
// slow launch cannot hold the parent's settlement boundary. No raw OS handle value
// travels in the request, the child's arguments or its environment.
import {
  EFFECT_CLAIM_CELL_BYTES,
  EFFECT_CLAIM_FIELD,
  EFFECT_CLAIM_MAGIC,
  EFFECT_CLAIM_VERSION,
  attachParentEffectClaim,
  openEffectClaim,
} from '../broker/effect-claim.js';
import { blockedPrerequisite, invalidArgument } from '../errors.js';

export const NATIVE_LAUNCH_ATTEMPT_PATTERN = /^[a-f0-9]{32}$/;
export const MAX_CHILD_ARGUMENTS = 64;
export const MAX_CHILD_ARGUMENT_CHARS = 4096;
export const MAX_CHILD_ENVIRONMENT_KEYS = 512;
export const MAX_CHILD_ENVIRONMENT_CHARS = 32_768;

// Fixed private bootstrap frame written by the native side to the child's stdin.
// It carries only the two child-local handles and the expected attempt identity.
export const BOOTSTRAP_FRAME_MAGIC = 0x46425850; // ASCII 'PXBF' in little-endian order
export const BOOTSTRAP_FRAME_VERSION = 1;
export const BOOTSTRAP_FRAME_BYTES = 48;
export const BOOTSTRAP_FRAME_MAX_BYTES = 64;
export const BOOTSTRAP_FRAME_LAYOUT = Object.freeze({
  magic: 0,
  version: 4,
  byteLength: 8,
  sectionHandle: 16,
  parentHandle: 24,
  attempt: 32,
  attemptBytes: 16,
});
export const BOOTSTRAP_FRAME_HANDLES = Object.freeze(['section', 'parent']);

// A portable shape check: the exact child is a Windows absolute executable path.
// The native side applies the same drive-letter or UNC rule before CreateProcessW.
const WINDOWS_ABSOLUTE = /^(?:[A-Za-z]:[\\/]|\\\\)/;

function refusal(message) {
  return blockedPrerequisite(`${message} (BROKER_UNAVAILABLE)`, 'BROKER_UNAVAILABLE');
}

function invalidRequest(message, code = 'INVALID_NATIVE_LAUNCH_REQUEST') {
  return invalidArgument(message, code);
}

function requireText(value, label) {
  if (typeof value !== 'string' || value.trim() === '' || value.includes('\0')) {
    throw invalidRequest(`the exact-child ${label} must be a non-empty path`);
  }
  return value;
}

function requirePath(value, label) {
  const text = requireText(value, label);
  if (!WINDOWS_ABSOLUTE.test(text)) {
    throw invalidRequest(`the exact-child ${label} must be an absolute Windows path`);
  }
  return text;
}

function requireArguments(args, attempt) {
  if (!Array.isArray(args) || args.length > MAX_CHILD_ARGUMENTS) {
    throw invalidRequest('the exact-child arguments must be a bounded array');
  }
  for (const argument of args) {
    if (typeof argument !== 'string' || argument.includes('\0')) {
      throw invalidRequest('every exact-child argument must be a string without a NUL');
    }
    if (argument.length > MAX_CHILD_ARGUMENT_CHARS) {
      throw invalidRequest('an exact-child argument is too long');
    }
    // The attempt identity travels only in the private frame. A caller that puts it
    // in an argument would expose it to the child's command line.
    if (argument.includes(attempt)) {
      throw invalidRequest('the attempt identity must not travel in the child arguments');
    }
  }
  return Object.freeze([...args]);
}

// The selected child environment is passed opaquely. It preserves the ordinary
// credential-source selection the parent already computed (an inherited token is
// removed and only the selected source is re-added by the caller). This module
// never reads, classifies or logs a credential value: it only bounds the map and
// forbids the attempt identity and NUL bytes, both of which must not travel here.
function requireEnvironment(environment, attempt) {
  if (environment === null || typeof environment !== 'object' || Array.isArray(environment)) {
    throw invalidRequest('the exact-child environment must be an object map');
  }
  const entries = Object.entries(environment);
  if (entries.length > MAX_CHILD_ENVIRONMENT_KEYS) {
    throw invalidRequest('the exact-child environment carries too many entries');
  }
  let total = 0;
  const childEnvironment = {};
  for (const [key, value] of entries) {
    if (typeof key !== 'string' || key === '' || key.includes('\0') || key.includes('=')) {
      throw invalidRequest('an exact-child environment key is malformed');
    }
    if (typeof value !== 'string' || value.includes('\0')) {
      throw invalidRequest('an exact-child environment value is malformed');
    }
    // The attempt identity travels only in the private bootstrap frame, never in
    // the environment. The caller's construction guarantees it; this module never
    // inspects a credential value to prove it.
    total += key.length + value.length + 2;
    if (total > MAX_CHILD_ENVIRONMENT_CHARS) {
      throw invalidRequest('the exact-child environment is too large');
    }
    childEnvironment[key] = value;
  }
  return Object.freeze(childEnvironment);
}

function cellImageFor(attempt, deadlineTicks) {
  const image = Buffer.alloc(EFFECT_CLAIM_CELL_BYTES);
  image.writeUInt32LE(0, EFFECT_CLAIM_FIELD.control);
  image.writeUInt32LE(0, EFFECT_CLAIM_FIELD.reserved);
  image.writeUInt32LE(EFFECT_CLAIM_VERSION, EFFECT_CLAIM_FIELD.version);
  Buffer.from(attempt, 'hex').copy(image, EFFECT_CLAIM_FIELD.attemptTag);
  image.writeBigUInt64LE(deadlineTicks, EFFECT_CLAIM_FIELD.deadlineTicks);
  // The magic is written last so the published cell is readable only in full.
  image.writeUInt32LE(EFFECT_CLAIM_MAGIC, EFFECT_CLAIM_FIELD.magic);
  return image;
}

function requireCell(cell) {
  if (cell === null || typeof cell !== 'object') {
    throw refusal('the exact-child launch returned no shared claim cell');
  }
  if (cell.byteLength !== EFFECT_CLAIM_CELL_BYTES) {
    throw refusal('the shared claim cell is not the fixed 64-byte range');
  }
  if (
    typeof cell.readUInt32 !== 'function' ||
    typeof cell.orUInt32 !== 'function' ||
    typeof cell.release !== 'function'
  ) {
    throw refusal(
      'the shared claim cell does not provide the parent decision operations and per-attempt release',
    );
  }
  return Object.freeze({
    byteLength: EFFECT_CLAIM_CELL_BYTES,
    readUInt32: cell.readUInt32,
    orUInt32: cell.orUInt32,
    release: cell.release,
  });
}

function requirePrepared(prepared, attempt) {
  if (prepared === null || typeof prepared !== 'object') {
    throw refusal('the exact-child launch returned no prepared claim ticket');
  }
  if (prepared.attempt !== attempt) {
    throw refusal('the exact-child launch is bound to a different attempt');
  }
  if (typeof prepared.launch !== 'function') {
    throw refusal(
      'the admitted native package provides no asynchronous exact-child launch; enrolled recovery is refused before any blocking process work',
    );
  }
  return requireCell(prepared.cell);
}

// The asynchronous completion carries only the exact attempt and the child
// identity. The parent already owns the cell from preparation, so a late
// completion never creates or replaces the shared claim.
function requireReceipt(receipt, attempt) {
  if (receipt === null || typeof receipt !== 'object') {
    throw refusal('the exact-child launch completed without a receipt');
  }
  if (receipt.attempt !== attempt) {
    throw refusal('the exact-child launch completed for a different attempt');
  }
  if (!Number.isInteger(receipt.pid) || receipt.pid <= 0 || receipt.pid > 0xffffffff) {
    throw refusal('the exact-child launch returned no process identity');
  }
  if (receipt.frameBytes !== BOOTSTRAP_FRAME_BYTES) {
    throw refusal('the private bootstrap frame is not the fixed bounded size');
  }
  const handles = receipt.handles;
  if (
    !Array.isArray(handles) ||
    handles.length !== BOOTSTRAP_FRAME_HANDLES.length ||
    handles[0] !== BOOTSTRAP_FRAME_HANDLES[0] ||
    handles[1] !== BOOTSTRAP_FRAME_HANDLES[1]
  ) {
    throw refusal('the exact-child launch did not transfer exactly the section and parent handles');
  }
  return Object.freeze({
    attempt,
    pid: receipt.pid,
    frameBytes: receipt.frameBytes,
  });
}

// Prepare one exact child for an already-admitted attempt. Preparation is
// synchronous and creates only the shared, non-executable claim cell: the parent
// owns a closeable claim before any blocking process work is scheduled. The
// returned `start` schedules the actual CreateProcessW and bootstrap transfer on
// the addon's worker thread and returns a promise. A close or a late completion
// cannot admit the child after the parent settled the attempt.
export function prepareOwnershipLaunch({
  adapter,
  command,
  args,
  cwd,
  attempt,
  deadlineTicks,
  environment,
} = {}) {
  if (adapter === null || typeof adapter !== 'object' || typeof adapter.launch !== 'function') {
    throw refusal(
      'the admitted native package provides no exact-child launch; enrolled recovery is refused without an unbound spawn',
    );
  }
  const executable = requirePath(command, 'command');
  const workingDirectory = requirePath(cwd, 'working directory');
  if (typeof attempt !== 'string' || !NATIVE_LAUNCH_ATTEMPT_PATTERN.test(attempt)) {
    throw invalidRequest('the private launch attempt identity is missing or malformed');
  }
  if (typeof deadlineTicks !== 'bigint' || deadlineTicks <= 0n) {
    throw invalidRequest('the exact-child launch requires one positive monotonic deadline');
  }
  const childArguments = requireArguments(args, attempt);
  const childEnvironment = requireEnvironment(environment, attempt);
  const cellImage = cellImageFor(attempt, deadlineTicks);

  let prepared;
  try {
    prepared = adapter.launch({
      command: executable,
      args: childArguments,
      cwd: workingDirectory,
      attempt,
      cellImage,
      environment: childEnvironment,
    });
  } catch (error) {
    if (error?.name === 'CliError') throw error;
    throw refusal('the exact-child claim could not be prepared before any broker could act');
  }

  const cell = requirePrepared(prepared, attempt);
  const claim = attachParentEffectClaim({ attempt, deadlineTicks, cell });
  let started = false;
  const start = () => {
    if (started) {
      throw refusal('the exact-child launch was already scheduled; a repeated launch is refused');
    }
    started = true;
    // The claim exists before any blocking work. A close that already won this
    // boundary schedules no process creation at all.
    if (claim.inspect().closed) {
      claim.release();
      throw refusal(
        'the launching attempt closed the shared effect claim before launch was scheduled',
      );
    }
    let pending;
    try {
      pending = prepared.launch();
    } catch (error) {
      claim.release();
      if (error?.name === 'CliError') throw error;
      throw refusal('the exact-child launch failed before any broker could act');
    }
    return Promise.resolve(pending).then(
      (receipt) => {
        // A late completion after a close cannot authorize the child or report an
        // admitted launch. The shared cell is the authority here.
        if (claim.inspect().closed) {
          claim.release();
          throw refusal(
            'the launching attempt closed the shared effect claim before the launch completed; the child is not admitted',
          );
        }
        return requireReceipt(receipt, attempt);
      },
      (error) => {
        claim.release();
        if (error?.name === 'CliError') throw error;
        throw refusal('the exact-child launch failed before any broker could act');
      },
    );
  };
  return Object.freeze({ attempt, claim, start });
}

// Parse the one bounded bootstrap frame the exact child receives on stdin. It
// carries only the two child-local handles and the expected attempt identity.
// Malformed, truncated or differently-bound frames refuse, and the caller closes
// the handles only through the native child open that consumes them.
export function readBootstrapFrame(bytes) {
  if (!Buffer.isBuffer(bytes) && !(bytes instanceof Uint8Array)) {
    throw refusal('the private bootstrap frame was not delivered as bytes');
  }
  const frame = Buffer.from(bytes);
  if (frame.length !== BOOTSTRAP_FRAME_BYTES) {
    throw refusal('the private bootstrap frame is not the fixed bounded size');
  }
  if (frame.readUInt32LE(BOOTSTRAP_FRAME_LAYOUT.magic) !== BOOTSTRAP_FRAME_MAGIC) {
    throw refusal('the private bootstrap frame carries an unknown format');
  }
  if (frame.readUInt16LE(BOOTSTRAP_FRAME_LAYOUT.version) !== BOOTSTRAP_FRAME_VERSION) {
    throw refusal('the private bootstrap frame uses an unsupported version');
  }
  if (frame.readUInt32LE(BOOTSTRAP_FRAME_LAYOUT.byteLength) !== BOOTSTRAP_FRAME_BYTES) {
    throw refusal('the private bootstrap frame declares an invalid length');
  }
  const attempt = frame
    .subarray(
      BOOTSTRAP_FRAME_LAYOUT.attempt,
      BOOTSTRAP_FRAME_LAYOUT.attempt + BOOTSTRAP_FRAME_LAYOUT.attemptBytes,
    )
    .toString('hex');
  if (!NATIVE_LAUNCH_ATTEMPT_PATTERN.test(attempt)) {
    throw refusal('the private bootstrap frame is bound to no valid attempt identity');
  }
  return Object.freeze({
    attempt,
    sectionHandle: frame.readBigUInt64LE(BOOTSTRAP_FRAME_LAYOUT.sectionHandle),
    parentHandle: frame.readBigUInt64LE(BOOTSTRAP_FRAME_LAYOUT.parentHandle),
  });
}

// Exact-child side of the cell. The native child open maps the transferred
// section handle and returns the child decision operations plus a release for the
// handles it still owns. The 8.1 protocol then reads its original deadline from
// the cell only. A missing child-open export or a malformed cell refuses.
export function openChildEffectClaim({ adapter, frame, now } = {}) {
  if (
    adapter === null ||
    typeof adapter !== 'object' ||
    typeof adapter.openChild !== 'function'
  ) {
    throw refusal(
      'the admitted native package provides no exact-child claim open; automatic startup is refused',
    );
  }
  if (frame === null || typeof frame !== 'object') {
    throw refusal('the private bootstrap frame is unavailable; automatic startup is refused');
  }
  let cell;
  try {
    cell = adapter.openChild({
      sectionHandle: frame.sectionHandle,
      parentHandle: frame.parentHandle,
      attempt: frame.attempt,
    });
  } catch (error) {
    if (error?.name === 'CliError') throw error;
    throw refusal('the transferred shared claim cell could not be opened; automatic startup is refused');
  }
  if (cell === null || typeof cell !== 'object') {
    throw refusal('the transferred shared claim cell is unavailable; automatic startup is refused');
  }
  const open = openEffectClaim({ attempt: frame.attempt, adapter: cell, cell, now });
  const release = () => {
    try {
      cell.release?.();
    } catch {
      // A failed release never changes the startup outcome; the process exit also
      // closes the handle.
    }
  };
  return Object.freeze({
    attempt: open.attempt,
    deadlineTicks: open.deadlineTicks,
    claim: open.claim,
    inspect: open.inspect,
    release,
  });
}
