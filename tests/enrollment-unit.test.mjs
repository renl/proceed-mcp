// Row 2.1: fresh-state creation provenance. Portable unit evidence only: no
// Windows API, native addon, live broker, bot, Telegram or real product state.
// The atomic, flushed publication is the maintained writeFileAtomically helper;
// these cases observe its published result and refusal boundaries.
import assert from 'node:assert/strict';
import test from 'node:test';
import { mkdir, mkdtemp, readFile, readdir, rm, stat, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { statePaths } from '../src/state/paths.js';
import { admitBrokerEnrollment } from '../src/state/enrollment.js';
import { initializeState } from '../src/state/store.js';

const root = resolve('.scratch/enrollment-unit');
const CREATION_ID = /^[a-f0-9]{32}$/;
const ENOENT_OR_BYTES = async (path) => readFile(path).catch((error) => error.code);
const DIRECTORY_IDENTITY = Object.freeze({
  volumeSerial: '0123456789abcdef',
  fileId: '1'.repeat(32),
});
const LOCK_IDENTITY = Object.freeze({
  volumeSerial: '0123456789abcdef',
  fileId: '2'.repeat(32),
});

// Synthetic lifetime-lock boundary: it reads the real stable-lock bytes like the
// native adapter, so the unit exercises the JS enrollment flow without a native
// build, load, Windows API or real state.
function createLifetimeAdapter({ lockIdentity = LOCK_IDENTITY } = {}) {
  const calls = { open: [], close: [] };
  return {
    calls,
    adapter: {
      async open(request) {
        calls.open.push(request);
        let generation;
        try {
          generation = (await readFile(request.lockFile, 'utf8')).trim();
        } catch (cause) {
          throw Object.assign(new Error('synthetic missing stable lock'), {
            code: cause?.code === 'ENOENT' ? 'LIFETIME_LOCK_MISSING' : 'LIFETIME_LOCK_FAILED',
          });
        }
        if (
          request.expected?.generation !== undefined &&
          generation !== request.expected.generation
        ) {
          throw Object.assign(new Error('synthetic generation mismatch'), {
            code: 'LIFETIME_LOCK_GENERATION_MISMATCH',
          });
        }
        return {
          handle: 'synthetic-lock-handle',
          identity: { directory: DIRECTORY_IDENTITY, lock: lockIdentity },
          generation,
        };
      },
      close(handle) {
        calls.close.push(handle);
        return true;
      },
    },
  };
}

function evidence(stateDir, extra = {}) {
  return `${JSON.stringify(
    {
      schema_version: 1,
      state_dir: resolve(stateDir),
      creation_id: 'a'.repeat(32),
      ...extra,
    },
    null,
    2,
  )}\n`;
}

function enrolledEvidence(stateDir) {
  return evidence(stateDir, {
    lifetime: {
      generation: 'a1'.repeat(16),
      directory_identity: DIRECTORY_IDENTITY,
      lock_identity: LOCK_IDENTITY,
    },
  });
}

async function freshDirectory(t) {
  await mkdir(root, { recursive: true });
  const directory = await mkdtemp(join(root, 'state-'));
  t.after(() => rm(directory, { recursive: true, force: true }));
  return { directory, paths: statePaths(directory) };
}

test('ENROLL-PROVENANCE: fresh init writes a state-bound creation record', async (t) => {
  const { directory, paths } = await freshDirectory(t);
  await initializeState(paths);

  const record = JSON.parse(await readFile(paths.enrollmentFile, 'utf8'));
  assert.deepEqual(Object.keys(record).sort(), ['creation_id', 'schema_version', 'state_dir']);
  assert.equal(record.schema_version, 1);
  assert.equal(record.state_dir, resolve(directory), 'bound to this exact state directory');
  assert.match(record.creation_id, CREATION_ID, 'random non-secret creation identifier');

  const second = await freshDirectory(t);
  await initializeState(second.paths);
  const other = JSON.parse(await readFile(second.paths.enrollmentFile, 'utf8'));
  assert.equal(other.state_dir, resolve(second.directory));
  assert.notEqual(
    other.creation_id,
    record.creation_id,
    'each fresh state gets its own identifier',
  );
});

test('ENROLL-WRITE: publication is one complete record with no staging residue', async (t) => {
  const { paths } = await freshDirectory(t);
  await initializeState(paths);

  const bytes = await readFile(paths.enrollmentFile);
  const record = JSON.parse(bytes.toString('utf8'));
  assert.equal(
    bytes.toString('utf8'),
    `${JSON.stringify(record, null, 2)}\n`,
    'one complete record',
  );

  const names = await readdir(paths.stateDir);
  assert.deepEqual(
    names.filter((name) => name.startsWith('enrollment.json')),
    ['enrollment.json'],
    'no partial or staging sibling survived the atomic write',
  );
  assert.equal(
    names.some((name) => name.includes('.tmp-')),
    false,
    'no temporary file from the flushed write remains',
  );
  if (process.platform !== 'win32') {
    const info = await stat(paths.enrollmentFile);
    assert.equal(info.mode & 0o077, 0, 'state provenance keeps the owner-only file mode');
  }
});

test('ENROLL-REFUSE: repeated init is refused and never rewrites provenance', async (t) => {
  const { paths } = await freshDirectory(t);
  await initializeState(paths);
  const before = {
    enrollment: await readFile(paths.enrollmentFile),
    config: await readFile(paths.configFile),
    control: await readFile(paths.controlCredentialFile),
  };

  await assert.rejects(initializeState(paths), { code: 'STATE_ALREADY_INITIALIZED' });
  assert.deepEqual(await readFile(paths.enrollmentFile), before.enrollment);
  assert.deepEqual(await readFile(paths.configFile), before.config);
  assert.deepEqual(await readFile(paths.controlCredentialFile), before.control);
});

test('ENROLL-EXISTING: non-fresh state cannot gain creation provenance', async (t) => {
  const uninitialized = await freshDirectory(t);
  await mkdir(uninitialized.directory, { recursive: true });
  await writeFile(join(uninitialized.directory, 'journal.log'), 'existing release state');
  await assert.rejects(initializeState(uninitialized.paths), {
    code: 'STATE_ALREADY_INITIALIZED',
  });
  assert.equal(await ENOENT_OR_BYTES(uninitialized.paths.enrollmentFile), 'ENOENT');

  // A state that already initialized keeps that identity even if its provenance
  // record is absent: a later init must not recreate or enroll it.
  const initialized = await freshDirectory(t);
  await initializeState(initialized.paths);
  await rm(initialized.paths.enrollmentFile);
  await assert.rejects(initializeState(initialized.paths), { code: 'STATE_ALREADY_INITIALIZED' });
  assert.equal(await ENOENT_OR_BYTES(initialized.paths.enrollmentFile), 'ENOENT');
});

test('ENROLL-FIRST: the first start of fresh state creates and verifies enrollment once', async (t) => {
  const { directory, paths } = await freshDirectory(t);
  await initializeState(paths);
  const provenance = JSON.parse(await readFile(paths.enrollmentFile, 'utf8'));
  assert.equal(provenance.lifetime, undefined, 'init records provenance only');

  const first = createLifetimeAdapter();
  const admission = await admitBrokerEnrollment({ paths, loadAdapter: () => first.adapter });
  assert.equal(admission.firstEnrollment, true);
  assert.equal(first.calls.open.length, 1, 'the stable lock is opened exactly once');
  assert.deepEqual(first.calls.open[0], {
    stateDir: resolve(directory),
    lockFile: paths.lifetimeLockFile,
    expected: { generation: admission.session.generation },
  });
  assert.match(admission.session.generation, /^[a-f0-9]{32}$/);
  assert.equal(
    await readFile(paths.lifetimeLockFile, 'utf8'),
    `${admission.session.generation}\n`,
    'the flushed generation is the stable lock content',
  );

  const persisted = JSON.parse(await readFile(paths.enrollmentFile, 'utf8'));
  assert.equal(persisted.creation_id, provenance.creation_id, 'provenance identity is preserved');
  assert.equal(persisted.state_dir, resolve(directory));
  assert.deepEqual(persisted.lifetime, {
    generation: admission.session.generation,
    directory_identity: DIRECTORY_IDENTITY,
    lock_identity: LOCK_IDENTITY,
  });

  assert.equal(admission.session.close(), true);
  assert.equal(first.calls.close.length, 1, 'the exclusive handle is released explicitly');
  assert.equal(
    await readFile(paths.lifetimeLockFile, 'utf8'),
    `${admission.session.generation}\n`,
    'close never unlinks the stable lock',
  );
});

test('ENROLL-RESTART: a cleanly stopped enrolled state verifies without re-enrolling', async (t) => {
  const { directory, paths } = await freshDirectory(t);
  await initializeState(paths);
  const first = createLifetimeAdapter();
  const admission = await admitBrokerEnrollment({ paths, loadAdapter: () => first.adapter });
  const generation = admission.session.generation;
  admission.session.close();
  const persisted = await readFile(paths.enrollmentFile);

  const restart = createLifetimeAdapter();
  const second = await admitBrokerEnrollment({ paths, loadAdapter: () => restart.adapter });
  assert.equal(second.firstEnrollment, false, 'a later start never enrolls again');
  assert.deepEqual(restart.calls.open[0], {
    stateDir: resolve(directory),
    lockFile: paths.lifetimeLockFile,
    expected: { directory: DIRECTORY_IDENTITY, lock: LOCK_IDENTITY, generation },
  });
  assert.deepEqual(await readFile(paths.enrollmentFile), persisted, 'the record is unchanged');
  assert.equal(second.session.close(), true);
});

test('ENROLL-LEGACY: state without creation provenance never enrolls', async (t) => {
  const { paths } = await freshDirectory(t);
  await initializeState(paths);
  await rm(paths.enrollmentFile);
  const { adapter, calls } = createLifetimeAdapter();
  assert.equal(await admitBrokerEnrollment({ paths, loadAdapter: () => adapter }), null);
  assert.equal(calls.open.length, 0, 'no native open for a legacy or adopted state');
  assert.equal(await ENOENT_OR_BYTES(paths.lifetimeLockFile), 'ENOENT', 'no lock is created');
  assert.equal(await ENOENT_OR_BYTES(paths.enrollmentFile), 'ENOENT', 'no enrollment is written');
});

test('ENROLL-REFUSE: malformed, downgraded, inconsistent and incomplete evidence mutates nothing', async (t) => {
  const cases = [
    ['malformed', () => '{not json'],
    ['downgraded', (directory) => evidence(directory, { schema_version: 2 })],
    ['inconsistent', (directory) => evidence(directory, { state_dir: resolve(directory, '..', 'other-state') })],
    ['missing-creation', (directory) => evidence(directory, { creation_id: 'not-a-creation-id' })],
    ['lifetime-incomplete', (directory) => evidence(directory, { lifetime: { generation: '' } })],
    ['lifetime-null', (directory) => evidence(directory, { lifetime: null })],
  ];
  for (const [name, write] of cases) {
    await t.test(name, async () => {
      const { directory, paths } = await freshDirectory(t);
      await initializeState(paths);
      await writeFile(paths.enrollmentFile, write(directory));
      const { adapter, calls } = createLifetimeAdapter();
      await assert.rejects(admitBrokerEnrollment({ paths, loadAdapter: () => adapter }), {
        code: 'PROTECTION_UNVERIFIED',
        exitCode: 4,
      });
      assert.equal(calls.open.length, 0, 'refusal precedes the native open');
      assert.equal(calls.close.length, 0);
      assert.equal(await ENOENT_OR_BYTES(paths.lifetimeLockFile), 'ENOENT', 'no lock is created');
      assert.equal(await readFile(paths.enrollmentFile, 'utf8'), write(directory), 'record unchanged');
    });
  }
});

test('ENROLL-REFUSE: enrolled evidence without its stable lock never recreates it', async (t) => {
  const { paths } = await freshDirectory(t);
  await initializeState(paths);
  await writeFile(paths.enrollmentFile, enrolledEvidence(paths.stateDir));
  const before = await readFile(paths.enrollmentFile);
  const { adapter, calls } = createLifetimeAdapter();
  await assert.rejects(admitBrokerEnrollment({ paths, loadAdapter: () => adapter }), {
    code: 'STATE_NOT_OWNED',
    exitCode: 3,
  });
  assert.equal(calls.open.length, 1, 'the stable lock is verified, not created');
  assert.equal(await ENOENT_OR_BYTES(paths.lifetimeLockFile), 'ENOENT', 'a missing lock stays missing');
  assert.deepEqual(await readFile(paths.enrollmentFile), before, 'the record is unchanged');
});

test('ENROLL-REFUSE: interrupted first enrollment with an existing lock is never overwritten', async (t) => {
  const { paths } = await freshDirectory(t);
  await initializeState(paths);
  await writeFile(paths.lifetimeLockFile, 'existing-generation\n');
  const before = {
    enrollment: await readFile(paths.enrollmentFile),
    lock: await readFile(paths.lifetimeLockFile),
  };
  const { adapter, calls } = createLifetimeAdapter();
  await assert.rejects(admitBrokerEnrollment({ paths, loadAdapter: () => adapter }), {
    code: 'PROTECTION_UNVERIFIED',
    exitCode: 4,
  });
  assert.equal(calls.open.length, 0, 'an incomplete first enrollment is refused before open');
  assert.deepEqual(await readFile(paths.lifetimeLockFile), before.lock, 'the lock object is preserved');
  assert.deepEqual(await readFile(paths.enrollmentFile), before.enrollment, 'provenance is preserved');
});

test('ENROLL-REFUSE: a changed lock generation is refused without a handle', async (t) => {
  const { paths } = await freshDirectory(t);
  await initializeState(paths);
  await writeFile(paths.enrollmentFile, enrolledEvidence(paths.stateDir));
  await writeFile(paths.lifetimeLockFile, `${'b2'.repeat(16)}\n`);
  const before = await readFile(paths.enrollmentFile);
  const { adapter, calls } = createLifetimeAdapter();
  await assert.rejects(admitBrokerEnrollment({ paths, loadAdapter: () => adapter }), {
    code: 'PROTECTION_UNVERIFIED',
    exitCode: 4,
  });
  assert.equal(calls.open.length, 1);
  assert.equal(calls.close.length, 0, 'no handle was acquired by the refused open');
  assert.equal(
    await readFile(paths.lifetimeLockFile, 'utf8'),
    `${'b2'.repeat(16)}\n`,
    'the changed lock is left untouched',
  );
  assert.deepEqual(await readFile(paths.enrollmentFile), before);
});

test('ENROLL-REFUSE: a changed lock identity is refused and the opened handle is released', async (t) => {
  const { paths } = await freshDirectory(t);
  await initializeState(paths);
  await writeFile(paths.enrollmentFile, enrolledEvidence(paths.stateDir));
  await writeFile(paths.lifetimeLockFile, `${'a1'.repeat(16)}\n`);
  const changed = { ...LOCK_IDENTITY, fileId: '3'.repeat(32) };
  const { adapter, calls } = createLifetimeAdapter({ lockIdentity: changed });
  await assert.rejects(admitBrokerEnrollment({ paths, loadAdapter: () => adapter }), {
    code: 'PROTECTION_UNVERIFIED',
    exitCode: 4,
  });
  assert.equal(calls.open.length, 1);
  assert.equal(calls.close.length, 1, 'the rejected handle is released');
});

