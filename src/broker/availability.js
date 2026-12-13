// One bounded automatic-availability attempt (design sections 3-5).
//
// Discovery inspects the protected ownership record without sending any
// credential, probes occupancy with a credential-free TCP connection only, and
// launches at most one broker candidate for this invocation when both the record
// is definitely absent and the port definitely refuses connections. Readiness is
// only adopted after the authenticated secure channel and a matching lifecycle
// envelope; an open port, a record or a successful spawn never stands in for that.
import { spawn } from 'node:child_process';
import { connect } from 'node:net';
import { setTimeout as delay } from 'node:timers/promises';
import { blockedPrerequisite, storageFailure } from '../errors.js';
import { SecureChannelError, secureExchange } from '../http/local-client.js';
import { inspectReadOnlyAdmission, readSecureOwnership } from '../state/ownership.js';
import { TELEGRAM_TOKEN_ENV } from '../config/portable-config.js';
import { lifecycleEnvelopeProblem } from './lifecycle-envelope.js';

export const STARTUP_BUDGET_MS = 150_000;
export const PROBE_TIMEOUT_MS = 1_000;
export const PROBE_SPACING_MS = 100;
// Private child propagation only: the absolute instant (epoch milliseconds) when
// the caller's original startup budget expires. Both processes read the same
// system clock, so a delayed child entry is charged to the same attempt instead
// of starting a fresh budget. Nonsecret and never a public CLI input.
export const STARTUP_DEADLINE_ENV = 'PROCEED_STARTUP_DEADLINE_AT';
// Private child report only: the exact string an automatic file-mode child sends
// once after the selected-file load reports the credential classification. It
// carries no handle, path or value, and nothing else is ever accepted on it.
export const STARTUP_CREDENTIAL_REPORT = 'TELEGRAM_CREDENTIAL_UNAVAILABLE';

export function startupConflict(message) {
  return blockedPrerequisite(`${message} (BROKER_INSTANCE_CONFLICT)`, 'BROKER_INSTANCE_CONFLICT');
}

export function startupTimeout() {
  return blockedPrerequisite(
    'the broker did not become ready within the startup deadline; inspect safe status before a new attempt (BROKER_STARTUP_TIMEOUT)',
    'BROKER_STARTUP_TIMEOUT',
  );
}

export function upgradeGuidance(message) {
  return blockedPrerequisite(
    `${message}; stop that broker through its own Ctrl+C or operator interface, then run "proceed-mcp start" with the configured private credential route (BROKER_INSTANCE_CONFLICT)`,
    'BROKER_INSTANCE_CONFLICT',
  );
}

// A definite safe-stop absence is actionable, not a reason for a client to wait or
// launch: the operator owns broker startup. The fixed wording names no path, value
// or peer text.
export function brokerStoppedGuidance() {
  return blockedPrerequisite(
    'no matching secure broker is running for this state directory; run "proceed-mcp start" in a foreground terminal, then retry (BROKER_UNAVAILABLE)',
    'BROKER_UNAVAILABLE',
  );
}

// The selected-file failure observed by this attempt's own child. It is a fixed
// classification with no path, value or child text; the callers supply the
// operator repair wording for their own entry point.
export function credentialStartupFailure() {
  return blockedPrerequisite(
    'the selected automatic-startup Telegram credential is missing or unusable (TELEGRAM_CREDENTIAL_UNAVAILABLE)',
    'TELEGRAM_CREDENTIAL_UNAVAILABLE',
  );
}

// Credential-free occupancy only: a successful connection proves that something
// listens, never which service it is. No application bytes are sent.
export function probeOccupancy(port, { timeoutMs = PROBE_TIMEOUT_MS } = {}) {
  return new Promise((resolve) => {
    let settled = false;
    const socket = connect({ host: '127.0.0.1', port });
    const finish = (value) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      socket.destroy();
      resolve(value);
    };
    const timer = setTimeout(() => finish('indeterminate'), Math.max(1, timeoutMs));
    socket.once('connect', () => finish('occupied'));
    socket.once('error', (error) =>
      finish(error?.code === 'ECONNREFUSED' ? 'refused' : 'indeterminate'),
    );
  });
}

