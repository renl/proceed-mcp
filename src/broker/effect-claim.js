// Shared effect-claim cell for private automatic-launch admission.
//
// The launching attempt owns one small, fixed, unnamed and non-executable shared
// cell. The native launch creates and transfers that cell into the exact child
// (row 8.2); this module owns its layout and its decision protocol. The launching
// attempt writes the original monotonic startup deadline into the cell. Cancelling
// or expiring the attempt closes the cell synchronously, at the effect, with one
// interlocked OR of the CLOSED bit.
//
// Each side-effect boundary - successor replacement, journal access, readiness
// plus worker start - is one one-shot claim. The child performs one fully
// synchronous interlocked compare-and-set on the same `control` word immediately
// before the effect, with no await between the decision and the effect. A closed
// cell, a repeated boundary or an expired shared deadline refuses the effect. The
// decision is the shared cell state, never an IPC message: message delivery order
// cannot admit an effect after cancellation.
//
// This module is portable and pure. It maps no memory, spawns no process, reads
// no environment value and imports no IPC. It accepts no caller-supplied deadline
// and no wall-clock fallback; the injected clock must be the shared monotonic
// clock both Node processes read: `process.hrtime.bigint()` in nanoseconds, which
// libuv derives from its system-wide high-resolution monotonic source
// (QueryPerformanceCounter on Windows).
import { blockedPrerequisite, invalidArgument } from '../errors.js';

// One bounded cell: 64 bytes. The native side maps exactly this range read/write
// and never executable. All integers are little-endian.
export const EFFECT_CLAIM_CELL_BYTES = 64;
export const EFFECT_CLAIM_MAGIC = 0x31435250; // ASCII 'PRC1' in little-endian order
export const EFFECT_CLAIM_VERSION = 1;

export const EFFECT_CLAIM_FIELD = Object.freeze({
  control: 0,
  magic: 4,
  version: 8,
  reserved: 12,
  attemptTag: 16,
  attemptTagBytes: 16,
  deadlineTicks: 32,
  deadlineBytes: 8,
});

// Bit 0 is the launching attempt's decision to admit nothing further. Bits 1-3
// are the one-shot claims, one per side-effect boundary.
export const EFFECT_CLAIM_CLOSED = 1;
export const EFFECT_CLAIM_BOUNDARY_BITS = Object.freeze({
  replacement: 1 << 1,
  journal: 1 << 2,
  ready: 1 << 3,
});
export const EFFECT_CLAIM_BOUNDARIES = Object.freeze(['replacement', 'journal', 'ready']);

const PARENT_OPERATIONS = Object.freeze([
  'create',
  'writeUInt32',
  'writeBytes',
  'writeBigUInt64',
  'readUInt32',
  'orUInt32',
]);
const CHILD_OPERATIONS = Object.freeze([
  'readUInt32',
  'readBytes',
  'readBigUInt64',
  'compareAndSetUInt32',
]);
const ATTEMPT_PATTERN = /^[a-f0-9]{32}$/;

function conflict(message) {
  return blockedPrerequisite(`${message} (BROKER_INSTANCE_CONFLICT)`, 'BROKER_INSTANCE_CONFLICT');
}

function withdrawn(message) {
  return blockedPrerequisite(`${message} (BROKER_UNAVAILABLE)`, 'BROKER_UNAVAILABLE');
}

function requireAdapter(adapter, operations) {
  if (adapter === null || typeof adapter !== 'object') {
    throw invalidArgument(
      'a shared effect-claim adapter is required; no environment value or IPC message can stand in for it',
      'INVALID_EFFECT_CLAIM_ADAPTER',
    );
  }
  for (const operation of operations) {
    if (typeof adapter[operation] !== 'function') {
      throw invalidArgument(
        `the shared effect-claim adapter does not provide ${operation}; no fallback is used`,
        'INVALID_EFFECT_CLAIM_ADAPTER',
      );
    }
  }
  return adapter;
}

function requireClock(now) {
  if (typeof now !== 'function') {
    throw invalidArgument(
      'the shared effect-claim decision requires the shared monotonic clock; a wall clock is not used',
      'INVALID_EFFECT_CLAIM_CLOCK',
    );
  }
  return now;
}

function attemptTag(attempt) {
  if (typeof attempt !== 'string' || !ATTEMPT_PATTERN.test(attempt)) {
    throw conflict(
      'the private launch attempt identity is missing or malformed; the effect claim is refused',
    );
  }
  return Buffer.from(attempt, 'hex');
}

