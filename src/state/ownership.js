// Exclusive state-directory ownership (design sections 2-4). The record is
// created atomically before the journal is opened, and startup never reads,
// replaces, repairs or deletes an existing record: a live, stale, malformed or
// uncertain record all block startup identically. There is no force flag,
// recovery path or PID-based takeover; disposal of a fully run-owned test
// namespace is not operator recovery authority.
//
// Secure local mode publishes a per-instance random channel key only inside this
// exclusively created record. The schema-1 record stays exactly as it was for
// legacy foreground serving, which gains no key publication. A participating
// broker for enrolled state publishes schema 3, which adds the exact release,
// lifetime protocol, state and lock identity, and persisted generation that the
// recovery design verifies. Non-enrolled secure startup keeps schema 2.
//
// A retained participating record is replaced only through
// `replaceExactOwnershipRecord` while the caller holds the verified lifetime
// exclusion: a complete successor is staged and flushed in a unique sibling,
// the prior record is re-verified at the commit boundary, and the commit runs
// through the bound native replacement boundary. That boundary re-opens the
// verified state directory, requires its identity to equal the retained
// enrollment identity, opens the target and staging names relative to that
// directory handle, compares the exact prior bytes and the launching attempt's
// observed record-object identity, renames by name within that
// handle and flushes the directory before reporting publication. No pathname
// rename is used or available as a fallback: without the binding the replacement
// refuses. The target is never unlinked first, staging siblings are never read as
// ownership, and a changed, absent or mixed-release record refuses without
// retargeting to newer bytes. A process exit before commit leaves the prior
// record; persistence of a published entry across a Windows restart remains
// unqualified by this source and is proven only by the later host checks.
import { randomBytes } from 'node:crypto';
import { constants } from 'node:fs';
import { lstat, open, unlink } from 'node:fs/promises';
import { basename, dirname, resolve } from 'node:path';
import manifest from '../../package.json' with { type: 'json' };
import { blockedPrerequisite, invalidArgument, storageFailure } from '../errors.js';
import { utcTimestamp } from '../util/values.js';
import { LIFETIME_LOCK_GENERATION_PATTERN, requireHeldExclusion } from './lifetime-lock.js';
import { assertProtectedAncestors, removeExactCreated } from './path-trust.js';
import { readStorageFile, verifyStorageIdentity, verifyStorageObject } from './protection.js';

const POSIX_FILE_MODE = 0o600;
const CHANNEL_PROTOCOL = 'tls-psk-v1';
const CHANNEL_KEY_PATTERN = /^[a-f0-9]{64}$/;
const INSTANCE_PATTERN = /^[a-f0-9]{32}$/;
const MAX_RECORD_BYTES = 4096;
const LEGACY_RECORD_SCHEMA = 1;
const SECURE_RECORD_SCHEMA = 2;
const PARTICIPATING_RECORD_SCHEMA = 3;
const VOLUME_SERIAL_PATTERN = /^[0-9a-f]{16}$/;
const FILE_ID_PATTERN = /^[a-f0-9]{32}$/;
const PARTICIPATING_RELEASE_PATTERN = /^[A-Za-z0-9@._/+-]{1,128}$/;
const RECORD_KEYS = Object.freeze([
  'channel',
  'instance',
  'pid',
  'port',
  'schema_version',
  'started_at',
]);
const PARTICIPATING_RECORD_KEYS = Object.freeze([
  'channel',
  'instance',
  'participation',
  'pid',
  'port',
  'schema_version',
  'started_at',
]);
const PARTICIPATION_KEYS = Object.freeze([
  'generation',
  'lifetime_protocol',
  'lock_identity',
  'release',
  'state_identity',
]);

// The participating release binds its own exact package identity. A record
// published by a different build is a different participation proof, so a
// mixed-version or downgraded state is refused rather than adopted.
export const PARTICIPATING_RELEASE = `${manifest.name}@${manifest.version}`;
export const PARTICIPATING_LIFETIME_PROTOCOL = 'ntfs-no-share-handle-v1';

function sameKeys(value, expected) {
  const keys = Object.keys(value).sort();
  return keys.length === expected.length && keys.every((key, index) => key === expected[index]);
}

function formatOwnershipRecord({ pid, port, startedAt, instance, channel, participation }) {
  const record = {
    schema_version:
      participation !== undefined
        ? PARTICIPATING_RECORD_SCHEMA
        : channel === undefined
          ? LEGACY_RECORD_SCHEMA
          : SECURE_RECORD_SCHEMA,
    pid,
    port,
    started_at: startedAt,
    instance,
  };
  if (channel !== undefined) {
    record.channel = { protocol: channel.protocol, psk: channel.psk };
  }
  if (participation !== undefined) {
    record.participation = {
      release: PARTICIPATING_RELEASE,
      lifetime_protocol: PARTICIPATING_LIFETIME_PROTOCOL,
      state_identity: participation.state_identity,
      lock_identity: participation.lock_identity,
      generation: participation.generation,
    };
  }
  return `${JSON.stringify(record)}\n`;
}

