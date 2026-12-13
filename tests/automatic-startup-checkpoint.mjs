// TEST ONLY. Executable safety checkpoint, not full feature or live Telegram proof.
// Active delta: Automatic broker availability for normal MCP use.
// Architecture: design.md sections 1-6, especially STARTUP-BOUNDARY-001.
// Run only through the isolated Ubuntu/Node environment documented in tasks.md.
import assert from 'node:assert/strict';
import { randomBytes, createHash } from 'node:crypto';
import {
  readFile,
  writeFile,
  mkdir,
  stat,
  chmod,
  rm,
  readdir,
  symlink,
  link,
  realpath,
} from 'node:fs/promises';
import { writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import net from 'node:net';
import tls from 'node:tls';
import http from 'node:http';
import { rpcPeer } from './support/spike-rpc.mjs';
import { success, question, authority } from './support/portable-waiting.mjs';
import { awaitSecureAvailability } from '../src/broker/availability.js';
import { cert, key as certificateKey } from './fixtures/automatic-startup-certificate.mjs';
import {
  context,
  listen,
  freePort,
  until,
  absent,
  refused,
  lockAt,
  exchange,
  profile,
  identity,
  assertJournalOwnership,
} from './support/automatic-startup.mjs';

const token = 'SYNTHETIC_CHECKPOINT_NOT_A_TELEGRAM_TOKEN';
const root = process.env.PROCEED_TEST_FIXTURES;
// One native Windows interruption case runs only on a disposable Windows 11 x64
// host under the exact pinned runtime. The isolated container path below keeps its
// unchanged Linux, Ubuntu and PID-namespace gates.
const windowsInterruption = process.argv.includes('--windows-interruption-only');
if (windowsInterruption) {
  assert.equal(process.platform, 'win32', 'BLOCKED: native Windows proof required');
  assert.equal(process.arch, 'x64', 'BLOCKED: x64 runtime required');
  assert.equal(process.versions.node, '24.22.2', 'BLOCKED: exact Node 24.22.2 runtime required');
  assert.ok(
    typeof root === 'string' && root.length > 0,
    'BLOCKED: run-owned fixture root required',
  );
} else {
  assert.equal(
    process.platform,
    'linux',
    'BLOCKED: checkpoint requires isolated Linux, not Windows spawn',
  );
  assert.equal(process.versions.node, '24.22.2', 'BLOCKED: exact Node 24.22.2 runtime required');
  assert.ok(
    /^ID=ubuntu$/m.test(await readFile('/etc/os-release', 'utf8')) &&
      /^VERSION_ID="24.04"$/m.test(await readFile('/etc/os-release', 'utf8')),
    'BLOCKED: Ubuntu 24.04 required',
  );
  assert.equal(
    root,
    '/fixtures',
    'BLOCKED: run-owned /fixtures mount required, no host-home fallback',
  );
  assert.equal(
    process.env.PROCEED_TEST_ISOLATED_PID_NAMESPACE,
    '1',
    'BLOCKED: operations must attest owned disposable PID namespace',
  );
}
const c = await context(root);
const namespaceBaseline = windowsInterruption
  ? null
  : new Set((await readdir('/proc')).filter((name) => /^\d+$/.test(name)));
c.secrets.push(token);
const results = [];
let provisioningExitCodes = [];
let current = 'setup',
  assertions = false,
  cleanup = false,
  state;
let stopped = false;
let windowsProofDetail = null;
// Fixed adapter-end classification for the one diagnostic interruption
// repetition. Only these product tool codes are retained; any other value stays
// the existing generic marker, so no product message or identifier is published.
const FIXED_TOOL_CODES = new Set([
  'BROKER_INSTANCE_CONFLICT',
  'BROKER_NOT_READY',
  'BROKER_UNAVAILABLE',
  'INVALID_ARGUMENT',
  'STORAGE_FAILURE',
  'UNSUPPORTED_HOST',
]);
// The same closed startup-phase set the test preload records on the exit event.
// Only these tokens reach the sanitized summary; any other value is UNKNOWN.
const FIXED_STARTUP_PHASES = new Set([
  'initial',
  'credential-access',
  'enrollment-access',
  'ownership-record-access',
  'journal-access',
  'ready-publication',
]);
// The same closed handled-class set the test preload extracts at the existing
// handled CLI diagnostic boundary. Only these tokens reach the sanitized
// summary; any other value, or no token, is UNKNOWN.
const FIXED_STARTUP_ERROR_CODES = new Set([
  'BROKER_INSTANCE_CONFLICT',
  'BROKER_RECOVERY_UNCERTAIN',
  'BROKER_STARTUP_TIMEOUT',
  'BROKER_UNAVAILABLE',
  'INVALID_ARGUMENT',
  'INVALID_NATIVE_LAUNCH_REQUEST',
  'INVALID_PARTICIPATION_EVIDENCE',
  'LIFETIME_LOCK_UNAVAILABLE',
  'PREREQUISITE_UNAVAILABLE',
  'PROTECTION_UNVERIFIED',
  'STATE_NOT_OWNED',
  'STORAGE_FAILURE',
  'TELEGRAM_CREDENTIAL_UNAVAILABLE',
  'EACCES',
  'EBUSY',
  'EEXIST',
  'EIO',
  'EISDIR',
  'EMFILE',
  'ENFILE',
  'ENOENT',
  'ENOSPC',
  'ENOTDIR',
  'EPERM',
]);
const outerTimer = setTimeout(() => {
  if (windowsInterruption) {
    // No enclosing container removes a namespace here. Kill only processes this
    // run observed itself launching, then leave the bounded failure evidence.
    void (async () => {
      try {
        const events = (await readFile(c.manifest, 'utf8'))
          .trim()
          .split('\n')
          .filter(Boolean)
          .map(JSON.parse);
        for (const pid of new Set(events.filter((e) => e.event === 'start').map((e) => e.pid))) {
          try {
            process.kill(pid, 'SIGKILL');
          } catch {
            /* already absent */
          }
        }
      } catch {
        /* no manifest or unreadable run state */
      }
      writeFileSync(
        join(c.evidence, 'phase.json'),
        JSON.stringify({ phase: current, timeout: true, cleanup: 'UNVERIFIED' }),
      );
      writeFileSync(
        join(c.directory, 'progress.json'),
        JSON.stringify({ phase: current, assertions: false, cleanup: 'UNVERIFIED', timeout: true }),
      );
      process.exit(1);
    })();
    return;
  }
  writeFileSync(
    '/evidence/phase.json',
    JSON.stringify({ phase: current, timeout: true, cleanup: 'UNVERIFIED' }),
  );
  writeFileSync(
    join(c.directory, 'progress.json'),
    JSON.stringify({ phase: current, assertions: false, cleanup: 'UNVERIFIED', timeout: true }),
  );
  // The enclosing owned container must still remove its namespace. No unknown PID kill.
  process.exit(1);
}, 540000);

async function check(id, work, { independent = false } = {}) {
  const selected = process.argv
    .find((value) => value.startsWith('--remaining-cases='))
    ?.split('=')[1];
  if (
    selected &&
    !['AUTO-TLS-PLATFORM', 'AUTO-JOURNAL-OBSERVER-CONTROL'].includes(id) &&
    !selected.split(',').includes(id)
  )
    return;
  current = id;
  await c.progress(id);
  try {
    await work();
  } catch (error) {
    if (!independent) throw error;
    const location = /automatic-startup-remaining\.mjs:(\d+):/.exec(error.stack ?? '');
    if (location)
      await writeFile(
        `/evidence/${id}-failure.json`,
        JSON.stringify({ line: Number(location[1]) }),
      );
    results.push({ id, status: 'FAIL' });
    return;
  }
  results.push({ id, status: 'PASS' });
}

async function setupState(name) {
  const path = join(c.directory, name);
  assert.equal((await c.cli(['init'], { state: path })).code, 0, 'public init');
  assert.equal(
    (await c.cli(['owner', 'add', 'alice', '--label', 'Synthetic owner'], { state: path })).code,
    0,
  );
  const config = JSON.parse(await readFile(join(path, 'config.json')));
  config.broker.port = await freePort();
  await writeFile(join(path, 'config.json'), `${JSON.stringify(config)}\n`);
  return { path, config };
}

async function ready(path) {
  return until(
    async () => {
      try {
        const lock = await lockAt(path);
        c.secrets.push(lock.channel.psk);
        const control = (await readFile(join(path, 'credentials/control.token'), 'utf8')).trim();
        c.secrets.push(control);
        const response = await exchange(lock, control);
        if (response.status !== 200) return false;
        assert.deepEqual(Object.keys(response.body).sort(), [
          'instance',
          'lifecycle_version',
          'local_ready',
          'paired',
          'pid',
          'port',
          'schema_version',
          'service',
          'telegram',
        ]);
        assert.equal(response.body.instance, lock.instance);
        assert.equal(response.body.pid, lock.pid);
        assert.equal(response.body.port, lock.port);
        assert.equal(response.body.service, 'proceed-mcp');
        assert.equal(response.body.schema_version, 1);
        assert.equal(response.body.lifecycle_version, 1);
        assert.equal(response.body.local_ready, true);
        assert.equal(response.body.paired, false);
        assert.deepEqual(Object.keys(response.body.telegram).sort(), ['code', 'state']);
        return { lock, control };
      } catch {
        return false;
      }
    },
    150000,
    'authenticated matching readiness deadline',
  );
}

async function closed(path, port) {
  await until(
    async () => (await absent(join(path, 'broker.lock'))) && (await refused(port)),
    30000,
    'graceful stop completion, not just 202',
  );
}

async function scan(path, forbidden) {
  for (const name of await readdir(path, { withFileTypes: true })) {
    const file = join(path, name.name);
    if (name.isDirectory()) await scan(file, forbidden);
    else if (name.isFile() && name.name !== 'broker.lock' && !file.includes('/credentials/')) {
      const text = await readFile(file, 'utf8');
      for (const secret of forbidden)
        assert.ok(
          !text.includes(secret),
          'no private authority in config/journal/history/evidence',
        );
    }
  }
}

async function manifestEvents() {
  return (await readFile(c.manifest, 'utf8'))
    .trim()
    .split('\n')
    .filter(Boolean)
    .map((line) => JSON.parse(line));
}

// The participating record is schema 3. Ordinary Windows admission does not use
// POSIX mode, owner or link-count checks, so this reader validates the published
// shape and the non-secret identity fields only.
async function participatingLock(path) {
  const file = join(path, 'broker.lock');
  const bytes = await readFile(file);
  assert.ok(bytes.length <= 4096);
  const lock = JSON.parse(bytes);
  assert.equal(lock.schema_version, 3, 'participating record');
  assert.deepEqual(Object.keys(lock).sort(), [
    'channel',
    'instance',
    'participation',
    'pid',
    'port',
    'schema_version',
    'started_at',
  ]);
  assert.deepEqual(Object.keys(lock.channel).sort(), ['protocol', 'psk']);
  assert.equal(lock.channel.protocol, 'tls-psk-v1');
  assert.ok(/^[a-f0-9]{64}$/.test(lock.channel.psk));
  assert.ok(/^[a-f0-9]{32}$/.test(lock.instance));
  assert.deepEqual(Object.keys(lock.participation).sort(), [
    'generation',
    'lifetime_protocol',
    'lock_identity',
    'release',
    'state_identity',
  ]);
  assert.equal(lock.participation.lifetime_protocol, 'ntfs-no-share-handle-v1');
  for (const label of ['state_identity', 'lock_identity'])
    assert.deepEqual(Object.keys(lock.participation[label]).sort(), ['fileId', 'volumeSerial']);
  return { ...lock, bytes, path: file };
}

async function authenticatedReady(path) {
  const lock = await participatingLock(path);
  const control = (await readFile(join(path, 'credentials/control.token'), 'utf8')).trim();
  const response = await exchange(lock, control);
  assert.equal(response.status, 200, 'authenticated readiness');
  assert.deepEqual(Object.keys(response.body).sort(), [
    'instance',
    'lifecycle_version',
    'local_ready',
    'paired',
    'pid',
    'port',
    'schema_version',
    'service',
    'telegram',
  ]);
  assert.equal(response.body.instance, lock.instance);
  assert.equal(response.body.pid, lock.pid);
  assert.equal(response.body.port, lock.port);
  assert.equal(response.body.service, 'proceed-mcp');
  assert.equal(response.body.local_ready, true);
  return { lock, control, body: response.body };
}

function processAlive(pid) {
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    if (error.code === 'ESRCH') return false;
    throw error;
  }
}

