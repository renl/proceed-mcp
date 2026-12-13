// TEST ONLY: focused synthetic units for the cold-start credential diagnostic.
// Traceability: active delta opencode-session-continuation "Automatic broker
// availability for normal MCP use" (both caller scenarios plus precedence) and
// baseline "Provisioning and startup prevent token disclosure".
//
// Everything here is a memory-only dependency: no token file is read, no token,
// Telegram, provider or live child process is used, and no real IPC channel is
// created. Native detached child IPC behavior remains unverified under the
// unit-only testing restriction.
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { Readable } from 'node:stream';
import { mock, test, beforeEach, afterEach } from 'node:test';
import { resolve } from 'node:path';

const TOKEN = 'PROCEED_TELEGRAM_BOT_TOKEN';
const CANARY = 'SYNTHETIC_COLD_START_AUTHORITY';
const REPORT = 'TELEGRAM_CREDENTIAL_UNAVAILABLE';
const state = resolve('synthetic-cold-start-state');
const selectedFile = resolve('synthetic-selected-token');
const defaultFile = resolve('synthetic-default-token');
const record = {
  schemaVersion: 2,
  path: resolve('synthetic-cold-start-lock'),
  bytes: Buffer.from('synthetic protected identity'),
  port: 43189,
  pid: 123,
  instance: '1'.repeat(32),
  channel: { protocol: 'tls-psk-v1', psk: '2'.repeat(64) },
};
const readyEnvelope = {
  schema_version: 1,
  service: 'proceed-mcp',
  lifecycle_version: 1,
  instance: record.instance,
  pid: record.pid,
  port: record.port,
  local_ready: true,
  paired: false,
  telegram: { state: 'disabled', code: null },
};

let scenario;
let clock;
const timers = new Map();
const sockets = [];

function makeChild() {
  const child = new EventEmitter();
  child.unrefs = 0;
  child.unref = () => {
    child.unrefs += 1;
  };
  child.channelUnrefs = 0;
  child.channel = {
    unref: () => {
      child.channelUnrefs += 1;
    },
  };
  child.connected = true;
  child.disconnects = 0;
  child.disconnect = () => {
    child.disconnects += 1;
    child.connected = false;
    child.emit('disconnect');
  };
  return child;
}

function resetScenario(settings = {}) {
  scenario = {
    spawns: [],
    children: [],
    reads: 0,
    records: [{ absent: true }],
    probes: ['refused'],
    delays: [],
    clients: [],
    exchanges: [],
    fileReads: [],
    defaultSelections: 0,
    sent: [],
    disconnects: 0,
    disconnectAtRuntime: null,
    frames: [],
    lines: [],
    transportCalls: 0,
    serverRuns: 0,
    report: undefined,
    reportOnSpawn: true,
    budgetMs: 150_000,
    delayStep: 0,
    onDelay: null,
    loadError: null,
    loadToken: 'SYNTHETIC_BROKER_TOKEN',
    exchange: null,
    signal: undefined,
    ...settings,
  };
}

// One fake child factory per spawn so the receiver binding is exercised through
// the real spawn path (stdio and unref included).
const childProcess = await import('node:child_process');
mock.module('node:child_process', {
  namedExports: {
    ...childProcess,
    spawn(...args) {
      scenario.spawns.push(args);
      const child = makeChild();
      scenario.children.push(child);
      if (scenario.report !== undefined && scenario.reportOnSpawn) {
        const value = scenario.report;
        queueMicrotask(() => child.emit('message', value));
      }
      return child;
    },
  },
});

const netModule = await import('node:net');
mock.module('node:net', {
  namedExports: {
    ...netModule,
    connect() {
      const socket = new EventEmitter();
      socket.destroyed = false;
      socket.destroy = () => {
        socket.destroyed = true;
      };
      sockets.push(socket);
      queueMicrotask(() => {
        const outcome = scenario.probes.length > 1 ? scenario.probes.shift() : scenario.probes[0];
        if (outcome === 'occupied') socket.emit('connect');
        else {
          const error = new Error('synthetic refusal');
          error.code = 'ECONNREFUSED';
          socket.emit('error', error);
        }
      });
      return socket;
    },
  },
});

