// Fresh-state creation provenance and first-enrollment verification (design
// "Fresh creation and guarded enrollment only"). `init` writes this record once,
// for state this participating release creates, bound to the exact trusted state
// directory.
//
// It records only a random non-secret creation identifier. It does not prove
// enrollment, participation or ownership, and it must never admit state created
// by an earlier release or adopted from another installation. The first guarded
// broker start verifies this provenance and establishes enrollment, including the
// dedicated stable lock object and its persisted generation, before journal
// access or polling. Later starts verify that persisted evidence and never enroll
// again. Existing, adopted, cleanly stopped and record-absent state never enrolls.
import { randomBytes } from 'node:crypto';
import { lstat, open } from 'node:fs/promises';
import { resolve } from 'node:path';
import { invalidArgument, storageFailure } from '../errors.js';
import { writeFileAtomically } from './files.js';
import { LIFETIME_LOCK_GENERATION_PATTERN, openLifetimeLock } from './lifetime-lock.js';
import { readStorageFile } from './protection.js';

export const CREATION_PROVENANCE_SCHEMA_VERSION = 1;
export const CREATION_ID_PATTERN = /^[a-f0-9]{32}$/;
const VOLUME_SERIAL_PATTERN = /^[0-9a-f]{16}$/;
const FILE_ID_PATTERN = /^[a-f0-9]{32}$/;

export function createCreationProvenance(stateDir) {
  return {
    schema_version: CREATION_PROVENANCE_SCHEMA_VERSION,
    state_dir: resolve(stateDir),
    creation_id: randomBytes(16).toString('hex'),
  };
}

export function formatCreationProvenance(record) {
  return `${JSON.stringify(record, null, 2)}\n`;
}

// The maintained atomic writer flushes a complete sibling and then renames it, so
// a reader never observes a partial record. The returned identity lets a failed
// `init` remove only the exact object this attempt created.
export async function writeCreationProvenance(paths) {
  const record = createCreationProvenance(paths.stateDir);
  const created = await writeFileAtomically(paths.enrollmentFile, formatCreationProvenance(record));
  return { file: paths.enrollmentFile, created, record };
}

function invalidEnrollment(message, cause) {
  return storageFailure(message, 'PROTECTION_UNVERIFIED', cause);
}

function parseIdentity(value, label) {
  if (value === null || typeof value !== 'object') {
    throw invalidEnrollment(`the enrollment evidence ${label} identity is missing`);
  }
  if (
    typeof value.volumeSerial !== 'string' ||
    !VOLUME_SERIAL_PATTERN.test(value.volumeSerial)
  ) {
    throw invalidEnrollment(`the enrollment evidence ${label} volume identity is invalid`);
  }
  if (typeof value.fileId !== 'string' || !FILE_ID_PATTERN.test(value.fileId)) {
    throw invalidEnrollment(`the enrollment evidence ${label} object identity is invalid`);
  }
  return Object.freeze({ volumeSerial: value.volumeSerial, fileId: value.fileId });
}

// One written record has exactly one meaning. A provenance-only record is
// fresh-created state that has not enrolled yet. A record with lifetime facts is
// enrolled state that must verify the stable lock again. A malformed, unknown,
// mismatched or downgraded record is refused rather than reinterpreted.
function parseEnrollmentEvidence(raw, stateDir) {
  let record;
  try {
    record = JSON.parse(raw);
  } catch (cause) {
    throw invalidEnrollment(
      'the enrollment evidence is not valid JSON; enrolled startup is refused',
      cause,
    );
  }
  if (record === null || typeof record !== 'object' || Array.isArray(record)) {
    throw invalidEnrollment('the enrollment evidence is not a record; enrolled startup is refused');
  }
  if (record.schema_version !== CREATION_PROVENANCE_SCHEMA_VERSION) {
    throw invalidEnrollment(
      'the enrollment evidence version is not supported by this release; enrolled startup is refused',
    );
  }
  if (record.state_dir !== resolve(stateDir)) {
    throw invalidEnrollment(
      'the enrollment evidence is bound to a different state directory; enrolled startup is refused',
    );
  }
  if (typeof record.creation_id !== 'string' || !CREATION_ID_PATTERN.test(record.creation_id)) {
    throw invalidEnrollment(
      'the enrollment evidence has no valid creation identifier; enrolled startup is refused',
    );
  }
  if (record.lifetime === undefined) return { status: 'fresh', record };
  const lifetime = record.lifetime;
  if (lifetime === null || typeof lifetime !== 'object' || Array.isArray(lifetime)) {
    throw invalidEnrollment('the enrollment evidence lifetime record is malformed');
  }
  if (
    typeof lifetime.generation !== 'string' ||
    !LIFETIME_LOCK_GENERATION_PATTERN.test(lifetime.generation)
  ) {
    throw invalidEnrollment(
      'the enrollment evidence has no valid persisted lifetime generation; enrolled startup is refused',
    );
  }
  return {
    status: 'enrolled',
    record,
    generation: lifetime.generation,
    directoryIdentity: parseIdentity(lifetime.directory_identity, 'state directory'),
    lockIdentity: parseIdentity(lifetime.lock_identity, 'stable lock'),
  };
}

