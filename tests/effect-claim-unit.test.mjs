// TEST ONLY. Shared effect-claim cell and synchronous claim semantics with a
// synthetic cell adapter and monotonic clock. Traceability: active delta
// "Recovery requires verified lifetime exclusion and prior participation" and its
// "Startup ends at its original deadline" and "A transition does not prove
// readiness or rollback" scenarios. These units prove the decision and ordering
// contract of the cell; they do not prove real cross-process memory sharing,
// native launch, native replacement or reboot persistence.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import {
  EFFECT_CLAIM_BOUNDARY_BITS,
  EFFECT_CLAIM_CELL_BYTES,
  EFFECT_CLAIM_CLOSED,
  EFFECT_CLAIM_FIELD,
  EFFECT_CLAIM_MAGIC,
  EFFECT_CLAIM_VERSION,
  closeEffectClaimOnCancel,
  createEffectClaim,
  openEffectClaim,
} from '../src/broker/effect-claim.js';

const ATTEMPT = 'a'.repeat(32);
const OTHER_ATTEMPT = 'b'.repeat(32);
const DEADLINE = 5_000n;

// Little-endian 64-byte cell that models the native mapped view. The adapter is
// injected, so the protocol is exercised without Windows, a compiler or real IPC.
function bufferAdapter() {
  return {
    create({ byteLength }) {
      return { cell: Buffer.alloc(byteLength) };
    },
    readUInt32(cell, offset) {
      return cell.readUInt32LE(offset);
    },
    readBigUInt64(cell, offset) {
      return cell.readBigUInt64LE(offset);
    },
    readBytes(cell, offset, length) {
      return Uint8Array.prototype.slice.call(cell, offset, offset + length);
    },
    writeUInt32(cell, offset, value) {
      cell.writeUInt32LE(value >>> 0, offset);
    },
    writeBigUInt64(cell, offset, value) {
      cell.writeBigUInt64LE(value, offset);
    },
    writeBytes(cell, offset, bytes) {
      Buffer.from(bytes).copy(cell, offset);
    },
    orUInt32(cell, offset, bits) {
      const observed = cell.readUInt32LE(offset);
      cell.writeUInt32LE((observed | bits) >>> 0, offset);
      return observed;
    },
    compareAndSetUInt32(cell, offset, expected, desired) {
      const observed = cell.readUInt32LE(offset);
      if (observed === expected) cell.writeUInt32LE(desired >>> 0, offset);
      return observed;
    },
  };
}

function monotonicClock(start = 0n) {
  let value = start;
  return {
    now: () => value,
    set(next) {
      value = next;
    },
  };
}

function claimPair({ deadlineTicks = DEADLINE, clock = monotonicClock() } = {}) {
  const adapter = bufferAdapter();
  const parent = createEffectClaim({ attempt: ATTEMPT, deadlineTicks, adapter });
  const child = openEffectClaim({
    attempt: ATTEMPT,
    adapter,
    cell: parent.cell,
    now: clock.now,
  });
  return { adapter, parent, child, clock };
}

test('the shared cell is one bounded fixed layout', () => {
  assert.equal(EFFECT_CLAIM_CELL_BYTES, 64);
  const offsets = [
    EFFECT_CLAIM_FIELD.control,
    EFFECT_CLAIM_FIELD.magic,
    EFFECT_CLAIM_FIELD.version,
    EFFECT_CLAIM_FIELD.reserved,
    EFFECT_CLAIM_FIELD.attemptTag,
    EFFECT_CLAIM_FIELD.deadlineTicks,
  ];
  assert.deepEqual(offsets, [0, 4, 8, 12, 16, 32]);
  assert.equal(EFFECT_CLAIM_FIELD.attemptTagBytes, 16);
  assert.equal(EFFECT_CLAIM_FIELD.deadlineBytes, 8);
  assert.ok(
    EFFECT_CLAIM_FIELD.deadlineTicks + EFFECT_CLAIM_FIELD.deadlineBytes <= EFFECT_CLAIM_CELL_BYTES,
  );
  assert.equal(EFFECT_CLAIM_MAGIC, 0x31435250);
  assert.equal(EFFECT_CLAIM_VERSION, 1);
  const bits = Object.values(EFFECT_CLAIM_BOUNDARY_BITS);
  assert.deepEqual(bits, [2, 4, 8]);
  assert.equal(new Set(bits).size, bits.length);
  assert.equal(EFFECT_CLAIM_CLOSED & bits.reduce((all, bit) => all | bit, 0), 0);
});