function summarize(control) {
  const claimed = {};
  for (const boundary of EFFECT_CLAIM_BOUNDARIES) {
    claimed[boundary] = (control & EFFECT_CLAIM_BOUNDARY_BITS[boundary]) !== 0;
  }
  return Object.freeze({
    closed: (control & EFFECT_CLAIM_CLOSED) !== 0,
    claimed: Object.freeze(claimed),
  });
}

// Launching-attempt side. The cell body is written before the magic value, so the
// child never admits a partially published cell.
export function createEffectClaim({ attempt, deadlineTicks, adapter } = {}) {
  const tag = attemptTag(attempt);
  if (typeof deadlineTicks !== 'bigint' || deadlineTicks <= 0n) {
    throw invalidArgument(
      'the shared effect claim requires one positive monotonic deadline',
      'INVALID_EFFECT_CLAIM_DEADLINE',
    );
  }
  requireAdapter(adapter, PARENT_OPERATIONS);
  let created;
  try {
    created = adapter.create({ byteLength: EFFECT_CLAIM_CELL_BYTES });
  } catch (cause) {
    throw invalidArgument(
      `the shared effect-claim cell could not be created: ${cause?.message ?? 'unknown error'}`,
      'INVALID_EFFECT_CLAIM_ADAPTER',
    );
  }
  const cell = created?.cell;
  if (cell === undefined || cell === null) {
    throw invalidArgument(
      'the shared effect-claim adapter created no cell',
      'INVALID_EFFECT_CLAIM_ADAPTER',
    );
  }
  adapter.writeUInt32(cell, EFFECT_CLAIM_FIELD.control, 0);
  adapter.writeUInt32(cell, EFFECT_CLAIM_FIELD.reserved, 0);
  adapter.writeUInt32(cell, EFFECT_CLAIM_FIELD.version, EFFECT_CLAIM_VERSION);
  adapter.writeBytes(cell, EFFECT_CLAIM_FIELD.attemptTag, tag);
  adapter.writeBigUInt64(cell, EFFECT_CLAIM_FIELD.deadlineTicks, deadlineTicks);
  adapter.writeUInt32(cell, EFFECT_CLAIM_FIELD.magic, EFFECT_CLAIM_MAGIC);

  const inspect = () => summarize(adapter.readUInt32(cell, EFFECT_CLAIM_FIELD.control));
  return Object.freeze({
    attempt,
    deadlineTicks,
    cell,
    inspect,
    // Close synchronously at the cancellation or expiry effect. One interlocked
    // OR settles against every later claim; repeating it is harmless. Returns true
    // only when this call observed the cell still open.
    close() {
      const wasClosed = inspect().closed;
      adapter.orUInt32(cell, EFFECT_CLAIM_FIELD.control, EFFECT_CLAIM_CLOSED);
      return !wasClosed;
    },
  });
}

// Launching-attempt controller over an already-created shared cell (row 8.2's
// native launch owns creation). The parent never writes the cell body again: it
// only inspects the control word and closes synchronously at cancellation, expiry
// and settlement. It exposes an explicit release so the per-attempt mapping is
// freed when the attempt settles instead of waiting for process teardown.
export function attachParentEffectClaim({ attempt, deadlineTicks, cell } = {}) {
  attemptTag(attempt);
  if (typeof deadlineTicks !== 'bigint' || deadlineTicks <= 0n) {
    throw invalidArgument(
      'the shared effect claim requires one positive monotonic deadline',
      'INVALID_EFFECT_CLAIM_DEADLINE',
    );
  }
  if (
    cell === null ||
    typeof cell !== 'object' ||
    typeof cell.readUInt32 !== 'function' ||
    typeof cell.orUInt32 !== 'function'
  ) {
    throw invalidArgument(
      'the launched shared cell does not provide the parent decision operations; automatic startup is refused',
      'INVALID_EFFECT_CLAIM_ADAPTER',
    );
  }
  const inspect = () => summarize(cell.readUInt32(cell, EFFECT_CLAIM_FIELD.control));
  return Object.freeze({
    attempt,
    deadlineTicks,
    inspect,
    // One interlocked OR at the cancellation or expiry effect. Returns true only
    // when this call observed the cell still open.
    close() {
      const wasClosed = inspect().closed;
      cell.orUInt32(cell, EFFECT_CLAIM_FIELD.control, EFFECT_CLAIM_CLOSED);
      return !wasClosed;
    },
    // Per-attempt cleanup. Environment teardown is not successful attempt cleanup,
    // so the launching attempt releases its own mapping when it settles.
    release() {
      if (typeof cell.release === 'function') cell.release();
    },
  });
}

