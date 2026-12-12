// Row 2.1: fresh-state creation provenance. Portable unit evidence only: no
// Windows API, native addon, live broker, bot, Telegram or real product state.
// The atomic, flushed publication is the maintained writeFileAtomically helper;
// these cases observe its published result and refusal boundaries.
import assert from 'node:assert/strict';
import test from 'node:test';
import { mkdir, mkdtemp, readFile, readdir, rm, stat, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { statePaths } from '../src/state/paths.js';
import { initializeState } from '../src/state/store.js';

const root = resolve('.scratch/enrollment-unit');
const CREATION_ID = /^[a-f0-9]{32}$/;
const ENOENT_OR_BYTES = async (path) => readFile(path).catch((error) => error.code);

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