const timersPromises = await import('node:timers/promises');
mock.module('node:timers/promises', {
  namedExports: {
    ...timersPromises,
    async setTimeout(ms) {
      scenario.delays.push(ms);
      if (scenario.onDelay !== null) scenario.onDelay();
      clock += scenario.delayStep;
    },
  },
});

const ownership = await import('../src/state/ownership.js');
mock.module('../src/state/ownership.js', {
  namedExports: {
    ...ownership,
    async readSecureOwnership() {
      scenario.reads += 1;
      if (scenario.records.length > 1) return scenario.records.shift();
      return scenario.records[0] ?? { absent: true };
    },
    async inspectReadOnlyAdmission() {
      scenario.reads += 1;
      if (scenario.records.length > 1) return scenario.records.shift();
      return scenario.records[0] ?? { absent: true };
    },
  },
});

const store = await import('../src/state/store.js');
mock.module('../src/state/store.js', {
  namedExports: {
    ...store,
    async loadPortableConfiguration() {
      return { broker: { port: record.port }, owners: [{ owner_id: 'unit_owner' }] };
    },
  },
});

const credentials = await import('../src/state/credentials.js');
mock.module('../src/state/credentials.js', {
  namedExports: { ...credentials, readLocalCredential: async () => 'synthetic-control' },
});

const ownerCredentials = await import('../src/state/owner-credentials.js');
mock.module('../src/state/owner-credentials.js', {
  namedExports: { ...ownerCredentials, readOwnerCredential: async () => 'synthetic-owner' },
});

const files = await import('../src/state/credential-file.js');
mock.module('../src/state/credential-file.js', {
  namedExports: {
    ...files,
    defaultCredentialFile() {
      scenario.defaultSelections += 1;
      return defaultFile;
    },
    loadCredentialFile({ file }) {
      scenario.fileReads.push(file);
      if (scenario.loadError !== null) throw scenario.loadError;
      return scenario.loadToken;
    },
  },
});

const local = await import('../src/http/local-client.js');
mock.module('../src/http/local-client.js', {
  namedExports: {
    ...local,
    createSecureLocalClient() {
      scenario.clients.push(true);
      return {
        async request() {
          scenario.transportCalls += 1;
          throw new Error(`${CANARY}: the broker must not be reached`);
        },
      };
    },
    async secureExchange(options) {
      scenario.exchanges.push(options);
      if (scenario.exchange === null) throw new Error('no synthetic exchange is configured');
      return scenario.exchange(options);
    },
  },
});

const runtime = await import('../src/broker/portable-runtime.js');
mock.module('../src/broker/portable-runtime.js', {
  namedExports: {
    startPortableRuntime() {
      scenario.disconnectAtRuntime = scenario.disconnects;
      throw new Error('the runtime is not authorized in this unit');
    },
  },
});

// The real server drives the real executor and registration error path; only the
// transport streams are injected so initialize, tool listing and one tool call can
// be observed as protocol frames.
const server = await import('../src/mcp/server.js');
mock.module('../src/mcp/server.js', {
  namedExports: {
    ...server,
    runMcpServer(options) {
      scenario.serverRuns += 1;
      const input = new Readable({ read() {} });
      const output = {
        destroyed: false,
        write(chunk, callback) {
          scenario.frames.push(String(chunk).trim());
          callback?.();
          return true;
        },
      };
      const running = server.runMcpServer({ ...options, stdin: input, stdout: output });
      // Lines arrive as ordinary chunks, then EOF: the adapter processes each line
      // before the close that starts cleanup.
      for (const line of scenario.lines) input.push(`${line}\n`);
      setImmediate(() => input.push(null));
      return running;
    },
  },
});

const { awaitSecureAvailability, spawnDetachedBroker } = await import(
  '../src/broker/availability.js'
);
const { credentialRepairGuidance, startupToolFailure, ENVIRONMENT_CREDENTIAL_PROVENANCE } =
  await import('../src/broker/startup-failure.js');
const { blockedPrerequisite, storageFailure } = await import('../src/errors.js');
const { run } = await import('../src/cli/main.js');