function identityProblem(identity, label) {
  if (identity === null || typeof identity !== 'object' || Array.isArray(identity)) {
    return `the participation ${label} identity must be an object`;
  }
  if (!sameKeys(identity, ['fileId', 'volumeSerial'])) {
    return `the participation ${label} identity has unsupported fields`;
  }
  if (
    typeof identity.volumeSerial !== 'string' ||
    !VOLUME_SERIAL_PATTERN.test(identity.volumeSerial)
  ) {
    return `the participation ${label} volume identity is invalid`;
  }
  if (typeof identity.fileId !== 'string' || !FILE_ID_PATTERN.test(identity.fileId)) {
    return `the participation ${label} object identity is invalid`;
  }
  return null;
}

// One identity shape rule for the launching attempt's observation, the recovery
// child's recheck and the native commit. Callers pass a short label so a refusal
// names the boundary without exposing any identity value.
export function ownershipIdentityProblem(identity, label = 'ownership record') {
  return identityProblem(identity, label);
}

// Schema 3 always carries the secure channel, so participation evidence without
// a channel is refused instead of downgrading the record version.
function participationProblem(participation, channel) {
  if (channel === undefined) {
    return 'a participating ownership record requires the secure channel';
  }
  if (participation === null || typeof participation !== 'object' || Array.isArray(participation)) {
    return 'the participation evidence must be an object';
  }
  if (!sameKeys(participation, ['generation', 'lock_identity', 'state_identity'])) {
    return 'the participation evidence has unsupported fields';
  }
  if (
    typeof participation.generation !== 'string' ||
    !LIFETIME_LOCK_GENERATION_PATTERN.test(participation.generation)
  ) {
    return 'the participation generation must be 1-128 non-secret identifier characters';
  }
  return (
    identityProblem(participation.state_identity, 'state directory') ??
    identityProblem(participation.lock_identity, 'stable lock')
  );
}

function channelProblem(channel) {
  if (channel === undefined) return null;
  if (channel === null || typeof channel !== 'object') return 'the channel must be an object';
  if (channel.protocol !== CHANNEL_PROTOCOL) return 'the channel protocol is not supported';
  if (typeof channel.psk !== 'string' || !CHANNEL_KEY_PATTERN.test(channel.psk)) {
    return 'the channel key must be 64 lowercase hexadecimal characters';
  }
  return null;
}

function assertOwnerOnlyRecord(info) {
  if (info.nlink !== 1 || !info.isFile() || info.isSymbolicLink()) {
    throw storageFailure('the ownership record is not one regular file', 'PROTECTION_UNVERIFIED');
  }
  if (process.platform === 'win32') return;
  if ((info.mode & 0o777) !== POSIX_FILE_MODE) {
    throw storageFailure('the ownership record is not owner-only', 'PROTECTION_UNVERIFIED');
  }
  if (typeof process.geteuid === 'function' && info.uid !== process.geteuid()) {
    throw storageFailure(
      'the ownership record is not owned by the current account',
      'PROTECTION_UNVERIFIED',
    );
  }
}

function recordPathFailure(message, cause) {
  return storageFailure(message, 'PROTECTION_UNVERIFIED', cause);
}

// Design section 4 applies section 2's non-redirection and ancestor-protection
// conditions to the protected trust publication and its reads. An unsafe state
// ancestry is refused before any key byte is written or read, and the existing
// ancestors are never repaired or re-permissioned here.
async function assertRecordPath(lockFile, fail) {
  await assertProtectedAncestors(lockFile, {
    allowMissingTail: false,
    label: 'the broker state directory',
    fail,
  });
}

