// TEST ONLY: retained enrollment evidence is refusal evidence at the real
// ownership boundary, on a synthetic temporary state directory.
// Contract: openspec/changes/recover-unreachable-broker-ownership/design.md
// "CORE source boundary" and the guarded-enrollment delta.
// No broker starts, no listener binds, no journal exists and no Telegram client
// is created. Evidence is observed by name only and is never opened or removed.
import assert from 'node:assert/strict';
import { access, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { after, test } from 'node:test';

const { inspectOrdinaryStartAdmission, acquireStateOwnership } =
  await import('../src/state/ownership.js');
const { awaitAttachableBroker } = await import('../src/broker/availability.js');

const scratch = resolve('.scratch/broker-enrollment-evidence');
await mkdir(scratch, { recursive: true });
const directories = [];

after(async () => {
  for (const directory of directories) await rm(directory, { recursive: true, force: true });
});

test('ENROLLMENT-EVIDENCE: retention refuses inspection before any record exists', async () => {
  for (const name of ['enrollment.json', 'lifetime.lock']) {
    const directory = await mkdtemp(join(scratch, 'run-'));
    directories.push(directory);
    const evidence = join(directory, name);
    await writeFile(evidence, '{}');
    const lockFile = join(directory, 'broker.lock');

    await assert.rejects(inspectOrdinaryStartAdmission(lockFile), {
      code: 'STATE_ENROLLMENT_REFUSED',
      exitCode: 3,
    });
    assert.equal(await readFile(evidence, 'utf8'), '{}', 'evidence is observed, never modified');
  }
});

test('ENROLLMENT-EVIDENCE: acquisition refuses before creating a record', async () => {
  const directory = await mkdtemp(join(scratch, 'run-'));
  directories.push(directory);
  await writeFile(join(directory, 'lifetime.lock'), '{}');
  const lockFile = join(directory, 'broker.lock');

  await assert.rejects(
    acquireStateOwnership({
      lockFile,
      port: 1,
      channel: { protocol: 'tls-psk-v1', psk: 'a'.repeat(64) },
    }),
    { code: 'STATE_ENROLLMENT_REFUSED' },
  );
  await assert.rejects(access(lockFile), { code: 'ENOENT' }, 'no record is created past evidence');
});

test('ENROLLMENT-EVIDENCE: an absent state directory is not treated as evidence', async () => {
  const directory = await mkdtemp(join(scratch, 'run-'));
  directories.push(directory);
  assert.deepEqual(
    await inspectOrdinaryStartAdmission(join(directory, 'absent-state', 'broker.lock')),
    { absent: true },
  );
});

test('ENROLLMENT-EVIDENCE: attach-only discovery refuses without start guidance', async () => {
  const directory = await mkdtemp(join(scratch, 'run-'));
  directories.push(directory);
  await writeFile(join(directory, 'enrollment.json'), '{}');
  const lockFile = join(directory, 'broker.lock');

  await assert.rejects(
    awaitAttachableBroker({ lockFile, port: 1, token: 'synthetic-owner' }),
    (error) => {
      assert.equal(error.code, 'STATE_ENROLLMENT_REFUSED');
      assert.equal(error.message.includes('proceed-mcp start'), false);
      return true;
    },
  );
});