const originalPerformance = Object.getOwnPropertyDescriptor(globalThis, 'performance');
const originalSetTimeout = globalThis.setTimeout;
const originalClearTimeout = globalThis.clearTimeout;

beforeEach(() => {
  resetScenario();
  clock = 0;
  timers.clear();
  sockets.length = 0;
  Object.defineProperty(globalThis, 'performance', {
    configurable: true,
    value: { now: () => clock },
  });
  globalThis.setTimeout = (callback, ms) => {
    const id = Symbol('unit timer');
    timers.set(id, { callback, at: clock + ms });
    return id;
  };
  globalThis.clearTimeout = (id) => {
    timers.delete(id);
  };
});

afterEach(() => {
  Object.defineProperty(globalThis, 'performance', originalPerformance);
  globalThis.setTimeout = originalSetTimeout;
  globalThis.clearTimeout = originalClearTimeout;
});

function launchThisAttempt() {
  return spawnDetachedBroker({
    executable: resolve('bin/proceed-mcp.js'),
    args: ['serve', '--telegram-token-file', selectedFile, '--state-dir', state],
    cwd: resolve('.'),
    environment: {},
    deadlineAt: Date.now() + 1000,
  });
}

function attempt() {
  return awaitSecureAvailability({
    lockFile: record.path,
    port: record.port,
    token: 'synthetic-control',
    budgetMs: scenario.budgetMs,
    signal: scenario.signal,
    launch: launchThisAttempt,
  });
}

async function rejectsWith(code) {
  await assert.rejects(attempt(), (error) => {
    assert.equal(error.code, code);
    assert.equal(error.message.includes(CANARY), false, 'no synthetic authority leaks');
    assert.equal(error.message.includes(state), false, 'no local path leaks');
    return true;
  });
}

function assertChannelReleased() {
  assert.equal(scenario.spawns.length, 1);
  const child = scenario.children[0];
  assert.equal(child.listenerCount('message'), 0, 'no report listener survives settlement');
  assert.equal(child.listenerCount('exit'), 0);
  assert.equal(
    child.listenerCount('error'),
    1,
    'only the installed no-op spawn error handler stays',
  );
  assert.equal(child.listenerCount('disconnect'), 0);
  assert.equal(sockets.every((socket) => socket.destroyed), true, 'no owned socket is left open');
  assert.equal(timers.size, 0, 'no attempt timer is left armed');
}

// ---------------------------------------------------------------------------
// Step 1.1: the automatic serve child reports one fixed classification.
// ---------------------------------------------------------------------------

function installIpc({ sendFails = false, connected = true } = {}) {
  const hadConnected = Object.hasOwn(process, 'connected');
  const savedConnected = process.connected;
  const savedSend = process.send;
  const savedDisconnect = process.disconnect;
  if (connected) process.connected = true;
  process.send = (message, callback) => {
    scenario.sent.push(message);
    if (sendFails) throw new Error('synthetic closed channel');
    callback?.();
  };
  process.disconnect = () => {
    scenario.disconnects += 1;
    process.connected = false;
  };
  return () => {
    if (hadConnected) process.connected = savedConnected;
    else delete process.connected;
    if (savedSend === undefined) delete process.send;
    else process.send = savedSend;
    if (savedDisconnect === undefined) delete process.disconnect;
    else process.disconnect = savedDisconnect;
  };
}

async function runServe(env, options = ['--state-dir', state]) {
  let stdout = '';
  let stderr = '';
  let code;
  const savedArgv = process.argv;
  process.argv = [process.execPath, resolve('bin/proceed-mcp.js')];
  try {
    code = await run(['serve', ...options], {
      env,
      stdout: { write: (value) => (stdout += value) },
      stderr: { write: (value) => (stderr += value) },
    });
  } finally {
    process.argv = savedArgv;
  }
  return { code, stdout, stderr };
}

const deadlineEnv = { PROCEED_STARTUP_DEADLINE_AT: String(Date.now() + 60_000) };