async function stableLockExists(lockFile) {
  try {
    await lstat(lockFile);
    return true;
  } catch (cause) {
    if (cause?.code === 'ENOENT') return false;
    throw storageFailure(
      'the stable lifetime lock could not be inspected; enrolled startup is refused',
      'STORAGE_FAILURE',
      cause,
    );
  }
}

// The stable lock object is created only by the first verified enrollment of
// fresh state. It is never removed by normal stop, failure or recovery, so a
// missing or interrupted lock stays a fail-closed condition. A concurrent or
// interrupted first enrollment that already created the object is refused here
// instead of overwriting it.
async function createStableLock(lockFile, generation) {
  let handle;
  try {
    handle = await open(lockFile, 'wx', 0o600);
  } catch (cause) {
    if (cause?.code === 'EEXIST') {
      throw invalidEnrollment(
        'the stable lifetime lock exists without completed enrollment evidence; interrupted first enrollment is refused',
      );
    }
    throw storageFailure(
      'the stable lifetime lock could not be created; enrolled startup is refused',
      'STORAGE_FAILURE',
      cause,
    );
  }
  try {
    await handle.writeFile(`${generation}\n`, 'utf8');
    await handle.sync();
  } catch (cause) {
    // The created object is left in place: unlinking it could downgrade the state
    // to unguarded access on the next attempt.
    throw storageFailure(
      'the stable lifetime lock could not be flushed; enrolled startup is refused',
      'STORAGE_FAILURE',
      cause,
    );
  } finally {
    await handle.close().catch(() => {});
  }
}

// Verify (or, for the first start of fresh state, establish) enrollment before
// ownership publication, journal access or polling. Returns null when this state
// is not enrolled by the participating release and ordinary startup is unchanged.
// `loadAdapter` is called only after valid enrollment evidence is present, so a
// legacy state never loads the native package. It must return an adapter, or null
// on a platform outside the supported lifetime-lock boundary.
export async function admitBrokerEnrollment({ paths, loadAdapter } = {}) {
  if (typeof loadAdapter !== 'function') {
    throw invalidArgument(
      'an enrollment adapter loader is required to verify enrollment',
      'INVALID_ENROLLMENT_LOADER',
    );
  }
  const stateDir = resolve(paths.stateDir);
  const raw = await readStorageFile(paths.enrollmentFile, {
    description: 'the enrollment evidence',
  });

  if (raw === null) {
    // No creation provenance. A stable lock without that provenance cannot be
    // explained as fresh creation, so it is refused rather than downgraded.
    if (await stableLockExists(paths.lifetimeLockFile)) {
      throw invalidEnrollment(
        'the stable lifetime lock exists without creation provenance; this state is not admitted for enrollment',
      );
    }
    return null;
  }

  const evidence = parseEnrollmentEvidence(raw.toString('utf8'), stateDir);
  const adapter = loadAdapter();

  if (evidence.status === 'fresh') {
    if (adapter === null) {
      // Outside the supported lifetime-lock boundary a fresh record stays
      // ordinary only while no stable lock contradicts it.
      if (await stableLockExists(paths.lifetimeLockFile)) {
        throw invalidEnrollment(
          'the stable lifetime lock exists without completed enrollment evidence; interrupted first enrollment is refused',
        );
      }
      return null;
    }
    const generation = randomBytes(16).toString('hex');
    await createStableLock(paths.lifetimeLockFile, generation);
    const session = await openLifetimeLock({
      adapter,
      stateDir,
      lockFile: paths.lifetimeLockFile,
      expected: { generation },
    });
    const record = {
      ...evidence.record,
      lifetime: {
        generation: session.generation,
        directory_identity: session.identity.directory,
        lock_identity: session.identity.lock,
      },
    };
    try {
      await writeFileAtomically(paths.enrollmentFile, formatCreationProvenance(record));
    } catch (error) {
      try {
        session.close();
      } catch {
        // Preserve the publication refusal; the lock object stays in place.
      }
      throw error;
    }
    return { session, evidence: record, firstEnrollment: true };
  }

  if (adapter === null) {
    throw invalidEnrollment(
      'enrolled state requires the admitted lifetime-lock package on this platform; startup is refused',
    );
  }
  const session = await openLifetimeLock({
    adapter,
    stateDir,
    lockFile: paths.lifetimeLockFile,
    expected: {
      directory: evidence.directoryIdentity,
      lock: evidence.lockIdentity,
      generation: evidence.generation,
    },
  });
  return { session, evidence: evidence.record, firstEnrollment: false };
}