// Creates the ownership record with an exclusive create, so concurrent starts
// against the same directory cannot both acquire it even when they are
// configured with different ports. The record is flushed before the caller
// opens the journal.
export async function acquireStateOwnership({ lockFile, port, channel, participation }) {
  const problem = channelProblem(channel);
  if (problem !== null) throw storageFailure(problem, 'PROTECTION_UNVERIFIED');
  if (participation !== undefined) {
    const participationFailure = participationProblem(participation, channel);
    if (participationFailure !== null) {
      throw invalidArgument(participationFailure, 'INVALID_PARTICIPATION_EVIDENCE');
    }
  }
  // The secure record carries a secret, so its whole path is trusted before the
  // exclusive create: a redirected or replaceable ancestry refuses first and no
  // record is created at all. On Windows the target itself must also be existing
  // ordinary storage rather than a redirected object.
  if (channel !== undefined) {
    await assertRecordPath(lockFile, recordPathFailure);
    await verifyStorageObject(lockFile, {
      allowMissingTail: true,
      expected: 'file',
      description: `the secure broker ownership record ${lockFile}`,
      fail: (message) => conflictRecord(message),
    });
  }
  const instance = randomBytes(16).toString('hex');
  const contents = formatOwnershipRecord({
    pid: process.pid,
    port,
    startedAt: utcTimestamp(),
    instance,
    channel,
    participation,
  });

  let handle;
  try {
    handle = await open(lockFile, 'wx', POSIX_FILE_MODE);
  } catch (cause) {
    if (cause?.code === 'EEXIST') {
      // Existence alone is enough to refuse; the record is neither read nor
      // evaluated, and its bytes are left exactly as they are.
      throw blockedPrerequisite(
        `another broker may own ${lockFile}; startup never replaces an ownership record and no automatic recovery exists`,
        'STATE_NOT_OWNED',
      );
    }
    throw storageFailure(
      `could not create the ownership record at ${lockFile}`,
      'PROTECTION_UNAVAILABLE',
      cause,
    );
  }

  let created = null;
  try {
    created = await handle.stat();
    if (channel !== undefined) {
      // The secret key is written only after the record and its directory are
      // observed as ordinary storage, and the empty record this attempt created
      // is compared with its path before the first byte.
      if (process.platform !== 'win32') await handle.chmod(POSIX_FILE_MODE);
      created = await handle.stat();
      assertOwnerOnlyRecord(created);
      await verifyStorageIdentity(lockFile, created, {
        expected: 'file',
        description: `the secure broker ownership record ${lockFile}`,
        fail: (message) => conflictRecord(message),
      });
    }
    await handle.writeFile(contents, 'utf8');
    await handle.sync();
    if (channel !== undefined) {
      assertOwnerOnlyRecord(await handle.stat());
      // Re-observe the flushed record before the key is treated as published.
      await verifyStorageIdentity(lockFile, created, {
        expected: 'file',
        description: `the secure broker ownership record ${lockFile}`,
        fail: (message) => conflictRecord(message),
      });
    }
  } catch (cause) {
    await handle.close().catch(() => {});
    // The exclusive create proved this attempt owned the object it opened, but
    // the destination may have been renamed away and replaced since. Remove only
    // the exact object still proven to be this attempt's; preserve a replacement
    // or an uncertain entry and report the incomplete cleanup.
    const removed = await removeExactCreated(lockFile, created);
    if (cause?.name === 'CliError') throw cause;
    throw storageFailure(
      removed
        ? `could not write the ownership record at ${lockFile}`
        : `could not write the ownership record at ${lockFile}; an object created during acquisition could not be proven safe to remove`,
      removed ? 'STORAGE_FAILURE' : 'PROTECTION_UNVERIFIED',
      cause,
    );
  }
  await handle.close().catch(() => {});

  return {
    lockFile,
    instance,
    contents,
    bytes: Buffer.from(contents),
    // Callers invoke this only after journal activity has stopped. A record that
    // no longer holds these exact bytes, or that is no longer the exact object
    // this invocation created, is preserved untouched.
    release: createOwnershipRelease(lockFile, contents, created),
  };
}

// Release is shared by a fresh acquisition and a retained-record replacement.
// It removes only the exact record bytes and object this invocation published;
// a replacement, a changed entry and an unobservable record are preserved.
function createOwnershipRelease(lockFile, contents, created) {
  return async function release() {
    let current;
    try {
      current = await readStorageFile(lockFile, {
        description: `the ownership record ${lockFile}`,
        fail: (message, cause) => storageFailure(message, 'STORAGE_FAILURE', cause),
      });
    } catch {
      // An unreadable or unobservable record is an uncertain release.
      return false;
    }
    if (current === null || current.toString('utf8') !== contents) return false;
    // Release deletes the record, so it must still resolve to the object this
    // invocation created: a replacement or an uncertain entry stays in place.
    try {
      await verifyStorageIdentity(lockFile, created, {
        expected: 'file',
        description: `the ownership record ${lockFile}`,
      });
    } catch {
      return false;
    }
    try {
      await unlink(lockFile);
    } catch (cause) {
      if (cause?.code === 'ENOENT') return false;
      throw storageFailure(
        `could not release the ownership record at ${lockFile}`,
        'STORAGE_FAILURE',
        cause,
      );
    }
    return true;
  };
}

// The launching attempt's exact observation of the retained record. The child
// re-checks this identity and these bytes under the held exclusion, and the commit
// binds the identity the attempt observed rather than a fresh post-admission
// observation, so a same-byte swap of the record object between the two
// observations is refused. This uses the admitted native observation only: no
// path-stat approximation and no fallback when the binding is absent.
export async function observeExactOwnershipRecord({ lockFile, expected, replacement } = {}) {
  if (typeof lockFile !== 'string' || lockFile.trim() === '') {
    throw invalidArgument('the ownership record path must be a non-empty path');
  }
  if (expected === null || typeof expected !== 'object' || !Buffer.isBuffer(expected.bytes)) {
    throw invalidArgument(
      'the exact retained ownership record bytes are required',
      'INVALID_PARTICIPATION_EVIDENCE',
    );
  }
  const stateProblem = identityProblem(expected.state_identity, 'state directory');
  if (stateProblem !== null) {
    throw invalidArgument(stateProblem, 'INVALID_PARTICIPATION_EVIDENCE');
  }
  if (
    replacement === null ||
    typeof replacement !== 'object' ||
    typeof replacement.observe !== 'function'
  ) {
    throw blockedPrerequisite(
      'the bound native ownership observation is required; enrolled recovery is refused without a pathname observation fallback (LIFETIME_LOCK_UNAVAILABLE)',
      'LIFETIME_LOCK_UNAVAILABLE',
    );
  }
  let observed;
  try {
    observed = observedTargetRecord(
      await replacement.observe({
        stateDir: dirname(lockFile),
        targetName: basename(lockFile),
        expectedDirectory: expected.state_identity,
      }),
    );
  } catch (cause) {
    if (cause?.name === 'CliError') throw cause;
    throw replacementFailure(cause);
  }
  if (!observed.bytes.equals(expected.bytes)) {
    throw conflictRecord(
      'the retained ownership record changed before admission; recovery is refused and ownership is left untouched',
    );
  }
  return observed;
}