test('sender: one exact report over the private channel before the deadline', async () => {
  const restore = installIpc();
  try {
    scenario.loadError = blockedPrerequisite('selected credential unavailable', REPORT);
    const result = await runServe(deadlineEnv, [
      '--state-dir',
      state,
      '--telegram-token-file',
      selectedFile,
    ]);
    assert.equal(result.code, 3);
    assert.equal(result.stdout, '');
    assert.match(result.stderr, /selected credential unavailable/);
    assert.deepEqual(scenario.sent, [REPORT], 'exactly one fixed string, no handle or detail');
    assert.equal(scenario.disconnects, 1, 'the channel is closed after send completion');
  } finally {
    restore();
  }
});

test('sender: storage and other selected-file failures report nothing', async () => {
  for (const code of ['PROTECTION_UNVERIFIED', 'STORAGE_FAILURE']) {
    resetScenario();
    const restore = installIpc();
    try {
      scenario.loadError = storageFailure('selected credential protection unverified', code);
      const result = await runServe(deadlineEnv, [
        '--state-dir',
        state,
        '--telegram-token-file',
        selectedFile,
      ]);
      assert.equal(result.code, 4);
      assert.deepEqual(scenario.sent, [], 'only the credential classification is reportable');
      assert.equal(scenario.disconnects, 1, 'the channel is closed on failure');
    } finally {
      restore();
    }
  }
});

test('sender: no report without the propagated launch context or remaining time', async () => {
  for (const env of [
    {},
    { PROCEED_STARTUP_DEADLINE_AT: String(Date.now() - 1) },
  ]) {
    resetScenario();
    const restore = installIpc();
    try {
      scenario.loadError = blockedPrerequisite('selected credential unavailable', REPORT);
      await runServe(env, ['--state-dir', state, '--telegram-token-file', selectedFile]);
      assert.deepEqual(scenario.sent, [], 'a foreground or expired attempt reports nothing');
      assert.equal(scenario.disconnects, 1, 'the channel is closed rather than kept open');
    } finally {
      restore();
    }
  }
});

test('sender: a disconnected channel reports nothing and does not change the failure', async () => {
  const restore = installIpc({ connected: false });
  try {
    scenario.loadError = blockedPrerequisite('selected credential unavailable', REPORT);
    const result = await runServe(deadlineEnv, [
      '--state-dir',
      state,
      '--telegram-token-file',
      selectedFile,
    ]);
    assert.equal(result.code, 3);
    assert.deepEqual(scenario.sent, []);
    assert.equal(scenario.disconnects, 0);
  } finally {
    restore();
  }
});

test('sender: a failed send keeps the existing error, exit and no retry', async () => {
  const restore = installIpc({ sendFails: true });
  try {
    scenario.loadError = blockedPrerequisite('selected credential unavailable', REPORT);
    const result = await runServe(deadlineEnv, [
      '--state-dir',
      state,
      '--telegram-token-file',
      selectedFile,
    ]);
    assert.equal(result.code, 3);
    assert.deepEqual(scenario.sent, [REPORT], 'one attempt only, never a retry');
    assert.equal(scenario.disconnects, 1, 'the channel is still released');
  } finally {
    restore();
  }
});

test('sender: a usable credential closes the channel before the runtime starts', async () => {
  const restore = installIpc();
  try {
    await runServe(deadlineEnv, ['--state-dir', state, '--telegram-token-file', selectedFile]);
    assert.deepEqual(scenario.sent, []);
    assert.equal(scenario.disconnectAtRuntime, 1, 'closed before the runtime call');
  } finally {
    restore();
  }
});

// ---------------------------------------------------------------------------
// Step 2.1: the receiver binds one report path on this attempt's spawn.
// ---------------------------------------------------------------------------

test('receiver: the launched spawn keeps output ignored and adds only a private IPC channel', () => {
  launchThisAttempt();
  assert.equal(scenario.spawns.length, 1);
  const [executable, args, options] = scenario.spawns[0];
  assert.equal(executable, process.execPath);
  assert.equal(args[0], resolve('bin/proceed-mcp.js'));
  assert.deepEqual(args.slice(1, 3), ['serve', '--telegram-token-file']);
  assert.equal(args.includes(selectedFile), true);
  assert.equal(options.shell, false);
  assert.equal(options.detached, true);
  assert.deepEqual(options.stdio, ['ignore', 'ignore', 'ignore', 'ipc']);
  const child = scenario.children[0];
  assert.equal(child.unrefs, 1, 'the child is unrefed');
  assert.equal(child.channelUnrefs, 1, 'the IPC channel is unrefed too');
});

