// One bounded automatic-availability attempt (design sections 3-5).
//
// Discovery inspects the protected ownership record without sending any
// credential, probes occupancy with a credential-free TCP connection only, and
// launches at most one broker candidate for this invocation when both the record
// is definitely absent and the port definitely refuses connections. Readiness is
// only adopted after the authenticated secure channel and a matching lifecycle
// envelope; an open port, a record or a successful spawn never stands in for that.
import { spawn } from 'node:child_process';
import { createHash, randomBytes } from 'node:crypto';
import { connect } from 'node:net';
import { setTimeout as delay } from 'node:timers/promises';
import { blockedPrerequisite, storageFailure } from '../errors.js';
import { SecureChannelError, secureExchange } from '../http/local-client.js';
import {
  PARTICIPATING_RELEASE,
  ownershipIdentityProblem,
  readParticipatingOwnership,
  readSecureOwnership,
} from '../state/ownership.js';
import { TELEGRAM_TOKEN_ENV } from '../config/portable-config.js';
import { LAUNCH_ATTEMPT_ENV, answerLaunchAdmission } from './launch-admission.js';
import { closeEffectClaimOnCancel } from './effect-claim.js';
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
// Private recovery propagation only: the lowercase SHA-256 digest of the exact
// retained participating record this attempt observed, followed by that record
// object's native identity (volume serial and file id) from the same admitted
// observation. The child re-reads the record, requires these exact bytes and this
// identity, and binds the conveyed identity through the commit, so a changed record
// or a same-byte swap of the object is never retargeted. No record bytes, channel
// key or path travel in the environment.
export const STARTUP_RECOVERY_OBSERVATION_ENV = 'PROCEED_RECOVERY_OBSERVATION';
export const RECOVERY_DIGEST_PATTERN = /^[a-f0-9]{64}$/;
export const RECOVERY_OBSERVATION_PATTERN = /^[a-f0-9]{64}:[0-9a-f]{16}:[a-f0-9]{32}$/;

// The private child value carries the digest and the attempt-observed native
// record identity. A malformed context refuses recovery before any launch.
export function formatRecoveryObservation(recovery) {
  const observation = recovery?.observation;
  const identityProblem = ownershipIdentityProblem(recovery?.identity, 'recovery record');
  if (
    typeof observation !== 'string' ||
    !RECOVERY_DIGEST_PATTERN.test(observation) ||
    identityProblem !== null
  ) {
    throw blockedPrerequisite(
      'the retained-record recovery context is malformed; enrolled recovery is refused (BROKER_INSTANCE_CONFLICT)',
      'BROKER_INSTANCE_CONFLICT',
    );
  }
  return `${observation}:${recovery.identity.volumeSerial}:${recovery.identity.fileId}`;
}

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
    `${message}; stop that broker through its own Ctrl+C or operator interface, then restart it with "serve --secure-local" using its environment token, or provision the token file for automatic startup (BROKER_INSTANCE_CONFLICT)`,
    'BROKER_INSTANCE_CONFLICT',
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