// The single authorized isolated interruption proof. One adapter is connected
// before the loss and stays connected across it, so the next ordinary
// broker-dependent call on that same adapter is the call that must recover. The
// disposable broker is identified from this test's own launch witness and the
// authenticated participating record before exactly that process is terminated.
async function windowsInterruptionProof() {
  const credentialDirectory = process.env.PROCEED_TEST_CREDENTIAL_DIR;
  assert.ok(
    typeof credentialDirectory === 'string' && credentialDirectory.length > 0,
    'owned credential directory required',
  );
  const detail = (windowsProofDetail = {
    schema: 'windows-interruption-proof-v1',
    phase: 'setup',
  });
  const setup = await setupState('interrupted-state');
  const statePath = setup.path;
  const port = setup.config.broker.port;
  state = statePath;
  stopped = false;

  const credential = join(credentialDirectory, 'telegram.token');
  const { telegramFixture } = await import('./support/portable-waiting.mjs');
  const telegram = await telegramFixture();
  c.telegram = telegram;
  await writeFile(join(c.directory, 'telegram-port'), new URL(telegram.address).port);

  const provisioned = await c.cli(
    ['telegram', 'provision', '--token-stdin', '--telegram-token-file', credential],
    { state: statePath, input: `${token}\n` },
  );
  assert.equal(provisioned.code, 0, 'synthetic credential provision');
  detail.phase = 'connected-adapter';

  // The recovery child is started by native CreateProcessW, which bypasses the
  // JavaScript spawn hook. NODE_OPTIONS therefore instruments only the selected
  // child processes and keeps the synthetic transport and loopback-only rule in
  // force for any launched successor.
  const preload = pathToFileURL(resolve('tests/fixtures/automatic-startup-preload.mjs'));
  preload.searchParams.set('root', c.directory);
  const childNodeOptions = `--import ${preload.href}`;

  const adapter = c.start(['mcp', '--owner', 'alice', '--telegram-token-file', credential], {
    state: statePath,
    moreEnv: { NODE_OPTIONS: childNodeOptions },
  });
  const peer = rpcPeer(adapter.child);
  await peer.handshake();
  const call = (name, args, ms = 30000) =>
    peer.call('tools/call', { name, arguments: args }, { ms }).outcome;

  const first = await until(
    async () => {
      try {
        return await authenticatedReady(statePath);
      } catch {
        return false;
      }
    },
    150000,
    'first authenticated participating broker',
  );
  const firstLock = first.lock;
  const adapterPid = adapter.child.pid;
  assert.ok(Number.isInteger(adapterPid), 'connected adapter identity');
  assert.equal(first.body.paired, false, 'fresh state is not paired yet');
  detail.firstSchema = firstLock.schema_version;

  detail.phase = 'pair';
  const paired = await c.cli(['pair', '--telegram-token-file', credential], { state: statePath });
  assert.equal(paired.code, 0, 'pair reuses the automatic broker');
  const pairingCode = /Pairing code: (\S+)/.exec(paired.output)?.[1];
  assert.match(pairingCode, /^[a-f0-9]{32}$/);
  telegram.text(`/pair ${pairingCode}`);
  await until(
    () => telegram.messages.some((message) => !message.reply_markup),
    15000,
    'paired human confirmation',
  );

  detail.phase = 'committed-decision';
  const preparedTerminal = success(
    await call('prepare_approval', { session_label: 'Windows abrupt loss terminal' }),
  );
  const terminalAuthority = authority(preparedTerminal);
  const waiting = call(
    'request_approval',
    {
      ...question(preparedTerminal),
      client_request_id: 'windows_abrupt_loss_terminal',
      action: 'Windows abrupt loss terminal',
      expires_in_seconds: 900,
    },
    60000,
  );
  waiting.catch(() => {});
  const terminalPresentation = await until(
    () =>
      telegram.messages.find(
        (message) =>
          message.text.includes(preparedTerminal.request_id) && message.reply_markup?.inline_keyboard,
      ),
    15000,
    'terminal presentation',
  );
  telegram.choose(terminalPresentation, 'a');
  const terminalBefore = success(await waiting);
  assert.equal(terminalBefore.resolution, 'approved');
  assert.equal(terminalBefore.request_id, preparedTerminal.request_id);
  assert.match(terminalBefore.decision_id, /^dec_[a-f0-9]{32}$/);
  const precommitted = success(await call('get_approval', terminalAuthority));
  assert.equal(precommitted.decision_id, terminalBefore.decision_id, 'decision is durable before loss');
  assert.equal(precommitted.resolution, terminalBefore.resolution);

  detail.phase = 'pending-request';
  const preparedPending = success(
    await call('prepare_approval', { session_label: 'Windows abrupt loss pending' }),
  );
  const pendingAuthority = authority(preparedPending);
  const pendingWait = call(
    'request_approval',
    {
      ...question(preparedPending),
      client_request_id: 'windows_abrupt_loss_pending',
      action: 'Windows abrupt loss pending',
      expires_in_seconds: 900,
    },
    60000,
  );
  pendingWait.catch(() => {});
  await until(
    () =>
      telegram.messages.find(
        (message) =>
          message.text.includes(preparedPending.request_id) && message.reply_markup?.inline_keyboard,
      ),
    15000,
    'pending presentation',
  );
  const pendingBefore = success(await call('get_approval', pendingAuthority));
  assert.equal(pendingBefore.resolution, 'pending');
  assert.ok(
    Date.parse(pendingBefore.expires_at) > Date.now() + 600000,
    'pending request is not yet due',
  );

  detail.phase = 'before-state';
  // lifetime.lock is intentionally held no-share while its broker runs, so it
  // cannot be read before the abrupt loss. Its only content is the persisted
  // generation; the byte-identical enrollment record and the authenticated
  // participating record carry the same generation and both identities.
  const preserved = [
    'enrollment.json',
    'config.json',
    'credentials/control.token',
    'credentials/owner.alice.token',
  ];
  const before = {};
  for (const name of preserved) before[name] = await readFile(join(statePath, name));
  const recordBefore = await participatingLock(statePath);
  assert.ok(
    recordBefore.bytes.equals(firstLock.bytes),
    'authenticated participating record unchanged before loss',
  );
  const participationBefore = recordBefore.participation;
  assert.equal(
    JSON.parse(before['enrollment.json'].toString('utf8')).lifetime.generation,
    participationBefore.generation,
    'enrolled generation matches the authenticated participating record',
  );
  const journalBefore = await readFile(join(statePath, 'journal.log'));
  const credentialBefore = await readFile(credential);
  const sendMessageBefore = telegram.calls.filter((entry) => entry.method === 'sendMessage').length;
  const occurrences = (text) => (text.match(new RegExp(terminalBefore.decision_id, 'g')) ?? []).length;
  const decisionBefore = occurrences(journalBefore.toString('utf8'));
  assert.ok(decisionBefore > 0, 'committed decision is durable before loss');

  detail.phase = 'exact-identity';
  const events = await manifestEvents();
  const firstStart = events.find((event) => event.event === 'start' && event.pid === firstLock.pid);
  assert.ok(firstStart, 'broker start observed');
  assert.equal(firstStart.parent, adapterPid, 'broker was launched by this connected adapter');
  assert.ok(
    events.some(
      (event) => event.event === 'launch' && event.pid === adapterPid && event.child === firstLock.pid,
    ),
    'the launch witness names the exact broker child',
  );
  assert.ok(processAlive(firstLock.pid), 'the exact broker is alive before loss');
  assert.ok((await readFile(join(statePath, 'broker.lock'))).equals(firstLock.bytes));

  detail.phase = 'abrupt-loss';
  let sampling = true;
  let samples = 0;
  let absentSamples = 0;
  let samplerError = null;
  const sampler = (async () => {
    try {
      while (sampling) {
        samples += 1;
        try {
          await stat(join(statePath, 'broker.lock'));
        } catch (error) {
          if (error.code === 'ENOENT') absentSamples += 1;
          else throw error;
        }
        await new Promise((done) => setTimeout(done, 5));
      }
    } catch (error) {
      samplerError = error.code ?? 'SAMPLER_FAILED';
    }
  })();
  const killedAt = Date.now();
  process.kill(firstLock.pid, 'SIGKILL');
  await until(() => !processAlive(firstLock.pid), 30000, 'exact broker process terminated');
  assert.equal(await absent(join(statePath, 'broker.lock')), false, 'participating record retained');
  assert.ok(
    (await readFile(join(statePath, 'broker.lock'))).equals(firstLock.bytes),
    'record bytes unchanged at loss',
  );
  const afterLoss = await manifestEvents();
  assert.ok(
    !afterLoss.some((event) => event.event === 'exit' && event.pid === firstLock.pid),
    'abrupt exit ran no clean handler',
  );
  const manifestMark = afterLoss.length;

  detail.phase = 'next-connected-adapter-call';
  const outcome = await call('get_approval', terminalAuthority, 170000);
  sampling = false;
  await sampler;
  detail.samples = samples;
  detail.absentSamples = absentSamples;
  detail.samplerError = samplerError;
  detail.postKind = outcome.kind;
  const toolCode = outcome.frame?.result?.structuredContent?.error?.code;
  detail.postError =
    outcome.kind !== 'response'
      ? outcome.kind
      : outcome.frame?.result?.isError === true
        ? FIXED_TOOL_CODES.has(toolCode)
          ? toolCode
          : 'TOOL_ERROR'
        : null;
  detail.phase = 'post-loss-observe';
  await new Promise((done) => setTimeout(done, 5000));
  const afterCall = await manifestEvents();
  const successorStarts = afterCall.filter(
    (event) => event.event === 'start' && event.at >= killedAt && event.pid !== adapterPid,
  );
  detail.recoveryStarts = successorStarts.length;
  // Fixed successor outcome only: the numeric exit code or UNKNOWN, and a fixed
  // uncaught classification token or UNKNOWN. No message, trace, stderr or path.
  const successorPids = new Set(successorStarts.map((event) => event.pid));
  detail.successorExitCodes = afterCall
    .filter((event) => event.event === 'exit' && successorPids.has(event.pid))
    .map((event) => (Number.isInteger(event.code) ? event.code : 'UNKNOWN'));
  detail.successorUncaughtCodes = afterCall
    .filter((event) => event.event === 'uncaught' && successorPids.has(event.pid))
    .map((event) => (typeof event.code === 'string' ? event.code : 'UNKNOWN'));
  detail.successorStartupPhases = afterCall
    .filter((event) => event.event === 'exit' && successorPids.has(event.pid))
    .map((event) =>
      typeof event.phase === 'string' && FIXED_STARTUP_PHASES.has(event.phase)
        ? event.phase
        : 'UNKNOWN',
    );
  // Existing handled class only: an allowlisted fixed code plus the observed
  // startup phase for the exact owned successor, or UNKNOWN. No message, trace,
  // stderr text, path or identifier is retained or published.
  detail.successorHandledRefusals = afterCall
    .filter((event) => event.event === 'handled' && successorPids.has(event.pid))
    .map((event) => ({
      code:
        typeof event.code === 'string' && FIXED_STARTUP_ERROR_CODES.has(event.code)
          ? event.code
          : 'UNKNOWN',
      phase:
        typeof event.phase === 'string' && FIXED_STARTUP_PHASES.has(event.phase)
          ? event.phase
          : 'UNKNOWN',
    }));
  detail.liveOwnedProcesses = new Set(
    afterCall
      .filter((event) => event.event === 'start')
      .map((event) => event.pid)
      .filter((pid) => processAlive(pid)),
  ).size;
  if (detail.recoveryStarts === 0) stopped = true; // no broker exists; the retained record is evidence
  assert.equal(detail.recoveryStarts, 1, 'exactly one successor broker started');
  const recovered = success(outcome);
  assert.equal(recovered.resolution, terminalBefore.resolution, 'same terminal resolution');
  assert.equal(recovered.decision_id, terminalBefore.decision_id, 'same committed decision');
  assert.equal(recovered.response_text, terminalBefore.response_text);
  const pendingAfter = success(await call('get_approval', pendingAuthority));
  assert.equal(pendingAfter.resolution, 'pending', 'pending request remains pending');

  detail.phase = 'after-state';
  const postReady = await authenticatedReady(statePath);
  const postLock = postReady.lock;
  assert.equal(postReady.body.paired, true, 'pairing retained');
  assert.equal(
    postLock.participation.generation,
    participationBefore.generation,
    'generation retained',
  );
  assert.equal(
    postLock.participation.release,
    participationBefore.release,
    'release retained',
  );
  assert.deepEqual(
    postLock.participation.state_identity,
    participationBefore.state_identity,
    'state identity retained',
  );
  assert.deepEqual(
    postLock.participation.lock_identity,
    participationBefore.lock_identity,
    'lock identity retained',
  );
  assert.notEqual(postLock.instance, firstLock.instance, 'successor published a new instance');
  assert.equal(postLock.port, port, 'same configured port');
  assert.ok(processAlive(postLock.pid), 'successor is alive');
  assert.equal(processAlive(firstLock.pid), false, 'prior broker is gone');
  for (const name of preserved)
    assert.ok(
      (await readFile(join(statePath, name))).equals(before[name]),
      `${name} is unchanged`,
    );
  assert.ok((await readFile(credential)).equals(credentialBefore), 'credential file unchanged');
  const journalAfter = await readFile(join(statePath, 'journal.log'), 'utf8');
  assert.ok(
    journalAfter.startsWith(journalBefore.toString('utf8')),
    'committed history is preserved as a prefix',
  );
  assert.equal(occurrences(journalAfter), decisionBefore, 'no duplicate decision or receipt');
  assert.equal(
    telegram.calls.filter((entry) => entry.method === 'sendMessage').length,
    sendMessageBefore,
    'the recovering read sent no Telegram question',
  );
  const tail = afterCall.slice(manifestMark);
  assert.ok(
    tail.some((event) => event.event === 'journal-open' && event.pid === postLock.pid),
    'successor opened the journal',
  );
  assert.ok(
    tail
      .filter((event) => event.event === 'journal-open')
      .every((event) => [firstLock.pid, postLock.pid].includes(event.pid)),
    'only the prior owner and the successor opened the journal',
  );
  const pollers = new Set(
    tail
      .filter((event) => event.event === 'telegram' && event.method === 'getUpdates')
      .map((event) => event.pid),
  );
  assert.deepEqual([...pollers], [postLock.pid], 'exactly one successor update poller');
  assert.ok(
    tail.some((event) => event.event === 'credential-access' && event.pid === postLock.pid),
    'successor loaded the selected credential source',
  );
  assert.ok(
    tail.some((event) => event.event === 'ready-publication' && event.pid === postLock.pid),
    'successor published readiness',
  );
  const writerPids = new Set(
    [...events, ...afterCall]
      .filter((event) => event.event === 'journal-open')
      .map((event) => event.pid),
  );
  detail.journalWriterPids = writerPids.size;
  detail.concurrentJournalWriters = [...writerPids].filter((pid) => processAlive(pid)).length;
  detail.pollers = pollers.size;

  detail.phase = 'cleanup';
  assert.equal((await c.cli(['stop'], { state: statePath })).code, 0, 'clean stop of the successor');
  await closed(statePath, port);
  stopped = true;
  adapter.child.stdin.end();
  await c.finish(adapter, 30000);
  peer.close();
  await pendingWait.catch(() => {});
  detail.phase = 'complete';
}