test('receiver: an accepted report classifies the attempt and releases the channel', async () => {
  scenario.report = REPORT;
  await rejectsWith(REPORT);
  assertChannelReleased();
  assert.equal(scenario.reads >= 2, true);
  assert.equal(scenario.exchanges.length, 0, 'no authenticated exchange is attempted');
  assert.equal(scenario.clients.length, 0);
});

test('receiver: a mismatched first message closes the path without a classification', async () => {
  scenario.report = 'UNRELATED_REPORT';
  scenario.delayStep = 150_001;
  await rejectsWith('BROKER_STARTUP_TIMEOUT');
  assertChannelReleased();
});

test('receiver: a silent child keeps the readiness timeout', async () => {
  scenario.delayStep = 150_001;
  await rejectsWith('BROKER_STARTUP_TIMEOUT');
  assertChannelReleased();
});

test('receiver: channel loss before receipt keeps the readiness timeout', async () => {
  async function launch() {
    const child = launchThisAttempt();
    queueMicrotask(() => child.emit('disconnect'));
    return child;
  }
  scenario.delayStep = 150_001;
  await assert.rejects(
    awaitSecureAvailability({
      lockFile: record.path,
      port: record.port,
      token: 'synthetic-control',
      budgetMs: scenario.budgetMs,
      launch,
    }),
    (error) => error.code === 'BROKER_STARTUP_TIMEOUT',
  );
  assert.equal(scenario.spawns.length, 1);
  assert.equal(timers.size, 0);
});

test('receiver: a spawn error before receipt keeps the readiness timeout', async () => {
  async function launch() {
    const child = launchThisAttempt();
    queueMicrotask(() => child.emit('error', new Error('synthetic spawn error')));
    return child;
  }
  scenario.delayStep = 150_001;
  await assert.rejects(
    awaitSecureAvailability({
      lockFile: record.path,
      port: record.port,
      token: 'synthetic-control',
      budgetMs: scenario.budgetMs,
      launch,
    }),
    (error) => error.code === 'BROKER_STARTUP_TIMEOUT',
  );
  assert.equal(timers.size, 0);
});

test('receiver: a report after the original deadline cannot classify the attempt', async () => {
  let child;
  scenario.onDelay = () => {
    clock += 150_001;
    if (child !== undefined) child.emit('message', REPORT);
  };
  async function launch() {
    child = launchThisAttempt();
    return child;
  }
  await assert.rejects(
    awaitSecureAvailability({
      lockFile: record.path,
      port: record.port,
      token: 'synthetic-control',
      budgetMs: scenario.budgetMs,
      launch,
    }),
    (error) => error.code === 'BROKER_STARTUP_TIMEOUT',
  );
  assert.equal(timers.size, 0);
});

// ---------------------------------------------------------------------------
// Step 3.1: the report is only a diagnostic candidate with existing precedence.
// ---------------------------------------------------------------------------

test('selection: a matching healthy broker is reused instead of the report', async () => {
  scenario.records = [{ absent: true }, { absent: true }, record];
  scenario.report = REPORT;
  scenario.exchange = async () => ({ status: 200, body: readyEnvelope });
  const adopted = await attempt();
  assert.equal(adopted, record, 'authenticated matching reuse wins');
  assert.equal(scenario.exchanges.length, 1);
});

test('selection: an occupied port keeps its conflict result over the report', async () => {
  scenario.probes = ['refused', 'occupied'];
  scenario.report = REPORT;
  await rejectsWith('BROKER_INSTANCE_CONFLICT');
  assert.equal(scenario.exchanges.length, 0);
});

test('selection: a broker storage failure keeps its existing result', async () => {
  scenario.records = [record];
  scenario.exchange = async () => ({
    status: 503,
    body: { error: { code: 'STORAGE_FAILURE' } },
  });
  await rejectsWith('STORAGE_FAILURE');
  assert.equal(scenario.spawns.length, 0, 'a published record never launches another broker');
});

