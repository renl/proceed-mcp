// Row 7.1: exact retained-record replacement under continuous exclusion.
// Portable unit evidence only: real temporary state under `.scratch/`, a
// synthetic held-exclusion session and an injected same-directory replace.
// The injected replace is a test seam, not proof that a native handle-relative
// rename or directory-entry durability across a Windows restart is qualified,
// and no Windows API, native addon, live broker, bot, Telegram or credential is
// accessed.
import assert from 'node:assert/strict';
import test from 'node:test';
import { mkdir, mkdtemp, readFile, readdir, rename, rm, unlink } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { blockedPrerequisite } from '../src/errors.js';
import { writeFileAtomically } from '../src/state/files.js';
import {
  acquireStateOwnership,
  readParticipatingOwnership,
  readSecureOwnership,
  replaceExactOwnershipRecord,
} from '../src/state/ownership.js';
import { statePaths } from '../src/state/paths.js';
import { initializeState } from '../src/state/store.js';

const root = resolve('.scratch/recovery-replacement-unit');
const channel = { protocol: 'tls-psk-v1', psk: 'b'.repeat(64) };
const STATE_IDENTITY = Object.freeze({
  volumeSerial: '0123456789abcdef',
  fileId: '1'.repeat(32),
});
const LOCK_IDENTITY = Object.freeze({
  volumeSerial: '0123456789abcdef',
  fileId: '2'.repeat(32),
});
const GENERATION = 'a1'.repeat(16);
const participation = Object.freeze({
  generation: GENERATION,
  state_identity: STATE_IDENTITY,
  lock_identity: LOCK_IDENTITY,
});
const expected = Object.freeze({
  generation: GENERATION,
  state_identity: STATE_IDENTITY,
  lock_identity: LOCK_IDENTITY,
});

async function freshState(t) {
  await mkdir(root, { recursive: true });
  const directory = await mkdtemp(join(root, 'state-'));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const paths = statePaths(directory);
  await initializeState(paths);
  return paths;
}

async function retainedRecord(paths) {
  return acquireStateOwnership({
    lockFile: paths.brokerLockFile,
    port: 43189,
    channel,
    participation,
  });
}

function heldExclusion(paths, { closed = false, generation = GENERATION } = {}) {
  return {
    stateDir: paths.stateDir,
    lockFile: paths.lifetimeLockFile,
    identity: Object.freeze({ directory: STATE_IDENTITY, lock: LOCK_IDENTITY }),
    generation,
    get closed() {
      return closed;
    },
  };
}

const successor = () => ({ pid: process.pid, port: 43189, channel, participation });

test('REPLACE-EXACT: one same-directory replacement keeps a record visible at every commit boundary', async (t) => {
  const paths = await freshState(t);
  const prior = await retainedRecord(paths);
  const calls = [];
  const replace = async (from, to) => {
    calls.push({ from, to });
    const before = await readSecureOwnership(paths.brokerLockFile);
    assert.notEqual(before.absent, true, 'the prior record is visible before commit');
    assert.ok(before.bytes.equals(prior.bytes), 'the prior record is still authoritative before commit');
    await rename(from, to);
    const after = await readSecureOwnership(paths.brokerLockFile);
    assert.notEqual(after.absent, true, 'a complete successor is visible after commit');
    assert.equal(after.bytes.equals(prior.bytes), false, 'the successor replaced the prior bytes');
  };

  const replaced = await replaceExactOwnershipRecord({
    lockFile: paths.brokerLockFile,
    expected: { ...expected, bytes: prior.bytes },
    exclusion: heldExclusion(paths),
    successor: successor(),
    replace,
  });

  assert.equal(calls.length, 1, 'exactly one replacement');
  assert.equal(resolve(calls[0].to), resolve(paths.brokerLockFile));
  assert.equal(resolve(dirname(calls[0].from)), resolve(paths.stateDir), 'staging stays in the state directory');
  assert.equal(replaced.instance === prior.instance, false, 'the successor has a fresh instance');
  const published = await readParticipatingOwnership(paths.brokerLockFile, {
    expected: { ...expected },
  });
  assert.equal(published.instance, replaced.instance, 'the published record is the successor');

  assert.equal(await replaced.release(), true);
  assert.equal((await readSecureOwnership(paths.brokerLockFile)).absent, true);
});