// Test-only peer for real client capture/relay attacks. It is not an app server
// substitute: app authorization and drain are checked separately against the CLI.
function lifecyclePeer(lock, control, received, afterReady, override = {}, respond) {
  const parser = http.createServer((req, res) => {
    received.push({
      path: req.url,
      authenticated: req.headers.authorization === `Bearer ${control}`,
    });
    req.resume();
    res.setHeader('connection', 'close');
    res.setHeader('content-type', 'application/json');
    if (req.url === '/v1/ready') {
      const body = {
        schema_version: 1,
        service: 'proceed-mcp',
        lifecycle_version: 1,
        instance: lock.instance,
        pid: lock.pid,
        port: lock.port,
        local_ready: true,
        paired: false,
        telegram: { state: 'disabled', code: 'TOKEN_MISSING' },
        ...override,
      };
      Promise.resolve(afterReady?.())
        .then(() => (respond ? respond(req, res, body) : res.end(JSON.stringify(body))))
        .catch(() => res.destroy());
    } else {
      res.writeHead(503);
      res.end(
        '{"schema_version":1,"error":{"code":"BROKER_NOT_READY","message":"synthetic refusal","retryable":true}}',
      );
    }
  });
  const server = c.ownServer(
    tls.createServer(
      {
        ...profile,
        requestCert: false,
        handshakeTimeout: 1000,
        pskCallback: (_socket, selected) =>
          selected === identity ? Buffer.from(lock.channel.psk, 'hex') : null,
      },
      (socket) => {
        socket.disableRenegotiation();
        parser.emit('connection', socket);
      },
    ),
  );
  return server;
}