test('selection: cancellation keeps its own result without a launch', async () => {
  scenario.signal = AbortSignal.abort();
  scenario.report = REPORT;
  await rejectsWith('BROKER_UNAVAILABLE');
  assert.equal(scenario.spawns.length, 0);
  assert.equal(timers.size, 0);
});

test('selection: expiry keeps the readiness timeout without a launch', async () => {
  scenario.budgetMs = 0;
  scenario.report = REPORT;
  await rejectsWith('BROKER_STARTUP_TIMEOUT');
  assert.equal(scenario.spawns.length, 0);
  assert.equal(timers.size, 0);
});

test('selection: an expired attempt never launches or binds a report path', async () => {
  await assert.rejects(
    awaitSecureAvailability({
      lockFile: record.path,
      port: record.port,
      token: 'synthetic-control',
      budgetMs: 0,
      launch: () => {
        assert.fail('an expired attempt must not launch');
      },
    }),
    (error) => error.code === 'BROKER_STARTUP_TIMEOUT',
  );
  assert.equal(scenario.spawns.length, 0);
  assert.equal(timers.size, 0);
});

// ---------------------------------------------------------------------------
// Steps 4.1 and 4.2: both callers return the same conditional repair guidance.
// ---------------------------------------------------------------------------

const mcpLines = [
  JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'initialize', params: {} }),
  JSON.stringify({ jsonrpc: '2.0', id: 2, method: 'tools/list' }),
  JSON.stringify({
    jsonrpc: '2.0',
    id: 3,
    method: 'tools/call',
    params: { name: 'prepare_approval', arguments: {} },
  }),
];

async function invoke(command, env, options = []) {
  let stdout = '';
  let stderr = '';
  let code;
  const savedArgv = process.argv;
  process.argv = [process.execPath, resolve('bin/proceed-mcp.js')];
  try {
    code = await run(
      [
        command,
        ...(command === 'mcp' ? ['--owner', 'unit_owner'] : []),
        '--state-dir',
        state,
        ...options,
      ],
      {
        env,
        stdout: { write: (value) => (stdout += value) },
        stderr: { write: (value) => (stderr += value) },
      },
    );
  } finally {
    process.argv = savedArgv;
  }
  return { code, stdout, stderr };
}

function frameFor(id) {
  return scenario.frames
    .map((line) => JSON.parse(line))
    .find((frame) => frame.id === id);
}

// The pairing client is attach-only: it cannot know the foreground broker's
// selected token file and must not diagnose one. A safely stopped broker is one
// actionable prerequisite that issues no pairing challenge.
test('pair: a safely stopped broker returns start guidance without diagnosing a credential', async () => {
  resetScenario();
  const pair = await invoke('pair', {});
  assert.equal(pair.code, 3);
  assert.equal(pair.stdout, '', 'no pairing code is issued');
  assert.match(pair.stderr, /^proceed-mcp: /);
  assert.match(pair.stderr, /proceed-mcp start/);
  assert.equal(
    pair.stderr.includes('telegram provision'),
    false,
    'no credential repair is claimed',
  );
  assert.equal(pair.stderr.includes('Pairing code'), false);
  assert.equal(scenario.exchanges.length, 0, 'no /v1/pairing request is made');
  assert.equal(scenario.fileReads.length, 0);
  assert.equal(scenario.defaultSelections, 0);
  assert.equal(scenario.spawns.length, 0);
});

test('pair: a matching ready broker gets the control-authenticated pairing exchange', async () => {
  const pairingCode = 'a'.repeat(32);
  resetScenario({
    records: [record],
    exchange: (options) =>
      options.path === '/v1/ready'
        ? { status: 200, body: readyEnvelope }
        : { status: 201, body: { code: pairingCode, expires_at: '2026-11-01T00:06:00Z' } },
  });
  const pair = await invoke('pair', {});
  assert.equal(pair.code, 0);
  assert.equal(pair.stdout, `Pairing code: ${pairingCode}\nExpires at: 2026-11-01T00:06:00Z\n`);
  assert.equal(scenario.spawns.length, 0, 'pair never launches a broker');
  assert.equal(scenario.fileReads.length, 0, 'pair never reads a token file');
  assert.equal(scenario.defaultSelections, 0, 'pair selects no token source');
  assert.deepEqual(
    scenario.exchanges.map((options) => options.path),
    ['/v1/ready', '/v1/pairing'],
  );
  assert.equal(scenario.exchanges[0].method, 'GET');
  assert.equal(scenario.exchanges[1].method, 'POST');
  assert.deepEqual(scenario.exchanges[1].body, {});
  for (const exchange of scenario.exchanges) {
    assert.equal(exchange.token, 'synthetic-control', 'pair uses the control credential');
    assert.ok(
      exchange.timeoutMs > 0 && exchange.timeoutMs <= scenario.budgetMs,
      'each phase spends the remaining original attempt budget',
    );
  }
});

