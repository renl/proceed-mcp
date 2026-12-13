// Exclusive state-directory ownership (design sections 2-4). The record is
// created atomically before the journal is opened, and startup never reads,
// replaces, repairs or deletes an existing record: a live, stale, malformed or
// uncertain record all block startup identically. There is no force flag,
// recovery path or PID-based takeover; disposal of a fully run-owned test
// namespace is not operator recovery authority.
//
// Secure local mode publishes a per-instance random channel key only inside this
// exclusively created record. The schema-1 record stays exactly as it was for
// legacy foreground serving, which gains no key publication.
import { randomBytes } from 'node:crypto';
import { constants } from 'node:fs';
import { lstat, open, unlink } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { blockedPrerequisite, storageFailure } from '../errors.js';
import { utcTimestamp } from '../util/values.js';
import { assertProtectedAncestors, removeExactCreated } from './path-trust.js';
import { readStorageFile, verifyStorageIdentity, verifyStorageObject } from './protection.js';

const POSIX_FILE_MODE = 0o600;
const CHANNEL_PROTOCOL = 'tls-psk-v1';
const CHANNEL_KEY_PATTERN = /^[a-f0-9]{64}$/;
const INSTANCE_PATTERN = /^[a-f0-9]{32}$/;
const MAX_RECORD_BYTES = 4096;

function formatOwnershipRecord({ pid, port, startedAt, instance, channel }) {
  const record = {
    schema_version: channel === undefined ? 1 : 2,
    pid,
    port,
    started_at: startedAt,
    instance,
  };
  if (channel !== undefined) {
    record.channel = { protocol: channel.protocol, psk: channel.psk };
  }
  return `${JSON.stringify(record)}\n`;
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

// WT-12 CORE implements no ownership enrollment. A retained enrollment or lifetime
// record, or an observation that cannot prove its absence, is refusal evidence: it
// is observed by name only, never opened, and never removed, replaced, repaired or
// adopted. This applies to every retained admission path, including legacy serving.
const ENROLLMENT_EVIDENCE = ['enrollment.json', 'lifetime.lock'];

// Shared by startup admission and ordinary state-changing setup (`init` is
// empty-state only; owner and origin mutation reuse this exact guard), so a
// missing ownership record never bypasses retained or unobservable enrollment
// evidence before a credential or configuration write.
export async function assertNoEnrollmentEvidence(lockFile) {
  const directory = dirname(lockFile);
  for (const name of ENROLLMENT_EVIDENCE) {
    try {
      await lstat(join(directory, name));
    } catch (cause) {
      if (cause?.code === 'ENOENT') continue;
      throw blockedPrerequisite(
        `the state directory may carry ownership enrollment evidence (${name}) that cannot be observed; ordinary startup does not admit, remove, replace or repair it`,
        'STATE_ENROLLMENT_REFUSED',
      );
    }
    throw blockedPrerequisite(
      `the state directory carries ownership enrollment evidence (${name}); this build has no enrolled admission, so ordinary startup refuses and the state must be left untouched`,
      'STATE_ENROLLMENT_REFUSED',
    );
  }
}

// Read-only admission observation shared by ordinary start and attach-only clients.
// It sends no credential, creates nothing and grants nothing. Retained enrollment
// evidence and an existing or uncertain record are classified before any record is
// reused, and a later exclusive acquisition still races on the same record.
export async function inspectReadOnlyAdmission(lockFile) {
  await assertNoEnrollmentEvidence(lockFile);
  return readSecureOwnership(lockFile);
}

// Ordinary start keeps its named entry point over the same read-only observation.
export async function inspectOrdinaryStartAdmission(lockFile) {
  return inspectReadOnlyAdmission(lockFile);
}

// Creates the ownership record with an exclusive create, so concurrent starts
// against the same directory cannot both acquire it even when they are
// configured with different ports. The record is flushed before the caller
// opens the journal.
export async function acquireStateOwnership({ lockFile, port, channel }) {
  const problem = channelProblem(channel);
  if (problem !== null) throw storageFailure(problem, 'PROTECTION_UNVERIFIED');
  await assertNoEnrollmentEvidence(lockFile);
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
    async release() {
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
    },
  };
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
  if (record?.schema_version === 1) {
    return { schemaVersion: 1, bytes, path: lockFile };
  }
  if (record?.schema_version !== 2) {
    throw conflictRecord('the broker ownership record declares an unsupported schema');
  }
  const keys = Object.keys(record).sort();
  if (
    keys.length !== 6 ||
    keys[0] !== 'channel' ||
    keys[1] !== 'instance' ||
    keys[2] !== 'pid' ||
    keys[3] !== 'port' ||
    keys[4] !== 'schema_version' ||
    keys[5] !== 'started_at'
  ) {
    throw conflictRecord('the broker ownership record does not have the supported shape');
  }
  const channelKeys = Object.keys(record.channel ?? {}).sort();
  if (channelKeys.length !== 2 || channelKeys[0] !== 'protocol' || channelKeys[1] !== 'psk') {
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
  return { ...record, schemaVersion: 2, bytes, path: lockFile };
}