async function syntheticLock(setup) {
  const lock = {
    schema_version: 2,
    pid: process.pid,
    port: setup.config.broker.port,
    started_at: new Date().toISOString(),
    instance: randomBytes(16).toString('hex'),
    channel: { protocol: 'tls-psk-v1', psk: randomBytes(32).toString('hex') },
  };
  const path = join(setup.path, 'broker.lock');
  const bytes = Buffer.from(`${JSON.stringify(lock)}\n`);
  await writeFile(path, bytes, { mode: 0o600 });
  c.secrets.push(lock.channel.psk);
  return { ...lock, path, bytes };
}

async function removeSynthetic(lock) {
  assert.ok((await readFile(lock.path)).equals(lock.bytes), 'remove only exact synthetic record');
  await rm(lock.path);
}

async function credentialFailureCases() {
  const setup = await setupState('credential-failure-state');
  const eventsSince = async (offset) =>
    (await readFile(c.manifest, 'utf8'))
      .slice(offset)
      .trim()
      .split('\n')
      .filter(Boolean)
      .map(JSON.parse);
  // A system-owned directory is allowed only if its permissions protect the
  // chain. Without a sticky bit, 0777 permits any account to replace the child.
  await check(
    'AUTO-CREDENTIAL-UNSAFE-SYSTEM-ANCESTOR',
    async () => {
      const ancestor = join(c.directory, 'unprotected-system-ancestor');
      const parent = join(ancestor, 'dedicated');
      await mkdir(parent, { recursive: true, mode: 0o700 });
      await chmod(ancestor, 0o777);
      assert.equal((await stat(ancestor)).uid, 0, 'qualified container system-owned control');
      const destination = join(parent, 'telegram.token');
      try {
        // Make the unsafe directory genuinely reachable by other UIDs. A 0700
        // outer fixture parent would hide the threat behind another barrier.
        // Traversal only, not listing, is granted in this owned synthetic namespace.
        await chmod(root, 0o711);
        await chmod(c.directory, 0o711);
        const result = await c.cli(
          ['telegram', 'provision', '--token-stdin', '--telegram-token-file', destination],
          { state: setup.path, input: token },
        );
        assert.equal(result.code, 4, 'replaceable system-owned ancestor must be refused');
        assert.ok(result.output.includes('PROTECTION_UNVERIFIED'));
        assert.equal(await absent(destination), true, 'no secret written beneath unsafe ancestor');
      } finally {
        await chmod(ancestor, 0o700);
        await chmod(c.directory, 0o700);
        await chmod(root, 0o700);
      }
    },
    { independent: true },
  );

  for (const fault of ['write-failure', 'write-replacement']) {
    await check(
      `AUTO-CREDENTIAL-${fault.toUpperCase()}`,
      async () => {
        const parent = join(c.directory, fault);
        await mkdir(parent, { mode: 0o700 });
        const destination = join(parent, 'telegram.token');
        const offset = (await readFile(c.manifest, 'utf8')).length;
        const result = await c.cli(
          ['telegram', 'provision', '--token-stdin', '--telegram-token-file', destination],
          {
            state: setup.path,
            input: token,
            moreEnv: {
              PROCEED_TEST_CREDENTIAL_FAULT: fault,
              PROCEED_TEST_CREDENTIAL_FAULT_FILE: destination,
            },
          },
        );
        assert.ok(
          (await eventsSince(offset)).some(
            (event) => event.event === 'credential-fault' && event.fault === fault,
          ),
          'real handle failure must be witnessed',
        );
        assert.equal(result.code, 4, 'failed write is not successful setup');
        if (fault === 'write-failure') {
          assert.equal(await absent(destination), true, 'exact incomplete object is rolled back');
        } else {
          assert.equal(
            await absent(destination),
            false,
            'rollback must preserve a substituted object',
          );
          assert.equal(await readFile(destination, 'utf8'), 'SYNTHETIC_REPLACEMENT\n');
          assert.equal(
            await readFile(`${destination}.original`, 'utf8'),
            '',
            'failed write never stores token',
          );
        }
      },
      { independent: true },
    );
  }

  for (const fault of ['load-substitute', 'load-unsafe-handle', 'load-read-failure']) {
    await check(
      `AUTO-CREDENTIAL-${fault.toUpperCase()}`,
      async () => {
        const parent = join(c.directory, fault);
        await mkdir(parent, { mode: 0o700 });
        const destination = join(parent, 'telegram.token');
        await writeFile(destination, `${token}\n`, { mode: 0o600 });
        const offset = (await readFile(c.manifest, 'utf8')).length;
        const result = await c.cli(['serve', '--telegram-token-file', destination], {
          state: setup.path,
          moreEnv: {
            PROCEED_TEST_CREDENTIAL_FAULT: fault,
            PROCEED_TEST_CREDENTIAL_FAULT_FILE: destination,
          },
        });
        const events = await eventsSince(offset);
        assert.ok(
          events.some((event) => event.event === 'credential-fault' && event.fault === fault),
          'actual open/read boundary must be reached',
        );
        assert.equal(result.code, 4, 'unsafe identity/protection or failed read is refused');
        assert.equal(
          await absent(join(setup.path, 'broker.lock')),
          true,
          'failure precedes ownership',
        );
        if (fault !== 'load-read-failure') {
          assert.ok(
            !events.some((event) => event.event === 'credential-content-read'),
            'actual opened handle must be validated before secret content is read',
          );
        }
        if (fault === 'load-substitute') {
          assert.equal(await readFile(destination, 'utf8'), 'SYNTHETIC_REPLACEMENT\n');
          assert.equal(await readFile(`${destination}.original`, 'utf8'), `${token}\n`);
        } else {
          assert.equal(
            await readFile(destination, 'utf8'),
            `${token}\n`,
            'read refusal never edits credentials',
          );
        }
      },
      { independent: true },
    );
  }
}