test('pair: a token-file option is not part of the attach-only contract', async () => {
  resetScenario();
  const pair = await invoke('pair', { [TOKEN]: CANARY }, [
    '--telegram-token-file',
    selectedFile,
  ]);
  assert.equal(pair.code, 2);
  assert.equal(pair.stdout, '');
  assert.equal(scenario.exchanges.length, 0);
  assert.equal(scenario.spawns.length, 0);
  assert.equal(scenario.defaultSelections, 0, 'a refused option selects no source');
  assert.equal(scenario.fileReads.length, 0);
});

// The MCP adapter is attach-only: it cannot know the foreground broker's selected
// token file and must not diagnose one. A safely stopped broker is one actionable
// prerequisite while initialization and tool listing remain available.
test('mcp: a safely stopped broker returns start guidance without diagnosing a credential', async () => {
  resetScenario({ lines: mcpLines });
  const mcp = await invoke('mcp', {});
  assert.equal(mcp.code, 0);
  assert.equal(scenario.fileReads.length, 0, 'the adapter never reads a token file');
  assert.equal(scenario.defaultSelections, 0, 'the adapter selects no source');
  assert.equal(scenario.spawns.length, 0, 'the adapter never launches a broker');
  assert.equal(scenario.transportCalls, 0, 'no registration or handle request is sent');
  assert.ok(scenario.frames.length > 0, 'the adapter produced protocol frames');
  const initialize = frameFor(1);
  assert.equal(initialize.error, undefined, 'initialize remains available');
  const listing = frameFor(2);
  assert.equal(Array.isArray(listing.result.tools), true, 'tool listing remains available');
  const call = frameFor(3);
  assert.equal(call.result.isError, true);
  assert.equal(call.result.structuredContent.error.code, 'BROKER_UNAVAILABLE');
  assert.match(call.result.structuredContent.error.message, /proceed-mcp start/);
  assert.equal(
    call.result.structuredContent.error.message.includes('telegram provision'),
    false,
    'no credential repair is claimed',
  );
  assert.equal(JSON.stringify(call).includes('request_handle'), false);
});

test('mcp: an invalid launch environment value is not a source and is not diagnosed', async () => {
  resetScenario({ lines: mcpLines });
  const mcp = await invoke('mcp', { [TOKEN]: `${CANARY}\n` });
  assert.equal(mcp.code, 0);
  assert.equal(scenario.fileReads.length, 0);
  assert.equal(scenario.defaultSelections, 0);
  assert.equal(scenario.spawns.length, 0);
  const call = frameFor(3);
  assert.equal(call.result.structuredContent.error.code, 'BROKER_UNAVAILABLE');
  assert.match(call.result.structuredContent.error.message, /proceed-mcp start/);
  assert.equal(
    call.result.structuredContent.error.message.includes(REPORT),
    false,
    'no credential classification is reported',
  );
});

test('mcp: a matching ready record is verified before any tool dispatch', async () => {
  resetScenario({
    lines: mcpLines,
    records: [record],
    exchange: () => ({ status: 200, body: readyEnvelope }),
  });
  const mcp = await invoke('mcp', {});
  assert.equal(mcp.code, 0);
  assert.equal(scenario.spawns.length, 0);
  assert.equal(scenario.fileReads.length, 0);
  assert.equal(scenario.exchanges.length, 1, 'one authenticated readiness exchange');
  assert.equal(scenario.exchanges[0].path, '/v1/ready');
  assert.equal(scenario.exchanges[0].token, 'synthetic-owner');
  assert.equal(scenario.transportCalls, 1, 'the tool dispatches only after readiness');
});

