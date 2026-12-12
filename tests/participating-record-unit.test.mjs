// Row 5.1: the participating ownership record. Portable unit evidence only: real
// temporary state under `.scratch/`, no Windows API, native addon, live broker,
// bot, Telegram or real product state. The record is ordinary durable bytes, so
// the cases exercise publication, exact shape and the fail-closed reader.
import assert from 'node:assert/strict';
import test from 'node:test';
import { mkdir, mkdtemp, readFile, rm } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { writeFileAtomically } from '../src/state/files.js';
import {
  PARTICIPATING_LIFETIME_PROTOCOL,
  PARTICIPATING_RELEASE,
  acquireStateOwnership,
  readParticipatingOwnership,
  readSecureOwnership,
} from '../src/state/ownership.js';
import { statePaths } from '../src/state/paths.js';
import { initializeState } from '../src/state/store.js';

const root = resolve('.scratch/participating-record-unit');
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

async function published(paths, options = {}) {
  const lock = await acquireStateOwnership({
    lockFile: paths.brokerLockFile,
    port: 43189,
    channel,
    ...options,
  });
  return { lock, bytes: await readFile(paths.brokerLockFile) };
}

async function rewrite(paths, change) {
  const record = JSON.parse(await readFile(paths.brokerLockFile, 'utf8'));
  change(record);
  await writeFileAtomically(paths.brokerLockFile, `${JSON.stringify(record)}\n`);
  return readFile(paths.brokerLockFile);
}

test('RECORD-PUBLISH: the enrolled broker record binds release, protocol, state and lock', async (t) => {
  const paths = await freshState(t);
  const { lock } = await published(paths, { participation });

  const record = JSON.parse(await readFile(paths.brokerLockFile, 'utf8'));
  assert.deepEqual(Object.keys(record).sort(), [
    'channel',
    'instance',
    'participation',
    'pid',
    'port',
    'schema_version',
    'started_at',
  ]);
  assert.equal(record.schema_version, 3);
  assert.equal(record.instance, lock.instance);
  assert.deepEqual(record.participation, {
    release: PARTICIPATING_RELEASE,
    lifetime_protocol: PARTICIPATING_LIFETIME_PROTOCOL,
    state_identity: STATE_IDENTITY,
    lock_identity: LOCK_IDENTITY,
    generation: GENERATION,
  });
  assert.deepEqual(record.channel, channel);

  const read = await readSecureOwnership(paths.brokerLockFile);
  assert.equal(read.schemaVersion, 3);
  assert.equal(read.instance, lock.instance);

  const admitted = await readParticipatingOwnership(paths.brokerLockFile, {
    expected: { ...expected, bytes: read.bytes },
  });
  assert.equal(admitted.instance, lock.instance);
  assert.ok(admitted.bytes.equals(read.bytes));

  assert.equal(await lock.release(), true);
});

test('RECORD-REFUSE: an earlier secure record is readable but not participating', async (t) => {
  const paths = await freshState(t);
  const { lock } = await published(paths);

  const read = await readSecureOwnership(paths.brokerLockFile);
  assert.equal(read.schemaVersion, 2, 'ordinary non-enrolled secure startup keeps schema 2');
  await assert.rejects(readParticipatingOwnership(paths.brokerLockFile, { expected }), {
    code: 'BROKER_INSTANCE_CONFLICT',
  });
  assert.ok((await readFile(paths.brokerLockFile)).equals(read.bytes), 'the record is untouched');
  await lock.release();
});

test('RECORD-REFUSE: a legacy record is readable but never participating', async (t) => {
  const paths = await freshState(t);
  const lock = await acquireStateOwnership({ lockFile: paths.brokerLockFile, port: 43189 });

  const read = await readSecureOwnership(paths.brokerLockFile);
  assert.equal(read.schemaVersion, 1, 'legacy foreground serving is unchanged');
  await assert.rejects(readParticipatingOwnership(paths.brokerLockFile, { expected }), {
    code: 'BROKER_INSTANCE_CONFLICT',
  });
  assert.ok((await readFile(paths.brokerLockFile)).equals(read.bytes), 'the record is untouched');
  await lock.release();
});