// One readiness exchange against a stable secure record. A refused connection
// means the candidate is not reachable yet; any established connection that cannot
// prove the expected channel is a conflict, not a slower start. The two
// not-yet-ready observations stay distinct: a live listener that reports it is
// still starting is not the same as a definite transport refusal. Caller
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
      // Not reachable: a candidate for recovery admission, never ownership.
      return { state: 'unreachable' };
    }
    if (error instanceof SecureChannelError) {
      throw startupConflict('the configured listener could not prove the expected secure channel');
    }
    throw error;
  }
  if (response.status === 503) {
    const code = response.body?.error?.code;
    // A live listener that is still starting or draining is waited on, never
    // displaced by a recovery candidate.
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
// back. Private attempt inputs are also removed so a stale inherited value cannot
// turn an ordinary launch into a recovery attempt or reuse another attempt's
// deadline; this attempt adds its own values afterwards. The caller's environment
// object is left as it was. The map is opaque to the native launch, which never
// inspects a credential value.
export function automaticChildEnvironment({
  environment,
  environmentToken = null,
  deadlineAt = null,
  attempt = null,
  recovery = null,
  includeAttempt = true,
}) {
  const child = {};
  for (const [key, value] of Object.entries(environment)) {
    const upper = key.toUpperCase();
    if (upper === TELEGRAM_TOKEN_ENV) continue;
    if (upper === STARTUP_DEADLINE_ENV) continue;
    if (upper === STARTUP_RECOVERY_OBSERVATION_ENV) continue;
    if (upper === LAUNCH_ATTEMPT_ENV) continue;
    child[key] = value;
  }
  if (typeof environmentToken === 'string' && environmentToken !== '') {
    child[TELEGRAM_TOKEN_ENV] = environmentToken;
  }
  if (typeof deadlineAt === 'number' && Number.isFinite(deadlineAt)) {
    child[STARTUP_DEADLINE_ENV] = String(Math.round(deadlineAt));
  }
  // The exact-child native launch carries the attempt only in the private
  // bootstrap frame, never in the environment. The ordinary detached spawn keeps
  // its existing private attempt variable.
  if (includeAttempt && typeof attempt === 'string' && attempt !== '') {
    child[LAUNCH_ATTEMPT_ENV] = attempt;
  }
  if (recovery !== null && recovery !== undefined) {
    child[STARTUP_RECOVERY_OBSERVATION_ENV] = formatRecoveryObservation(recovery);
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
  attempt = null,
  recovery = null,
}) {
  // Every automatic launch is bound to a private attempt identity. The identity is
  // not authority on its own: the ordinary child must still receive each boundary
  // decision over this exact child's IPC channel while the parent attempt is
  // active. An attempt that observed one exact retained record passes only that
  // record's digest, never its bytes, channel key, pid or path.
  const childEnvironment = automaticChildEnvironment({
    environment,
    environmentToken,
    deadlineAt,
    attempt,
    recovery,
  });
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
function bindStartupReport(child, { attempt = null, isActive = null } = {}) {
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
    // One-shot admission decisions are answered synchronously on this exact
    // attempt's IPC channel. The parent's event loop is the serialization point:
    // a request observed after cancellation or expiry is denied, and the child
    // never acts without a grant.
    if (answerLaunchAdmission(message, { attempt, child, isActive })) return;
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
  launchRecovery = null,
  observeRetainedRecord = null,
  budgetMs = STARTUP_BUDGET_MS,
  signal,
  logger = () => {},
  admitRetainedRecovery = false,
} = {}) {
  const deadline = performance.now() + budgetMs;
  const remaining = () => deadline - performance.now();
  let launched = false;
  let receiver = null;
  // The retained-record recovery candidate shares one effect-claim cell with this
  // launching attempt. Once created, the parent closes it synchronously at
  // cancellation, expiry and settlement, and reports uncertainty if the child had
  // already claimed the replacement boundary when the outcome is unknown.
  let parentClaim = null;
  let recoveryLaunched = false;
  let launchFailure = null;
  let settled = false;
  let detachCancel = () => {};
  // Cancellation and expiry are admission gates, not observations: neither may
  // admit another read, probe, launch or adoption after any awaited boundary. A
  // launch continuation that failed before settlement is surfaced at the same
  // gate, so no later prerequisite can stand in for it.
  const ensureActive = () => {
    if (launchFailure !== null) {
      const failure = launchFailure;
      launchFailure = null;
      throw failure;
    }
    const cancelled = signal?.aborted === true;
    if (!cancelled && remaining() > 0) return;
    if (cancelled) {
      throw blockedPrerequisite('the startup attempt was cancelled', 'BROKER_UNAVAILABLE');
    }
    throw startupTimeout();
  };
  // One candidate per attempt, whichever path admitted it. The absolute instant
  // travels to the child so process-entry and startup latency are charged to this
  // attempt, never to a fresh child budget.
  const startCandidate = (message) => {
    // The launch is a side-effect submission: it is admitted only while this
    // attempt is still active, with no await between this gate and the launch.
    ensureActive();
    launched = true;
    logger(message);
    // Every candidate carries its own attempt identity. The parent answers that
    // candidate's admission requests from `ensureActive`, so cancellation and
    // expiry are decided on this event loop, not inferred from environment input.
    const attempt = randomBytes(16).toString('hex');
    // The ordinary absent-record launch forwards no recovery context. The retained
    // record path launches its own exact child with the shared effect-claim cell.
    const child = launch({ deadlineAt: Date.now() + remaining(), attempt, recovery: null });
    if (child !== null && typeof child?.on === 'function') {
      receiver = bindStartupReport(child, { attempt, isActive: ensureActive });
    }
  };
  // One retained-record recovery candidate per attempt. The exact child receives
  // one shared effect-claim cell whose original monotonic deadline is this attempt's
  // remaining budget; the parent keeps the decision side. Preparation returns the
  // closeable claim synchronously, and it is bound to cancellation before the
  // blocking exact-child launch is scheduled. The launch promise is observed but
  // never awaited: a slow launch must not hold this attempt's settlement boundary,
  // and a late completion after settlement cannot install work or relaunch.
  const startRecoveryCandidate = (message, recovery) => {
    if (typeof launchRecovery !== 'function') {
      throw startupConflict(
        'retained-record recovery requires an effect-bound exact-child launch; the retained ownership record is left untouched and recovery is refused',
      );
    }
    ensureActive();
    recoveryLaunched = true;
    logger(message);
    const attempt = randomBytes(16).toString('hex');
    const remainingMs = Math.max(1, remaining());
    const deadlineAt = Date.now() + remainingMs;
    const deadlineTicks = process.hrtime.bigint() + BigInt(Math.round(remainingMs * 1_000_000));
    // This call creates only the shared cell; it starts no process. The parent
    // therefore owns a closeable claim before any blocking launch work exists.
    const prepared = launchRecovery({ deadlineAt, attempt, recovery, deadlineTicks });
    parentClaim = prepared?.claim ?? null;
    if (parentClaim === null || typeof parentClaim.close !== 'function') {
      throw startupConflict(
        'the recovery launch returned no shared effect-claim cell; the retained ownership record is left untouched',
      );
    }
    // Close the shared cell synchronously at the cancellation effect, before the
    // blocking child launch is scheduled. The cell is also closed at expiry and
    // settlement; repeating a close is harmless.
    if (signal !== null && typeof signal?.addEventListener === 'function') {
      detachCancel = closeEffectClaimOnCancel(parentClaim, signal);
    }
    if (typeof prepared.start !== 'function') {
      throw startupConflict(
        'the recovery launch provides no asynchronous exact-child start; the retained ownership record is left untouched and recovery is refused',
      );
    }
    // Schedule the blocking process creation and bootstrap now that the parent
    // owns the claim. The promise is observed only to surface a pre-settlement
    // failure; settlement never waits on it, and a late callback is ignored
    // because the claim is already closed.
    const pending = prepared.start();
    Promise.resolve(pending).then(
      () => {},
      (error) => {
        if (!settled) launchFailure = error;
      },
    );
  };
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
            startCandidate('starting the broker for this state directory');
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
        // A participating record from another release is a mixed-version state only
        // when this entry point is authorized for recovery. Ordinary reuse keeps its
        // existing non-enrolled behavior.
        if (
          admitRetainedRecovery === true &&
          record.schemaVersion === 3 &&
          record.participation.release !== PARTICIPATING_RELEASE
        ) {
          throw startupConflict(
            'the retained participating record belongs to a different release; mixed-version state is refused',
          );
        }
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
        // A live listener that is still starting or draining is waited on. A
        // retained record that is not reachable is admission to check for recovery
        // only when this entry point is authorized for it and the record is a valid
        // participating record for this exact release.
        if (
          result.state === 'unreachable' &&
          admitRetainedRecovery === true &&
          record.schemaVersion === 3 &&
          !recoveryLaunched
        ) {
          // Validate the retained participation exactly as before, then bind the
          // launch to this attempt's exact record-object observation. A changed,
          // absent, mixed-release or downgraded record refuses with ownership
          // untouched.
          const retained = await readParticipatingOwnership(lockFile, {
            expected: { bytes: record.bytes },
          });
          ensureActive();
          if (retained.absent === true) {
            throw startupConflict(
              'the retained ownership record changed during recovery admission; ownership is left untouched',
            );
          }
          // A definite transport refusal is the only admission to check. The exact
          // recovery child then shares one effect-claim cell with this attempt, so a
          // parent cancellation or expiry closes that cell synchronously and no
          // later replacement, journal access or worker start can be submitted. An
          // occupied or indeterminate port stays an uncertain state with no takeover.
          const probe = await probeOccupancy(port, {
            timeoutMs: Math.min(PROBE_TIMEOUT_MS, Math.max(1, remaining())),
          });
          ensureActive();
          if (probe === 'refused') {
            // Bind the launch to the exact record object this attempt observes. The
            // native observation returns the same bytes and the record's object
            // identity; the child must re-observe that identity, and the commit binds
            // the identity conveyed here, so a same-byte swap after this observation
            // refuses. The observer is required before the launch hook so the attempt
            // binds the record object it actually observed.
            if (typeof launchRecovery !== 'function') {
              throw startupConflict(
                'retained-record recovery requires an effect-bound exact-child launch; the retained ownership record is left untouched and recovery is refused',
              );
            }
            if (typeof observeRetainedRecord !== 'function') {
              throw startupConflict(
                'retained-record recovery requires the attempt-bound native record observation; the retained ownership record is left untouched and recovery is refused',
              );
            }
            const observed = await observeRetainedRecord({
              lockFile,
              expected: {
                bytes: retained.bytes,
                state_identity: retained.participation?.state_identity,
              },
            });
            ensureActive();
            if (
              !Buffer.isBuffer(observed?.bytes) ||
              !observed.bytes.equals(retained.bytes) ||
              ownershipIdentityProblem(observed?.identity, 'observed recovery record') !== null
            ) {
              throw startupConflict(
                'the retained ownership record changed during recovery admission; ownership is left untouched',
              );
            }
            startRecoveryCandidate('starting one recovery candidate for the retained record', {
              observation: createHash('sha256').update(observed.bytes).digest('hex'),
              identity: {
                volumeSerial: observed.identity.volumeSerial,
                fileId: observed.identity.fileId,
              },
            });
          }
        }
      }
      ensureActive();
      try {
        await delay(Math.min(PROBE_SPACING_MS, remaining()), { signal });
      } catch {
        // A cancelled delay is settlement through the same admission gates.
        ensureActive();
        throw blockedPrerequisite('the startup attempt was cancelled', 'BROKER_UNAVAILABLE');
      }
    }
  } catch (error) {
    // If the recovery child already claimed the replacement boundary, the successor
    // may have been submitted even though this attempt did not adopt readiness.
    // Report uncertainty and never claim rollback.
    let replacementClaimed = false;
    try {
      replacementClaimed = parentClaim?.inspect?.().claimed?.replacement === true;
    } catch {
      replacementClaimed = true;
    }
    if (recoveryLaunched && replacementClaimed) {
      throw blockedPrerequisite(
        'the recovery replacement may have been submitted and its outcome is unknown; the retained ownership record is left untouched and readiness is not claimed (BROKER_UNAVAILABLE)',
        'BROKER_UNAVAILABLE',
      );
    }
    throw error;
  } finally {
    // Settlement, cancellation and expiry all close the shared cell synchronously,
    // release the per-attempt mapping and release the receiver. A child that is
    // still starting keeps its own finite startup responsibility; a late launch
    // completion is ignored because the shared cell is already closed.
    settled = true;
    launchFailure = null;
    detachCancel();
    try {
      parentClaim?.close();
    } catch {
      // The child or a previous close already settled the cell.
    }
    try {
      parentClaim?.release();
    } catch {
      // Process exit also releases the mapping.
    }
    receiver?.release();
  }
}