test('mcp: an authenticated storage failure stays a storage failure', async () => {
  resetScenario({
    lines: mcpLines,
    records: [record],
    exchange: () => ({
      status: 503,
      body: { error: { code: 'STORAGE_FAILURE', message: 'synthetic storage refusal' } },
    }),
  });
  const mcp = await invoke('mcp', {});
  assert.equal(mcp.code, 0);
  assert.equal(scenario.spawns.length, 0);
  assert.equal(scenario.transportCalls, 0, 'no tool route is dispatched');
  const call = frameFor(3);
  assert.equal(call.result.isError, true);
  assert.equal(call.result.structuredContent.error.code, 'STORAGE_FAILURE');
  assert.equal(call.result.structuredContent.error.retryable, false);
});

// An invalid parent environment value never becomes a selected-file claim for the
// pairing command: the parent rejected its own input before any child existed.
function assertEnvironmentGuidance(text) {
  assert.match(text, new RegExp(`the ${TOKEN} value is not a usable Telegram token`));
  assert.match(text, /1-4096 private non-whitespace ASCII bytes/);
  assert.match(text, /TELEGRAM_CREDENTIAL_UNAVAILABLE/);
  assert.equal(
    text.includes('selected automatic-startup Telegram token file is missing or unusable'),
    false,
    'no selected-file repair claim',
  );
  assert.equal(text.includes('telegram provision'), false, 'no file provisioning step');
  assert.equal(text.includes('--telegram-token-file'), false);
  assert.equal(text.includes('--token-stdin'), false);
  assert.equal(text.includes(CANARY), false, 'no synthetic authority leaks');
  assert.equal(text.includes(state), false, 'no local path leaks');
  assert.equal(text.includes(selectedFile), false);
  assert.equal(text.includes(defaultFile), false);
}

// The pairing client never inspects an environment token value, so a malformed
// one cannot become a credential diagnostic here either.
test('pair: an environment token is neither selected nor validated', async () => {
  resetScenario();
  const pair = await invoke('pair', { [TOKEN]: `${CANARY}\n` });
  assert.equal(pair.code, 3);
  assert.equal(pair.stdout, '', 'no pairing code is issued');
  assert.match(pair.stderr, /^proceed-mcp: /);
  assert.match(pair.stderr, /proceed-mcp start/);
  assert.equal(pair.stderr.includes('Pairing code'), false);
  assert.equal(pair.stderr.includes(REPORT), false, 'no credential classification is reported');
  assert.equal(scenario.exchanges.length, 0, 'no /v1/pairing request is made');
  assert.equal(scenario.fileReads.length, 0);
  assert.equal(scenario.defaultSelections, 0);
  assert.equal(scenario.spawns.length, 0);
});

test('guidance: the parent environment failure keeps its own fixed wording', () => {
  const failure = startupToolFailure({
    code: REPORT,
    message: `${CANARY} ${selectedFile}`,
    credentialProvenance: ENVIRONMENT_CREDENTIAL_PROVENANCE,
  });
  assert.deepEqual(Object.keys(failure).sort(), ['code', 'message']);
  assert.equal(failure.code, 'BROKER_UNAVAILABLE');
  assertEnvironmentGuidance(failure.message);
});

test('guidance: the fixed mapping is conditional only on the explicit-file selection', () => {
  const explicit = startupToolFailure(
    { code: REPORT, message: `${CANARY} ${selectedFile}` },
    { explicitFile: true },
  );
  assert.deepEqual(Object.keys(explicit).sort(), ['code', 'message']);
  assert.equal(explicit.code, 'BROKER_UNAVAILABLE');
  assert.equal(explicit.message, credentialRepairGuidance({ explicitFile: true }));
  assert.equal(explicit.message.includes(TOKEN), false);
  assert.equal(explicit.message.includes(CANARY), false);

  const fallback = startupToolFailure({ code: 'BROKER_STARTUP_TIMEOUT' });
  assert.equal(fallback.code, 'BROKER_UNAVAILABLE');
  assert.match(fallback.message, /startup deadline/);
});