// Row 7.1: stage a complete successor in a unique sibling and commit it only
// through the caller-supplied bound replacement boundary. The boundary is the
// admitted native operation that re-opens the verified state directory, requires
// the retained directory identity, opens the target and staging names relative to
// that directory handle, compares the exact prior bytes and the attempt-observed
// object identity at the commit boundary, renames by name within the verified
// directory and flushes that directory before reporting publication. This module
// never renames by pathname and has no fallback: a missing binding refuses before
// staging.
export async function replaceExactOwnershipRecord({
  lockFile,
  expected,
  exclusion,
  successor,
  observedTargetIdentity = null,
  assertAdmitted = null,
  submissionAdmission = null,
  claimCommit = null,
  replacement = null,
} = {}) {
  if (typeof lockFile !== 'string' || lockFile.trim() === '') {
    throw invalidArgument('the ownership record path must be a non-empty path');
  }
  if (expected === null || typeof expected !== 'object' || !Buffer.isBuffer(expected.bytes)) {
    throw invalidArgument(
      'the exact retained ownership record bytes are required',
      'INVALID_PARTICIPATION_EVIDENCE',
    );
  }
  if (
    typeof expected.generation !== 'string' ||
    !LIFETIME_LOCK_GENERATION_PATTERN.test(expected.generation)
  ) {
    throw invalidArgument(
      'the retained ownership generation is required',
      'INVALID_PARTICIPATION_EVIDENCE',
    );
  }
  const stateProblem = identityProblem(expected.state_identity, 'state directory');
  if (stateProblem !== null) {
    throw invalidArgument(stateProblem, 'INVALID_PARTICIPATION_EVIDENCE');
  }
  const lockProblem = identityProblem(expected.lock_identity, 'stable lock');
  if (lockProblem !== null) {
    throw invalidArgument(lockProblem, 'INVALID_PARTICIPATION_EVIDENCE');
  }
  // The commit binds the identity the launching attempt observed, not a fresh
  // post-admission observation. The exact-child recheck must equal it, so a
  // same-byte swap between the two observations refuses before staging.
  const observedProblem = identityProblem(observedTargetIdentity, 'observed ownership record');
  if (observedProblem !== null) {
    throw invalidArgument(observedProblem, 'INVALID_PARTICIPATION_EVIDENCE');
  }
  if (successor === null || typeof successor !== 'object' || Array.isArray(successor)) {
    throw invalidArgument('the successor ownership evidence is required');
  }
  if (!Number.isInteger(successor.pid) || successor.pid <= 0) {
    throw invalidArgument('the successor broker process identity is invalid');
  }
  if (!Number.isInteger(successor.port) || successor.port < 1 || successor.port > 65535) {
    throw invalidArgument('the successor broker port is invalid');
  }
  const channelFailure = channelProblem(successor.channel);
  if (channelFailure !== null) throw storageFailure(channelFailure, 'PROTECTION_UNVERIFIED');
  const participationFailure = participationProblem(successor.participation, successor.channel);
  if (participationFailure !== null) {
    throw invalidArgument(participationFailure, 'INVALID_PARTICIPATION_EVIDENCE');
  }
  if (
    typeof exclusion?.stateDir !== 'string' ||
    resolve(exclusion.stateDir) !== resolve(dirname(lockFile))
  ) {
    throw storageFailure(
      'the ownership record is not inside the verified lifetime-lock state directory; replacement is refused',
      'PROTECTION_UNVERIFIED',
    );
  }
  // The held exclusion must still match the exact retained participation. A
  // closed session, a changed lock identity or a different generation refuses
  // before any staging or commit work.
  requireHeldExclusion(exclusion, expected);
  // The bound commit operation is a prerequisite, not an optional fast path. A
  // pathname rename is never substituted when the binding is missing.
  const bindingProblem = replacementProblem(replacement);
  if (bindingProblem !== null) {
    throw blockedPrerequisite(
      `${bindingProblem} (LIFETIME_LOCK_UNAVAILABLE)`,
      'LIFETIME_LOCK_UNAVAILABLE',
    );
  }

  const verifyPrior = async () => {
    const prior = await readParticipatingOwnership(lockFile, { expected });
    if (prior.absent === true) {
      throw blockedPrerequisite(
        'the retained ownership record is absent; recovery never creates a missing record (BROKER_INSTANCE_CONFLICT)',
        'BROKER_INSTANCE_CONFLICT',
      );
    }
    return prior;
  };

  // Admission is checked before staging, so a caller that already expired or was
  // cancelled does no staging work. This gate may be asynchronous because it
  // precedes the commit and never stands in for the commit decision.
  await verifyPrior();
  if (typeof assertAdmitted === 'function') {
    const stagingAdmission = assertAdmitted();
    if (stagingAdmission !== null && typeof stagingAdmission?.then === 'function') {
      await stagingAdmission;
    }
  }

  // Row 16.3: recheck the exact record object the launching attempt observed. The
  // child observation must report the same native identity and the retained bytes,
  // so a same-byte swap of the record object between the attempt's admission
  // observation and this post-admission observation is refused before staging. The
  // commit below binds the attempt-observed identity, not this re-observation, so a
  // swap between this observation and the commit is also refused.
  let observed;
  try {
    observed = observedTargetRecord(
      await replacement.observe({
        stateDir: dirname(lockFile),
        targetName: basename(lockFile),
        expectedDirectory: expected.state_identity,
      }),
    );
  } catch (cause) {
    if (cause?.name === 'CliError') throw cause;
    throw replacementFailure(cause);
  }
  if (!observed.bytes.equals(expected.bytes)) {
    throw conflictRecord(
      'the retained ownership record changed before staging; replacement is refused and ownership is left untouched',
    );
  }
  if (
    observed.identity.volumeSerial !== observedTargetIdentity.volumeSerial ||
    observed.identity.fileId !== observedTargetIdentity.fileId
  ) {
    throw conflictRecord(
      'the retained ownership record object changed after this attempt observed it; replacement is refused and ownership is left untouched',
    );
  }

  const instance = randomBytes(16).toString('hex');
  const contents = formatOwnershipRecord({
    pid: successor.pid,
    port: successor.port,
    startedAt: utcTimestamp(),
    instance,
    channel: successor.channel,
    participation: successor.participation,
  });
  const staged = `${lockFile}.tmp-${process.pid}-${randomBytes(8).toString('hex')}`;
  const created = await stageOwnershipSuccessor(lockFile, staged, contents);

  let committed = false;
  try {
    // Commit boundary while the exclusion handle is held. The exact prior record is
    // re-read first. A call-bound grant is then obtained as the last await, and the
    // local admission decision is synchronous and is the last step before the one
    // submitted rename: no awaited prerequisite can separate a late completion from
    // the commit. A record that changed is never overwritten and its newer bytes are
    // never adopted.
    await verifyPrior();
    if (typeof claimCommit === 'function') {
      // Synchronous shared-cell claim: the last step before the effect. A parent
      // cancellation or expiry that closed the cell throws here with no await
      // between the decision and the replacement.
      const claimed = claimCommit();
      if (claimed !== null && typeof claimed?.then === 'function') {
        throw storageFailure(
          'the ownership replacement claim boundary did not decide synchronously at the commit; the commit is refused',
          'STORAGE_FAILURE',
        );
      }
    } else {
      if (typeof submissionAdmission === 'function') {
        await submissionAdmission();
      }
      if (typeof assertAdmitted === 'function') {
        const admission = assertAdmitted();
        if (admission !== null && typeof admission?.then === 'function') {
          throw storageFailure(
            'the ownership replacement admission boundary did not decide synchronously at the commit; the commit is refused',
            'STORAGE_FAILURE',
          );
        }
      }
    }
    let receipt;
    try {
      receipt = await replacement.replace({
        stateDir: dirname(lockFile),
        targetName: basename(lockFile),
        stagedName: basename(staged),
        expectedDirectory: expected.state_identity,
        expectedTarget: expected.bytes,
        expectedTargetIdentity: observedTargetIdentity,
      });
    } catch (cause) {
      throw replacementFailure(cause);
    }
    replacementReceipt(receipt);
    committed = true;
    await verifyStorageIdentity(lockFile, created, {
      expected: 'file',
      description: `the replaced ownership record ${lockFile}`,
      fail: (message) => conflictRecord(message),
    });
    const published = await readSecureOwnership(lockFile);
    if (published.absent === true || !Buffer.from(contents).equals(published.bytes)) {
      throw conflictRecord('the replaced ownership record could not be verified after publication');
    }
  } catch (cause) {
    if (!committed) {
      // The target was not replaced. Remove only this attempt's exact staging
      // sibling where the platform can prove it; an uncertain staging file is
      // left in place and is never read as ownership.
      await removeExactCreated(staged, created).catch(() => {});
    }
    if (cause?.name === 'CliError') throw cause;
    throw storageFailure(
      `could not replace the ownership record at ${lockFile}`,
      'STORAGE_FAILURE',
      cause,
    );
  }

  return {
    lockFile,
    instance,
    contents,
    bytes: Buffer.from(contents),
    release: createOwnershipRelease(lockFile, contents, created),
  };
}

