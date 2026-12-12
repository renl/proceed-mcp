// Injectable lifetime-lock binding for the dedicated stable lock object.
//
// The native adapter owns the OS handle. This module validates the request and
// the adapter result, maps refusals onto the existing secret-free CLI error
// families, and exposes one close operation. The adapter open may be
// asynchronous; its close is synchronous and either returns after the handle is
// closed or throws. This module never creates, replaces, unlinks or renames the
// stable lock object. A successful open proves that no competing participant
// holds exclusion on that exact object; it does not prove prior participation or
// exclude a process that ignores the lock.
import { dirname, resolve } from 'node:path';
import { blockedPrerequisite, invalidArgument, storageFailure } from '../errors.js';

export const LIFETIME_LOCK_GENERATION_PATTERN = /^[A-Za-z0-9._-]{1,128}$/;
const VOLUME_SERIAL_PATTERN = /^[0-9a-f]{16}$/;
const FILE_ID_PATTERN = /^[0-9a-f]{32}$/;

function invalidIdentity(message) {
  return invalidArgument(message, 'INVALID_LIFETIME_LOCK_IDENTITY');
}

function invalidGeneration(message) {
  return invalidArgument(message, 'INVALID_LIFETIME_LOCK_GENERATION');
}

function identityProblem(identity) {
  if (identity === null || typeof identity !== 'object') return 'must be an object';
  if (
    typeof identity.volumeSerial !== 'string' ||
    !VOLUME_SERIAL_PATTERN.test(identity.volumeSerial)
  ) {
    return 'volumeSerial must be 16 lowercase hexadecimal characters';
  }
  if (typeof identity.fileId !== 'string' || !FILE_ID_PATTERN.test(identity.fileId)) {
    return 'fileId must be 32 lowercase hexadecimal characters';
  }
  return null;
}

function normalizedIdentity(identity, label, fail) {
  const problem = identityProblem(identity);
  if (problem !== null) throw fail(`the ${label} identity ${problem}`);
  return Object.freeze({ volumeSerial: identity.volumeSerial, fileId: identity.fileId });
}

function sameIdentity(left, right) {
  return left.volumeSerial === right.volumeSerial && left.fileId === right.fileId;
}

function expectedOptions(expected) {
  if (expected === undefined || expected === null) return undefined;
  if (typeof expected !== 'object') {
    throw invalidArgument(
      'the expected lifetime lock identity must be an object',
      'INVALID_LIFETIME_LOCK_IDENTITY',
    );
  }
  const normalized = {};
  if (expected.directory !== undefined) {
    normalized.directory = normalizedIdentity(
      expected.directory,
      'expected state directory',
      invalidIdentity,
    );
  }
  if (expected.lock !== undefined) {
    normalized.lock = normalizedIdentity(expected.lock, 'expected stable lock', invalidIdentity);
  }
  if (expected.generation !== undefined) {
    if (
      typeof expected.generation !== 'string' ||
      !LIFETIME_LOCK_GENERATION_PATTERN.test(expected.generation)
    ) {
      throw invalidGeneration(
        'the expected lifetime lock generation must be 1-128 non-secret identifier characters',
      );
    }
    normalized.generation = expected.generation;
  }
  return Object.freeze(normalized);
}

function adapterFailure(cause) {
  if (cause?.name === 'CliError') return cause;
  switch (cause?.code) {
    case 'LIFETIME_LOCK_CONTENDED':
      return blockedPrerequisite(
        'another broker holds the stable lifetime lock for this state; Proceed does not take over, replace, or delete it (BROKER_INSTANCE_CONFLICT)',
        'BROKER_INSTANCE_CONFLICT',
      );
    case 'LIFETIME_LOCK_MISSING':
      return blockedPrerequisite(
        'the stable lifetime lock is missing for this enrolled state; Proceed never creates or replaces it during recovery (STATE_NOT_OWNED)',
        'STATE_NOT_OWNED',
      );
    case 'LIFETIME_LOCK_REPARSE':
      return storageFailure(
        'the stable lifetime lock or its trusted state directory is redirected; this state is not admitted',
        'PROTECTION_UNVERIFIED',
      );
    case 'LIFETIME_LOCK_IDENTITY_MISMATCH':
    case 'LIFETIME_LOCK_GENERATION_MISMATCH':
      return storageFailure(
        'the stable lifetime lock does not match the persisted state identity',
        'PROTECTION_UNVERIFIED',
      );
    case 'LIFETIME_LOCK_GENERATION_INVALID':
      return storageFailure(
        'the stable lifetime lock does not carry a valid persisted generation',
        'PROTECTION_UNVERIFIED',
      );
    case 'LIFETIME_LOCK_UNSUPPORTED':
      return blockedPrerequisite(
        'the stable lifetime lock is not supported on this platform or runtime; enrolled startup is refused (LIFETIME_LOCK_UNAVAILABLE)',
        'LIFETIME_LOCK_UNAVAILABLE',
      );
    case 'LIFETIME_LOCK_ALREADY_HELD':
      return storageFailure(
        'this process already holds the stable lifetime lock; it is never duplicated',
        'PROTECTION_UNVERIFIED',
      );
    default:
      return storageFailure(
        'the stable lifetime lock could not be opened; ownership remains unchanged',
        'STORAGE_FAILURE',
        cause,
      );
  }
}

function releaseQuietly(adapter, handle) {
  try {
    adapter.close(handle);
  } catch {
    // The open failed validation. Preserve that original refusal; the handle
    // remains rooted by the adapter if it could not be closed.
  }
}