test('the launching attempt publishes the exact attempt tag and shared deadline', () => {
  const { parent, adapter } = claimPair();
  const cell = parent.cell;
  assert.equal(adapter.readUInt32(cell, EFFECT_CLAIM_FIELD.magic), EFFECT_CLAIM_MAGIC);
  assert.equal(adapter.readUInt32(cell, EFFECT_CLAIM_FIELD.version), EFFECT_CLAIM_VERSION);
  assert.equal(adapter.readUInt32(cell, EFFECT_CLAIM_FIELD.control), 0);
  assert.deepEqual(
    Buffer.from(adapter.readBytes(cell, EFFECT_CLAIM_FIELD.attemptTag, 16)),
    Buffer.from(ATTEMPT, 'hex'),
  );
  assert.equal(adapter.readBigUInt64(cell, EFFECT_CLAIM_FIELD.deadlineTicks), DEADLINE);
  assert.deepEqual(parent.inspect(), {
    closed: false,
    claimed: { replacement: false, journal: false, ready: false },
  });
});

test('each boundary is claimed once and a second contender loses', () => {
  const { adapter, parent, child } = claimPair();
  const contender = openEffectClaim({
    attempt: ATTEMPT,
    adapter,
    cell: parent.cell,
    now: () => 0n,
  });
  assert.deepEqual(child.claim('replacement'), { boundary: 'replacement' });
  assert.throws(() => contender.claim('replacement'), { code: 'BROKER_UNAVAILABLE' });
  assert.throws(() => child.claim('replacement'), { code: 'BROKER_UNAVAILABLE' });
  assert.equal(parent.inspect().claimed.replacement, true);
  assert.equal(parent.inspect().claimed.journal, false);
  assert.deepEqual(child.claim('journal'), { boundary: 'journal' });
});

test('closing at the cancellation effect refuses the next claim', () => {
  const { parent, child } = claimPair();
  assert.equal(parent.close(), true);
  assert.throws(() => child.claim('replacement'), { code: 'BROKER_UNAVAILABLE' });
  assert.deepEqual(parent.inspect(), {
    closed: true,
    claimed: { replacement: false, journal: false, ready: false },
  });
  assert.equal(parent.close(), false, 'closing again reports the already settled transition');
});

test('a cancellation that wins the interlocked decision suppresses the effect', () => {
  const { adapter, parent } = claimPair();
  const racingAdapter = Object.create(adapter);
  racingAdapter.compareAndSetUInt32 = (cell, offset, expected, desired) => {
    parent.close();
    return adapter.compareAndSetUInt32(cell, offset, expected, desired);
  };
  const child = openEffectClaim({
    attempt: ATTEMPT,
    adapter: racingAdapter,
    cell: parent.cell,
    now: () => 0n,
  });
  assert.throws(() => child.claim('ready'), { code: 'BROKER_UNAVAILABLE' });
  assert.equal(parent.inspect().closed, true);
  assert.equal(parent.inspect().claimed.ready, false, 'the scheduler start was never admitted');
});

test('the shared deadline is read from the cell and refuses a late claim', () => {
  const clock = monotonicClock(0n);
  const { parent, child } = claimPair({ deadlineTicks: 500n, clock });
  clock.set(499n);
  assert.deepEqual(child.claim('replacement'), { boundary: 'replacement' });
  clock.set(500n);
  assert.throws(() => child.claim('journal'), { code: 'BROKER_UNAVAILABLE' });
  assert.equal(parent.inspect().claimed.journal, false);
  // The child takes the deadline from the shared cell, never from a caller value.
  const { adapter, parent: secondParent } = claimPair({ deadlineTicks: 500n, clock });
  adapter.writeBigUInt64(secondParent.cell, EFFECT_CLAIM_FIELD.deadlineTicks, 100n);
  const secondChild = openEffectClaim({
    attempt: ATTEMPT,
    adapter,
    cell: secondParent.cell,
    now: () => 200n,
  });
  assert.equal(secondChild.deadlineTicks, 100n);
  assert.throws(() => secondChild.claim('journal'), { code: 'BROKER_UNAVAILABLE' });
});

test('an attempt tag mismatch refuses before any claim', () => {
  const { adapter, parent } = claimPair();
  assert.throws(
    () => openEffectClaim({ attempt: OTHER_ATTEMPT, adapter, cell: parent.cell, now: () => 0n }),
    (error) => error.code === 'BROKER_INSTANCE_CONFLICT',
  );
  assert.equal(parent.inspect().claimed.replacement, false);
});