function replacementProblem(replacement) {
  if (replacement === null || typeof replacement !== 'object') {
    return 'the bound native ownership replacement is required; enrolled recovery is refused without a pathname fallback';
  }
  if (typeof replacement.replace !== 'function') {
    return 'the bound native ownership replacement does not provide its replace operation; enrolled recovery is refused without a pathname fallback';
  }
  // The exact-observation boundary is required, not optional: the commit must bind
  // to the observed record object so a same-byte swap cannot be accepted.
  if (typeof replacement.observe !== 'function') {
    return 'the bound native ownership replacement does not provide its observation operation; enrolled recovery is refused without a pathname fallback';
  }
  return null;
}

// The observation must report the native record identity and the exact bytes it
// read. A malformed or partial receipt cannot bind the commit.
function observedTargetRecord(receipt) {
  if (receipt === null || typeof receipt !== 'object') {
    throw storageFailure(
      'the bound native ownership observation did not return the observed record',
      'STORAGE_FAILURE',
    );
  }
  const identity = receipt.identity;
  if (
    identity === null ||
    typeof identity !== 'object' ||
    typeof identity.volumeSerial !== 'string' ||
    !VOLUME_SERIAL_PATTERN.test(identity.volumeSerial) ||
    typeof identity.fileId !== 'string' ||
    !FILE_ID_PATTERN.test(identity.fileId)
  ) {
    throw storageFailure(
      'the bound native ownership observation did not report a valid record identity; replacement is refused',
      'PROTECTION_UNVERIFIED',
    );
  }
  if (!Buffer.isBuffer(receipt.bytes)) {
    throw storageFailure(
      'the bound native ownership observation did not return the observed record bytes; replacement is refused',
      'STORAGE_FAILURE',
    );
  }
  return {
    identity: { volumeSerial: identity.volumeSerial, fileId: identity.fileId },
    bytes: Buffer.from(receipt.bytes),
  };
}

