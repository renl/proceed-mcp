// Fresh-state creation provenance (design "Fresh creation and guarded
// enrollment only"). `init` writes this record once, for state this
// participating release creates, bound to the exact trusted state directory.
//
// It records only a random non-secret creation identifier. It does not prove
// enrollment, participation or ownership, and it must never admit state created
// by an earlier release or adopted from another installation. A later guarded
// broker start verifies this provenance before journal access or polling; this
// checkpoint only establishes it during fresh initialization.
import { randomBytes } from 'node:crypto';
import { resolve } from 'node:path';
import { writeFileAtomically } from './files.js';

export const CREATION_PROVENANCE_SCHEMA_VERSION = 1;
export const CREATION_ID_PATTERN = /^[a-f0-9]{32}$/;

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