function buildSession({ adapter, stateDir, lockFile, opened, expected }) {
  if (opened === null || typeof opened !== 'object') {
    throw storageFailure('the lifetime lock adapter returned no handle', 'PROTECTION_UNVERIFIED');
  }
  if (opened.handle === undefined || opened.handle === null) {
    throw storageFailure('the lifetime lock adapter returned no handle', 'PROTECTION_UNVERIFIED');
  }
  const directory = normalizedIdentity(
    opened.identity?.directory,
    'state directory',
    (message) => storageFailure(message, 'PROTECTION_UNVERIFIED'),
  );
  const lock = normalizedIdentity(opened.identity?.lock, 'stable lock', (message) =>
    storageFailure(message, 'PROTECTION_UNVERIFIED'),
  );
  if (
    typeof opened.generation !== 'string' ||
    !LIFETIME_LOCK_GENERATION_PATTERN.test(opened.generation)
  ) {
    throw storageFailure(
      'the stable lifetime lock does not carry a valid persisted generation',
      'PROTECTION_UNVERIFIED',
    );
  }
  if (expected?.directory !== undefined && !sameIdentity(expected.directory, directory)) {
    throw storageFailure(
      'the stable lifetime lock state directory does not match the verified identity',
      'PROTECTION_UNVERIFIED',
    );
  }
  if (expected?.lock !== undefined && !sameIdentity(expected.lock, lock)) {
    throw storageFailure(
      'the stable lifetime lock object does not match the verified identity',
      'PROTECTION_UNVERIFIED',
    );
  }
  if (expected?.generation !== undefined && expected.generation !== opened.generation) {
    throw storageFailure(
      'the stable lifetime lock generation does not match the persisted generation',
      'PROTECTION_UNVERIFIED',
    );
  }

  const handle = opened.handle;
  const generation = opened.generation;
  let closed = false;
  return Object.freeze({
    stateDir,
    lockFile,
    identity: Object.freeze({ directory, lock }),
    generation,
    get closed() {
      return closed;
    },
    close() {
      if (closed) return false;
      try {
        adapter.close(handle);
      } catch (cause) {
        throw storageFailure(
          'the stable lifetime lock handle could not be closed; the lock object is left in place and exclusion may remain held',
          'STORAGE_FAILURE',
          cause,
        );
      }
      closed = true;
      return true;
    },
  });
}

// A retained-record replacement is admitted only while the exact verified
// lifetime exclusion is still held for the same state. A closed session, a
// missing identity, or a value that no longer matches the persisted enrollment
// evidence refuses before the caller stages or commits any successor.
export function requireHeldExclusion(session, expected = {}) {
  if (
    session === null ||
    typeof session !== 'object' ||
    session.closed !== false ||
    session.identity === null ||
    typeof session.identity !== 'object'
  ) {
    throw storageFailure(
      'the stable lifetime lock is not held; ownership replacement is refused',
      'PROTECTION_UNVERIFIED',
    );
  }
  const directory = session.identity.directory;
  const lock = session.identity.lock;
  if (
    directory === null ||
    typeof directory !== 'object' ||
    lock === null ||
    typeof lock !== 'object'
  ) {
    throw storageFailure(
      'the held stable lifetime lock has no verified identity; ownership replacement is refused',
      'PROTECTION_UNVERIFIED',
    );
  }
  if (
    (expected.state_identity !== undefined && !sameIdentity(directory, expected.state_identity)) ||
    (expected.lock_identity !== undefined && !sameIdentity(lock, expected.lock_identity)) ||
    (expected.generation !== undefined && expected.generation !== session.generation)
  ) {
    throw storageFailure(
      'the held stable lifetime lock does not match the verified retained ownership; replacement is refused',
      'PROTECTION_UNVERIFIED',
    );
  }
  return true;
}

// Open the existing stable lock object through the injected adapter. The caller
// supplies the trusted state directory, the dedicated lock path and, when it has
// prior evidence, the expected directory, lock and generation values. A refused
// open never falls back to a second path or a newly created lock.
export async function openLifetimeLock({ adapter, stateDir, lockFile, expected } = {}) {
  if (
    adapter === null ||
    typeof adapter !== 'object' ||
    typeof adapter.open !== 'function' ||
    typeof adapter.close !== 'function'
  ) {
    throw invalidArgument(
      'a lifetime lock adapter with open and close operations is required',
      'INVALID_LIFETIME_LOCK_ADAPTER',
    );
  }
  if (typeof stateDir !== 'string' || stateDir.trim() === '') {
    throw invalidArgument('the trusted state directory must be a non-empty path');
  }
  if (typeof lockFile !== 'string' || lockFile.trim() === '') {
    throw invalidArgument('the stable lifetime lock path must be a non-empty path');
  }
  const resolvedDir = resolve(stateDir);
  const resolvedLock = resolve(lockFile);
  if (dirname(resolvedLock) !== resolvedDir) {
    throw invalidArgument(
      'the stable lifetime lock must be a direct child of the trusted state directory',
      'INVALID_LIFETIME_LOCK_PATH',
    );
  }

  const normalizedExpected = expectedOptions(expected);
  const request =
    normalizedExpected === undefined
      ? { stateDir: resolvedDir, lockFile: resolvedLock }
      : { stateDir: resolvedDir, lockFile: resolvedLock, expected: normalizedExpected };

  let opened;
  try {
    opened = await adapter.open(request);
  } catch (cause) {
    throw adapterFailure(cause);
  }

  try {
    return buildSession({
      adapter,
      stateDir: resolvedDir,
      lockFile: resolvedLock,
      opened,
      expected: normalizedExpected,
    });
  } catch (error) {
    if (opened !== null && typeof opened === 'object' && opened.handle != null) {
      releaseQuietly(adapter, opened.handle);
    }
    throw error;
  }
}