// The native boundary reports a refused, changed, redirected or unpublished
// commit. Every case leaves the recovery attempt fail closed and never retargets
// to newer bytes. An unsupported platform or missing artifact keeps the existing
// lifetime-lock unavailable family so no unguarded start is attempted.
function replacementFailure(cause) {
  if (cause?.name === 'CliError') return cause;
  switch (cause?.code) {
    case 'OWNERSHIP_REPLACE_CONTENDED':
    case 'OWNERSHIP_REPLACE_CHANGED':
    case 'OWNERSHIP_REPLACE_MISSING':
      return conflictRecord(
        'the retained ownership record changed or is contended at the commit boundary; replacement is refused and ownership is left untouched',
      );
    case 'OWNERSHIP_REPLACE_TARGET_IDENTITY_MISMATCH':
      return conflictRecord(
        'the retained ownership record object changed at the commit boundary; replacement is refused and ownership is left untouched',
      );
    case 'OWNERSHIP_REPLACE_REPARSE':
      return storageFailure(
        'the ownership record or its trusted state directory is redirected; replacement is refused',
        'PROTECTION_UNVERIFIED',
      );
    case 'OWNERSHIP_REPLACE_IDENTITY_MISMATCH':
      return storageFailure(
        'the ownership record directory does not match the verified retained state identity; replacement is refused',
        'PROTECTION_UNVERIFIED',
      );
    case 'OWNERSHIP_REPLACE_UNSUPPORTED':
      return blockedPrerequisite(
        'the bound native ownership replacement is not supported on this platform or runtime; enrolled recovery is refused (LIFETIME_LOCK_UNAVAILABLE)',
        'LIFETIME_LOCK_UNAVAILABLE',
      );
    case 'OWNERSHIP_REPLACE_UNPUBLISHED':
      return storageFailure(
        'the ownership replacement could not be durably published; the attempt reports failure and never claims readiness',
        'STORAGE_FAILURE',
      );
    default:
      return storageFailure(
        'the bound ownership replacement failed; the published record is unchanged or uncertain',
        'STORAGE_FAILURE',
        cause,
      );
  }
}

// A successful commit must report publication and the published object identity.
// A receipt without that evidence is treated as an uncertain commit.
function replacementReceipt(receipt) {
  if (receipt === null || typeof receipt !== 'object' || receipt.published !== true) {
    throw storageFailure(
      'the bound ownership replacement did not establish durable publication; the attempt reports failure',
      'STORAGE_FAILURE',
    );
  }
  const identity = receipt.identity;
  if (
    identity === null ||
    typeof identity !== 'object' ||
    typeof identity.volumeSerial !== 'string' ||
    !VOLUME_SERIAL_PATTERN.test(identity.volumeSerial) ||
    typeof identity.fileId !== 'string' ||
    !FILE_ID_PATTERN.test(identity.fileId)
  ) {
    throw storageFailure(
      'the bound ownership replacement did not report a valid published record identity; the commit is uncertain',
      'PROTECTION_UNVERIFIED',
    );
  }
  return receipt;
}

async function stageOwnershipSuccessor(lockFile, staged, contents) {
  const description = `the staged ownership successor ${staged}`;
  // The successor stays in the verified state directory; a different directory
  // is not the same-directory replacement the design admits.
  await verifyStorageObject(dirname(lockFile), {
    expected: 'directory',
    description: `the state directory of ${lockFile}`,
  });
  let handle;
  let created = null;
  try {
    handle = await open(staged, 'wx', POSIX_FILE_MODE);
    created = await handle.stat();
    await verifyStorageObject(staged, { expected: 'file', description });
    await handle.writeFile(contents, 'utf8');
    await handle.sync();
    await verifyStorageIdentity(staged, created, { expected: 'file', description });
  } catch (cause) {
    await handle?.close().catch(() => {});
    await removeExactCreated(staged, created).catch(() => {});
    if (cause?.name === 'CliError') throw cause;
    throw storageFailure(
      `could not stage the ownership successor for ${lockFile}`,
      'STORAGE_FAILURE',
      cause,
    );
  }
  await handle.close().catch(() => {});
  return created;
}