test('malformed cells, adapters and inputs are refused without a fallback', () => {
  const { adapter, parent } = claimPair();
  const withCell = (mutate) => {
    const cell = Buffer.from(parent.cell);
    mutate(cell);
    return cell;
  };

  assert.throws(
    () =>
      openEffectClaim({
        attempt: ATTEMPT,
        adapter,
        cell: withCell((cell) => cell.writeUInt32LE(0, EFFECT_CLAIM_FIELD.magic)),
        now: () => 0n,
      }),
    { code: 'BROKER_INSTANCE_CONFLICT' },
  );
  assert.throws(
    () =>
      openEffectClaim({
        attempt: ATTEMPT,
        adapter,
        cell: withCell((cell) => cell.writeUInt32LE(2, EFFECT_CLAIM_FIELD.version)),
        now: () => 0n,
      }),
    { code: 'BROKER_INSTANCE_CONFLICT' },
  );
  assert.throws(
    () =>
      openEffectClaim({
        attempt: ATTEMPT,
        adapter,
        cell: withCell((cell) => cell.writeBigUInt64LE(0n, EFFECT_CLAIM_FIELD.deadlineTicks)),
        now: () => 0n,
      }),
    { code: 'BROKER_INSTANCE_CONFLICT' },
  );
  assert.throws(
    () => openEffectClaim({ attempt: ATTEMPT, adapter, cell: null, now: () => 0n }),
    { code: 'BROKER_INSTANCE_CONFLICT' },
  );
  assert.throws(
    () => openEffectClaim({ attempt: ATTEMPT, adapter, cell: parent.cell }),
    { code: 'INVALID_EFFECT_CLAIM_CLOCK' },
  );
  assert.throws(
    () => createEffectClaim({ attempt: ATTEMPT, deadlineTicks: 0n, adapter }),
    { code: 'INVALID_EFFECT_CLAIM_DEADLINE' },
  );
  assert.throws(
    () => createEffectClaim({ attempt: 'not-an-attempt', deadlineTicks: DEADLINE, adapter }),
    { code: 'BROKER_INSTANCE_CONFLICT' },
  );
  assert.throws(
    () => createEffectClaim({ attempt: ATTEMPT, deadlineTicks: DEADLINE, adapter: {} }),
    { code: 'INVALID_EFFECT_CLAIM_ADAPTER' },
  );
  assert.throws(() => claimPair().child.claim('polling'), { code: 'BROKER_INSTANCE_CONFLICT' });
});

test('the claim is synchronous and the module is portable', async () => {
  const { child } = claimPair();
  const admitted = child.claim('replacement');
  assert.equal(typeof admitted?.then, 'undefined', 'the decision returns no promise');
  assert.equal(Object.isFrozen(admitted), true);

  const source = await readFile(new URL('../src/broker/effect-claim.js', import.meta.url), 'utf8');
  assert.equal(/process\.env/.test(source), false, 'no environment value is admission evidence');
  assert.equal(/from\s+['"]node:/.test(source), false, 'the protocol imports no Node IPC or clock');
  assert.equal(/Date\.now/.test(source), false, 'a wall clock is never the shared deadline');
  assert.equal(/async\s+claim\s*\(/.test(source), false, 'the decision has no await');
});

test('cancellation closes the exact attempt synchronously', () => {
  const { parent, child } = claimPair();
  const controller = new AbortController();
  const dispose = closeEffectClaimOnCancel(parent, controller.signal);
  controller.abort();
  assert.throws(() => child.claim('replacement'), { code: 'BROKER_UNAVAILABLE' });
  assert.equal(parent.inspect().closed, true);
  dispose();

  const already = new AbortController();
  already.abort();
  const second = claimPair();
  closeEffectClaimOnCancel(second.parent, already.signal);
  assert.equal(second.parent.inspect().closed, true);
  assert.throws(() => second.child.claim('journal'), { code: 'BROKER_UNAVAILABLE' });
});

test('the cancellation disposer removes its listener at normal settlement', () => {
  const listeners = new Set();
  const signal = {
    aborted: false,
    addEventListener(_type, listener) {
      listeners.add(listener);
    },
    removeEventListener(_type, listener) {
      listeners.delete(listener);
    },
  };
  const { parent } = claimPair();
  const dispose = closeEffectClaimOnCancel(parent, signal);
  assert.equal(listeners.size, 1);
  dispose();
  assert.equal(listeners.size, 0);
  assert.equal(parent.inspect().closed, false);
});