// Exact-child side. The cell is the only source of the original deadline; the
// attempt identity must match the tag the launching attempt published.
export function openEffectClaim({ attempt, adapter, cell, now } = {}) {
  const tag = attemptTag(attempt);
  const clock = requireClock(now);
  requireAdapter(adapter, CHILD_OPERATIONS);
  if (cell === undefined || cell === null) {
    throw conflict(
      'the private launch delivered no shared effect-claim cell; automatic startup is refused',
    );
  }
  if (adapter.readUInt32(cell, EFFECT_CLAIM_FIELD.magic) !== EFFECT_CLAIM_MAGIC) {
    throw conflict(
      'the shared effect-claim cell is absent or carries an unknown format; automatic startup is refused',
    );
  }
  if (adapter.readUInt32(cell, EFFECT_CLAIM_FIELD.version) !== EFFECT_CLAIM_VERSION) {
    throw conflict(
      'the shared effect-claim cell uses an unsupported version; automatic startup is refused',
    );
  }
  const publishedTag = adapter.readBytes(
    cell,
    EFFECT_CLAIM_FIELD.attemptTag,
    EFFECT_CLAIM_FIELD.attemptTagBytes,
  );
  if (!Buffer.from(publishedTag).equals(tag)) {
    throw conflict(
      'the shared effect-claim cell is bound to a different launch attempt; automatic startup is refused',
    );
  }
  const deadlineTicks = adapter.readBigUInt64(cell, EFFECT_CLAIM_FIELD.deadlineTicks);
  if (typeof deadlineTicks !== 'bigint' || deadlineTicks <= 0n) {
    throw conflict(
      'the shared effect-claim cell carries no original startup deadline; automatic startup is refused',
    );
  }

  // Synchronous on purpose. The caller must perform its effect with no await
  // between this return and the effect itself.
  const claim = (boundary) => {
    const bit = EFFECT_CLAIM_BOUNDARY_BITS[boundary];
    if (typeof bit !== 'number') {
      throw conflict('the startup effect boundary is invalid; the effect is refused');
    }
    const observed = adapter.readUInt32(cell, EFFECT_CLAIM_FIELD.control);
    if ((observed & EFFECT_CLAIM_CLOSED) !== 0) {
      throw withdrawn(
        'the launching attempt closed this claim before the effect; the effect is not submitted',
      );
    }
    if ((observed & bit) !== 0) {
      throw withdrawn('this startup effect was already claimed once; the repeated effect is refused');
    }
    // The shared monotonic deadline is checked immediately before the one
    // interlocked decision. No await separates the check, the decision and the
    // caller's effect.
    if (clock() >= deadlineTicks) {
      throw withdrawn(
        'the original startup deadline expired before this effect was claimed; the effect is not submitted',
      );
    }
    const seen = adapter.compareAndSetUInt32(
      cell,
      EFFECT_CLAIM_FIELD.control,
      observed,
      observed | bit,
    );
    if (seen !== observed) {
      throw withdrawn(
        'the launching attempt closed or changed this claim at the moment of the decision; the effect is not submitted',
      );
    }
    return Object.freeze({ boundary });
  };

  return Object.freeze({
    attempt,
    deadlineTicks,
    inspect: () => summarize(adapter.readUInt32(cell, EFFECT_CLAIM_FIELD.control)),
    claim,
  });
}

// Close the exact attempt's claim synchronously when it is cancelled. The listener
// runs at the cancellation effect, before any later settlement or return, and adds
// no await. The returned disposer removes it at normal settlement.
export function closeEffectClaimOnCancel(claim, signal) {
  if (claim === null || typeof claim?.close !== 'function') {
    throw invalidArgument(
      'a shared effect claim is required to bind cancellation',
      'INVALID_EFFECT_CLAIM',
    );
  }
  if (signal === null || typeof signal?.addEventListener !== 'function') {
    throw invalidArgument(
      'an abort signal is required to bind cancellation',
      'INVALID_EFFECT_CLAIM_SIGNAL',
    );
  }
  const close = () => claim.close();
  if (signal.aborted === true) {
    close();
    return () => {};
  }
  signal.addEventListener('abort', close, { once: true });
  return () => signal.removeEventListener('abort', close);
}