function conflictRecord(message) {
  return blockedPrerequisite(message, 'BROKER_INSTANCE_CONFLICT');
}

// The opened trust record must be the protected single-link regular file owned by
// the current account. This runs before the key bytes are read and again through
// the pathname checks before the record is returned.
function assertOpenedRecord(info) {
  if (info.nlink !== 1 || !info.isFile()) {
    throw conflictRecord('the broker ownership record is not one protected regular file');
  }
  if (process.platform === 'win32') return;
  if ((info.mode & 0o777) !== POSIX_FILE_MODE) {
    throw conflictRecord('the broker ownership record is not owner-only');
  }
  if (typeof process.geteuid === 'function' && info.uid !== process.geteuid()) {
    throw conflictRecord('the broker ownership record is not owned by the current account');
  }
}

async function inspectRecordParent(lockFile) {
  try {
    return await lstat(dirname(lockFile));
  } catch (cause) {
    if (cause?.code === 'ENOENT') return null;
    throw conflictRecord('the broker ownership record cannot be inspected');
  }
}

// Reads the protected ownership record without sending any credential anywhere.
// A schema-1 record is reported as legacy so the caller can refuse with upgrade
// guidance before any connection; a schema-2 record returns its stable bytes so
// a client can compare them again around a handshake and a readiness exchange.
export async function readSecureOwnership(lockFile) {
  // A missing state directory stays "no record" rather than a conflict; an
  // existing but redirected or replaceable ancestry is refused before any record
  // bytes are read (design section 4 applying section 2).
  const parent = await inspectRecordParent(lockFile);
  if (parent === null) return { absent: true };
  await assertRecordPath(lockFile, conflictRecord);

  let info;
  try {
    info = await lstat(lockFile);
  } catch (cause) {
    if (cause?.code === 'ENOENT') return { absent: true };
    throw conflictRecord('the broker ownership record cannot be inspected');
  }
  if (info.isSymbolicLink() || !info.isFile()) {
    throw conflictRecord('the broker ownership record is not a regular file');
  }
  if (process.platform !== 'win32' && (info.mode & 0o077) !== 0) {
    throw conflictRecord('the broker ownership record is not protected');
  }

  let bytes;
  try {
    const handle = await open(lockFile, constants.O_RDONLY | (constants.O_NOFOLLOW ?? 0));
    try {
      const opened = await handle.stat();
      if (opened.dev !== info.dev || opened.ino !== info.ino || opened.size > MAX_RECORD_BYTES) {
        throw conflictRecord('the broker ownership record changed identity or is too large');
      }
      // The opened handle itself must be the protected single-link regular file
      // before any key content is read: a pathname check cannot prove the object
      // that will be read. A later refusal never stands in for this check.
      assertOpenedRecord(opened);
      bytes = await handle.readFile();
    } finally {
      await handle.close().catch(() => {});
    }
  } catch (cause) {
    if (cause?.name === 'CliError') throw cause;
    if (cause?.code === 'ENOENT') return { absent: true };
    throw conflictRecord('the broker ownership record cannot be read');
  }
  if (bytes.length > MAX_RECORD_BYTES) {
    throw conflictRecord('the broker ownership record is too large');
  }
  // The key bytes are private authority only while the path still resolves to
  // the object that produced them: a failed re-observation discards the read
  // result.
  await verifyStorageIdentity(lockFile, info, {
    expected: 'file',
    description: `the broker ownership record ${lockFile}`,
    fail: () => conflictRecord('the broker ownership record cannot be verified as unchanged'),
  });

  let record;
  try {
    record = JSON.parse(bytes.toString('utf8'));
  } catch {
    throw conflictRecord('the broker ownership record is not valid JSON');
  }
  if (record?.schema_version === LEGACY_RECORD_SCHEMA) {
    return { schemaVersion: LEGACY_RECORD_SCHEMA, bytes, path: lockFile };
  }
  const participating = record?.schema_version === PARTICIPATING_RECORD_SCHEMA;
  if (record?.schema_version !== SECURE_RECORD_SCHEMA && !participating) {
    throw conflictRecord('the broker ownership record declares an unsupported schema');
  }
  if (!sameKeys(record, participating ? PARTICIPATING_RECORD_KEYS : RECORD_KEYS)) {
    throw conflictRecord('the broker ownership record does not have the supported shape');
  }
  if (record.channel === null || typeof record.channel !== 'object') {
    throw conflictRecord('the broker channel publication is not supported');
  }
  if (!sameKeys(record.channel, ['protocol', 'psk'])) {
    throw conflictRecord('the broker channel publication is not supported');
  }
  if (
    record.channel.protocol !== CHANNEL_PROTOCOL ||
    !CHANNEL_KEY_PATTERN.test(record.channel.psk)
  ) {
    throw conflictRecord('the broker channel publication is not supported');
  }
  if (!INSTANCE_PATTERN.test(record.instance)) {
    throw conflictRecord('the broker instance identity is malformed');
  }
  if (!Number.isInteger(record.pid) || record.pid <= 0) {
    throw conflictRecord('the broker process identity is malformed');
  }
  if (!Number.isInteger(record.port) || record.port < 1 || record.port > 65535) {
    throw conflictRecord('the broker port is malformed');
  }
  if (typeof record.started_at !== 'string') {
    throw conflictRecord('the broker start time is malformed');
  }
  if (participating) assertParticipatingRecord(record.participation);
  return { ...record, schemaVersion: record.schema_version, bytes, path: lockFile };
}