function envelopeProblem(response, record) {
  if (response.status !== 200) return null;
  return lifecycleEnvelopeProblem(response.body, record);
}

// One readiness exchange against a stable schema-2 record. A refused connection
// means the candidate is still starting; any established connection that cannot
// prove the expected channel is a conflict, not a slower start. Caller
// cancellation travels through the same secure exchange, so an aborted attempt
// destroys that socket instead of waiting for the probe budget.
async function attemptReadiness(record, token, timeoutMs, signal) {
  let response;
  try {
    response = await secureExchange({
      lock: record,
      token,
      method: 'GET',
      path: '/v1/ready',
      timeoutMs,
      maxBytes: 16_384,
      signal,
    });
  } catch (error) {
    if (error instanceof SecureChannelError && error.code === 'BROKER_UNAVAILABLE') {
      return { state: 'starting' };
    }
    if (error instanceof SecureChannelError) {
      throw startupConflict('the configured listener could not prove the expected secure channel');
    }
    throw error;
  }
  if (response.status === 503) {
    const code = response.body?.error?.code;
    if (code === 'BROKER_NOT_READY') return { state: 'starting' };
    // The broker itself reported failed storage health over the authenticated
    // channel. That is the fixed nonretryable storage classification, not an
    // unrelated-service conflict, and no peer message is forwarded.
    if (code === 'STORAGE_FAILURE') {
      throw storageFailure(
        'the broker cannot confirm local readiness (STORAGE_FAILURE)',
        'STORAGE_FAILURE',
      );
    }
  }
  const problem = envelopeProblem(response, record);
  if (problem === 'malformed' || response.status !== 200) {
    throw startupConflict('the listener did not return a supported readiness envelope');
  }
  if (problem === 'mismatch') {
    throw startupConflict('the listener does not match the protected ownership record');
  }
  return { state: 'ready', record };
}

// One child environment is constructed, never mutated. Every inherited token
// spelling is removed first, compared case-insensitively so a Windows casing
// variant cannot bypass file mode; only the selected environment token is added
// back. The caller's environment object is left as it was.
function launchEnvironment(environment, environmentToken = null) {
  const child = {};
  for (const [key, value] of Object.entries(environment)) {
    if (key.toUpperCase() === TELEGRAM_TOKEN_ENV) continue;
    child[key] = value;
  }
  if (typeof environmentToken === 'string' && environmentToken !== '') {
    child[TELEGRAM_TOKEN_ENV] = environmentToken;
  }
  return child;
}

// Launches the installed broker entry point from this same package using the
// current runtime executable: no shell, no package download, no inferred path.
// The child is detached with independent stdio, and receives the explicit child
// environment selected by the caller: an inherited Telegram token never stands in
// as a credential source, and only an already selected environment token is
// forwarded. The remaining startup budget travels as one absolute instant so the
// child cannot reset it by restarting its own clock origin.
export function spawnDetachedBroker({
  executable,
  args,
  environment = process.env,
  environmentToken = null,
  cwd,
  deadlineAt = null,
}) {
  const childEnvironment = launchEnvironment(environment, environmentToken);
  if (typeof deadlineAt === 'number' && Number.isFinite(deadlineAt)) {
    childEnvironment[STARTUP_DEADLINE_ENV] = String(Math.round(deadlineAt));
  }
  // stdout, stderr and stdin stay ignored: only one extra private IPC channel is
  // added so the child can report one fixed classification. The child reports
  // nothing else and never receives input on it.
  const child = spawn(process.execPath, [executable, ...args], {
    cwd,
    env: childEnvironment,
    detached: true,
    shell: false,
    stdio: ['ignore', 'ignore', 'ignore', 'ipc'],
  });
  child.on('error', () => {});
  child.unref();
  // An IPC channel is a live handle of its own; unref it too so the adapter's
  // lifetime never outlasts its existing lifecycle because of the report path.
  child.channel?.unref?.();
  return child;
}

