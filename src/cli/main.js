// Public CLI dispatch (design section 2). One command group per checkpoint;
// `doctor` remains a documented target that this build does not implement, so
// it fails as an invalid command rather than pretending to check anything.
import { join, resolve } from 'node:path';
import { readSync, writeSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { setTimeout as delay } from 'node:timers/promises';
import { TELEGRAM_TOKEN_ENV } from '../config/portable-config.js';
import {
  CliError,
  EXIT_CODE,
  blockedPrerequisite,
  invalidArgument,
  storageFailure,
} from '../errors.js';
import {
  awaitSecureAvailability,
  automaticChildEnvironment,
  probeOccupancy,
  spawnDetachedBroker,
  startupConflict,
  startupTimeout,
  PROBE_TIMEOUT_MS,
  STARTUP_BUDGET_MS,
  STARTUP_CREDENTIAL_REPORT,
  STARTUP_DEADLINE_ENV,
  STARTUP_RECOVERY_OBSERVATION_ENV,
  RECOVERY_OBSERVATION_PATTERN,
} from '../broker/availability.js';
import {
  BOOTSTRAP_FRAME_BYTES,
  openChildEffectClaim,
  prepareOwnershipLaunch,
  readBootstrapFrame,
} from '../state/native-launch.js';
import { createLaunchAdmission, launchAttemptFrom } from '../broker/launch-admission.js';
import { lifecycleEnvelopeProblem } from '../broker/lifecycle-envelope.js';
import {
  credentialRepairGuidance,
  environmentCredentialGuidance,
  startupToolFailure,
  ENVIRONMENT_CREDENTIAL_PROVENANCE,
} from '../broker/startup-failure.js';
import {
  createSecureLocalClient,
  secureExchange,
  LocalRequestError,
  SecureChannelError,
} from '../http/local-client.js';
import { createToolExecutor } from '../mcp/execution.js';
import { createRegistrationBinding } from '../mcp/registration.js';
import { runMcpServer } from '../mcp/server.js';
import { createOperatorKeyFile, validateOperatorKeyFileOption } from '../harness/operator-key.js';
import { harnessIdProblem } from '../harness/identifiers.js';
import { startPortableRuntime } from '../broker/portable-runtime.js';
import {
  defaultCredentialFile,
  loadCredentialFile,
  provisionCredentialFile,
  readTokenFromStdin,
  validateCredentialFileOption,
  verifyCredentialProvisioning,
} from '../state/credential-file.js';
import { PROVISION_PROMPT, readTokenFromTerminal } from './terminal-input.js';
import { readLocalCredential } from '../state/credentials.js';
import { loadNativeOwnershipAdapter } from '../state/native-ownership.js';
import { readOwnerCredential } from '../state/owner-credentials.js';
import { readSecureOwnership } from '../state/ownership.js';
import { resolveStateDir, statePaths } from '../state/paths.js';
import { addOrigin, addOwner, initializeState, loadPortableConfiguration } from '../state/store.js';
import { createTelegramClient } from '../telegram/client.js';
import { renderPortableHumanOutcome } from '../telegram/portable-render.js';
import { PAIRING_CODE_PATTERN, isPlainObject, isUtcTimestamp } from '../util/values.js';
import { parseArguments, requireOptions } from './args.js';

const PACKAGE_ROOT = fileURLToPath(new URL('../..', import.meta.url));
const TOKEN_FILE_OPTION = 'telegram-token-file';
const STOP_BUDGET_MS = 30_000;
// Automatic startup accepts one environment token shape: 1-4096 non-whitespace
// ASCII bytes (0x21-0x7e). Unlike file or stdin input there is no line terminator
// to remove, so the value is never trimmed, normalized or echoed.
const MAX_ENVIRONMENT_TOKEN_BYTES = 4096;

const USAGE = [
  'proceed-mcp - Telegram approval broker for OpenCode V2 sessions',
  '',
  'Usage:',
  '  proceed-mcp init [--state-dir <directory>]',
  '  proceed-mcp owner add <owner_id> --label <label> [--state-dir <directory>]',
  '  proceed-mcp telegram provision [--token-stdin] [--telegram-token-file <absolute-file>] [--state-dir <directory>]',
  '  proceed-mcp harness keygen --operator-key-file <absolute-file> [--state-dir <directory>]',
  '  proceed-mcp serve [--state-dir <directory>] [--secure-local] [--telegram-token-file <absolute-file>]',
  '  proceed-mcp pair [--state-dir <directory>] [--telegram-token-file <absolute-file>]',
  '  proceed-mcp mcp --owner <owner_id> [--harness-id <harness_id>] [--state-dir <directory>] [--telegram-token-file <absolute-file>]',
  '  proceed-mcp stop [--state-dir <directory>]',
  '  proceed-mcp status [--request <request_id>] [--json] [--state-dir <directory>]',
  '  proceed-mcp retry <request_id> [--state-dir <directory>]',
  '  proceed-mcp origin add <origin_id> --url <url> --password-env <name> [--state-dir <directory>]',
  '',
  'State directory: --state-dir, then PROCEED_STATE_DIR, then <home>/.proceed-mcp.',
  'Owner ids: [a-z0-9_-]{1,64}; labels: 1-128 characters, display only.',
  'Origin URL (previous configuration schema only): http://127.0.0.1:<explicit-port>',
  'with no path, query, fragment or credentials.',
  '',
  'The Telegram token is never stored in state or passed in command arguments.',
  'Automatic startup selects one source, in this order: --telegram-token-file, then a nonempty',
  `private ${TELEGRAM_TOKEN_ENV} in the launch environment, then the default credential file.`,
  'For the file route, "telegram provision" reads one token privately - hidden terminal input, or the',
  'existing --token-stdin nonterminal route - and writes that file once outside every repository, the',
  'state directory and npm installation; only the broker reads it. It never prompts during installation,',
  'pairing or MCP startup and never overwrites an existing file.',
  'That file is ordinary plaintext with no token-specific protection: any principal whose OS access',
  'permits reading it can obtain the token, including administrators, other processes and backups.',
  'Do not prepare or repair its permissions; ordinary OS access controls, I/O errors and native',
  'permission prompts still apply as they do for any other file.',
  'To use the default file, remove any higher-priority token from the actual launch environment. For',
  'another location, pass the same explicit --telegram-token-file to provisioning and every later startup.',
  'Protected state, owner/operator keys and channel keys keep their own protection requirements.',
  'Environment mode needs the token supplied privately again for each fresh launch. Changing the',
  'launch value does not change an already running broker: stop it and start its replacement through',
  'the supported commands instead.',
  'For the trusted harness, "harness keygen" writes one create-only, owner-only operator credential',
  'outside this repository, the state directory and MCP configuration. It enrolls nothing and approves',
  'no work; the paired human confirms the matching public fingerprint in the private chat.',
  '`mcp`, `pair`, `status` and `stop` require the secure local channel; a legacy HTTP broker must be',
  'stopped through its own interface and restarted with `serve --secure-local` or provisioned automatic startup.',
  'This checkpoint runs portable schema 2 setup: init, owner add, pair, serve, mcp and status.',
  'Local waiting, Telegram question display and paired-human Approve, Reject and Respond are available. Respond text is instructions, not approval.',
  'Client and transport timeouts limit how long a waiting call can wait, and a timeout does not cancel the durable request.',
  'A lost waiting call does not cancel the durable request.',
  'MCP Events are unsupported in this build, and automatic resumption after a timeout is unavailable.',
  '`mcp` starts or reuses one shared local broker when the state is safely unowned; closing the',
  'adapter never stops that broker. `stop` authenticates and matches the instance before a graceful stop.',
  '`doctor` is a documented target that this build does not implement.',
  '',
  'Exit codes: 0 completed, 2 invalid arguments or configuration, 3 unavailable prerequisite,',
  '            4 storage or integrity failure. Diagnostics are written to stderr.',
  '',
].join('\n');

function commandStatePaths(options, env) {
  return statePaths(resolveStateDir({ option: options.get('state-dir'), env }));
}

// The automatic launcher hands its child one absolute instant (design section 5).
// A foreground invocation carries none and keeps its open-ended lifetime, so this
// is a private propagation input rather than a public option.
function startupDeadlineFrom(env) {
  const raw = env[STARTUP_DEADLINE_ENV];
  if (typeof raw !== 'string' || raw === '') return null;
  const value = Number(raw);
  return Number.isFinite(value) && value > 0 ? value : null;
}

// The automatic launcher binds one recovery attempt to the exact retained record
// it observed. Only that record's lowercase SHA-256 digest travels: no record
// bytes, channel key, pid or path. A missing or malformed value is a malformed
// private input and refuses instead of falling back to ordinary startup.
function recoveryObservationFrom(env) {
  const raw = env[STARTUP_RECOVERY_OBSERVATION_ENV];
  if (raw === undefined || raw === '') return null;
  if (typeof raw !== 'string' || !RECOVERY_OBSERVATION_PATTERN.test(raw)) {
    throw blockedPrerequisite(
      'the private recovery attempt context is malformed; enrolled recovery is refused and ownership is left untouched (BROKER_INSTANCE_CONFLICT)',
      'BROKER_INSTANCE_CONFLICT',
    );
  }
  return raw;
}

// The child reports at most one fixed classification over its private IPC
// channel, and only when this is an automatic launch attempt: the propagated
// deadline, a connected channel and time remaining must all be present. It never
// reports storage, path, environment, runtime or ownership failures, never
// includes values or paths, and never retries. Closing the channel is best effort:
// the parent may already be gone.
function closeStartupReportChannel() {
  if (process.connected !== true) return;
  try {
    process.disconnect();
  } catch {
    /* the parent is already gone; the existing error and exit behavior stays */
  }
}

function reportStartupCredentialFailure(error, deadlineAt) {
  const reportable =
    error?.code === 'TELEGRAM_CREDENTIAL_UNAVAILABLE' &&
    deadlineAt !== null &&
    Date.now() < deadlineAt &&
    process.connected === true &&
    typeof process.send === 'function';
  if (!reportable) {
    closeStartupReportChannel();
    return;
  }
  try {
    process.send(STARTUP_CREDENTIAL_REPORT, () => closeStartupReportChannel());
  } catch {
    // A failed send neither changes the error nor triggers a retry.
    closeStartupReportChannel();
  }
}

// One budget: every prerequisite awaited after this point is charged to the same
// original attempt, never to a fresh child or probe.
function remainingStartupBudget(startedAt) {
  return STARTUP_BUDGET_MS - (performance.now() - startedAt);
}

// Design section 5 requires a startup-dependent call to return by its deadline.
// A local prerequisite read cannot be cancelled, so the standalone command ends at
// the deadline instead of waiting past it; nothing has been launched, owned or
// written at that point.
function abandonedStartupTimeout() {
  const error = startupTimeout();
  error.expiredWhilePending = true;
  return error;
}

async function withinStartupBudget(startedAt, work) {
  const remaining = remainingStartupBudget(startedAt);
  if (remaining <= 0) throw startupTimeout();
  let timer;
  const expiry = new Promise((_resolve, reject) => {
    timer = setTimeout(() => reject(abandonedStartupTimeout()), remaining);
  });
  try {
    return await Promise.race([work(), expiry]);
  } finally {
    clearTimeout(timer);
  }
}

function noPositionals(positionals, command) {
  if (positionals.length > 0) {
    throw invalidArgument(
      `${command} takes no positional arguments (received "${positionals[0]}")`,
    );
  }
}

// Options carry paths, never token values. A relative or ambiguous source is
// invalid input before any state is read, so a missing state directory and a
// malformed option stay distinguishable classifications. Foreground serving is
// the only mode where a file option plus a nonempty environment token is
// ambiguous; automatic startup ignores an inherited token entirely.
function tokenFileFrom(options, env, { conflict = false } = {}) {
  const requested = options.get(TOKEN_FILE_OPTION);
  if (requested === undefined) return { file: undefined };
  const file = validateCredentialFileOption(requested);
  const envToken = env[TELEGRAM_TOKEN_ENV];
  if (conflict && envToken !== undefined && envToken !== '') {
    throw invalidArgument(
      `--${TOKEN_FILE_OPTION} cannot be combined with ${TELEGRAM_TOKEN_ENV}; choose one credential source`,
    );
  }
  return { file };
}

// A secure-admission failure is never reported as an ordinary transport error: an
// established listener that cannot prove the expected channel is a conflict.
function channelCliFailure(error) {
  if (error instanceof SecureChannelError) {
    if (error.code === 'BROKER_INSTANCE_CONFLICT') {
      return blockedPrerequisite(
        'the configured listener could not prove the expected secure local channel (BROKER_INSTANCE_CONFLICT)',
        'BROKER_INSTANCE_CONFLICT',
      );
    }
    return blockedPrerequisite('the secure broker is not reachable', 'BROKER_UNAVAILABLE');
  }
  return error;
}

function legacyUpgrade() {
  return blockedPrerequisite(
    'the running broker uses the legacy local channel; stop it through its own Ctrl+C or operator interface, then restart with "serve --secure-local" or supply the token privately on the next automatic launch, or provision the token file for automatic startup (BROKER_INSTANCE_CONFLICT)',
    'BROKER_INSTANCE_CONFLICT',
  );
}

async function secureRecordOrThrow(lockFile) {
  const record = await readSecureOwnership(lockFile);
  if (record.absent === true) {
    throw blockedPrerequisite(
      'no broker is running for this state directory; start "proceed-mcp serve" or use automatically started startup',
      'BROKER_UNAVAILABLE',
    );
  }
  if (record.schemaVersion === 1) throw legacyUpgrade();
  return record;
}

// Broker-dependent work waits for the one shared availability attempt; a failed
// attempt becomes the documented tool-level prerequisite rather than an approval
// or a fabricated outcome. The CLI classification is kept on the local error so
// the adapter's fixed mapping still publishes the safe command template; the
// underlying exception, child or TLS text is never forwarded. The parent's own
// explicit-file selection travels on the error, so the fixed credential guidance
// is conditional without the adapter inspecting the file.
function gateClient(client, availability, { explicitFile = false } = {}) {
  return {
    async request(...args) {
      try {
        await availability.acquire();
      } catch (error) {
        // The failed attempt is reported through this call; a later normal call
        // may then start a fresh bounded attempt.
        availability.reportFailure();
        throw new LocalRequestError(
          error?.code ?? 'BROKER_UNAVAILABLE',
          startupToolFailure(error, { explicitFile }).message,
          { explicitFile, credentialProvenance: error?.credentialProvenance ?? null },
        );
      }
      return client.request(...args);
    },
  };
}

function packageEntryPoint() {
  const entry = process.argv[1];
  if (typeof entry === 'string' && entry !== '') return resolve(entry);
  return join(PACKAGE_ROOT, 'bin', 'proceed-mcp.js');
}

// A missing or unreachable broker stays an unavailable prerequisite; a secure
// admission failure is classified by the caller that knows the channel context.
function failureFromResponse(response) {
  const code = response.body?.error?.code ?? 'BROKER_REJECTED';
  const message = response.body?.error?.message ?? 'the broker rejected the request';
  if (response.status === 400 || response.status === 404 || response.status === 409) {
    return invalidArgument(`${message} (${code})`, code);
  }
  // A runtime whose deadline processing failed is still listening, so this is an
  // operational storage refusal to act on, not a prerequisite to wait out.
  if (response.status === 500 && code === 'STORAGE_FAILURE') {
    return storageFailure(`${message} (${code})`, code);
  }
  return blockedPrerequisite(`${message} (${code})`, code);
}

// Design section 3 temporary checkpoint: pairing and request retry are absent
// from this build, so their broker classification is reported verbatim instead
// of printing a challenge or a delivery state that does not exist.
function unavailableResponse(response) {
  const error = response.body?.error;
  if (response.status === 503 && error?.code === 'ENHANCEMENT_UNAVAILABLE') {
    throw blockedPrerequisite(error.message, error.code);
  }
  throw failureFromResponse(response);
}

// A 201 is the only pairing success a consumer may act on, and its two fields are
// revalidated before anything reaches the operator: a malformed success is an
// unavailable prerequisite, never a code or deadline to guess around.
function pairingChallengeFrom(response) {
  if (response.status !== 201) throw failureFromResponse(response);
  const { code, expires_at: expiresAt } = isPlainObject(response.body) ? response.body : {};
  if (typeof code !== 'string' || !PAIRING_CODE_PATTERN.test(code) || !isUtcTimestamp(expiresAt)) {
    throw blockedPrerequisite(
      'the broker returned a malformed pairing challenge; no pairing code was issued',
      'PAIRING_CHALLENGE_INVALID',
    );
  }
  return { code, expiresAt };
}

async function runInit(argv, { stdout, env }) {
  const { positionals, options } = parseArguments(argv, { valueOptions: ['state-dir'] });
  noPositionals(positionals, 'init');

  const result = await initializeState(commandStatePaths(options, env));
  stdout.write(
    [
      `Initialized proceed-mcp state at ${result.stateDir}`,
      `Configuration schema version: ${result.config.schema_version}`,
      `Control credential written to ${result.controlCredentialFile} (value not shown)`,
      'Empty journal created; pairing, requests and decisions are not configured yet.',
      '',
      'Remaining setup - this command verified none of it:',
      '  1. proceed-mcp owner add <owner_id> --label <label>   (with the broker stopped)',
      `  2. Set ${TELEGRAM_TOKEN_ENV} in the broker environment; the Telegram token is never stored in state.`,
      '  3. proceed-mcp mcp --owner <owner_id>   (stdio MCP for that transport principal;',
      '     prepare_approval reserves real request authority through the running broker, and',
      '     request_approval creates that one request and waits for its resolution, expiry or',
      '     cancellation, and a configured serve presents that question in the paired private',
      '     chat and records that human Approve, Reject or Respond)',
      '  4. proceed-mcp serve starts the loopback broker and "status" reports it.',
      '     "pair" obtains a one-use code from that running broker for private-chat pairing;',
      '     retry remains a later checkpoint that reports its operation as unavailable rather',
      '     than pretending to succeed.',
      '',
    ].join('\n'),
  );
  return EXIT_CODE.OK;
}

async function runOwnerAdd(argv, { stdout, env }) {
  const { positionals, options } = parseArguments(argv, {
    valueOptions: ['state-dir', 'label'],
  });
  if (positionals.length !== 1) {
    throw invalidArgument('owner add requires exactly one owner_id');
  }
  requireOptions(options, ['label']);

  const result = await addOwner(commandStatePaths(options, env), {
    ownerId: positionals[0],
    label: options.get('label'),
  });

  stdout.write(
    [
      `Added owner ${result.owner.owner_id} (label ${JSON.stringify(result.owner.label)})`,
      `Owner credential written to ${result.ownerCredentialFile} (value not shown)`,
      'No service was started; broker and MCP wiring are later steps.',
      '',
    ].join('\n'),
  );
  return EXIT_CODE.OK;
}

async function runOwnerCommand(argv, context) {
  const [subcommand, ...rest] = argv;
  if (subcommand !== 'add') {
    throw invalidArgument('owner supports only "add"');
  }
  return runOwnerAdd(rest, context);
}

async function runOriginAdd(argv, { stdout, env }) {
  const { positionals, options } = parseArguments(argv, {
    valueOptions: ['state-dir', 'url', 'password-env'],
  });
  if (positionals.length !== 1) {
    throw invalidArgument('origin add requires exactly one origin_id');
  }
  requireOptions(options, ['url', 'password-env']);

  const result = await addOrigin(commandStatePaths(options, env), {
    originId: positionals[0],
    url: options.get('url'),
    passwordEnv: options.get('password-env'),
  });

  stdout.write(
    [
      `Added origin ${result.origin.origin_id} -> ${result.origin.url}`,
      `Password is read from the environment variable ${result.origin.password_env} (value not stored)`,
      `MCP origin credential written to ${result.originCredentialFile} (value not shown)`,
      'No service was started; pairing is a later step.',
      '',
    ].join('\n'),
  );
  return EXIT_CODE.OK;
}

async function runOriginCommand(argv, context) {
  const [subcommand, ...rest] = argv;
  if (subcommand !== 'add') {
    throw invalidArgument('origin supports only "add"');
  }
  return runOriginAdd(rest, context);
}

function waitForSignal() {
  return new Promise((resolve) => {
    const stop = () => resolve();
    process.once('SIGINT', stop);
    process.once('SIGTERM', stop);
  });
}

// The guarded broker start loads the admitted native lifetime lock only when
// enrollment evidence exists; `admitBrokerEnrollment` calls this loader after it
// has read valid provenance. Unsupported platforms keep ordinary non-enrolled
// startup, and a legacy state never loads the native package.
function enrollmentAdapterLoader() {
  if (process.platform !== 'win32' || process.arch !== 'x64') return null;
  return loadNativeOwnershipAdapter();
}

// Read exactly one bounded bootstrap frame from the exact child's stdin. The native
// launcher wrote it before resuming this process, so the read is satisfied without
// waiting on the parent; a short or absent frame is refused by the frame parser.
function readBootstrapFrameBytes() {
  const buffer = Buffer.alloc(BOOTSTRAP_FRAME_BYTES);
  let offset = 0;
  while (offset < buffer.length) {
    let count;
    try {
      count = readSync(0, buffer, offset, buffer.length - offset, null);
    } catch {
      break;
    }
    if (count <= 0) break;
    offset += count;
  }
  return offset === buffer.length ? buffer : buffer.subarray(0, offset);
}

async function runServe(argv, { stdout, stderr, env }) {
  const { positionals, options, flags } = parseArguments(argv, {
    valueOptions: ['state-dir', TOKEN_FILE_OPTION],
    flagOptions: ['secure-local'],
  });
  noPositionals(positionals, 'serve');

  const { file } = tokenFileFrom(options, env, { conflict: true });
  const paths = commandStatePaths(options, env);
  const config = await loadPortableConfiguration(paths);
  const logger = (message) => stderr.write(`proceed-mcp: ${message}\n`);
  // The ordinary automatic launch is bound to a private attempt identity and
  // receives each boundary decision over the exact child's IPC channel. A
  // retained-record recovery child instead receives one shared effect-claim cell
  // through the exact-child native launch; its observation digest is private input,
  // never authority. Neither value alone may replace, open the journal or start
  // workers.
  const launchAttempt = launchAttemptFrom(env);
  const recoveryObservation = recoveryObservationFrom(env);
  if (recoveryObservation !== null && launchAttempt !== null) {
    throw blockedPrerequisite(
      'the retained-record recovery child must be the native exact-child launch; this startup is refused (BROKER_INSTANCE_CONFLICT)',
      'BROKER_INSTANCE_CONFLICT',
    );
  }

  // Without either new option this remains the legacy foreground HTTP listener
  // with schema-1 ownership and environment-only token input. It gains neither a
  // secure channel nor a lifecycle route, and it never performs recovery.
  if (file === undefined && !flags.has('secure-local')) {
    if (launchAttempt !== null) {
      throw blockedPrerequisite(
        'a private automatic launch requires the guarded secure local channel; this startup is refused (BROKER_INSTANCE_CONFLICT)',
        'BROKER_INSTANCE_CONFLICT',
      );
    }
    const token = env[TELEGRAM_TOKEN_ENV];
    const telegram = token === undefined || token === '' ? null : createTelegramClient({ token });
    const runtime = await startPortableRuntime({
      paths,
      config,
      telegram,
      logger,
      loadEnrollmentAdapter: enrollmentAdapterLoader,
    });
    stdout.write(`proceed-mcp: broker ready on http://127.0.0.1:${runtime.port}\n`);
    stdout.write(`proceed-mcp: state directory ${paths.stateDir}\n`);
    // Local readiness does not depend on the token: one diagnostic after success only.
    if (telegram === null) {
      stderr.write(
        `proceed-mcp: Telegram unavailable: set ${TELEGRAM_TOKEN_ENV} and restart serve; local broker only\n`,
      );
    }
    await Promise.race([waitForSignal(), runtime.stopped]);
    await runtime.stop();
    stdout.write('proceed-mcp: stopped\n');
    return EXIT_CODE.OK;
  }

  // Secure file mode loads the credential here, before ownership, so an unsafe
  // file refuses without creating any ownership record. Secure foreground mode
  // needs no token file and keeps its own environment input. An automatic child
  // also refuses to begin when its caller's original budget has already expired.
  const startupDeadlineAt = startupDeadlineFrom(env);
  if (startupDeadlineAt !== null && Date.now() >= startupDeadlineAt) {
    closeStartupReportChannel();
    throw startupTimeout();
  }
  // A private automatic attempt cannot act without the absolute instant its caller
  // already holds and the channel that carries each admission decision.
  if (launchAttempt !== null && startupDeadlineAt === null) {
    closeStartupReportChannel();
    throw blockedPrerequisite(
      'the private launch attempt carries no original deadline; automatic startup is refused (BROKER_INSTANCE_CONFLICT)',
      'BROKER_INSTANCE_CONFLICT',
    );
  }
  // The retained-record recovery child receives the shared effect-claim cell only
  // through the bounded private bootstrap frame on stdin. Reading the frame and
  // opening the native mapping happens before any credential load, ownership or
  // journal work, and the transferred handles are released once the cell is
  // mapped. The child then takes one synchronous claim before each named effect.
  let childClaim = null;
  let recovery = null;
  if (recoveryObservation !== null) {
    const nativeAdapter = loadNativeOwnershipAdapter();
    const frame = readBootstrapFrame(readBootstrapFrameBytes());
    childClaim = openChildEffectClaim({
      adapter: nativeAdapter,
      frame,
      now: () => process.hrtime.bigint(),
    });
    recovery = { observation: recoveryObservation, replacement: nativeAdapter };
  }
  let admission = null;
  if (launchAttempt !== null) {
    if (process.connected !== true || typeof process.send !== 'function') {
      closeStartupReportChannel();
      throw blockedPrerequisite(
        'the private launch admission channel is unavailable; automatic startup is refused and ownership is left untouched (BROKER_INSTANCE_CONFLICT)',
        'BROKER_INSTANCE_CONFLICT',
      );
    }
    admission = createLaunchAdmission({
      attempt: launchAttempt,
      deadlineAt: startupDeadlineAt,
      send: (message, callback) => process.send(message, callback),
      subscribe: (onMessage, onDisconnect) => {
        process.on('message', onMessage);
        process.on('disconnect', onDisconnect);
        return () => {
          process.off('message', onMessage);
          process.off('disconnect', onDisconnect);
        };
      },
    });
  }
  let token;
  if (file === undefined) {
    token =
      env[TELEGRAM_TOKEN_ENV] === undefined || env[TELEGRAM_TOKEN_ENV] === ''
        ? null
        : env[TELEGRAM_TOKEN_ENV];
  } else {
    try {
      token = await loadCredentialFile({ file, stateDir: paths.stateDir });
    } catch (error) {
      // Only the selected-file credential classification is reported, and only to
      // this attempt's launching parent. The existing error and exit behavior is
      // unchanged: the report is a diagnostic, not a recovery path.
      reportStartupCredentialFailure(error, startupDeadlineAt);
      admission?.close();
      childClaim?.release();
      throw error;
    }
  }
  // A foreground start needs no report channel once the credential is usable. An
  // automatic attempt keeps this exact channel open through the runtime startup so
  // every admission boundary can be decided by the launching attempt.
  if (admission === null) closeStartupReportChannel();
  const telegram = token === null ? null : createTelegramClient({ token });
  let runtime;
  try {
    runtime = await startPortableRuntime({
      paths,
      config,
      telegram,
      logger,
      secure: true,
      startupDeadlineAt,
      loadEnrollmentAdapter: enrollmentAdapterLoader,
      admission,
      claim: childClaim?.claim ?? null,
      recovery,
    });
  } finally {
    admission?.close();
    // The shared claim mapping and transferred handles are released once the
    // runtime has started (or failed); process exit is not attempt cleanup.
    childClaim?.release();
    closeStartupReportChannel();
  }

  stdout.write(`proceed-mcp: broker ready on https://127.0.0.1:${runtime.port}\n`);
  stdout.write(`proceed-mcp: state directory ${paths.stateDir}\n`);
  if (telegram === null) {
    stderr.write(`proceed-mcp: Telegram unavailable: no token was supplied; local broker only\n`);
  }
  // An authenticated stop drains the same runtime as Ctrl+C, so either ending
  // completes the same graceful stop.
  await Promise.race([waitForSignal(), runtime.stopped]);
  await runtime.stop();
  stdout.write('proceed-mcp: broker stopped\n');
  return EXIT_CODE.OK;
}

// Explicit, create-only provisioning (design sections 1-3). The token arrives
// only through private interactive input or the existing nonterminal stdin route,
// no broker is started, and the destination is never overwritten, truncated,
// deleted or read for comparison.
//
// Provisioning arguments carry paths only, never token values, so screening
// happens before the shared parser: an unsupported option, a positional or a
// repeated flag is refused without reproducing whatever it carried.
function screenProvisionArguments(argv) {
  const valueOptions = new Set(['state-dir', TOKEN_FILE_OPTION]);
  const refused = () =>
    invalidArgument(
      'telegram provision accepts only --token-stdin, --telegram-token-file and --state-dir; the token is never a command argument',
    );
  for (let index = 0; index < argv.length; index += 1) {
    const argument = argv[index];
    if (argument === '--') {
      if (index + 1 < argv.length) throw refused();
      continue;
    }
    if (argument.startsWith('--') && argument.length > 2) {
      const name = argument.slice(2);
      if (name === 'token-stdin') continue;
      if (!valueOptions.has(name)) throw refused();
      index += 1;
      continue;
    }
    throw refused();
  }
}

async function runProvision(argv, { stdout, stderr, stdin, env }) {
  screenProvisionArguments(argv);
  const { positionals, options, flags } = parseArguments(argv, {
    valueOptions: ['state-dir', TOKEN_FILE_OPTION],
    flagOptions: ['token-stdin'],
  });
  if (positionals.length > 0) {
    throw invalidArgument(
      'telegram provision accepts no positional arguments; the token is never a command argument',
    );
  }
  const requested = options.get(TOKEN_FILE_OPTION);
  if (requested !== undefined) validateCredentialFileOption(requested);

  const paths = commandStatePaths(options, env);
  await loadPortableConfiguration(paths);
  const file =
    requested === undefined ? defaultCredentialFile({ stateDir: paths.stateDir }) : requested;
  // Every prerequisite that must hold before a secret is supplied is checked
  // first: a missing state, an unsafe or separated destination, an existing
  // destination or an unusable private facility never consumes token input.
  await verifyCredentialProvisioning({ file, stateDir: paths.stateDir });
  const token = flags.has('token-stdin')
    ? await readTokenFromStdin(stdin)
    : await readTokenFromTerminal(stdin, { stderr, prompt: PROVISION_PROMPT });
  await provisionCredentialFile({ file, stateDir: paths.stateDir, token });
  stdout.write(
    `Provisioned the automatic-startup Telegram credential at ${file} (value not shown).\n` +
      'This file is ordinary plaintext, not encrypted and not restricted to your account: any principal\n' +
      'whose OS access permits reading it can obtain the token. Local persistence is not proof of Telegram\n' +
      'validity, pairing or approval.\n' +
      'The broker alone loads it; do not pass the token to the MCP adapter environment.\n',
  );
  return EXIT_CODE.OK;
}

async function runTelegramCommand(argv, context) {
  const [subcommand, ...rest] = argv;
  if (subcommand !== 'provision') {
    throw invalidArgument('telegram supports only "provision"');
  }
  return runProvision(rest, context);
}

// Create-only operator credential (design section 1). The command takes a path,
// never a secret; it refuses an existing destination, reports only the nonsecret
// destination and public fingerprint, and neither enrolls the key nor approves
// work.
async function runHarnessKeygen(argv, { stdout, env }) {
  const { positionals, options } = parseArguments(argv, {
    valueOptions: ['state-dir', 'operator-key-file'],
  });
  noPositionals(positionals, 'harness keygen');
  requireOptions(options, ['operator-key-file']);
  const file = validateOperatorKeyFileOption(options.get('operator-key-file'));
  const paths = commandStatePaths(options, env);
  const result = await createOperatorKeyFile({ file, stateDir: paths.stateDir });
  stdout.write(
    [
      `Operator credential written to ${result.file} (value not shown).`,
      `Operator key fingerprint (key_id): ${result.keyId}`,
      'This file is owner-only and not encrypted; other processes using the same account can read it.',
      'Keep it outside repositories and MCP configuration, and load it only in the trusted local TUI.',
      'The key is not enrolled yet and approves no work. In the paired private chat, send',
      '"/harness <enrollment_id>" from the TUI setup and confirm only the matching fingerprint.',
      '',
    ].join('\n'),
  );
  return EXIT_CODE.OK;
}

async function runHarnessCommand(argv, context) {
  const [subcommand, ...rest] = argv;
  if (subcommand !== 'keygen') {
    throw invalidArgument('harness supports only "keygen"');
  }
  return runHarnessKeygen(rest, context);
}

// Automatic startup selects a source only for an admitted cold launch: an absent
// or exactly empty environment value is not a source and leaves the default file.
function environmentTokenProblem() {
  const error = blockedPrerequisite(
    environmentCredentialGuidance(),
    'TELEGRAM_CREDENTIAL_UNAVAILABLE',
  );
  // Private provenance only: this is the parent's own environment input, rejected
  // before any child exists. No accepted report can exist for this attempt, so the
  // public classification stays the same while callers keep this message instead of
  // the selected-file repair wording.
  error.credentialProvenance = ENVIRONMENT_CREDENTIAL_PROVENANCE;
  return error;
}

function environmentTokenFrom(env) {
  const value = env[TELEGRAM_TOKEN_ENV];
  if (value === undefined || value === '') return null;
  if (typeof value !== 'string' || value.length > MAX_ENVIRONMENT_TOKEN_BYTES) {
    throw environmentTokenProblem();
  }
  for (let index = 0; index < value.length; index += 1) {
    const code = value.charCodeAt(index);
    if (code < 0x21 || code > 0x7e) throw environmentTokenProblem();
  }
  return value;
}

// Launch the installed broker entry point from this same package using the
// current runtime executable and one selected source. Selection happens only for
// an admitted cold launch, so reusing a matching healthy broker loads, validates
// or defaults nothing: an explicitly selected file wins, then a nonempty command
// environment value, then the existing default file. A selected-source failure
// never falls back, and only the selected environment value travels to the child,
// never into arguments or a serialized launch description.
function launchAutomaticBroker({
  paths,
  file,
  env,
  deadlineAt,
  attempt = null,
  recovery = null,
  deadlineTicks = null,
}) {
  const environmentToken = file === undefined ? environmentTokenFrom(env) : null;
  const selectedFile =
    file ??
    (environmentToken === null ? defaultCredentialFile({ stateDir: paths.stateDir }) : null);
  const args =
    environmentToken === null
      ? ['serve', '--telegram-token-file', selectedFile, '--state-dir', paths.stateDir]
      : ['serve', '--secure-local', '--state-dir', paths.stateDir];
  // The retained-record recovery candidate is prepared by the admitted native
  // launch, which synchronously creates the shared effect-claim cell and returns
  // the parent's closeable claim before any blocking process work is scheduled.
  // The actual CreateProcessW and bootstrap transfer run on the addon's worker
  // thread through `start`, so a slow launch never holds this advisor's
  // settlement boundary. The selected child environment preserves ordinary
  // configuration and credential-source selection; it is passed opaquely and
  // never inspected. CreateProcessW receives the exact installed Node runtime as
  // the executable and this package's entry point as the first child argument,
  // matching the ordinary `spawn(process.execPath, [entry, ...args])` launch.
  if (recovery !== null && recovery !== undefined) {
    try {
      return prepareOwnershipLaunch({
        adapter: loadNativeOwnershipAdapter(),
        command: process.execPath,
        args: [packageEntryPoint(), ...args],
        cwd: PACKAGE_ROOT,
        attempt,
        deadlineTicks,
        environment: automaticChildEnvironment({
          environment: env,
          environmentToken,
          deadlineAt,
          attempt,
          recovery,
          includeAttempt: false,
        }),
      });
    } catch (error) {
      if (error?.name === 'CliError') throw error;
      throw blockedPrerequisite(
        'the recovery broker could not be launched for automatic startup; inspect "proceed-mcp status" before a new attempt (BROKER_UNAVAILABLE)',
        'BROKER_UNAVAILABLE',
      );
    }
  }
  try {
    return spawnDetachedBroker({
      executable: packageEntryPoint(),
      args,
      cwd: PACKAGE_ROOT,
      environment: env,
      environmentToken,
      deadlineAt,
      attempt,
      recovery,
    });
  } catch {
    // A synchronous launch failure becomes a fixed availability classification,
    // never raw spawn arguments, options or an environment dump.
    throw blockedPrerequisite(
      'the broker could not be launched for automatic startup; inspect "proceed-mcp status" before a new attempt (BROKER_UNAVAILABLE)',
      'BROKER_UNAVAILABLE',
    );
  }
}

async function runPair(argv, { stdout, env }) {
  const { positionals, options } = parseArguments(argv, {
    valueOptions: ['state-dir', TOKEN_FILE_OPTION],
  });
  noPositionals(positionals, 'pair');

  const attemptStart = performance.now();
  const { file, paths, config, control } = await withinStartupBudget(attemptStart, async () => {
    const { file } = tokenFileFrom(options, env);
    const paths = commandStatePaths(options, env);
    const config = await loadPortableConfiguration(paths);
    const control = await readLocalCredential(
      paths.controlCredentialFile,
      'the control credential',
    );
    return { file, paths, config, control };
  });

  // Design sections 1 and 3: pairing ensures the same shared broker availability
  // before the control-authenticated challenge, so an initial pairing needs no
  // manual broker terminal. A secure foreground broker is reused without a token
  // file, and a launch candidate still races on the exclusive ownership record.
  let record;
  try {
    record = await awaitSecureAvailability({
      lockFile: paths.brokerLockFile,
      port: config.broker.port,
      token: control,
      budgetMs: remainingStartupBudget(attemptStart),
      launch: ({ deadlineAt, attempt, recovery }) =>
        launchAutomaticBroker({ paths, file, env, deadlineAt, attempt, recovery }),
    });
  } catch (error) {
    // The parent's own environment input is its own classification: no child ran and
    // no report exists, so the environment-specific message travels unchanged.
    if (error?.credentialProvenance === ENVIRONMENT_CREDENTIAL_PROVENANCE) throw error;
    // This entry point renders the shared credential repair wording itself, so an
    // accepted child report and a selected-source failure use the same guidance.
    // Nothing is inspected, retried or switched before that diagnostic.
    if (error?.code !== 'TELEGRAM_CREDENTIAL_UNAVAILABLE') throw error;
    throw blockedPrerequisite(
      credentialRepairGuidance({ explicitFile: file !== undefined }),
      'TELEGRAM_CREDENTIAL_UNAVAILABLE',
    );
  }

  let response;
  try {
    response = await secureExchange({
      lock: record,
      token: control,
      method: 'POST',
      path: '/v1/pairing',
      body: {},
      // The ordinary exchange spends the remaining original attempt budget, so
      // slow protected reads are charged to the deadline this call already holds.
      timeoutMs: remainingStartupBudget(attemptStart),
    });
  } catch (error) {
    throw channelCliFailure(error);
  }
  // The challenge is the operator's own new setup material, written only after the
  // broker's committed response: no partial code and no paired-success claim.
  const challenge = pairingChallengeFrom(response);
  stdout.write(`Pairing code: ${challenge.code}\nExpires at: ${challenge.expiresAt}\n`);
  return EXIT_CODE.OK;
}

// Design section 3: one stdio MCP server for the operator-selected transport
// principal. Only schema-2 owner state is read, and only that owner's protected
// credential; no harness URL, password, host admission or proprietary metadata is
// needed to serve the catalog, and stdout is left to protocol messages alone. Tool
// execution uses that credential against the configured loopback broker port, so
// preparation reserves real authority and the waiting call is bounded by its caller
// rather than by a product-internal exchange deadline. One availability attempt
// starts at adapter launch: it never blocks initialization or catalog traffic, and
// broker-dependent calls await its shared result. The adapter passes only the
// nonsecret credential path to a detached broker child; it never opens that file.
async function runMcp(argv, { env }) {
  const { positionals, options } = parseArguments(argv, {
    valueOptions: ['state-dir', 'owner', 'harness-id', TOKEN_FILE_OPTION],
  });
  noPositionals(positionals, 'mcp');
  requireOptions(options, ['owner']);

  // Opting this adapter into the configured host namespace is explicit: the
  // harness identity is validated here and only transport metadata may name the
  // session route. Omission keeps Telegram-only behavior.
  const harnessId = options.get('harness-id');
  if (harnessId !== undefined) {
    const problem = harnessIdProblem(harnessId);
    if (problem !== null) throw invalidArgument(problem);
  }

  // The one availability attempt starts at adapter launch: prerequisites, launch
  // and adoption all share this original budget.
  const attemptStart = performance.now();
  const { file, paths, config, credential } = await withinStartupBudget(attemptStart, async () => {
    const { file } = tokenFileFrom(options, env);
    const paths = commandStatePaths(options, env);
    const config = await loadPortableConfiguration(paths);
    const ownerId = options.get('owner');
    const owner = config.owners.find((entry) => entry.owner_id === ownerId);
    if (owner === undefined) {
      throw invalidArgument(
        `owner ${ownerId} is not configured; run "proceed-mcp owner add ${ownerId} --label <label>"`,
      );
    }
    // Fail closed when the principal has no usable authority: a missing or
    // damaged owner credential is a startup blocker. The value authorizes broker
    // calls only, so it is never logged, returned or written anywhere.
    const credential = await readOwnerCredential(
      paths.ownerCredentialFile(owner.owner_id),
      owner.owner_id,
    );
    return { file, paths, config, credential };
  });
  const controller = new AbortController();
  const attemptBudget = remainingStartupBudget(attemptStart);
  // One shared in-flight attempt per adapter: concurrent broker-dependent calls
  // wait on the same bounded attempt, an authenticated record is reused, and a
  // later normal call starts a fresh bounded attempt once the previous attempt has
  // settled as failed and that failure has been reported. Retained-record recovery
  // is admitted only through this normal configured MCP startup.
  let adoptedAvailability = null;
  let currentAttempt = null;
  let failureReported = false;
  const startAttempt = () =>
    awaitSecureAvailability({
      lockFile: paths.brokerLockFile,
      port: config.broker.port,
      token: credential,
      budgetMs: attemptBudget,
      signal: controller.signal,
      admitRetainedRecovery: true,
      launch: ({ deadlineAt, attempt, recovery }) =>
        launchAutomaticBroker({ paths, file, env, deadlineAt, attempt, recovery }),
      launchRecovery: ({ deadlineAt, attempt, recovery, deadlineTicks }) =>
        launchAutomaticBroker({
          paths,
          file,
          env,
          deadlineAt,
          attempt,
          recovery,
          deadlineTicks,
        }),
    });
  const acquireAvailability = () => {
    if (adoptedAvailability !== null) return Promise.resolve(adoptedAvailability);
    if (currentAttempt !== null) {
      // A failed attempt that no call has reported yet is reported first; only a
      // later call clears it and starts again, so one call never double-launches.
      if (!failureReported) return currentAttempt;
      currentAttempt = null;
      failureReported = false;
    }
    const pending = startAttempt();
    currentAttempt = pending;
    pending.then(
      (record) => {
        adoptedAvailability = record;
        if (currentAttempt === pending) currentAttempt = null;
      },
      () => {
        if (currentAttempt === pending) failureReported = false;
      },
    );
    return pending;
  };
  const availability = {
    acquire: acquireAvailability,
    reportFailure() {
      if (currentAttempt !== null) failureReported = true;
    },
  };
  // Begin the first attempt at adapter launch so discovery never waits for the
  // first broker-dependent call. A failure is reported through that call, never as
  // a process crash during initialization.
  acquireAvailability().catch(() => {});

  const client = gateClient(
    createSecureLocalClient({
      port: config.broker.port,
      lockFile: paths.brokerLockFile,
      token: credential,
      // One construction-time snapshot of the remaining original startup budget:
      // this long-lived adapter holds no per-command deadline, so recomputing a
      // remainder per request would shrink toward zero and refuse a healthy exchange.
      timeoutMs: remainingStartupBudget(attemptStart),
    }),
    availability,
    { explicitFile: file !== undefined },
  );
  // The waiting call is caller-bounded: it installs no product-internal exchange
  // deadline, because one broker poll turnover is slower than an ordinary management
  // exchange and only the caller's own limits end the wait.
  const waitClient = gateClient(
    createSecureLocalClient({
      port: config.broker.port,
      lockFile: paths.brokerLockFile,
      token: credential,
      mode: 'caller',
    }),
    availability,
    { explicitFile: file !== undefined },
  );

  // The executor owns this adapter's private registration: it is created lazily by
  // the first implemented call, renewed while the adapter lives, and released here.
  // Closing stdin fences new work immediately and one close covers ordinary and
  // lifecycle traffic under the single shutdown budget.
  const executor = createToolExecutor({
    client,
    waitClient,
    registration: createRegistrationBinding({ client }),
    harnessId: harnessId ?? null,
  });
  try {
    await runMcpServer({
      execute: executor.execute,
      // The one successful-write report for an eligible original wait outcome: the
      // executor selects eligibility, and the report never delays or repeats this result.
      onResultWritten: (message, response) => executor.reportWritten(response.result),
      onInputClosed: () => {
        // EOF abandons discovery immediately; a launched detached candidate keeps
        // its own finite startup responsibility.
        controller.abort();
        void executor.close();
      },
    });
  } finally {
    controller.abort();
    await executor.close();
  }
  return EXIT_CODE.OK;
}

// Design section 7 human status: the transport principal and a display-only caller
// label replace the retired origin/session fields. A pending resolution only records
// that no decision exists yet, so presentation wording follows the broker-reported
// Telegram state instead of assuming an unsent message; a waiting presentation is
// described as waiting, never as human receipt, and an expired request is an explicit
// non-approval closure. Nothing here claims Events, delivery or approval.
const NEXT_ACTION = {
  pending: 'wait for the pending Telegram presentation; it is not yet sent',
  sent: 'wait for the paired human to select Approve, Reject or Respond',
  expired: 'create a new approval request if approval is still needed',
  approved: 'review the recorded resolution and its delivery state before relying on it',
  rejected: 'review the recorded resolution and its delivery state before relying on it',
  responded: 'review the recorded response and its delivery state before relying on it',
  cancelled: 'create a new approval request if approval is still needed',
};

// Selected presentation notes (proposal C3 Product-Copy Annex): the note follows the
// recorded presentation state, never token presence or a presumed receipt.
const PRESENTATION_NOTE = {
  pending: 'Presentation is still pending: not yet sent, and no decision was recorded.',
  sent: 'Telegram accepted a question message. Human receipt is not confirmed, and no decision was recorded.',
  failed:
    'A Telegram presentation attempt failed. No successful message mapping is recorded, and no decision was recorded.',
};

function pendingNote(request) {
  const note =
    PRESENTATION_NOTE[request.telegram_state] ??
    'No decision was recorded; review the recorded Telegram state above.';
  return `  ${note}`;
}

// Next action for a pending request depends on the reported presentation state, so an
// already-sent or failed presentation is never advised to wait for an unsent message.
function nextActionFor(request) {
  if (request.resolution !== 'pending') {
    return NEXT_ACTION[request.resolution] ?? 'review the recorded state above';
  }
  if (request.telegram_state === 'pending') return NEXT_ACTION.pending;
  return request.telegram_state === 'sent'
    ? NEXT_ACTION.sent
    : 'review the recorded Telegram and delivery state above';
}

function describeRequest(request) {
  const lines = [
    `${request.request_id}  ${request.resolution}`,
    `  owner_id=${request.owner_id}`,
    `  session_label=${JSON.stringify(request.session_label)}` +
      '  (display only; not a verified session identity)',
    `  action=${JSON.stringify(request.action)}`,
    `  expires=${request.expires_at}`,
    `  resolution=${request.resolution}  telegram_state=${request.telegram_state}` +
      `  delivery_state=${request.delivery_state}`,
    ...(request.delivery_error === null || request.delivery_error === undefined
      ? []
      : [`  delivery_error=${request.delivery_error.code}: ${request.delivery_error.message}`]),
  ];
  if (request.resolution === 'pending') {
    lines.push(pendingNote(request));
  }
  if (request.resolution === 'expired') {
    lines.push('  Expired is a non-approval outcome: this request closed without a decision.');
  }
  // One shared recorded-outcome composition: the committed resolution selects the
  // prefix and the current ledger the suffix, so status restates no second wording.
  const outcome = renderPortableHumanOutcome(request.resolution, request.delivery_state);
  if (outcome !== null) lines.push(`  ${outcome}`);
  lines.push(`  next action: ${nextActionFor(request)}`);
  return lines.join('\n');
}

async function runStatus(argv, { stdout, env }) {
  const { positionals, options, flags } = parseArguments(argv, {
    valueOptions: ['state-dir', 'request'],
    flagOptions: ['json'],
  });
  noPositionals(positionals, 'status');

  // One command deadline, started after argument validation and before the first
  // state read, supplies the ordinary exchange budget below.
  const commandStart = performance.now();
  const paths = commandStatePaths(options, env);
  const config = await loadPortableConfiguration(paths);
  const control = await readLocalCredential(paths.controlCredentialFile, 'the control credential');
  const record = await secureRecordOrThrow(paths.brokerLockFile);

  let response;
  try {
    response = await secureExchange({
      lock: record,
      token: control,
      method: 'GET',
      path: '/v1/status',
      timeoutMs: remainingStartupBudget(commandStart),
    });
  } catch (error) {
    throw channelCliFailure(error);
  }
  if (response.status !== 200) throw failureFromResponse(response);

  let requests = Array.isArray(response.body.requests) ? response.body.requests : [];
  const wanted = options.get('request');
  if (wanted !== undefined) {
    requests = requests.filter((request) => request.request_id === wanted);
    if (requests.length === 0) throw invalidArgument(`no request ${wanted} in this broker`);
  }

  // The versioned CLI document carries requests only: the broker details and
  // any future pairing/delivery state stay out of this stable machine shape.
  if (flags.has('json')) {
    stdout.write(`${JSON.stringify({ schema_version: 1, requests }, null, 2)}\n`);
    return EXIT_CODE.OK;
  }

  stdout.write(
    [
      `Broker ${response.body.broker?.pid} on port ${response.body.broker?.port}`,
      requests.length === 0 ? 'No requests.' : requests.map(describeRequest).join('\n'),
      '',
    ].join('\n'),
  );
  return EXIT_CODE.OK;
}

async function runRetry(argv, { env }) {
  const { positionals, options } = parseArguments(argv, { valueOptions: ['state-dir'] });
  if (positionals.length !== 1) {
    throw invalidArgument('retry requires exactly one request_id');
  }

  // Same shape as `status`: one command deadline supplies the exchange budget.
  const commandStart = performance.now();
  const paths = commandStatePaths(options, env);
  await loadPortableConfiguration(paths);
  const control = await readLocalCredential(paths.controlCredentialFile, 'the control credential');
  const record = await secureRecordOrThrow(paths.brokerLockFile);

  let response;
  try {
    response = await secureExchange({
      lock: record,
      token: control,
      method: 'POST',
      path: `/v1/requests/${encodeURIComponent(positionals[0])}/retry`,
      body: {},
      timeoutMs: remainingStartupBudget(commandStart),
    });
  } catch (error) {
    throw channelCliFailure(error);
  }
  unavailableResponse(response);
  return EXIT_CODE.OK;
}

// Explicit operator stop (design section 6): authenticate and match the instance,
// then request graceful stop. It never signals a recorded PID, never sends a
// control Bearer to establish listener identity, and treats only a definitely
// absent record plus an explicit connection refusal as an idempotent success.
async function runStop(argv, { stdout, env }) {
  const { positionals, options } = parseArguments(argv, { valueOptions: ['state-dir'] });
  noPositionals(positionals, 'stop');

  // Design section 6: the whole 30000 ms command budget covers prerequisites and
  // the final success check, not just the shutdown exchange. Every phase is
  // admitted only while real time remains, and no phase gets a fresh clamp that
  // would hide an expired caller budget.
  const deadline = performance.now() + STOP_BUDGET_MS;
  const remaining = () => deadline - performance.now();
  const ensureBudget = () => {
    if (remaining() <= 0) {
      throw blockedPrerequisite(
        'the broker stop was not confirmed in time; ownership is preserved (BROKER_STOP_TIMEOUT)',
        'BROKER_STOP_TIMEOUT',
      );
    }
  };

  const paths = commandStatePaths(options, env);
  ensureBudget();
  const config = await loadPortableConfiguration(paths);
  ensureBudget();
  const control = await readLocalCredential(paths.controlCredentialFile, 'the control credential');
  ensureBudget();

  const record = await readSecureOwnership(paths.brokerLockFile);
  // An uncancellable read that settles after the deadline is not success and may
  // not admit the occupancy probe.
  ensureBudget();
  if (record.absent === true) {
    const probe = await probeOccupancy(config.broker.port, {
      timeoutMs: Math.min(PROBE_TIMEOUT_MS, Math.max(1, remaining())),
    });
    ensureBudget();
    if (probe === 'refused') {
      stdout.write('No broker is running for this state directory.\n');
      return EXIT_CODE.OK;
    }
    throw startupConflict(
      'the configured port is occupied without a matching ownership record (BROKER_INSTANCE_CONFLICT)',
    );
  }
  if (record.schemaVersion === 1) throw legacyUpgrade();

  // Readiness is admitted over the secure channel first; a stop never sends a
  // control credential to an endpoint that has not proven the channel.
  let readiness;
  try {
    readiness = await secureExchange({
      lock: record,
      token: control,
      method: 'GET',
      path: '/v1/ready',
      timeoutMs: Math.min(1000, Math.max(1, remaining())),
      maxBytes: 16_384,
    });
  } catch (error) {
    throw channelCliFailure(error);
  }
  ensureBudget();
  if (readiness.status !== 200 || lifecycleEnvelopeProblem(readiness.body, record) !== null) {
    throw startupConflict(
      'the broker did not confirm matching readiness (BROKER_INSTANCE_CONFLICT)',
    );
  }

  let accepted;
  try {
    accepted = await secureExchange({
      lock: record,
      token: control,
      method: 'POST',
      path: '/v1/shutdown',
      body: { instance: record.instance },
      timeoutMs: Math.max(1, remaining()),
      maxBytes: 16_384,
    });
  } catch (error) {
    throw channelCliFailure(error);
  }
  // Expiry while the shutdown exchange was pending refuses the result instead of
  // treating a late 202 as an accepted stop.
  ensureBudget();
  if (accepted.status === 409) {
    throw startupConflict(
      'the broker instance changed before stop was accepted (BROKER_INSTANCE_CONFLICT)',
    );
  }
  if (accepted.status !== 202) throw failureFromResponse(accepted);
  if (
    accepted.body?.schema_version !== 1 ||
    accepted.body?.instance !== record.instance ||
    accepted.body?.stopping !== true
  ) {
    throw startupConflict(
      'the broker returned no supported stop acceptance (BROKER_INSTANCE_CONFLICT)',
    );
  }

  // A 202 means stop accepted, not complete: wait for the exact record to
  // disappear and the matching listener to cease, without force-killing anything.
  for (;;) {
    // The polling delay may consume the last of the budget: a continuation that
    // starts after expiry cannot open another protected read.
    ensureBudget();
    const current = await readSecureOwnership(paths.brokerLockFile);
    ensureBudget();
    if (current.absent === true) {
      const probe = await probeOccupancy(config.broker.port, {
        timeoutMs: Math.min(PROBE_TIMEOUT_MS, Math.max(1, remaining())),
      });
      // An expired observation is not an idempotent success.
      ensureBudget();
      if (probe === 'refused') {
        stdout.write('Broker stopped.\n');
        return EXIT_CODE.OK;
      }
    }
    ensureBudget();
    await delay(Math.min(100, Math.max(1, remaining())));
  }
}

async function dispatch(argv, context) {
  const [command, ...rest] = argv;

  if (command === undefined) {
    context.stdout.write(USAGE);
    return EXIT_CODE.INVALID;
  }
  if (command === '--help' || command === '-h' || command === 'help') {
    context.stdout.write(USAGE);
    return EXIT_CODE.OK;
  }
  if (command === 'init') return runInit(rest, context);
  if (command === 'owner') return runOwnerCommand(rest, context);
  if (command === 'origin') return runOriginCommand(rest, context);
  if (command === 'telegram') return runTelegramCommand(rest, context);
  if (command === 'harness') return runHarnessCommand(rest, context);
  if (command === 'serve') return runServe(rest, context);
  if (command === 'pair') return runPair(rest, context);
  if (command === 'mcp') return runMcp(rest, context);
  if (command === 'stop') return runStop(rest, context);
  if (command === 'status') return runStatus(rest, context);
  if (command === 'retry') return runRetry(rest, context);

  throw invalidArgument(
    `unknown command "${command}"; run "proceed-mcp --help" for the commands in this build`,
  );
}

export async function run(argv, io) {
  // Only the standalone executable has no injected io; an embedding caller always
  // supplies streams and receives the exit code instead.
  const standalone = io === undefined;
  io = io ?? {};
  const stdout = io.stdout ?? process.stdout;
  const stderr = io.stderr ?? process.stderr;
  const env = io.env ?? process.env;
  const stdin = io.stdin ?? process.stdin;

  try {
    return await dispatch(argv, { stdout, stderr, env, stdin });
  } catch (error) {
    if (error instanceof CliError) {
      const message = `proceed-mcp: ${error.message}\n`;
      if (standalone && error.expiredWhilePending === true) {
        // The documented startup deadline is stricter than an uncancellable pending
        // prerequisite read. No detached process, ownership record or secret write
        // exists at this point, so the standalone command ends exactly at its
        // deadline with a synchronous diagnostic rather than waiting past it.
        try {
          writeSync(2, message);
        } catch {
          /* stderr is unavailable; the exit code still classifies the failure */
        }
        process.exit(error.exitCode);
      }
      stderr.write(message);
      return error.exitCode;
    }
    stderr.write(`proceed-mcp: unexpected failure: ${error?.message ?? 'unknown error'}\n`);
    return EXIT_CODE.STORAGE;
  }
}