// One participating record has exactly one shape. A record that carries the
// version but not the bound release, protocol, identity and generation evidence
// is refused instead of being read as an ordinary secure record.
function assertParticipatingRecord(participation) {
  if (participation === null || typeof participation !== 'object' || Array.isArray(participation)) {
    throw conflictRecord('the broker participation record is malformed');
  }
  if (!sameKeys(participation, PARTICIPATION_KEYS)) {
    throw conflictRecord('the broker participation record is not supported');
  }
  if (
    typeof participation.release !== 'string' ||
    !PARTICIPATING_RELEASE_PATTERN.test(participation.release)
  ) {
    throw conflictRecord('the broker participating release is malformed');
  }
  if (participation.lifetime_protocol !== PARTICIPATING_LIFETIME_PROTOCOL) {
    throw conflictRecord('the broker lifetime protocol is not supported');
  }
  if (
    typeof participation.generation !== 'string' ||
    !LIFETIME_LOCK_GENERATION_PATTERN.test(participation.generation)
  ) {
    throw conflictRecord('the broker lifetime generation is malformed');
  }
  assertRecordedIdentity(participation.state_identity, 'state directory');
  assertRecordedIdentity(participation.lock_identity, 'stable lock');
}

function assertRecordedIdentity(identity, label) {
  if (identity === null || typeof identity !== 'object' || Array.isArray(identity)) {
    throw conflictRecord(`the broker participation ${label} identity is missing`);
  }
  if (!sameKeys(identity, ['fileId', 'volumeSerial'])) {
    throw conflictRecord(`the broker participation ${label} identity is not supported`);
  }
  if (
    typeof identity.volumeSerial !== 'string' ||
    !VOLUME_SERIAL_PATTERN.test(identity.volumeSerial) ||
    typeof identity.fileId !== 'string' ||
    !FILE_ID_PATTERN.test(identity.fileId)
  ) {
    throw conflictRecord(`the broker participation ${label} identity is malformed`);
  }
}

function identityMismatch(actual, expected) {
  if (expected === undefined) return false;
  if (expected === null || typeof expected !== 'object') return true;
  return actual.volumeSerial !== expected.volumeSerial || actual.fileId !== expected.fileId;
}

// Reads the record a participating broker published for this exact enrolled
// state. Absence is reported so a caller can distinguish a clean stop, but it is
// never participation proof: a legacy record, an earlier-release record, and
// malformed, changed or mismatched evidence all refuse as ownership authority.
export async function readParticipatingOwnership(lockFile, { expected } = {}) {
  const record = await readSecureOwnership(lockFile);
  if (record.absent === true) return record;
  if (record.schemaVersion === LEGACY_RECORD_SCHEMA) {
    throw blockedPrerequisite(
      'the broker ownership record is a legacy record; its broker must be stopped through its own operator interface (BROKER_INSTANCE_CONFLICT)',
      'BROKER_INSTANCE_CONFLICT',
    );
  }
  if (record.schemaVersion === SECURE_RECORD_SCHEMA) {
    throw blockedPrerequisite(
      'the broker ownership record was published by an earlier release without participating enrollment; it is not adopted for this state (BROKER_INSTANCE_CONFLICT)',
      'BROKER_INSTANCE_CONFLICT',
    );
  }
  const participation = record.participation;
  if (participation.release !== PARTICIPATING_RELEASE) {
    throw blockedPrerequisite(
      'the broker participation record belongs to another release; mixed-version or downgraded state is refused (BROKER_INSTANCE_CONFLICT)',
      'BROKER_INSTANCE_CONFLICT',
    );
  }
  if (
    (expected?.generation !== undefined && expected.generation !== participation.generation) ||
    identityMismatch(participation.state_identity, expected?.state_identity) ||
    identityMismatch(participation.lock_identity, expected?.lock_identity)
  ) {
    throw blockedPrerequisite(
      'the broker participation record does not match the verified enrolled state; ownership is left untouched (BROKER_INSTANCE_CONFLICT)',
      'BROKER_INSTANCE_CONFLICT',
    );
  }
  if (expected?.bytes !== undefined && !Buffer.from(expected.bytes).equals(record.bytes)) {
    throw blockedPrerequisite(
      'the broker ownership record changed during admission; ownership is left untouched (BROKER_INSTANCE_CONFLICT)',
      'BROKER_INSTANCE_CONFLICT',
    );
  }
  return record;
}
