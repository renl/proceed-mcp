// Row 7.1: exact retained-record replacement committed through a bound
// replacement boundary under continuous exclusion.
// Portable unit evidence only: real temporary state under `.scratch/`, a
// synthetic held-exclusion session and an injected bounded replacement stand-in.
// The stand-in receives the verified state directory, the single-component
// target and staging names, the expected directory identity and the exact prior
// bytes, and performs a same-directory name replacement only inside that
// directory. It proves what the JS requests and that a missing or failing binding
// is refused with no pathname fallback. It is not native, Win32 or restart proof,
// and no Windows API, native addon, live broker, bot, Telegram or credential is
// accessed.
import assert from 'node:assert/strict';
import test from 'node:test';
import { mkdir, mkdtemp, readFile, readdir, rename, rm, unlink } from 'node:fs/promises';
import { join, resolve } from 'node:path';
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
const PUBLISHED_IDENTITY = Object.freeze({
  volumeSerial: '0123456789abcdef',
  fileId: '3'.repeat(32),
});
// Row 16.3: the native observation identifies the exact record object, not only
// its bytes. The stand-in returns this identity for the observed target.
const OBSERVED_IDENTITY = Object.freeze({
  volumeSerial: '0123456789abcdef',
  fileId: '4'.repeat(32),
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

// Stand-in for the admitted native boundary. It accepts only the bound request
// shape, reads and compares the exact prior bytes at the commit point, and
// switches the two names inside the verified directory. It never receives or uses
// an absolute target pathname from the caller.
function boundReplacement(paths, outcomes = {}) {
  const calls = [];
  const observations = [];
  return {
    calls,
    observations,
    // The observation re-opens the verified directory and returns the exact target
    // object identity plus the bytes it read. It is not native, Win32 or restart
    // proof; it proves what the JS attempt binds into the commit request.
    async observe(request) {
      observations.push(request);
      assert.equal(
        resolve(request.stateDir),
        resolve(paths.stateDir),
        'the verified directory is bound for the observation',
      );
      assert.equal(request.targetName, 'broker.lock', 'the observed target is a single component');
      assert.deepEqual(
        request.expectedDirectory,
        STATE_IDENTITY,
        'the retained directory identity binds the observation',
      );
      let bytes;
      try {
        bytes = await readFile(join(request.stateDir, request.targetName));
      } catch (cause) {
        if (cause?.code === 'ENOENT') {
          // The native observation reports a missing record with its own fixed code,
          // which the JS seam maps to the existing ownership conflict.
          throw Object.assign(new Error('synthetic missing observed record'), {
            code: 'OWNERSHIP_REPLACE_MISSING',
          });
        }
        throw cause;
      }
      return { identity: outcomes.observedIdentity ?? OBSERVED_IDENTITY, bytes };
    },
    async replace(request) {
      calls.push(request);
      assert.equal(
        resolve(request.stateDir),
        resolve(paths.stateDir),
        'the verified directory is bound',
      );
      assert.equal(
        request.targetName,
        'broker.lock',
        'the retained target is a single component',
      );
      assert.equal(
        request.stagedName.includes('/'),
        false,
        'the staging name is a single component',
      );
      assert.equal(
        request.stagedName.includes('\\'),
        false,
        'the staging name is a single component',
      );
      assert.ok(
        request.stagedName.startsWith('broker.lock.tmp-'),
        'the staging name is a private sibling of the record',
      );
      assert.deepEqual(
        request.expectedDirectory,
        STATE_IDENTITY,
        'the retained directory identity is bound',
      );
      assert.deepEqual(
        request.expectedTargetIdentity,
        OBSERVED_IDENTITY,
        'the observed target object identity is bound into the commit request',
      );
      if (outcomes.identityMismatch === true) {
        // The exact bytes still match but the physical object changed. The native
        // commit refuses with the distinct identity code before the bytes check can
        // admit the swap.
        throw Object.assign(new Error('synthetic same-byte object swap'), {
          code: 'OWNERSHIP_REPLACE_TARGET_IDENTITY_MISMATCH',
        });
      }
      if (outcomes.failWith !== undefined) throw outcomes.failWith;
      const target = join(request.stateDir, request.targetName);
      const staged = join(request.stateDir, request.stagedName);
      const current = await readFile(target);
      assert.ok(
        current.equals(Buffer.from(request.expectedTarget)),
        'the boundary compares the exact prior bytes at the commit point',
      );
      if (outcomes.published === false) {
        return { published: false, identity: PUBLISHED_IDENTITY };
      }
      await rename(staged, target);
      const published = await readFile(target);
      assert.ok(published.length > 0, 'a complete successor is visible after the name switch');
      assert.equal(published.equals(current), false, 'the successor replaced the prior bytes');
      return {
        published: true,
        identity: outcomes.identity ?? PUBLISHED_IDENTITY,
      };
    },
  };
}

async function stagingSiblings(paths) {
  return (await readdir(paths.stateDir)).filter((name) => name.includes('.tmp-'));
}

test('REPLACE-EXACT: one bound replacement keeps a record visible at the commit boundary', async (t) => {
  const paths = await freshState(t);
  const prior = await retainedRecord(paths);
  const replacement = boundReplacement(paths);

  const replaced = await replaceExactOwnershipRecord({
    lockFile: paths.brokerLockFile,
    expected: { ...expected, bytes: prior.bytes },
    exclusion: heldExclusion(paths),
    successor: successor(),
    observedTargetIdentity: OBSERVED_IDENTITY,
    replacement,
  });

  assert.equal(replacement.observations.length, 1, 'the exact record object is observed once');
  assert.equal(replacement.calls.length, 1, 'exactly one replacement');
  assert.deepEqual(
    replacement.calls[0].expectedTargetIdentity,
    OBSERVED_IDENTITY,
    'the observed record identity travels through to the commit',
  );
  assert.equal(replaced.instance === prior.instance, false, 'the successor has a fresh instance');
  const published = await readParticipatingOwnership(paths.brokerLockFile, {
    expected: { ...expected },
  });
  assert.equal(published.instance, replaced.instance, 'the published record is the successor');
  assert.deepEqual(await stagingSiblings(paths), [], 'no staging sibling is left behind');

  assert.equal(await replaced.release(), true);
  assert.equal((await readSecureOwnership(paths.brokerLockFile)).absent, true);
});

test('REPLACE-PRIOR: a commit-boundary refusal leaves the prior record and publishes no successor', async (t) => {
  const paths = await freshState(t);
  const prior = await retainedRecord(paths);
  const replacement = boundReplacement(paths);
  let seen = 0;
  const refusal = blockedPrerequisite('synthetic admission refused', 'BROKER_UNAVAILABLE');

  await assert.rejects(
    replaceExactOwnershipRecord({
      lockFile: paths.brokerLockFile,
      expected: { ...expected, bytes: prior.bytes },
      exclusion: heldExclusion(paths),
      successor: successor(),
      observedTargetIdentity: OBSERVED_IDENTITY,
      assertAdmitted: () => {
        seen += 1;
        if (seen === 2) throw refusal;
      },
      replacement,
    }),
    (error) => error === refusal,
  );

  assert.equal(seen, 2, 'the commit-boundary admission gate was reached');
  assert.equal(replacement.calls.length, 0, 'no replacement ran after refusal');
  const current = await readSecureOwnership(paths.brokerLockFile);
  assert.ok(current.bytes.equals(prior.bytes), 'the prior record survives before commit');
});

test('REPLACE-DENY: a withdrawn call-bound grant submits nothing and preserves the prior record', async (t) => {
  const paths = await freshState(t);
  const prior = await retainedRecord(paths);
  const replacement = boundReplacement(paths);
  const order = [];
  const refusal = blockedPrerequisite('synthetic admission withdrawn', 'BROKER_UNAVAILABLE');

  await assert.rejects(
    replaceExactOwnershipRecord({
      lockFile: paths.brokerLockFile,
      expected: { ...expected, bytes: prior.bytes },
      exclusion: heldExclusion(paths),
      successor: successor(),
      observedTargetIdentity: OBSERVED_IDENTITY,
      assertAdmitted: () => {
        order.push('sync');
      },
      submissionAdmission: async () => {
        order.push('grant');
        throw refusal;
      },
      replacement,
    }),
    (error) => error === refusal,
  );

  assert.deepEqual(order, ['sync', 'grant'], 'the commit grant was refused after staging admission');
  assert.equal(replacement.calls.length, 0, 'no submission follows a withdrawn grant');
  const current = await readSecureOwnership(paths.brokerLockFile);
  assert.ok(current.bytes.equals(prior.bytes), 'the prior record survives');
  assert.equal(
    current.instance,
    prior.instance,
    'an abandoned staging sibling is never adopted as ownership',
  );
});

test('REPLACE-GRANT: the call-bound grant is the last await before the sync commit gate', async (t) => {
  const paths = await freshState(t);
  const prior = await retainedRecord(paths);
  const replacement = boundReplacement(paths);
  const order = [];

  await replaceExactOwnershipRecord({
    lockFile: paths.brokerLockFile,
    expected: { ...expected, bytes: prior.bytes },
    exclusion: heldExclusion(paths),
    successor: successor(),
    observedTargetIdentity: OBSERVED_IDENTITY,
    assertAdmitted: () => {
      order.push('sync');
    },
    submissionAdmission: async () => {
      order.push('grant');
    },
    replacement,
  });

  assert.deepEqual(
    order,
    ['sync', 'grant', 'sync'],
    'staging admission, then the grant, then the synchronous commit decision',
  );
  assert.equal(replacement.calls.length, 1);
});

test('REPLACE-LATE: a non-synchronous commit admission cannot submit the replacement', async (t) => {
  const paths = await freshState(t);
  const prior = await retainedRecord(paths);
  const replacement = boundReplacement(paths);
  let seen = 0;

  await assert.rejects(
    replaceExactOwnershipRecord({
      lockFile: paths.brokerLockFile,
      expected: { ...expected, bytes: prior.bytes },
      exclusion: heldExclusion(paths),
      successor: successor(),
      observedTargetIdentity: OBSERVED_IDENTITY,
      assertAdmitted: () => {
        seen += 1;
        // The staging decision may be awaited, but a commit decision that returns a
        // promise is not a last synchronous step before the one submitted rename.
        return seen === 2 ? Promise.resolve() : undefined;
      },
      replacement,
    }),
    { code: 'STORAGE_FAILURE' },
  );

  assert.equal(seen, 2, 'both admission gates were reached');
  assert.equal(replacement.calls.length, 0, 'no submission follows an undecided commit gate');
  const current = await readSecureOwnership(paths.brokerLockFile);
  assert.ok(current.bytes.equals(prior.bytes), 'the prior record survives');
});

test('REPLACE-CHANGE: a record changed after admission is refused and never retargeted', async (t) => {
  const paths = await freshState(t);
  const prior = await retainedRecord(paths);
  const replacement = boundReplacement(paths);
  const changedRecord = JSON.parse(prior.contents);
  changedRecord.instance = 'c'.repeat(32);
  const changed = Buffer.from(`${JSON.stringify(changedRecord)}\n`);
  let seen = 0;

  await assert.rejects(
    replaceExactOwnershipRecord({
      lockFile: paths.brokerLockFile,
      expected: { ...expected, bytes: prior.bytes },
      exclusion: heldExclusion(paths),
      successor: successor(),
      observedTargetIdentity: OBSERVED_IDENTITY,
      assertAdmitted: async () => {
        seen += 1;
        // The staging gate is asynchronous and precedes the commit: a record it
        // changes is re-verified at the commit boundary and never retargeted.
        if (seen === 1) {
          await writeFileAtomically(paths.brokerLockFile, changed.toString('utf8'));
        }
      },
      replacement,
    }),
    { code: 'BROKER_INSTANCE_CONFLICT' },
  );

  assert.equal(seen, 1, 'the staging admission gate was reached before the commit');
  assert.equal(replacement.calls.length, 0, 'a changed record admits no replacement');
  assert.deepEqual(
    await readFile(paths.brokerLockFile),
    changed,
    'the newer record is left untouched',
  );
});

test('REPLACE-ABSENT: a record removed after admission is refused and never recreated', async (t) => {
  const paths = await freshState(t);
  const prior = await retainedRecord(paths);
  const replacement = boundReplacement(paths);
  let seen = 0;

  await assert.rejects(
    replaceExactOwnershipRecord({
      lockFile: paths.brokerLockFile,
      expected: { ...expected, bytes: prior.bytes },
      exclusion: heldExclusion(paths),
      successor: successor(),
      observedTargetIdentity: OBSERVED_IDENTITY,
      assertAdmitted: async () => {
        seen += 1;
        if (seen === 1) await unlink(paths.brokerLockFile);
      },
      replacement,
    }),
    { code: 'BROKER_INSTANCE_CONFLICT' },
  );

  assert.equal(seen, 1, 'the staging admission gate was reached before the commit');
  assert.equal(replacement.calls.length, 0, 'absence admits no replacement');
  assert.equal(
    (await readSecureOwnership(paths.brokerLockFile)).absent,
    true,
    'no record is created',
  );
});

test('REPLACE-REFUSE: unheld exclusion and non-participating records refuse without mutation', async (t) => {
  await t.test('closed', async (subtest) => {
    const paths = await freshState(subtest);
    const prior = await retainedRecord(paths);
    const replacement = boundReplacement(paths);
    await assert.rejects(
      replaceExactOwnershipRecord({
        lockFile: paths.brokerLockFile,
        expected: { ...expected, bytes: prior.bytes },
        exclusion: heldExclusion(paths, { closed: true }),
        successor: successor(),
        observedTargetIdentity: OBSERVED_IDENTITY,
        replacement,
      }),
      { code: 'PROTECTION_UNVERIFIED' },
    );
    assert.equal(replacement.calls.length, 0);
    assert.ok((await readFile(paths.brokerLockFile)).equals(prior.bytes));
  });

  await t.test('generation', async (subtest) => {
    const paths = await freshState(subtest);
    const prior = await retainedRecord(paths);
    const replacement = boundReplacement(paths);
    await assert.rejects(
      replaceExactOwnershipRecord({
        lockFile: paths.brokerLockFile,
        expected: { ...expected, bytes: prior.bytes },
        exclusion: heldExclusion(paths, { generation: 'b2'.repeat(16) }),
        successor: successor(),
        observedTargetIdentity: OBSERVED_IDENTITY,
        replacement,
      }),
      { code: 'PROTECTION_UNVERIFIED' },
    );
    assert.equal(replacement.calls.length, 0);
    assert.ok((await readFile(paths.brokerLockFile)).equals(prior.bytes));
  });

  await t.test('legacy', async (subtest) => {
    const paths = await freshState(subtest);
    const legacy = await acquireStateOwnership({ lockFile: paths.brokerLockFile, port: 43189 });
    const replacement = boundReplacement(paths);
    await assert.rejects(
      replaceExactOwnershipRecord({
        lockFile: paths.brokerLockFile,
        expected: { ...expected, bytes: legacy.bytes },
        exclusion: heldExclusion(paths),
        successor: successor(),
        observedTargetIdentity: OBSERVED_IDENTITY,
        replacement,
      }),
      { code: 'BROKER_INSTANCE_CONFLICT' },
    );
    assert.equal(replacement.calls.length, 0);
    assert.ok((await readFile(paths.brokerLockFile)).equals(legacy.bytes));
    assert.deepEqual(await stagingSiblings(paths), [], 'no successor is staged');
  });
});

test('REPLACE-BOUND: a missing, failing or unpublished binding refuses without a pathname fallback', async (t) => {
  await t.test('missing', async (subtest) => {
    const paths = await freshState(subtest);
    const prior = await retainedRecord(paths);
    await assert.rejects(
      replaceExactOwnershipRecord({
        lockFile: paths.brokerLockFile,
        expected: { ...expected, bytes: prior.bytes },
        exclusion: heldExclusion(paths),
        successor: successor(),
        observedTargetIdentity: OBSERVED_IDENTITY,
      }),
      { code: 'LIFETIME_LOCK_UNAVAILABLE', exitCode: 3 },
    );
    assert.deepEqual(await stagingSiblings(paths), [], 'the refusal precedes any staging');
    assert.ok(
      (await readFile(paths.brokerLockFile)).equals(prior.bytes),
      'the prior record is untouched',
    );
  });

  await t.test('failing', async (subtest) => {
    const paths = await freshState(subtest);
    const prior = await retainedRecord(paths);
    const replacement = boundReplacement(paths, {
      failWith: Object.assign(new Error('synthetic contended replacement'), {
        code: 'OWNERSHIP_REPLACE_CONTENDED',
      }),
    });
    await assert.rejects(
      replaceExactOwnershipRecord({
        lockFile: paths.brokerLockFile,
        expected: { ...expected, bytes: prior.bytes },
        exclusion: heldExclusion(paths),
        successor: successor(),
        observedTargetIdentity: OBSERVED_IDENTITY,
        replacement,
      }),
      { code: 'BROKER_INSTANCE_CONFLICT' },
    );
    assert.equal(replacement.calls.length, 1, 'the bound boundary was asked once');
    assert.ok(
      (await readFile(paths.brokerLockFile)).equals(prior.bytes),
      'the prior record is untouched',
    );
    const current = await readParticipatingOwnership(paths.brokerLockFile, { expected });
    assert.equal(current.instance, prior.instance, 'a staging sibling is never read as ownership');
  });

  await t.test('unpublished', async (subtest) => {
    const paths = await freshState(subtest);
    const prior = await retainedRecord(paths);
    const replacement = boundReplacement(paths, { published: false });
    await assert.rejects(
      replaceExactOwnershipRecord({
        lockFile: paths.brokerLockFile,
        expected: { ...expected, bytes: prior.bytes },
        exclusion: heldExclusion(paths),
        successor: successor(),
        observedTargetIdentity: OBSERVED_IDENTITY,
        replacement,
      }),
      { code: 'STORAGE_FAILURE' },
    );
    assert.equal(replacement.calls.length, 1);
    assert.ok(
      (await readFile(paths.brokerLockFile)).equals(prior.bytes),
      'the prior record is untouched',
    );
  });
});

test('REPLACE-IDENTITY: a same-byte swap of the observed record object is refused as a conflict', async (t) => {
  const paths = await freshState(t);
  const prior = await retainedRecord(paths);
  // The stand-in still reports equal bytes at the commit but the observed object
  // identity differs, so the native short form refuses with its distinct code.
  const replacement = boundReplacement(paths, { identityMismatch: true });

  await assert.rejects(
    replaceExactOwnershipRecord({
      lockFile: paths.brokerLockFile,
      expected: { ...expected, bytes: prior.bytes },
      exclusion: heldExclusion(paths),
      successor: successor(),
      observedTargetIdentity: OBSERVED_IDENTITY,
      replacement,
    }),
    { code: 'BROKER_INSTANCE_CONFLICT' },
  );

  assert.equal(
    replacement.observations.length,
    1,
    'the attempt observed the original record object before staging',
  );
  assert.equal(replacement.calls.length, 1, 'the commit compared bytes and the observed identity');
  assert.ok(
    (await readFile(paths.brokerLockFile)).equals(prior.bytes),
    'the observed record object is preserved and never retargeted',
  );
  const current = await readParticipatingOwnership(paths.brokerLockFile, { expected });
  assert.equal(current.instance, prior.instance, 'no staging sibling is read as ownership');
});

test('REPLACE-IDENTITY-ATTEMPT: a same-byte swap before the child observation is refused as a conflict', async (t) => {
  const paths = await freshState(t);
  const prior = await retainedRecord(paths);
  // The launching attempt observed OBSERVED_IDENTITY. Before the child's own
  // post-admission observation, the record object is swapped for a different object
  // with the same bytes, so the child reports the other identity.
  const replacement = boundReplacement(paths, {
    observedIdentity: { volumeSerial: OBSERVED_IDENTITY.volumeSerial, fileId: '5'.repeat(32) },
  });

  await assert.rejects(
    replaceExactOwnershipRecord({
      lockFile: paths.brokerLockFile,
      expected: { ...expected, bytes: prior.bytes },
      exclusion: heldExclusion(paths),
      successor: successor(),
      observedTargetIdentity: OBSERVED_IDENTITY,
      replacement,
    }),
    { code: 'BROKER_INSTANCE_CONFLICT' },
  );

  assert.equal(replacement.observations.length, 1, 'the child rechecked the record object once');
  assert.equal(replacement.calls.length, 0, 'the swapped object is refused before staging');
  assert.ok(
    (await readFile(paths.brokerLockFile)).equals(prior.bytes),
    'the prior record is untouched',
  );
  assert.deepEqual(await stagingSiblings(paths), [], 'no successor is staged');
  const current = await readParticipatingOwnership(paths.brokerLockFile, { expected });
  assert.equal(current.instance, prior.instance, 'no staging sibling is read as ownership');
});

test('REPLACE-SOURCE: the ownership module commits only through the observed binding', async () => {
  const source = await readFile(new URL('../src/state/ownership.js', import.meta.url), 'utf8');
  assert.match(source, /replacement\.observe\(/, 'the attempt observes the exact record object');
  assert.match(source, /replacement\.replace\(/, 'the commit calls the bound replacement');
  assert.match(
    source,
    /observed\.identity\.volumeSerial !== observedTargetIdentity\.volumeSerial/,
    'the child observation must match the launching attempt record identity',
  );
  assert.match(
    source,
    /expectedTargetIdentity:\s*observedTargetIdentity/,
    'the attempt-observed record identity is bound into the commit request',
  );
  assert.doesNotMatch(source, /\brename\s*\(/, 'no pathname rename call is available');
  assert.doesNotMatch(
    source,
    /import \{[^}]*\brename\b[^}]*\} from 'node:fs\/promises'/,
    'the pathname rename is not imported at all',
  );
});