// Binds the one report path to the child returned by this attempt's file-mode
// spawn. Only the first message can classify: the exact fixed string is a
// diagnostic candidate, and a mismatched first message, an exit, a lost channel
// or a spawn error closes the path with no classification. A close after receipt
// keeps the accepted report. Releasing never waits for child exit or IPC teardown.
function bindStartupReport(child) {
  let report = null;
  let open = true;
  const release = () => {
    if (!open) return;
    open = false;
    child.removeListener?.('message', accept);
    child.removeListener?.('exit', release);
    child.removeListener?.('error', release);
    child.removeListener?.('disconnect', release);
    try {
      if (child.connected !== false) child.disconnect?.();
    } catch {
      /* the existing attempt lifecycle never waits for IPC teardown */
    }
  };
  function accept(message) {
    if (!open) return;
    if (report === null && message === STARTUP_CREDENTIAL_REPORT) {
      report = STARTUP_CREDENTIAL_REPORT;
    }
    release();
  }
  if (typeof child?.on === 'function') {
    child.on('message', accept);
    child.on('exit', release);
    child.on('error', release);
    child.on('disconnect', release);
  }
  return { report: () => report, release };
}

// Resolves with the adopted stable record once readiness is authenticated, or
// rejects with a classified prerequisite failure. Launch happens at most once per
// attempt; a losing candidate is never respawned in a loop. The attempt budget is
// absolute: no phase, helper, probe or launch is admitted after it expires, and a
// child receives the same remaining budget rather than a fresh one.
export async function awaitSecureAvailability({
  lockFile,
  port,
  token,
  launch = null,
  budgetMs = STARTUP_BUDGET_MS,
  signal,
  logger = () => {},
} = {}) {
  const deadline = performance.now() + budgetMs;
  const remaining = () => deadline - performance.now();
  // Cancellation and expiry are admission gates, not observations: neither may
  // admit another read, probe, launch or adoption after any awaited boundary.
  const ensureActive = () => {
    if (signal?.aborted === true) {
      throw blockedPrerequisite('the startup attempt was cancelled', 'BROKER_UNAVAILABLE');
    }
    if (remaining() <= 0) throw startupTimeout();
  };
  let launched = false;
  let receiver = null;
  try {
    for (;;) {
      ensureActive();
      const record = await readSecureOwnership(lockFile);
      // A record read cannot be cancelled, so its result must not start occupancy
      // work once the caller has cancelled or the original budget has expired.
      ensureActive();
      if (record.absent === true) {
        ensureActive();
        const probe = await probeOccupancy(port, {
          timeoutMs: Math.min(PROBE_TIMEOUT_MS, Math.max(1, remaining())),
        });
        ensureActive();
        if (probe === 'occupied') {
          throw startupConflict(
            'the configured port is occupied by a listener without a matching ownership record',
          );
        }
        if (probe === 'refused') {
          // Recheck absence after the probe and before launching; a race after these
          // observations is expected and the exclusive ownership record still decides.
          const again = await readSecureOwnership(lockFile);
          ensureActive();
          const unowned = again.absent === true;
          if (unowned && !launched && typeof launch === 'function') {
            launched = true;
            logger('starting the broker for this state directory');
            // The absolute instant travels to the child: process-entry and startup
            // latency are charged to this attempt, never to a fresh child budget.
            const child = launch({ deadlineAt: Date.now() + remaining() });
            if (child !== null && typeof child?.on === 'function') {
              receiver = bindStartupReport(child);
            }
          }
          // The report is a diagnostic candidate only: it is consumed on this
          // absent-record, refused-port path after the absence recheck and the
          // active-attempt gate. It supplies no readiness or ownership evidence, and
          // it never interrupts an authenticated exchange against a record.
          if (unowned && launched && receiver?.report() === STARTUP_CREDENTIAL_REPORT) {
            throw credentialStartupFailure();
          }
        }
      } else if (record.schemaVersion === 1) {
        throw upgradeGuidance('the running broker uses the legacy local channel');
      } else {
        // The authenticated exchange is the readiness proof itself, so it receives
        // the remaining original startup budget. Only credential-free occupancy and
        // TLS establishment keep the shorter probe cap, each clipped to this time.
        const result = await attemptReadiness(record, token, Math.max(1, remaining()), signal);
        // Adoption is authority, not an observation: cancellation or expiry while
        // readiness was pending is refused before the record is reused.
        ensureActive();
        if (result.state === 'ready') {
          return result.record;
        }
      }
      ensureActive();
      try {
        await delay(Math.min(PROBE_SPACING_MS, remaining()), { signal });
      } catch {
        throw blockedPrerequisite('the startup attempt was cancelled', 'BROKER_UNAVAILABLE');
      }
    }
  } finally {
    // Settlement, cancellation and expiry all release the receiver and channel; a
    // child that is still starting keeps its own finite startup responsibility.
    receiver?.release();
  }
}