test('REPLACE-PRIOR: a commit-boundary refusal leaves the prior record and publishes no successor', async (t) => {
  const paths = await freshState(t);
  const prior = await retainedRecord(paths);
  let seen = 0;
  let replaced = 0;
  const refusal = blockedPrerequisite('synthetic admission refused', 'BROKER_UNAVAILABLE');

  await assert.rejects(
    replaceExactOwnershipRecord({
      lockFile: paths.brokerLockFile,
      expected: { ...expected, bytes: prior.bytes },
      exclusion: heldExclusion(paths),
      successor: successor(),
      assertAdmitted: () => {
        seen += 1;
        if (seen === 2) throw refusal;
      },
      replace: async () => {
        replaced += 1;
      },
    }),
    (error) => error === refusal,
  );

  assert.equal(seen, 2, 'the commit-boundary admission gate was reached');
  assert.equal(replaced, 0, 'no replacement ran after refusal');
  const current = await readSecureOwnership(paths.brokerLockFile);
  assert.ok(current.bytes.equals(prior.bytes), 'the prior record survives before commit');
});

test('REPLACE-CHANGE: a record changed after admission is refused and never retargeted', async (t) => {
  const paths = await freshState(t);
  const prior = await retainedRecord(paths);
  const changedRecord = JSON.parse(prior.contents);
  changedRecord.instance = 'c'.repeat(32);
  const changed = Buffer.from(`${JSON.stringify(changedRecord)}\n`);
  let seen = 0;
  let replaced = 0;

  await assert.rejects(
    replaceExactOwnershipRecord({
      lockFile: paths.brokerLockFile,
      expected: { ...expected, bytes: prior.bytes },
      exclusion: heldExclusion(paths),
      successor: successor(),
      assertAdmitted: async () => {
        seen += 1;
        if (seen === 2) {
          await writeFileAtomically(paths.brokerLockFile, changed.toString('utf8'));
        }
      },
      replace: async () => {
        replaced += 1;
      },
    }),
    { code: 'BROKER_INSTANCE_CONFLICT' },
  );

  assert.equal(seen, 2, 'the commit-boundary admission gate was reached');
  assert.equal(replaced, 0, 'a changed record admits no replacement');
  assert.deepEqual(await readFile(paths.brokerLockFile), changed, 'the newer record is left untouched');
});

test('REPLACE-ABSENT: a record removed after admission is refused and never recreated', async (t) => {
  const paths = await freshState(t);
  const prior = await retainedRecord(paths);
  let seen = 0;
  let replaced = 0;

  await assert.rejects(
    replaceExactOwnershipRecord({
      lockFile: paths.brokerLockFile,
      expected: { ...expected, bytes: prior.bytes },
      exclusion: heldExclusion(paths),
      successor: successor(),
      assertAdmitted: async () => {
        seen += 1;
        if (seen === 2) await unlink(paths.brokerLockFile);
      },
      replace: async () => {
        replaced += 1;
      },
    }),
    { code: 'BROKER_INSTANCE_CONFLICT' },
  );

  assert.equal(seen, 2, 'the commit-boundary admission gate was reached');
  assert.equal(replaced, 0, 'absence admits no replacement');
  assert.equal((await readSecureOwnership(paths.brokerLockFile)).absent, true, 'no record is created');
});

test('REPLACE-REFUSE: unheld exclusion and non-participating records refuse without mutation', async (t) => {
  await t.test('closed', async (subtest) => {
    const paths = await freshState(subtest);
    const prior = await retainedRecord(paths);
    await assert.rejects(
      replaceExactOwnershipRecord({
        lockFile: paths.brokerLockFile,
        expected: { ...expected, bytes: prior.bytes },
        exclusion: heldExclusion(paths, { closed: true }),
        successor: successor(),
      }),
      { code: 'PROTECTION_UNVERIFIED' },
    );
    assert.ok((await readFile(paths.brokerLockFile)).equals(prior.bytes));
  });

  await t.test('generation', async (subtest) => {
    const paths = await freshState(subtest);
    const prior = await retainedRecord(paths);
    await assert.rejects(
      replaceExactOwnershipRecord({
        lockFile: paths.brokerLockFile,
        expected: { ...expected, bytes: prior.bytes },
        exclusion: heldExclusion(paths, { generation: 'b2'.repeat(16) }),
        successor: successor(),
      }),
      { code: 'PROTECTION_UNVERIFIED' },
    );
    assert.ok((await readFile(paths.brokerLockFile)).equals(prior.bytes));
  });

  await t.test('legacy', async (subtest) => {
    const paths = await freshState(subtest);
    const legacy = await acquireStateOwnership({ lockFile: paths.brokerLockFile, port: 43189 });
    await assert.rejects(
      replaceExactOwnershipRecord({
        lockFile: paths.brokerLockFile,
        expected: { ...expected, bytes: legacy.bytes },
        exclusion: heldExclusion(paths),
        successor: successor(),
      }),
      { code: 'BROKER_INSTANCE_CONFLICT' },
    );
    assert.ok((await readFile(paths.brokerLockFile)).equals(legacy.bytes));
    assert.equal((await readdir(paths.stateDir)).some((name) => name.includes('.tmp-')), false, 'no successor is staged');
  });
});
