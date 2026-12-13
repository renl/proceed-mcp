// Fixed MCP mapping for startup/availability failures (design section 5).
//
// The tool-error vocabulary is closed: each local startup classification becomes
// one existing tool code plus an actionable command template. Raw exception,
// child, TLS or path text is never forwarded, so a redacted failure still tells
// the operator the safe next step. Any unknown classification stays a generic
// unavailable prerequisite.
import { TELEGRAM_TOKEN_ENV } from '../config/portable-config.js';

const FAILURES = new Map([
  [
    'BROKER_INSTANCE_CONFLICT',
    {
      code: 'BROKER_UNAVAILABLE',
      message:
        'the configured local broker is not a matching secure instance; if a legacy broker is running, stop it through its own Ctrl+C or operator interface, then run "proceed-mcp start" with the configured private credential route. Otherwise leave the state and ownership record untouched (BROKER_INSTANCE_CONFLICT)',
    },
  ],
  [
    'BROKER_UNAVAILABLE',
    {
      code: 'BROKER_UNAVAILABLE',
      message:
        'no matching secure broker is available for this state directory; run "proceed-mcp start" in a foreground terminal, then retry. If a broker is already starting or stopping, wait for it to report readiness (BROKER_UNAVAILABLE)',
    },
  ],
  [
    'PROTECTION_UNVERIFIED',
    {
      code: 'STORAGE_FAILURE',
      message:
        'broker storage checks failed. Preserve the state directory and investigate OS access, file type, path identity and storage separation before a new attempt. POSIX state/key ownership and permission requirements still apply.',
    },
  ],
  [
    'STORAGE_FAILURE',
    {
      code: 'STORAGE_FAILURE',
      message:
        'broker storage or journal state failed. Preserve the state directory and investigate storage before a new attempt. POSIX state/key ownership and permission requirements still apply.',
    },
  ],
  [
    'STATE_NOT_OWNED',
    {
      code: 'BROKER_UNAVAILABLE',
      message:
        'broker state ownership is uncertain; preserve the state directory and investigate ownership before a new attempt',
    },
  ],
  [
    'STATE_ENROLLMENT_REFUSED',
    {
      code: 'BROKER_UNAVAILABLE',
      message:
        'the state directory carries ownership enrollment evidence that this build cannot verify or admit; leave the state and its records untouched and do not start a second poller for that state',
    },
  ],
  [
    'BROKER_STARTUP_TIMEOUT',
    {
      code: 'BROKER_UNAVAILABLE',
      message:
        'the broker did not become ready within the startup deadline; inspect "proceed-mcp status" before a new attempt',
    },
  ],
]);

const FALLBACK = {
  code: 'BROKER_UNAVAILABLE',
  message:
    'the local broker could not be provided automatically; inspect "proceed-mcp status" and the setup instructions',
};

// One shared repair wording for both entry points. It is fixed text: it names no
// token value, local path, child message or exception detail. Only the caller's
// own selection is an input. An explicit file never suggests environment mode,
// because that operator already chose a file and a silent source switch is not
// allowed. A default-file selection may name the private environment alternative
// for a later launch, which is an operator choice rather than fallback. The
// flag-free foreground start selects its explicit file through its launch setting,
// so its next-start wording names that setting rather than an argument it rejects.
export function credentialRepairGuidance({ explicitFile = false, forStart = false } = {}) {
  const provision =
    explicitFile === true
      ? 'If the selected file is missing, provision it at that same destination with --telegram-token-file.'
      : 'If the selected file is missing, provision it at the default destination.';
  const environment =
    explicitFile === true
      ? ''
      : ' As an alternative, supply PROCEED_TELEGRAM_BOT_TOKEN privately through the trusted environment on the next launch.';
  const selection =
    forStart === true
      ? 'select that same path explicitly with PROCEED_TELEGRAM_TOKEN_FILE for the next "proceed-mcp start"'
      : 'select that same path explicitly with --telegram-token-file on the next MCP launch or pair attempt';
  return (
    'the selected automatic-startup Telegram token file is missing or unusable ' +
    '(TELEGRAM_CREDENTIAL_UNAVAILABLE). Run "proceed-mcp telegram provision" separately in a ' +
    'trusted, unrecorded terminal for the normal private prompt, or use --token-stdin only for ' +
    'trusted nonterminal input. Provisioning only creates new files. ' +
    provision +
    ' If it exists, including an empty or malformed file, leave it untouched, provision a new ' +
    'safe path with --telegram-token-file, and ' +
    selection +
    ', even when it is the default ' +
    `destination.${environment}`
  );
}

// Private provenance for the parent's own environment input. The parent rejects a
// selected environment value before any child exists, so no report can classify
// this attempt. The marker is internal only: the public classification stays
// TELEGRAM_CREDENTIAL_UNAVAILABLE exactly as before.
export const ENVIRONMENT_CREDENTIAL_PROVENANCE = 'environment-input';

// The environment value was supplied but is unusable, so the selected file is not
// the failure and file repair would be false guidance. This fixed wording names no
// supplied value and no path, and offers only the operator's own next-launch
// choices.
export function environmentCredentialGuidance() {
  return `the ${TELEGRAM_TOKEN_ENV} value is not a usable Telegram token; supply 1-4096 private non-whitespace ASCII bytes in ${TELEGRAM_TOKEN_ENV} for the next launch, or select the provisioned token file (TELEGRAM_CREDENTIAL_UNAVAILABLE)`;
}

// A selected-file credential failure carries the conditional repair guidance. The
// explicit-file selection travels on the local error from the adapter gate, so the
// same fixed mapping serves the MCP tool result and the pair command without
// inspecting the file or the child's text. An accepted child report is the only
// source of file repair wording, so the parent's environment provenance keeps its
// own fixed message.
export function startupToolFailure(error, { explicitFile = error?.explicitFile === true } = {}) {
  if (error?.code === 'TELEGRAM_CREDENTIAL_UNAVAILABLE') {
    if (error?.credentialProvenance === ENVIRONMENT_CREDENTIAL_PROVENANCE) {
      return { code: 'BROKER_UNAVAILABLE', message: environmentCredentialGuidance() };
    }
    return { code: 'BROKER_UNAVAILABLE', message: credentialRepairGuidance({ explicitFile }) };
  }
  return FAILURES.get(error?.code) ?? FALLBACK;
}