// Attach-only discovery for normal MCP clients and the pairing command. It never
// launches a process, selects a token source or reads a token file. A safe-stop
// absence becomes one actionable failure instead of a wait for a broker the client
// may not start. Retained enrollment evidence, a legacy record, a wrong or
// uncertain listener, and an unauthenticated channel are all refusals before any
// local authority is sent. A record that proves secure readiness is adopted only
// after the lifecycle envelope and the final stable-record check.
export async function awaitAttachableBroker({
  lockFile,
  port,
  token,
  budgetMs = STARTUP_BUDGET_MS,
  signal,
} = {}) {
  const deadline = performance.now() + budgetMs;
  const remaining = () => deadline - performance.now();
  // Cancellation and expiry are admission gates, not observations: neither may
  // admit another read, probe or exchange after any awaited boundary.
  const ensureActive = () => {
    if (signal?.aborted === true) {
      throw blockedPrerequisite('the startup attempt was cancelled', 'BROKER_UNAVAILABLE');
    }
    if (remaining() <= 0) throw startupTimeout();
  };
  for (;;) {
    ensureActive();
    // Retained enrollment or lifetime evidence is refusal evidence, observed by
    // name only, before a safe-stop guidance could ever point at ordinary start.
    const record = await inspectReadOnlyAdmission(lockFile);
    ensureActive();
    if (record.absent === true) {
      const probe = await probeOccupancy(port, {
        timeoutMs: Math.min(PROBE_TIMEOUT_MS, Math.max(1, remaining())),
      });
      ensureActive();
      // Only a definite refusal is a safe-stop absence. An open port without a
      // matching record is an unrelated listener, never a broker to adopt.
      if (probe === 'refused') throw brokerStoppedGuidance();
      if (probe === 'occupied') {
        throw startupConflict(
          'the configured port is occupied by a listener without a matching ownership record',
        );
      }
    } else if (record.schemaVersion === 1) {
      throw upgradeGuidance('the running broker uses the legacy local channel');
    } else {
      const result = await attemptReadiness(record, token, Math.max(1, remaining()), signal);
      // Adoption is authority, not an observation: cancellation or expiry while
      // readiness was pending is refused before the record is reused.
      ensureActive();
      if (result.state === 'ready') return result.record;
    }
    ensureActive();
    try {
      await delay(Math.min(PROBE_SPACING_MS, remaining()), { signal });
    } catch {
      throw blockedPrerequisite('the startup attempt was cancelled', 'BROKER_UNAVAILABLE');
    }
  }
}
