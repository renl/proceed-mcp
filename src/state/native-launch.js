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
// refuses with a secret-free portable error when the export is absent. It does
// not start a broker, wire a recovery effect or read the child's frame; row 8.3
// owns that wiring. No raw OS handle value travels in the request, the child's
// arguments or its environment.
import {
  EFFECT_CLAIM_CELL_BYTES,
  EFFECT_CLAIM_FIELD,
  EFFECT_CLAIM_MAGIC,
  EFFECT_CLAIM_VERSION,
} from '../broker/effect-claim.js';
import { blockedPrerequisite, invalidArgument } from '../errors.js';

export const NATIVE_LAUNCH_ATTEMPT_PATTERN = /^[a-f0-9]{32}$/;
export const MAX_CHILD_ARGUMENTS = 64;
export const MAX_CHILD_ARGUMENT_CHARS = 4096;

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
  if (typeof cell.readUInt32 !== 'function' || typeof cell.orUInt32 !== 'function') {
    throw refusal('the shared claim cell does not provide the parent decision operations');
  }
  return Object.freeze({
    byteLength: EFFECT_CLAIM_CELL_BYTES,
    readUInt32: cell.readUInt32,
    orUInt32: cell.orUInt32,
  });
}

function requireReceipt(receipt, attempt) {
  if (receipt === null || typeof receipt !== 'object') {
    throw refusal('the exact-child launch returned no receipt');
  }
  if (receipt.attempt !== attempt) {
    throw refusal('the exact-child launch is bound to a different attempt');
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
  return requireCell(receipt.cell);
}

// Launch one exact child for an already-admitted attempt. The caller supplies the
// already-built dependencies; production passes the fixed-path native adapter.
export function launchOwnershipChild({ adapter, command, args, cwd, attempt, deadlineTicks } = {}) {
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
  const cellImage = cellImageFor(attempt, deadlineTicks);

  let receipt;
  try {
    receipt = adapter.launch({
      command: executable,
      args: childArguments,
      cwd: workingDirectory,
      attempt,
      cellImage,
    });
  } catch (error) {
    if (error?.name === 'CliError') throw error;
    throw refusal('the exact-child launch failed before any broker could act');
  }

  const cell = requireReceipt(receipt, attempt);
  return Object.freeze({
    attempt,
    pid: receipt.pid,
    frameBytes: receipt.frameBytes,
    cell,
  });
}