try {
  // These two container checks exercise library and observer qualification only.
  // A native Windows run selects the single abrupt-loss case below instead.
  if (!windowsInterruption) {
    await check('AUTO-TLS-PLATFORM', async () => {
    // Library qualification only. This does not exercise or pass application admission.
    const psk = randomBytes(32);
    let serverCalls = 0,
      admissions = 0;
    const server = c.ownServer(
      tls.createServer(
        {
          ...profile,
          handshakeTimeout: 1000,
          requestCert: false,
          pskCallback: (_socket, selected) => {
            serverCalls++;
            return selected === identity ? psk : null;
          },
        },
        (socket) => {
          assert.equal(socket.getProtocol(), 'TLSv1.2');
          assert.equal(socket.getCipher().name, profile.ciphers);
          assert.equal(socket.isSessionReused(), false);
          socket.disableRenegotiation();
          admissions++;
          socket.on('data', () =>
            socket.end('HTTP/1.1 200 OK\r\nContent-Length: 2\r\nConnection: close\r\n\r\n{}'),
          );
          socket.on('error', () => {});
        },
      ),
    );
    const port = await listen(server);
    const lock = { port, channel: { psk: psk.toString('hex') } };
    for (let i = 0; i < 2; i++)
      assert.equal((await exchange(lock, 'synthetic-platform-authority')).status, 200);
    assert.equal(serverCalls, 2, 'each connection uses PSK callback, no resumed admission');
    assert.equal(admissions, 2);
    await assert.rejects(
      exchange(
        { port, channel: { psk: randomBytes(32).toString('hex') } },
        'synthetic-platform-authority',
      ),
    );
    assert.equal(admissions, 2, 'wrong key never enters application handler');
    await c.closeServers();
  });
  await check('AUTO-JOURNAL-OBSERVER-CONTROL', async () => {
    // Observer qualification only, using the existing legacy foreground runtime.
    // This is not automatic-startup or production contention proof.
    const setup = await setupState('journal-observer-control');
    const observationStart = (await readFile(c.manifest, 'utf8')).length;
    const foreground = c.start(['serve'], { state: setup.path, input: '' });
    const events = await until(
      async () => {
        const observed = (await readFile(c.manifest, 'utf8'))
          .slice(observationStart)
          .trim()
          .split('\n')
          .filter(Boolean)
          .map(JSON.parse);
        if (!observed.some((event) => event.event === 'journal-open')) return false;
        if (await refused(setup.config.broker.port)) return false;
        return observed;
      },
      10000,
      'existing runtime journal opening must be witnessed by the actual preload',
    );
    const owned = await readFile(join(setup.path, 'broker.lock'));
    assert.equal(JSON.parse(owned).pid, foreground.child.pid, 'control owns actual runtime lock');
    assertJournalOwnership(events, [foreground.child.pid]);
    const witnessFailure = /each actual ownership winner must have a journal-open witness/;
    assert.throws(() => assertJournalOwnership([], [foreground.child.pid]), witnessFailure);
    assert.throws(
      () => assertJournalOwnership(events, [foreground.child.pid, -1]),
      witnessFailure,
      'one observed winner cannot mask another missing winner',
    );
    assert.throws(
      () => assertJournalOwnership(events, [-1]),
      witnessFailure,
      'a different process cannot supply the required witness',
    );
    assert.throws(
      () =>
        assertJournalOwnership(
          [...events, { event: 'journal-open', pid: -1 }],
          [foreground.child.pid],
        ),
      /only ownership winners may open journal/,
    );
    // Signal only this directly spawned foreground control, never a recorded PID.
    foreground.child.kill('SIGTERM');
    assert.equal((await c.finish(foreground, 30000)).code, 0);
    await closed(setup.path, setup.config.broker.port);
  });
  }
  if (process.argv.includes('--windows-interruption-only')) {
    // The single authorized isolated abrupt-loss proof. The connected adapter
    // issues the next ordinary broker-dependent call after the exact broker child
    // is terminated without a clean stop.
    await check('AUTO-WINDOWS-ABRUPT-LOSS-CONNECTED-ADAPTER', windowsInterruptionProof, {
      independent: true,
    });
    assertions = results.every((result) => result.status === 'PASS');
  } else if (process.argv.includes('--deadline-only')) {
    await check(
      process.argv.includes('--deadline-stage=prerequisite')
        ? 'AUTO-CALLER-PREREQUISITE-ABSOLUTE-DEADLINE'
        : 'AUTO-CHILD-ABSOLUTE-STARTUP-DEADLINE',
      async () => {
        const setup = await setupState('deadline-state');
        state = setup.path;
        const credential = join(c.directory, 'deadline-credentials/telegram.token');
        assert.equal(
          (
            await c.cli(
              ['telegram', 'provision', '--token-stdin', '--telegram-token-file', credential],
              { state, input: `${token}\n` },
            )
          ).code,
          0,
        );
        const { telegramFixture } = await import('./support/portable-waiting.mjs');
        const telegram = await telegramFixture();
        c.telegram = telegram;
        await writeFile(join(c.directory, 'telegram-port'), new URL(telegram.address).port);
        const start = performance.now();
        const wallStart = Date.now();
        const deadlineStage =
          process.argv.find((value) => value.startsWith('--deadline-stage='))?.split('=')[1] ??
          'credential';
        assert.ok(
          ['credential', 'entry', 'ownership', 'recovery', 'final-ready', 'prerequisite'].includes(
            deadlineStage,
          ),
        );
        const prerequisite = deadlineStage === 'prerequisite';
        const adapter = c.start(
          [
            ...(prerequisite ? ['pair'] : ['mcp', '--owner', 'alice']),
            '--telegram-token-file',
            credential,
          ],
          {
            state,
            moreEnv: {
              PROCEED_TEST_CREDENTIAL_FAULT: deadlineStage === 'credential' ? 'load-deadline' : '',
              PROCEED_TEST_CREDENTIAL_FAULT_FILE: credential,
              PROCEED_TEST_DEADLINE_STAGE: deadlineStage,
            },
          },
        );
        const peer = prerequisite ? null : rpcPeer(adapter.child);
        await peer?.handshake();
        const operation = peer?.call(
          'tools/call',
          { name: 'prepare_approval', arguments: {} },
          { ms: 155000 },
        );
        await until(
          async () =>
            (await readFile(c.manifest, 'utf8'))
              .split('\n')
              .filter(Boolean)
              .map(JSON.parse)
              .some(
                (e) =>
                  (e.event === 'credential-fault' && e.fault === 'load-deadline') ||
                  (e.event === 'deadline-phase-delay' && e.phase === deadlineStage),
              ),
          5000,
          'real child reaches delayed credential open',
        );
        const outcome = prerequisite ? await c.finish(adapter, 155000) : await operation.outcome;
        const returnedAfter = performance.now() - start;
        adapter.child.stdin.end();
        if (!prerequisite) assert.equal((await c.finish(adapter, 10000)).code, 0);
        peer?.close();
        // Observe the separate cleanup window. Do not kill the pre-ready child or
        // delete its record. A late ready service is stopped publicly before RED.
        let lateReady = false;
        const observationEnd = start + 180000;
        while (performance.now() < observationEnd) {
          if (!(await absent(join(state, 'broker.lock')))) {
            try {
              const lock = await lockAt(state);
              const control = (
                await readFile(join(state, 'credentials/control.token'), 'utf8')
              ).trim();
              lateReady = (await exchange(lock, control)).status === 200;
            } catch {
              /* Partial ownership is not readiness. */
            }
            if (lateReady) break;
          }
          await new Promise((done) => setTimeout(done, 100));
        }
        if (lateReady) {
          assert.equal((await c.cli(['stop'], { state })).code, 0);
          await closed(state, setup.config.broker.port);
          stopped = true;
        }
        const witnessed = (await readFile(c.manifest, 'utf8'))
          .split('\n')
          .filter(Boolean)
          .map(JSON.parse);
        const publications = witnessed.filter(
          (e) => e.event === 'ready-publication' || e.event === 'ready-admission',
        );
        assert.ok(
          publications.every((e) => e.at <= wallStart + 150000),
          'no late public publication or admitted readiness, including a brief interval between probes',
        );
        if (prerequisite) {
          assert.equal(outcome.code, 3, 'public pair observes original prerequisite budget');
          assert.match(outcome.output, /BROKER_STARTUP_TIMEOUT/);
        } else {
          assert.equal(
            outcome.kind,
            'response',
            'startup-dependent call has a bounded public result',
          );
          assert.equal(outcome.frame.result.isError, true);
          const failure = outcome.frame.result.structuredContent;
          assert.equal(failure.error.code, 'BROKER_UNAVAILABLE');
          assert.equal(failure.error.retryable, true);
          assert.match(failure.error.message, /startup deadline/);
          assert.match(failure.error.message, /proceed-mcp status/);
        }
        assert.ok(returnedAfter <= 151500, 'public result uses the real 150000 ms budget');
        assert.equal(
          lateReady,
          false,
          'child must not publish readiness after its absolute startup deadline',
        );
        assert.equal(
          await absent(join(state, 'broker.lock')),
          true,
          'failed child releases only its owned lock',
        );
      },
    );
    assertions = results.every((result) => result.status === 'PASS');
  } else if (process.argv.includes('--remaining-only')) {
    const { remainingCases } = await import('./automatic-startup-remaining.mjs');
    await remainingCases({
      c,
      check,
      setupState,
      ready,
      closed,
      syntheticLock,
      removeSynthetic,
      lifecyclePeer,
      scan,
      token,
      selectState(path) {
        state = path;
        stopped = false;
      },
    });
    assertions = results.every((result) => result.status === 'PASS');
  } else if (process.argv.includes('--file-safety-only')) {
    await credentialFailureCases();
    c.cleanOutput();
    assertions = results.every((result) => result.status === 'PASS');
  } else if (process.argv.includes('--tls-platform-only')) {
    assertions = true;
  } else {
    const setup = await setupState('state');
    state = setup.path;
    const credential = join(c.directory, 'dedicated-credentials/telegram.token');
    if (process.argv.includes('--public-only')) {
      assert.equal(
        (
          await c.cli(
            ['telegram', 'provision', '--token-stdin', '--telegram-token-file', credential],
            { state, input: `${token}\n` },
          )
        ).code,
        0,
      );
    } else {
      await check('AUTO-CREDENTIAL-CREATE-LOAD', async () => {
        const options = { state, input: `${token}\n` };
        const args = [
          'telegram',
          'provision',
          '--token-stdin',
          '--telegram-token-file',
          credential,
        ];
        const pair = await Promise.all([c.cli(args, options), c.cli(args, options)]);
        provisioningExitCodes = pair.map((result) => result.code);
        assert.deepEqual(
          pair.map((r) => r.code).sort(),
          [0, 2],
          'one exclusive provisioning winner',
        );
        assert.ok(
          pair.some((r) => r.output.includes('TELEGRAM_CREDENTIAL_EXISTS')),
          'loser has no-clobber diagnostic',
        );
        assert.equal(await readFile(credential, 'utf8'), `${token}\n`);
        for (const [path, mode] of [
          [credential, 0o600],
          [join(c.directory, 'dedicated-credentials'), 0o700],
        ]) {
          const info = await stat(path);
          assert.equal(info.mode & 0o777, mode);
          assert.equal(info.uid, process.geteuid());
        }
        assert.equal((await c.cli(args, { state, input: 'replacement\n' })).code, 2);
        assert.equal(await readFile(credential, 'utf8'), `${token}\n`, 'existing bytes preserved');
        await chmod(credential, 0o644);
        const unsafe = await c.cli(['serve', '--telegram-token-file', credential], { state });
        assert.equal(unsafe.code, 4, 'unsafe file refuses before use');
        assert.ok(unsafe.output.includes('PROTECTION_UNVERIFIED'));
        assert.equal(await absent(join(state, 'broker.lock')), true);
        await chmod(credential, 0o600);
      });

      await check('AUTO-CREDENTIAL-INPUT-PATH-INVARIANTS', async () => {
        for (const [index, input] of [
          '',
          ' ',
          'a b',
          'a\nb',
          '\ufefftoken',
          'a\0b',
          'x'.repeat(4099),
        ].entries()) {
          const destination = join(c.directory, `invalid-${index}/telegram.token`);
          const result = await c.cli(
            ['telegram', 'provision', '--token-stdin', '--telegram-token-file', destination],
            { state, input },
          );
          assert.equal(result.code, 2, 'invalid input is not provisioned');
          assert.equal(await absent(destination), true);
        }
        for (const [index, input] of ['a', 'b\n', 'c\r\n', 'd'.repeat(4096)].entries()) {
          const destination = join(c.directory, `valid-${index}/telegram.token`);
          assert.equal(
            (
              await c.cli(
                ['telegram', 'provision', '--token-stdin', '--telegram-token-file', destination],
                { state, input },
              )
            ).code,
            0,
          );
          assert.equal(await readFile(destination, 'utf8'), `${input.replace(/\r?\n$/, '')}\n`);
        }
        const canonical = await realpath(state);
        const stateKey = createHash('sha256').update(canonical).digest('hex');
        assert.equal(
          (await c.cli(['telegram', 'provision', '--token-stdin'], { state, input: token })).code,
          0,
        );
        assert.equal(
          await readFile(
            join(c.directory, '.proceed-mcp-credentials', stateKey, 'telegram.token'),
            'utf8',
          ),
          `${token}\n`,
        );
        const linkedParent = join(c.directory, 'linked-parent');
        await symlink(join(c.directory, 'dedicated-credentials'), linkedParent);
        const hard = join(c.directory, 'dedicated-credentials/hard.token');
        await link(credential, hard);
        const linkedFile = join(c.directory, 'dedicated-credentials/link.token');
        await symlink(credential, linkedFile);
        for (const path of [
          credential,
          hard,
          linkedFile,
          join(linkedParent, 'telegram.token'),
          join(state, 'forbidden.token'),
        ]) {
          const result = await c.cli(['serve', '--telegram-token-file', path], { state });
          assert.equal(result.code, 4, 'unsafe/redirection/hard-link path fails closed');
          assert.ok(result.output.includes('PROTECTION_UNVERIFIED'));
          assert.equal(await absent(join(state, 'broker.lock')), true);
        }
        await rm(hard);
        assert.equal(await readFile(credential, 'utf8'), `${token}\n`);
        const unsafeParent = join(c.directory, 'unsafe-parent');
        await mkdir(unsafeParent, { mode: 0o755 });
        const destination = join(unsafeParent, 'telegram.token');
        assert.equal(
          (
            await c.cli(
              ['telegram', 'provision', '--token-stdin', '--telegram-token-file', destination],
              { state, input: token },
            )
          ).code,
          4,
        );
        assert.equal(await absent(destination), true);
        assert.equal((await stat(unsafeParent)).mode & 0o777, 0o755, 'no implicit repair');
      });

      await credentialFailureCases();
    }

    // Existing synthetic Telegram protocol fixture is reused unchanged. Only
    // process inheritance/token handling needed a different preload.
    const { telegramFixture } = await import('./support/portable-waiting.mjs');
    const telegram = await telegramFixture();
    await writeFile(join(c.directory, 'telegram-port'), new URL(telegram.address).port);
    // Register meaningful fixture teardown before any product process is launched.
    c.telegram = telegram;
    if (!process.argv.includes('--public-only')) {
      await check('AUTO-DETACHED-CONTENTION-LIFETIME', async () => {
        const observationStart = (await readFile(c.manifest, 'utf8')).length;
        const mcp = c.start(['mcp', '--owner', 'alice', '--telegram-token-file', credential], {
          state,
        });
        mcp.child.stdin.write(
          `${JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'checkpoint', version: '1' } } })}\n`,
        );
        await until(
          () => mcp.output.includes('"id":1'),
          10000,
          'public MCP initialization remains responsive',
        );
        const manual = c.start(['serve', '--telegram-token-file', credential], {
          state,
          input: '',
        });
        const adopted = await ready(state);
        const first = adopted.lock;
        mcp.child.stdin.end();
        assert.equal(
          (await c.finish(mcp, 10000)).code,
          0,
          'adapter EOF closes without stopping shared broker',
        );
        // If manual won, stop it, then prove an actual automatic detached cold start.
        if (first.pid === manual.child.pid) {
          assert.equal((await c.cli(['stop'], { state })).code, 0);
          await closed(state, first.port);
          assert.equal((await c.finish(manual, 30000)).code, 0);
        } else {
          assert.equal(
            (await c.finish(manual, 30000)).code,
            3,
            'manual contention loser exits without takeover',
          );
          assert.ok((await lockAt(state)).bytes.equals(first.bytes));
          assert.equal((await c.cli(['stop'], { state })).code, 0);
          await closed(state, first.port);
        }
        const detached = c.start(['mcp', '--owner', 'alice', '--telegram-token-file', credential], {
          state,
          moreEnv: { PROCEED_TELEGRAM_BOT_TOKEN: 'SYNTHETIC_INHERITED_MUST_NOT_REACH_BROKER' },
        });
        c.secrets.push('SYNTHETIC_INHERITED_MUST_NOT_REACH_BROKER');
        const running = await ready(state);
        detached.child.stdin.end();
        await c.finish(detached, 10000);
        assert.notEqual(
          running.lock.pid,
          detached.child.pid,
          'broker is a separate actual process',
        );
        assert.equal(
          (await exchange(running.lock, running.control)).status,
          200,
          'broker survives last adapter EOF',
        );
        assert.ok(
          telegram.calls.some((call) => call.method === 'getUpdates'),
          'loaded synthetic token starts real poller path',
        );
        const observed = (await readFile(c.manifest, 'utf8')).trim().split('\n').map(JSON.parse);
        assert.ok(
          observed
            .filter((e) => e.event === 'launch')
            .every((e) => !e.privateEnvironment && !e.privateArguments && !e.shell),
          'no inherited token or shell in automatic launches',
        );
        const pollers = new Set(
          observed
            .filter((e) => e.event === 'telegram' && e.method === 'getUpdates')
            .map((e) => e.pid),
        );
        assert.ok(pollers.has(running.lock.pid), 'owning detached broker performs polling');
        // Per-instance exclusivity, not a total across the deliberate restart.
        for (const pid of pollers)
          assert.ok(
            pid === first.pid || pid === running.lock.pid,
            'contender never starts a poller',
          );
        assert.ok(
          observed.filter((e) => e.event === 'credential-access').every((e) => !e.adapter),
          'adapter never opens token file',
        );
        assert.ok(
          observed.some((e) => e.event === 'credential-access' && e.pid === running.lock.pid),
          'detached broker actually loads file',
        );
        const contention = (await readFile(c.manifest, 'utf8'))
          .slice(observationStart)
          .trim()
          .split('\n')
          .filter(Boolean)
          .map(JSON.parse);
        // Positive witnesses are mandatory before accepting any loser isolation.
        // A missing/inactive preload cannot pass by vacuous negative assertions.
        assertJournalOwnership(contention, [first.pid, running.lock.pid]);
        if (first.pid !== manual.child.pid)
          assert.ok(
            !contention.some((e) => e.event === 'journal-open' && e.pid === manual.child.pid),
            'ownership loser never opens journal',
          );
      });

      await check('AUTO-TLS-HTTP-AUTHORIZATION-STOP', async () => {
        const { lock, control } = await ready(state);
        const owner = (await readFile(join(state, 'credentials/owner.alice.token'), 'utf8')).trim();
        c.secrets.push(owner);
        assert.equal((await exchange(lock, owner)).status, 200);
        const wrong = await exchange(lock, 'wrong-synthetic-bearer');
        assert.equal(wrong.status, 401);
        assert.equal(wrong.body.error.code, 'AUTH_REQUIRED');
        for (const body of [
          {},
          { instance: lock.instance, extra: true },
          { instance: 'invalid' },
        ]) {
          const denied = await exchange(lock, control, '/v1/shutdown', body);
          assert.equal(denied.status, 400);
          assert.equal(denied.body.error.code, 'INVALID_ARGUMENT');
        }
        assert.equal(
          (
            await exchange(
              lock,
              control,
              '/v1/shutdown',
              undefined,
              {},
              { method: 'POST', rawBody: '{' },
            )
          ).status,
          400,
        );
        assert.equal(
          (
            await exchange(lock, 'wrong-synthetic-bearer', '/v1/shutdown', {
              instance: lock.instance,
            })
          ).status,
          401,
        );
        assert.equal(
          (await exchange(lock, owner, '/v1/shutdown', { instance: lock.instance })).status,
          403,
        );
        assert.equal(
          (
            await exchange(lock, control, '/v1/ready', undefined, {
              origin: 'https://example.invalid',
            })
          ).status,
          403,
        );
        assert.equal(
          (
            await exchange(lock, control, '/v1/shutdown', {
              instance: randomBytes(16).toString('hex'),
            })
          ).status,
          409,
        );
        const accepted = await exchange(lock, control, '/v1/shutdown', { instance: lock.instance });
        assert.equal(accepted.status, 202);
        assert.deepEqual(accepted.body, {
          schema_version: 1,
          instance: lock.instance,
          stopping: true,
        });
        await closed(state, lock.port);
        assert.equal(
          (await c.cli(['stop'], { state })).code,
          0,
          'already stopped is idempotent only with absence/refusal',
        );
        stopped = true;
      });
    }

    const publicWorkflow = async () => {
      stopped = false;
      const connect = async () => {
        const resource = c.start(['mcp', '--owner', 'alice', '--telegram-token-file', credential], {
          state,
        });
        const peer = rpcPeer(resource.child);
        await peer.handshake();
        return {
          resource,
          peer,
          call: (name, args) =>
            peer.call('tools/call', { name, arguments: args }, { ms: 15000 }).outcome,
        };
      };
      const first = await connect();
      await c.progress('AUTO-PUBLIC-MCP-COLD-START-PAIR');
      await ready(state);
      const paired = await c.cli(['pair', '--telegram-token-file', credential], { state });
      assert.equal(paired.code, 0, 'pair reuses automatically started broker');
      const code = /Pairing code: (\S+)/.exec(paired.output)?.[1];
      assert.match(code, /^[a-f0-9]{32}$/);
      telegram.text(`/pair ${code}`);
      await until(
        () => telegram.messages.some((m) => !m.reply_markup),
        8000,
        'paired human confirmation',
      );
      await c.progress('AUTO-PUBLIC-PREPARE-AND-PENDING');
      const preparation = await first.call('prepare_approval', {
        session_label: 'Synthetic durable session',
      });
      const prepared = success(preparation);
      const waiting = first.call('request_approval', question(prepared));
      const message = await until(
        () =>
          telegram.messages.find(
            (m) => m.text.includes(prepared.request_id) && m.reply_markup?.inline_keyboard,
          ),
        8000,
        'public request presentation',
      );
      const pending = success(await first.call('get_approval', authority(prepared)));
      assert.equal(pending.resolution, 'pending');
      first.resource.child.stdin.end();
      await c.progress('AUTO-PUBLIC-LOST-CALL-EOF');
      await c.finish(first.resource, 10000);
      assert.equal(
        (await waiting).kind,
        'transport-closed',
        'lost waiting call is not a fabricated human result',
      );
      first.peer.close();
      assert.equal((await c.cli(['stop'], { state })).code, 0);
      const second = await connect();
      await c.progress('AUTO-PUBLIC-RESTORED-PENDING');
      const restored = success(await second.call('get_approval', authority(prepared)));
      assert.equal(restored.request_id, prepared.request_id);
      assert.equal(restored.resolution, 'pending');
      telegram.choose(message, 't');
      await c.progress('AUTO-PUBLIC-RESPOND-PROMPT');
      const prompt = await until(
        () =>
          telegram.messages.find(
            (m) => m.text.includes(prepared.request_id) && m.reply_markup?.force_reply,
          ),
        8000,
        'Respond prompt after automatic restart',
      );
      const text = '  inspect this exact instruction\nnot approval  ';
      telegram.text(text, prompt);
      const terminal = await until(
        async () => {
          const result = success(await second.call('get_approval', authority(prepared)));
          return result.resolution === 'responded' && result;
        },
        8000,
        'paired-human response committed',
      );
      assert.equal(terminal.request_id, prepared.request_id);
      assert.equal(terminal.response_text, text);
      assert.match(terminal.decision_id, /^dec_[a-f0-9]{32}$/);
      second.resource.child.stdin.end();
      await c.finish(second.resource, 10000);
      second.peer.close();
      assert.equal((await c.cli(['stop'], { state })).code, 0);
      const third = await connect();
      await c.progress('AUTO-PUBLIC-RESTORED-TERMINAL');
      const reread = success(await third.call('get_approval', authority(prepared)));
      assert.equal(reread.decision_id, terminal.decision_id);
      assert.equal(reread.response_text, text);
      third.resource.child.stdin.end();
      await c.finish(third.resource, 10000);
      third.peer.close();
      assert.equal((await c.cli(['stop'], { state })).code, 0);
      await closed(state, setup.config.broker.port);
      stopped = true;
      const capability = prepared.request_capability;
      const witnesses = (await readFile(c.manifest, 'utf8'))
        .split('\n')
        .filter(Boolean)
        .map(JSON.parse);
      assert.ok(
        witnesses.some((e) => e.event === 'ready-publication'),
        'actual public readiness publication observed',
      );
      assert.ok(
        witnesses.some((e) => e.event === 'ready-admission'),
        'actual authenticated readiness admission observed',
      );
      await c.progress('AUTO-PUBLIC-DISCLOSURE-SCAN');
      assert.ok(
        !first.resource.output.replace(JSON.stringify(preparation.frame), '').includes(capability),
        'capability appears only in its private preparation result',
      );
      for (const resource of [second.resource, third.resource])
        assert.ok(!resource.output.includes(capability));
      assert.ok(!JSON.stringify(telegram.calls).includes(capability));
      await scan(state, [...c.secrets, capability]);
    };

    if (!process.argv.includes('--public-only')) {
      await check('AUTO-IMPOSTOR-CAPTURE-RECONNECT-REPLACEMENT', async () => {
        const synthetic = await setupState('impostor-state');
        const path = join(synthetic.path, 'broker.lock');
        const control = (
          await readFile(join(synthetic.path, 'credentials/control.token'), 'utf8')
        ).trim();
        c.secrets.push(control);
        const stateBefore = new Map();
        for (const name of await readdir(synthetic.path)) {
          if ((await stat(join(synthetic.path, name))).isFile())
            stateBefore.set(name, await readFile(join(synthetic.path, name)));
        }
        for (const kind of [
          'plaintext',
          'wrong-key',
          'certificate-only',
          'unsupported-profile',
          'legacy-schema-1',
        ]) {
          const key = randomBytes(32),
            otherKey = randomBytes(32);
          c.secrets.push(key.toString('hex'), otherKey.toString('hex'));
          const chunks = [],
            plaintext = [];
          let admitted = 0;
          const handler = (socket) => {
            socket.on('data', (chunk) => plaintext.push(chunk));
          };
          const options =
            kind === 'certificate-only'
              ? {
                  minVersion: 'TLSv1.2',
                  maxVersion: 'TLSv1.2',
                  ciphers: 'ECDHE-RSA-AES256-GCM-SHA384',
                  cert,
                  key: certificateKey,
                }
              : kind === 'unsupported-profile'
                ? { minVersion: 'TLSv1.3', maxVersion: 'TLSv1.3', cert, key: certificateKey }
                : {
                    ...profile,
                    pskCallback: (_socket, selected) => (selected === identity ? otherKey : null),
                  };
          const server = c.ownServer(
            ['plaintext', 'legacy-schema-1'].includes(kind)
              ? net.createServer(handler)
              : tls.createServer(
                  {
                    ...options,
                    handshakeTimeout: 1000,
                    requestCert: false,
                  },
                  (socket) => {
                    admitted++;
                    handler(socket);
                  },
                ),
          );
          server.on('connection', (socket) => socket.on('data', (chunk) => chunks.push(chunk)));
          await listen(server, synthetic.config.broker.port);
          const record = {
            schema_version: 2,
            pid: process.pid,
            port: synthetic.config.broker.port,
            started_at: new Date().toISOString(),
            instance: randomBytes(16).toString('hex'),
            channel: { protocol: 'tls-psk-v1', psk: key.toString('hex') },
          };
          if (kind === 'legacy-schema-1') {
            record.schema_version = 1;
            delete record.channel;
          }
          const bytes = `${JSON.stringify(record)}\n`;
          await writeFile(path, bytes, { mode: 0o600 });
          const result = await c.cli(['status', '--json'], { state: synthetic.path });
          assert.equal(result.code, 3, 'secure client refuses impersonation');
          assert.ok(
            result.output.includes('BROKER_INSTANCE_CONFLICT'),
            'redacted conflict classification',
          );
          assert.equal(admitted, 0, 'wrong-key endpoint cannot enter HTTP');
          if (kind === 'legacy-schema-1') {
            for (const command of [['pair'], ['stop']]) {
              await c.progress(`AUTO-LEGACY-${command[0].toUpperCase()}-REFUSAL`);
              const refusal = await c.cli(command, { state: synthetic.path });
              assert.equal(refusal.code, 3);
              assert.ok(
                refusal.output.includes('BROKER_INSTANCE_CONFLICT') &&
                  refusal.output.includes('--secure-local'),
              );
            }
            const adapter = c.start(['mcp', '--owner', 'alice'], { state: synthetic.path });
            await c.progress('AUTO-LEGACY-MCP-REFUSAL');
            const peer = rpcPeer(adapter.child);
            await peer.handshake();
            const outcome = await peer.call(
              'tools/call',
              { name: 'prepare_approval', arguments: {} },
              { ms: 10000 },
            ).outcome;
            assert.equal(outcome.kind, 'response');
            assert.equal(outcome.frame.result.isError, true);
            assert.equal(outcome.frame.result.structuredContent.error.code, 'BROKER_UNAVAILABLE');
            await c.progress('AUTO-LEGACY-MCP-UPGRADE-GUIDANCE');
            results.push({
              id: 'AUTO-LEGACY-MCP-UPGRADE-GUIDANCE',
              status: JSON.stringify(outcome).includes('--secure-local') ? 'PASS' : 'FAIL',
            });
            adapter.child.stdin.end();
            await c.finish(adapter, 10000);
            peer.close();
            await c.progress('AUTO-LEGACY-ZERO-WIRE-BYTES');
            assert.equal(
              Buffer.concat(chunks).length,
              0,
              'schema 1 receives no application or TLS authority',
            );
            assert.ok(
              result.output.includes('--secure-local'),
              'upgrade offers operator stop/restart guidance',
            );
          }
          for (const capture of [Buffer.concat(chunks), Buffer.concat(plaintext)]) {
            await c.progress('AUTO-IMPOSTOR-CAPTURE-NO-AUTHORITY');
            for (const secret of [
              control,
              key.toString('hex'),
              'Authorization: Bearer',
              'authorization: Bearer',
            ]) {
              assert.ok(
                !capture.includes(secret),
                'no private authority in unauthenticated capture',
              );
            }
          }
          assert.equal(await readFile(path, 'utf8'), bytes, 'refusal preserves ownership');
          await c.progress('AUTO-IMPOSTOR-PRESERVE-STATE');
          for (const [name, before] of stateBefore)
            assert.ok(
              (await readFile(join(synthetic.path, name))).equals(before),
              'refusal preserves existing state/journal',
            );
          await c.closeServers();
          assert.equal(await readFile(path, 'utf8'), bytes);
          await rm(path); // Exact synthetic record owned solely by this stopped fixture.
        }
      });
      await check('AUTO-RELAY-REPLACEMENT-RECONNECT', async () => {
        const setup = await setupState('relay-state');
        const control = (
          await readFile(join(setup.path, 'credentials/control.token'), 'utf8')
        ).trim();
        c.secrets.push(control);
        for (const kind of [
          'transparent-relay',
          'terminating-relay',
          'record-replacement',
          'reconnect-substitution',
          'old-key-replay',
        ]) {
          const lock = await syntheticLock(setup);
          const received = [],
            captures = [];
          let replacement;
          let peer;
          const swap = async () => {
            if (kind === 'record-replacement' || kind === 'old-key-replay') {
              const changed = JSON.parse(lock.bytes);
              changed.instance = randomBytes(16).toString('hex');
              changed.channel.psk = randomBytes(32).toString('hex');
              c.secrets.push(changed.channel.psk);
              await writeFile(lock.path, `${JSON.stringify(changed)}\n`);
            }
            if (kind === 'reconnect-substitution') {
              peer.close(); // Stop accepting, keeping the authenticated ready socket alive.
              replacement = c.ownServer(
                tls.createServer(
                  { ...profile, handshakeTimeout: 1000, pskCallback: () => randomBytes(32) },
                  (socket) => socket.on('data', (chunk) => captures.push(chunk)),
                ),
              );
              replacement.on('connection', (socket) =>
                socket.on('data', (chunk) => captures.push(chunk)),
              );
              await listen(replacement, lock.port);
            }
          };
          peer = lifecyclePeer(lock, control, received, swap);
          if (kind === 'transparent-relay' || kind === 'terminating-relay') {
            const backendPort = await listen(peer);
            const forward = (socket) => {
              const upstream = net.connect({ host: '127.0.0.1', port: backendPort });
              socket.on('data', (chunk) => captures.push(chunk));
              socket.pipe(upstream).pipe(socket);
              socket.once('close', () => upstream.destroy());
              upstream.on('error', () => socket.destroy());
            };
            const relay = c.ownServer(
              kind === 'transparent-relay'
                ? net.createServer(forward)
                : tls.createServer(
                    {
                      ...profile,
                      handshakeTimeout: 1000,
                      pskCallback: () => randomBytes(32),
                    },
                    forward,
                  ),
            );
            relay.on('connection', (socket) => socket.on('data', (chunk) => captures.push(chunk)));
            await listen(relay, lock.port);
          } else await listen(peer, lock.port);
          // stop must perform real ready admission then use a newly authenticated
          // connection. Fixture shutdown refuses, so no success/drain is claimed.
          const result = await c.cli(['stop'], { state: setup.path });
          assert.notEqual(result.code, 0, 'fixture refusal/substitution is never confirmed stop');
          if (kind === 'transparent-relay') {
            assert.ok(
              received.some((item) => item.path === '/v1/ready' && item.authenticated),
              'genuine endpoint receives authority through encrypted relay',
            );
            assert.ok(
              received.some((item) => item.path === '/v1/shutdown' && item.authenticated),
              'new socket also authenticates through transparent relay',
            );
          } else if (kind === 'terminating-relay') {
            assert.equal(
              received.length,
              0,
              'terminating relay never delivers an authorized HTTP request',
            );
          } else {
            assert.ok(
              received.some((item) => item.path === '/v1/ready' && item.authenticated),
              'substitution occurs after real authenticated readiness',
            );
            assert.ok(
              !received.some((item) => item.path === '/v1/shutdown'),
              'old readiness does not authorize substituted connection/record',
            );
          }
          if (kind === 'old-key-replay') {
            const before = received.length;
            const replay = await c.cli(['stop'], { state: setup.path });
            assert.equal(replay.code, 3, 'new attempt rejects old acquired endpoint key');
            assert.equal(
              received.length,
              before,
              'replayed old-key listener receives no new HTTP authority',
            );
          }
          for (const value of [control, 'Bearer ', lock.channel.psk])
            assert.ok(
              !Buffer.concat(captures).includes(value),
              'relay/substitute capture contains no plaintext authority',
            );
          await c.closeServers();
          if (kind === 'record-replacement' || kind === 'old-key-replay') {
            // Replacement is fixture-owned. Preserve until the assertion above,
            // then remove by exact bytes rather than a stale prior lock identity.
            const changedBytes = await readFile(lock.path);
            assert.ok(!changedBytes.equals(lock.bytes), 'replacement was actually published');
            assert.ok((await readFile(lock.path)).equals(changedBytes));
            await rm(lock.path);
          } else await removeSynthetic(lock);
        }
      });
      await check(
        'AUTO-LIFECYCLE-ENVELOPE-REFUSALS',
        async () => {
          const setup = await setupState('envelope-state');
          const before = await readFile(join(setup.path, 'journal.log'));
          let failures = 0;
          for (const [id, override] of [
            ['AUTO-ENVELOPE-PID', { pid: process.pid + 100000 }],
            [
              'AUTO-ENVELOPE-PORT',
              { port: setup.config.broker.port === 65535 ? 65534 : setup.config.broker.port + 1 },
            ],
            ['AUTO-ENVELOPE-INSTANCE', { instance: 'f'.repeat(32) }],
            ['AUTO-ENVELOPE-VERSION', { lifecycle_version: 2 }],
            ['AUTO-ENVELOPE-PAIRED-TYPE', { paired: 'false' }],
            ['AUTO-ENVELOPE-TELEGRAM-STATE', { telegram: { state: 'invented', code: null } }],
          ]) {
            const lock = await syntheticLock(setup);
            try {
              const received = [];
              const server = lifecyclePeer(
                lock,
                'synthetic-control',
                received,
                undefined,
                override,
              );
              await listen(server, setup.config.broker.port);
              await assert.rejects(
                awaitSecureAvailability({
                  lockFile: lock.path,
                  port: setup.config.broker.port,
                  token: 'synthetic-control',
                  budgetMs: 3000,
                }),
                (e) => e.code === 'BROKER_INSTANCE_CONFLICT',
              );
              assert.ok((await readFile(lock.path)).equals(lock.bytes));
              assert.ok((await readFile(join(setup.path, 'journal.log'))).equals(before));
              results.push({ id, status: 'PASS' });
            } catch {
              failures++;
              results.push({ id, status: 'FAIL' });
            } finally {
              await c.closeServers();
              await removeSynthetic(lock);
            }
          }
          assert.equal(failures, 0, 'all lifecycle identity/type/state mismatches refuse adoption');
        },
        { independent: true },
      );
      await check(
        'AUTO-READINESS-TRICKLE-BODY-LIMIT',
        async () => {
          const setup = await setupState('bounded-response-state');
          for (const mode of ['trickle', 'oversize']) {
            const lock = await syntheticLock(setup);
            const durations = [];
            const server = lifecyclePeer(
              lock,
              'synthetic-control',
              [],
              undefined,
              {},
              (req, res, body) => {
                const start = performance.now();
                if (mode === 'oversize') res.end(' '.repeat(16384) + JSON.stringify(body));
                else {
                  res.writeHead(200);
                  res.write('{');
                  const interval = setInterval(() => res.write(' '), 50);
                  res.once('close', () => {
                    clearInterval(interval);
                    durations.push(performance.now() - start);
                  });
                }
              },
            );
            try {
              await listen(server, setup.config.broker.port);
              const start = performance.now();
              await assert.rejects(
                awaitSecureAvailability({
                  lockFile: lock.path,
                  port: setup.config.broker.port,
                  token: 'synthetic-control',
                  budgetMs: 1400,
                }),
              );
              assert.ok(
                performance.now() - start < 1700,
                'one shortened absolute attempt, not inactivity extension',
              );
              await until(
                () => mode !== 'trickle' || durations.length > 0,
                1000,
                'actual trickling socket aborted',
              );
              assert.ok(
                durations.every((ms) => ms <= 1100),
                '1000 ms absolute probe with bounded observation tolerance',
              );
              assert.ok((await readFile(lock.path)).equals(lock.bytes));
            } finally {
              await c.closeServers();
              await removeSynthetic(lock);
            }
          }
        },
        { independent: true },
      );
      await check(
        'AUTO-PAIR-COLD-START',
        async () => {
          const result = await c.cli(['pair', '--telegram-token-file', credential], { state });
          if (!(await absent(join(state, 'broker.lock')))) {
            assert.equal((await c.cli(['stop'], { state })).code, 0);
            await closed(state, setup.config.broker.port);
          }
          assert.equal(
            result.code,
            0,
            'pair must ensure automatic availability from stopped state',
          );
        },
        { independent: true },
      );
    }
    await check('AUTO-PUBLIC-MCP-RESPOND-DURABLE-RESTART', publicWorkflow, { independent: true });
    await scan(state, c.secrets);
    c.cleanOutput();
    assertions = results.every((result) => result.status === 'PASS');
  }
} catch {
  // Never publish assertion actual/expected values, TLS errors, output or keys.
  results.push({ id: current, status: 'FAIL' });
} finally {
  current = 'teardown';
  c.beginTeardown();
  await c.progress(current);
  let clean = true;
  try {
    if (state && !stopped && !(await absent(join(state, 'broker.lock')))) {
      const stop = await c.cli(['stop'], { state });
      assert.equal(
        stop.code,
        0,
        'cleanup uses authenticated public stop, never recorded PID signals',
      );
      const config = JSON.parse(await readFile(join(state, 'config.json')));
      await closed(state, config.broker.port);
    }
  } catch {
    clean = false;
  }
  for (const resource of c.resources) {
    try {
      if (resource.code === undefined) {
        resource.child.stdin.end();
        // Directly owned foreground handles only. Detached brokers use stop above.
        resource.child.kill('SIGTERM');
        await c.finish(resource, 30000);
      }
    } catch {
      clean = false;
    }
  }
  try {
    await c.closeServers();
    await c.telegram?.close();
    const events = (await readFile(c.manifest, 'utf8'))
      .trim()
      .split('\n')
      .filter(Boolean)
      .map(JSON.parse);
    await until(
      () =>
        events
          .filter((e) => e.event === 'start')
          .every((e) => {
            try {
              process.kill(e.pid, 0);
              return false;
            } catch (error) {
              if (error.code === 'ESRCH') return true;
              throw error;
            }
          }),
      30000,
      'all observed owned processes absent',
    );
    if (namespaceBaseline !== null)
      assert.ok(
        (await readdir('/proc'))
          .filter((name) => /^\d+$/.test(name))
          .every((name) => namespaceBaseline.has(name)),
        'no unreported helper or detached descendant remains in owned PID namespace',
      );
    c.cleanOutput();
  } catch {
    clean = false;
  }
  cleanup = clean;
  clearTimeout(outerTimer);
  const summary = {
    provisioningExitCodes,
    assertions: assertions ? 'PASS' : 'FAIL',
    cleanup: cleanup ? 'PASS' : 'UNVERIFIED',
    results,
    ...(windowsInterruption ? { detail: windowsProofDetail } : {}),
  };
  await writeFile(join(c.directory, 'result.json'), JSON.stringify(summary));
  console.log(JSON.stringify(summary));
  if (cleanup && assertions) {
    try {
      await rm(
        c.directory,
        process.platform === 'win32'
          ? { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }
          : { recursive: true },
      );
    } catch {
      cleanup = false;
      const failed = { ...summary, cleanup: 'UNVERIFIED' };
      await writeFile(join(c.directory, 'result.json'), JSON.stringify(failed));
      console.log(JSON.stringify(failed));
    }
  }
  process.exitCode = assertions && cleanup ? 0 : 1;
}