test('RECORD-MISMATCH: changed or mismatched participation is refused without mutation', async (t) => {
  const cases = [
    ['release', (record) => (record.participation.release = '@meshimize/proceed-mcp@0.0.1')],
    ['generation', (record) => (record.participation.generation = 'b2'.repeat(16))],
    [
      'state-identity',
      (record) => (record.participation.state_identity = { ...STATE_IDENTITY, fileId: '3'.repeat(32) }),
    ],
    [
      'lock-identity',
      (record) => (record.participation.lock_identity = { ...LOCK_IDENTITY, fileId: '4'.repeat(32) }),
    ],
  ];
  for (const [name, change] of cases) {
    await t.test(name, async (subtest) => {
      const paths = await freshState(subtest);
      const { lock } = await published(paths, { participation });
      const before = await rewrite(paths, change);
      await assert.rejects(readParticipatingOwnership(paths.brokerLockFile, { expected }), {
        code: 'BROKER_INSTANCE_CONFLICT',
      });
      assert.ok((await readFile(paths.brokerLockFile)).equals(before), 'the record is untouched');
      await lock.release();
    });
  }

  await t.test('changed-bytes', async (subtest) => {
    const paths = await freshState(subtest);
    const { lock } = await published(paths, { participation });
    const before = await readFile(paths.brokerLockFile);
    await assert.rejects(
      readParticipatingOwnership(paths.brokerLockFile, {
        expected: { ...expected, bytes: Buffer.from('different record bytes') },
      }),
      { code: 'BROKER_INSTANCE_CONFLICT' },
    );
    assert.ok((await readFile(paths.brokerLockFile)).equals(before), 'the record is untouched');
    await lock.release();
  });
});

test('RECORD-MALFORMED: a participating record with an unsupported shape is refused', async (t) => {
  const cases = [
    ['no-generation', (record) => delete record.participation.generation],
    ['extra-field', (record) => (record.participation.extra = true)],
    ['wrong-protocol', (record) => (record.participation.lifetime_protocol = 'other-v1')],
    ['bad-identity', (record) => (record.participation.state_identity.volumeSerial = 'XYZ')],
    ['bad-release', (record) => (record.participation.release = '')],
    ['no-participation', (record) => delete record.participation],
  ];
  for (const [name, change] of cases) {
    await t.test(name, async (subtest) => {
      const paths = await freshState(subtest);
      const { lock } = await published(paths, { participation });
      const before = await rewrite(paths, change);
      await assert.rejects(readSecureOwnership(paths.brokerLockFile), {
        code: 'BROKER_INSTANCE_CONFLICT',
      });
      assert.ok((await readFile(paths.brokerLockFile)).equals(before), 'the record is untouched');
      await lock.release();
    });
  }
});

test('RECORD-ABSENT: absence is reported, never treated as participation', async (t) => {
  const paths = await freshState(t);
  assert.deepEqual(await readSecureOwnership(paths.brokerLockFile), { absent: true });
  assert.deepEqual(await readParticipatingOwnership(paths.brokerLockFile, { expected }), {
    absent: true,
  });
});

test('RECORD-PUBLISH-REFUSE: participation without its secure channel or exact evidence is refused', async (t) => {
  const paths = await freshState(t);
  await assert.rejects(
    acquireStateOwnership({
      lockFile: paths.brokerLockFile,
      port: 43189,
      participation,
    }),
    { code: 'INVALID_PARTICIPATION_EVIDENCE' },
  );
  await assert.rejects(
    acquireStateOwnership({
      lockFile: paths.brokerLockFile,
      port: 43189,
      channel,
      participation: { ...participation, generation: 'not a generation' },
    }),
    { code: 'INVALID_PARTICIPATION_EVIDENCE' },
  );
  assert.deepEqual(await readSecureOwnership(paths.brokerLockFile), { absent: true });
});
