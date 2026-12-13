// TEST ONLY. Recovery admission in the normal automatic-startup path, with no
// filesystem, network or child-process I/O. Traceability: active delta
// "Normal MCP use recovers enrolled ownership after interruption" (reuse-first),
// "Recovery requires verified lifetime exclusion and prior participation"
// (definite refusal, no takeover) and "Retained-record recovery is limited to
// normal MCP startup". Mock transports do not prove real TLS, a native lock or a
// real Windows recovery.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { EventEmitter } from 'node:events';
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { after, afterEach, beforeEach, test } from 'node:test';
import { blockedPrerequisite } from '../src/errors.js';

const source = (path) => new URL(`../src/${path}`, import.meta.url).href;
// Row 10.1 reads the two production entry points as text so the entry-point
// restriction is asserted on the portable seam: only normal configured MCP opts
// into retained recovery, and the recovery child needs the native transferred
// cell rather than an environment value alone.
const mainSource = readFileSync(new URL('../src/cli/main.js', import.meta.url), 'utf8');
const availabilitySource = readFileSync(
  new URL('../src/broker/availability.js', import.meta.url),
  'utf8',
);
const RELEASE = '@meshimize/proceed-mcp@9.9.9';
const token = 'SYNTHETIC_PRIVATE_CONTROL';
const RECORD_IDENTITY = Object.freeze({
  volumeSerial: '0'.repeat(16),
  fileId: '4'.repeat(32),
});
const record = {
  schemaVersion: 3,
  path: '/synthetic/ownership',
  bytes: Buffer.from('synthetic participating identity'),
  port: 43189,
  pid: 4321,
  instance: 'a'.repeat(32),
  channel: { protocol: 'tls-psk-v1', psk: 'b'.repeat(64) },
  participation: {
    release: RELEASE,
    lifetime_protocol: 'ntfs-no-share-handle-v1',
    state_identity: { volumeSerial: '0'.repeat(16), fileId: '1'.repeat(32) },
    lock_identity: { volumeSerial: '0'.repeat(16), fileId: '2'.repeat(32) },
    generation: 'synthetic-generation',
  },
};
const readyEnvelope = (lock) => ({
  schema_version: 1,
  service: 'proceed-mcp',
  lifecycle_version: 1,
  instance: lock.instance,
  pid: lock.pid,
  port: lock.port,
  local_ready: true,
  paired: false,
  telegram: { state: 'disabled', code: null },
});

let clock;
let timers;
const fake = {
  RELEASE,
  SecureChannelError: null,
  records: [],
  exchanges: [],
  probes: [],
  participating: [],
  participatingCosts: [],
  afterParticipating: null,
  observeRetained: [],
  retainedObservation: null,
  launches: [],
  recoveryLaunches: [],
  reads: [],
  delays: [],
  logs: [],
  identityProblem(identity) {
    if (identity === null || typeof identity !== 'object') {
      return 'the identity must be an object';
    }
    if (typeof identity.volumeSerial !== 'string' || typeof identity.fileId !== 'string') {
      return 'the identity must carry volumeSerial and fileId';
    }
    return null;
  },
  observeRetainedRecord({ lockFile, expected }) {
    this.observeRetained.push({ lockFile, expected });
    return { identity: this.retainedObservation ?? RECORD_IDENTITY, bytes: this.records[0].bytes };
  },
  read(path) {
    this.reads.push(path);
    return this.records.length > 1 ? this.records.shift() : this.records[0];
  },
  readParticipating(path, options) {
    this.participatingReads = (this.participatingReads ?? 0) + 1;
    const cost = this.participatingCosts.shift() ?? 0;
    if (cost > 0) advance(cost);
    const outcome =
      this.participating.length > 1 ? this.participating.shift() : this.participating[0];
    if (outcome === 'conflict') {
      throw blockedPrerequisite(
        'the broker ownership record changed during admission (BROKER_INSTANCE_CONFLICT)',
        'BROKER_INSTANCE_CONFLICT',
      );
    }
    const current = this.records[0];
    assert.equal(Buffer.from(options.expected.bytes).equals(current.bytes), true);
    this.afterParticipating?.();
    return current;
  },
  exchange(args) {
    const outcome = this.exchanges.length > 1 ? this.exchanges.shift() : this.exchanges[0];
    if (outcome === 'ready') return { status: 200, body: readyEnvelope(args.lock) };
    if (outcome === 'not-ready') {
      return { status: 503, body: { error: { code: 'BROKER_NOT_READY' } } };
    }
    if (outcome === 'unreachable') {
      throw new fake.SecureChannelError('BROKER_UNAVAILABLE', 'the broker is not reachable');
    }
    throw new fake.SecureChannelError(
      'BROKER_INSTANCE_CONFLICT',
      'the listener could not prove the expected secure channel',
    );
  },
  connect() {
    const socket = new EventEmitter();
    socket.destroyed = false;
    socket.destroy = () => {
      socket.destroyed = true;
    };
    const outcome = this.probes.length > 1 ? this.probes.shift() : this.probes[0];
    queueMicrotask(() => {
      if (outcome === 'refused') {
        const error = new Error('synthetic refusal');
        error.code = 'ECONNREFUSED';
        socket.emit('error', error);
      } else if (outcome === 'occupied') {
        socket.emit('connect');
      } else {
        const error = new Error('synthetic timeout');
        error.code = 'ETIMEDOUT';
        socket.emit('error', error);
      }
    });
    return socket;
  },
  delay(ms) {
    this.delays.push(ms);
    advance(ms);
  },
};
globalThis.__recoveryAdmission = fake;

const wrappers = {
  ownership: [
    'export const PARTICIPATING_RELEASE = globalThis.__recoveryAdmission.RELEASE;',
    'export const readSecureOwnership = (...a) => globalThis.__recoveryAdmission.read(...a);',
    'export const readParticipatingOwnership = (...a) => globalThis.__recoveryAdmission.readParticipating(...a);',
    'export const ownershipIdentityProblem = (...a) => globalThis.__recoveryAdmission.identityProblem(...a);',
  ].join('\n'),
  client: [
    'export class SecureChannelError extends Error {',
    "  constructor(code, message) { super(message); this.name = 'SecureChannelError'; this.code = code; }",
    '}',
    'globalThis.__recoveryAdmission.SecureChannelError = SecureChannelError;',
    'export const secureExchange = (...a) => globalThis.__recoveryAdmission.exchange(...a);',
  ].join('\n'),
  net: 'export const connect = (...a) => globalThis.__recoveryAdmission.connect(...a);',
  timers: 'export const setTimeout = (...a) => globalThis.__recoveryAdmission.delay(...a);',
};
const hooks = registerHooks({
  resolve(specifier, context, next) {
    const availability = context.parentURL === source('broker/availability.js');
    let key;
    if (availability && specifier === '../state/ownership.js') key = 'ownership';
    if (availability && specifier === '../http/local-client.js') key = 'client';
    if (availability && specifier === 'node:net') key = 'net';
    if (availability && specifier === 'node:timers/promises') key = 'timers';
    return key
      ? { url: `recovery-admission:${key}`, shortCircuit: true }
      : next(specifier, context);
  },
  load(url, context, next) {
    return url.startsWith('recovery-admission:')
      ? { format: 'module', source: wrappers[url.split(':')[1]], shortCircuit: true }
      : next(url, context);
  },
});
const { awaitSecureAvailability } = await import('../src/broker/availability.js');
// Row 16.0: the normal-MCP adoption cache and its trusted pre-send classification
// are portable production modules, so these cases use the real gate and the real
// transport classifier rather than the availability test doubles above.
const { createAdoptionGate } = await import('../src/broker/adoption-gate.js');
const { LocalRequestError, SecureChannelError, handshakeFailure, isDefinitePreSendRefusal } =
  await import('../src/http/local-client.js');

const originalPerformance = Object.getOwnPropertyDescriptor(globalThis, 'performance');
const originalSetTimeout = globalThis.setTimeout;
const originalClearTimeout = globalThis.clearTimeout;
function advance(ms) {
  clock += ms;
  for (const [id, timer] of [...timers]) {
    if (timer.at <= clock && timers.delete(id)) timer.callback();
  }
}

beforeEach(() => {
  clock = 0;
  timers = new Map();
  fake.records = [record];
  fake.exchanges = [];
  fake.probes = [];
  fake.participating = [];
  fake.participatingCosts = [];
  fake.afterParticipating = null;
  fake.participatingReads = 0;
  fake.observeRetained = [];
  fake.retainedObservation = null;
  fake.launches = [];
  fake.recoveryLaunches = [];
  fake.reads = [];
  fake.delays = [];
  fake.logs = [];
  Object.defineProperty(globalThis, 'performance', { configurable: true, value: { now: () => clock } });
  globalThis.setTimeout = (callback, ms) => {
    const id = Symbol('owned timer');
    timers.set(id, { callback, at: clock + ms });
    return id;
  };
  globalThis.clearTimeout = (id) => timers.delete(id);
});
afterEach(() => {
  const timerCount = timers.size;
  Object.defineProperty(globalThis, 'performance', originalPerformance);
  globalThis.setTimeout = originalSetTimeout;
  globalThis.clearTimeout = originalClearTimeout;
  assert.equal(timerCount, 0, 'all occupancy timers cleared');
  const logged = fake.logs.join('\n');
  assert.equal(logged.includes(token) || logged.includes(record.channel.psk), false);
  assert.equal(globalThis.__recoveryAdmission.SecureChannelError !== null, true);
});
after(() => {
  hooks.deregister();
  delete globalThis.__recoveryAdmission;
});

const launchRecorder = (onLaunch = null) => {
  return ({ deadlineAt, attempt, recovery }) => {
    const child = new EventEmitter();
    child.attempt = attempt;
    child.sent = [];
    child.connected = true;
    child.send = (message, callback) => {
      child.sent.push(message);
      callback?.(null);
    };
    child.disconnect = () => {
      child.connected = false;
    };
    fake.launches.push({ deadlineAt, attempt, recovery });
    onLaunch?.(child);
    return child;
  };
};

// The retained-record recovery launch prepares one shared effect-claim cell
// synchronously and returns an asynchronous start. The parent controller records
// the claimed boundaries and can be closed. No child process or native mapping is
// created: this is the parent decision boundary only.
const recoveryRecorder = (onLaunch = null, startFactory = null) => {
  return ({ deadlineAt, attempt, recovery, deadlineTicks }) => {
    const claim = {
      attempt,
      deadlineTicks,
      closed: false,
      released: false,
      claimed: { replacement: false, journal: false, ready: false },
      inspect() {
        return { closed: this.closed, claimed: { ...this.claimed } };
      },
      close() {
        const wasClosed = this.closed;
        this.closed = true;
        return !wasClosed;
      },
      release() {
        this.released = true;
      },
    };
    fake.recoveryLaunches.push({ deadlineAt, attempt, recovery, deadlineTicks, claim });
    onLaunch?.(claim);
    return {
      attempt,
      claim,
      start() {
        // Mirror the portable seam: a close that won before scheduling refuses
        // before any blocking work.
        if (claim.closed) {
          claim.release();
          throw blockedPrerequisite(
            'the launching attempt closed the shared effect claim before launch was scheduled (BROKER_UNAVAILABLE)',
            'BROKER_UNAVAILABLE',
          );
        }
        return startFactory
          ? startFactory({ attempt, claim })
          : Promise.resolve({
              attempt,
              pid: 4242,
              frameBytes: 48,
              handles: ['section', 'parent'],
            });
      },
    };
  };
};
const call = (overrides = {}) =>
  awaitSecureAvailability({
    lockFile: record.path,
    port: record.port,
    token,
    budgetMs: 300,
    logger: (line) => fake.logs.push(line),
    ...overrides,
  });

test('reuses an authenticated matching broker before any recovery launch', async () => {
  fake.exchanges = ['ready'];
  const adopted = await call({ admitRetainedRecovery: true, launch: launchRecorder() });
  assert.equal(adopted, record);
  assert.equal(fake.launches.length, 0, 'a healthy matching broker is adopted without a launch');
  assert.equal(fake.probes.length, 0, 'reuse-first needs no occupancy probe');
});

test('refuses a retained participating record without an effect-bound launch and launches nothing', async () => {
  fake.exchanges = ['unreachable'];
  fake.probes = ['refused'];
  await assert.rejects(
    call({ admitRetainedRecovery: true, launch: launchRecorder() }),
    (error) => {
      assert.equal(
        error.code,
        'BROKER_INSTANCE_CONFLICT',
        'a retained record is refused when recovery has no effect-bound launch',
      );
      assert.equal(/rollback|unchanged state|no effect/i.test(error.message), false);
      assert.equal(error.message.includes(token), false);
      assert.match(error.message, /effect-bound exact-child launch/);
      assert.match(error.message, /left untouched/);
      return true;
    },
  );
  assert.equal(fake.launches.length, 0, 'no ordinary candidate is launched');
  assert.equal(fake.recoveryLaunches.length, 0, 'no recovery candidate is launched');
  assert.equal(fake.probes.length > 0, true, 'a definite refusal was observed before refusing');
  assert.deepEqual(fake.records[0].bytes, record.bytes, 'the retained record is untouched');
});

test('a refused retained record never relaunches or adopts in the background', async () => {
  fake.exchanges = ['unreachable'];
  fake.probes = ['refused'];
  await assert.rejects(
    call({ admitRetainedRecovery: true, launch: launchRecorder() }),
    (error) => error.code === 'BROKER_INSTANCE_CONFLICT',
  );
  const launches = fake.launches.length;
  const reads = fake.reads.length;
  const exchanges = fake.exchanges.length;
  // No timer, queued launch or follow-up observation belongs to the settled attempt.
  assert.equal(launches, 0, 'the refused attempt launched nothing');
  assert.equal(timers.size, 0, 'the settled attempt owns no timer');
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(fake.launches.length, launches, 'no background relaunch');
  assert.equal(fake.reads.length, reads, 'no follow-up ownership observation');
  assert.equal(fake.exchanges.length, exchanges, 'no follow-up readiness exchange');
});

test('cancellation before submission admits no recovery candidate', async () => {
  const controller = new AbortController();
  fake.exchanges = ['unreachable'];
  fake.probes = ['refused'];
  fake.afterParticipating = () => controller.abort();
  await assert.rejects(
    call({ admitRetainedRecovery: true, signal: controller.signal, launch: launchRecorder() }),
    (error) => error.code === 'BROKER_UNAVAILABLE',
  );
  assert.equal(fake.launches.length, 0, 'cancellation wins before the submission');
});

test('a retained record admits no replacement submission even when a launch hook exists', async () => {
  const controller = new AbortController();
  fake.exchanges = ['unreachable'];
  fake.probes = ['refused'];
  await assert.rejects(
    call({
      admitRetainedRecovery: true,
      signal: controller.signal,
      launch: launchRecorder(() => controller.abort()),
    }),
    (error) => {
      assert.equal(error.code, 'BROKER_INSTANCE_CONFLICT');
      assert.equal(/rollback/i.test(error.message), false, 'no rollback is claimed');
      return true;
    },
  );
  assert.equal(fake.launches.length, 0, 'no candidate is launched and nothing is submitted');
});

test('a cancelled caller cannot authorize continuation, but another caller uses its own admission', async () => {
  const controller = new AbortController();
  fake.exchanges = ['unreachable'];
  fake.probes = ['refused'];
  fake.afterParticipating = () => controller.abort();
  await assert.rejects(
    call({ admitRetainedRecovery: true, signal: controller.signal, launch: launchRecorder() }),
    (error) => error.code === 'BROKER_UNAVAILABLE',
  );
  assert.equal(fake.launches.length, 0);
  // A different caller of the same entry point keeps its own live attempt and only
  // adopts the authenticated matching broker.
  fake.afterParticipating = null;
  fake.exchanges = ['ready'];
  const adopted = await call({ admitRetainedRecovery: true, launch: launchRecorder() });
  assert.equal(adopted, record, 'the second caller adopts only the authenticated record');
  assert.equal(fake.launches.length, 0, 'the live broker needs no candidate');
});

test('a retained record requests no recovery admission because the guarded wiring is withdrawn', async () => {
  fake.exchanges = ['unreachable'];
  fake.probes = ['refused'];
  let child = null;
  await assert.rejects(
    call({
      admitRetainedRecovery: true,
      launch: launchRecorder((value) => {
        child = value;
      }),
    }),
    (error) => error.code === 'BROKER_INSTANCE_CONFLICT',
  );
  assert.equal(child, null, 'no recovery child was created');
  assert.equal(fake.launches.length, 0, 'no recovery candidate launches');
});

test('an ordinary automatic launch is also bound to one private attempt', async () => {
  fake.records = [{ absent: true }];
  fake.exchanges = [];
  fake.probes = ['refused'];
  await assert.rejects(
    call({ launch: launchRecorder() }),
    (error) => error.code === 'BROKER_STARTUP_TIMEOUT',
  );
  assert.equal(fake.launches.length, 1);
  assert.match(fake.launches[0].attempt, /^[a-f0-9]{32}$/);
  assert.equal(fake.launches[0].recovery, null);
});

test('the original deadline wins over a late admission prerequisite', async () => {
  fake.exchanges = ['unreachable'];
  fake.probes = ['refused'];
  fake.participatingCosts = [300];
  await assert.rejects(
    call({ admitRetainedRecovery: true, launch: launchRecorder() }),
    (error) => error.code === 'BROKER_STARTUP_TIMEOUT',
  );
  assert.equal(fake.launches.length, 0, 'a late prerequisite admits no replacement');
  assert.equal(fake.participatingReads, 1, 'the late prerequisite was observed once');
});

test('never admits a recovery candidate without the normal-MCP admission flag', async () => {
  fake.exchanges = ['unreachable'];
  fake.probes = ['refused'];
  await assert.rejects(
    call({ launch: launchRecorder() }),
    (error) => error.code === 'BROKER_STARTUP_TIMEOUT',
  );
  assert.equal(fake.launches.length, 0, 'other entry points never launch a recovery candidate');
});

test('does not launch when the refusal is not definite', async () => {
  for (const probe of ['indeterminate', 'occupied']) {
    fake.exchanges = ['unreachable'];
    fake.probes = [probe];
    fake.launches = [];
    await assert.rejects(
      call({ admitRetainedRecovery: true, launch: launchRecorder() }),
      (error) => error.code === 'BROKER_STARTUP_TIMEOUT',
    );
    assert.equal(fake.launches.length, 0, `${probe} is uncertain state, not admission`);
  }
});

test('never touches uncertain legacy or earlier-release state', async () => {
  // Legacy schema 1 refuses before any exchange or probe.
  fake.records = [{ schemaVersion: 1, path: record.path, bytes: record.bytes }];
  fake.exchanges = ['unreachable'];
  fake.probes = ['refused'];
  await assert.rejects(
    call({ admitRetainedRecovery: true, launch: launchRecorder() }),
    (error) => error.code === 'BROKER_INSTANCE_CONFLICT',
  );
  assert.equal(fake.exchanges.length, 1, 'legacy record refused before a readiness exchange');
  assert.equal(fake.launches.length, 0);

  // An earlier-release secure record is not a participating record: no launch.
  fake.records = [{ ...record, schemaVersion: 2, participation: undefined }];
  fake.exchanges = ['unreachable'];
  fake.probes = ['refused'];
  fake.launches = [];
  await assert.rejects(
    call({ admitRetainedRecovery: true, launch: launchRecorder() }),
    (error) => error.code === 'BROKER_STARTUP_TIMEOUT',
  );
  assert.equal(
    fake.launches.length,
    0,
    'non-participating state never becomes a recovery candidate',
  );

  // A participating record from a different release is refused as mixed-version.
  fake.records = [
    {
      ...record,
      participation: { ...record.participation, release: '@meshimize/proceed-mcp@0.0.1' },
    },
  ];
  fake.exchanges = ['unreachable'];
  fake.probes = ['refused'];
  fake.launches = [];
  await assert.rejects(
    call({ admitRetainedRecovery: true, launch: launchRecorder() }),
    (error) => error.code === 'BROKER_INSTANCE_CONFLICT',
  );
  assert.equal(fake.launches.length, 0, 'mixed-version state is refused, never replaced');
});

test('fails closed on an unrelated listener or authentication conflict', async () => {
  fake.exchanges = ['conflict'];
  fake.probes = ['occupied'];
  await assert.rejects(
    call({ admitRetainedRecovery: true, launch: launchRecorder() }),
    (error) => error.code === 'BROKER_INSTANCE_CONFLICT',
  );
  assert.equal(fake.launches.length, 0, 'an unauthenticated listener is never displaced');
});

test('binds the candidate to the unchanged observed record in one observation', async () => {
  // The first readiness exchange is a definite refusal, but the retained record is
  // observed to change before any launch: ownership stays untouched.
  fake.exchanges = ['unreachable'];
  fake.probes = ['refused'];
  fake.participating = ['conflict'];
  await assert.rejects(
    call({ admitRetainedRecovery: true, launch: launchRecorder() }),
    (error) => error.code === 'BROKER_INSTANCE_CONFLICT',
  );
  assert.equal(fake.launches.length, 0, 'a changed record admits no candidate');
});

test('a live holder reporting not-ready is waited on, never displaced', async () => {
  fake.exchanges = ['not-ready', 'ready'];
  const adopted = await call({ admitRetainedRecovery: true, launch: launchRecorder() });
  assert.equal(adopted, record);
  assert.equal(fake.launches.length, 0, 'a starting broker is waited on, not replaced');
});

test('a definite refusal launches exactly one effect-bound recovery candidate', async () => {
  fake.exchanges = ['unreachable', 'ready'];
  fake.probes = ['refused'];
  const adopted = await call({
    admitRetainedRecovery: true,
    launchRecovery: recoveryRecorder(),
    observeRetainedRecord: (args) => fake.observeRetainedRecord(args),
  });
  assert.equal(adopted, record);
  assert.equal(fake.recoveryLaunches.length, 1, 'exactly one recovery candidate');
  const launched = fake.recoveryLaunches[0];
  assert.match(launched.attempt, /^[a-f0-9]{32}$/);
  assert.equal(typeof launched.deadlineTicks, 'bigint', 'the shared cell carries one monotonic deadline');
  assert.equal(
    launched.recovery.observation,
    createHash('sha256').update(record.bytes).digest('hex'),
    'the candidate is bound to the exact observed record digest',
  );
  assert.deepEqual(
    launched.recovery.identity,
    RECORD_IDENTITY,
    'the candidate is bound to the attempt-observed native record identity',
  );
  assert.deepEqual(
    fake.observeRetained,
    [
      {
        lockFile: record.path,
        expected: {
          bytes: record.bytes,
          state_identity: record.participation.state_identity,
        },
      },
    ],
    'the launch is bound to the attempt observation of the exact record object',
  );
  assert.equal(launched.claim.closed, true, 'settlement closes the shared cell');
  assert.equal(launched.claim.released, true, 'settlement releases the per-attempt mapping');
});

test('a parent cancellation closes the shared cell before any effect', async () => {
  const controller = new AbortController();
  fake.exchanges = ['unreachable'];
  fake.probes = ['refused'];
  await assert.rejects(
    call({
      admitRetainedRecovery: true,
      signal: controller.signal,
      launchRecovery: recoveryRecorder(() => controller.abort()),
      observeRetainedRecord: (args) => fake.observeRetainedRecord(args),
    }),
    (error) => error.code === 'BROKER_UNAVAILABLE',
  );
  assert.equal(fake.recoveryLaunches.length, 1, 'one candidate was launched');
  assert.equal(
    fake.recoveryLaunches[0].claim.closed,
    true,
    'cancellation closed the cell synchronously at the cancellation effect',
  );
});

test('a submitted replacement with unknown outcome reports uncertainty and never claims rollback', async () => {
  fake.exchanges = ['unreachable'];
  fake.probes = ['refused'];
  await assert.rejects(
    call({
      admitRetainedRecovery: true,
      budgetMs: 150,
      launchRecovery: recoveryRecorder((claim) => {
        // The child claimed the replacement boundary before this attempt settled;
        // its outcome is now unknown to the parent.
        claim.claimed.replacement = true;
      }),
      observeRetainedRecord: (args) => fake.observeRetainedRecord(args),
    }),
    (error) => {
      assert.equal(error.code, 'BROKER_UNAVAILABLE');
      assert.match(error.message, /unknown/);
      assert.equal(/rollback/i.test(error.message), false, 'no rollback is claimed');
      return true;
    },
  );
  assert.equal(fake.recoveryLaunches.length, 1, 'no relaunch after settlement');
});

test('a slow exact-child launch cannot delay settlement and a late completion cannot relaunch or authorize effects', async () => {
  fake.exchanges = ['unreachable'];
  fake.probes = ['refused'];
  let resolveLaunch;
  let startCalls = 0;
  const pendingLaunch = new Promise((resolve) => {
    resolveLaunch = resolve;
  });
  const launchRecovery = recoveryRecorder(null, () => {
    startCalls += 1;
    return pendingLaunch;
  });

  // The attempt settles at its original deadline while the launch is still
  // pending: the slow launch never holds the parent's settlement boundary.
  await assert.rejects(
    call({
      admitRetainedRecovery: true,
      budgetMs: 150,
      launchRecovery,
      observeRetainedRecord: (args) => fake.observeRetainedRecord(args),
    }),
    (error) => error.code === 'BROKER_STARTUP_TIMEOUT',
  );
  const launched = fake.recoveryLaunches[0];
  assert.equal(startCalls, 1, 'the launch was scheduled exactly once');
  assert.equal(fake.recoveryLaunches.length, 1, 'settlement scheduled no second candidate');
  assert.equal(launched.claim.closed, true, 'settlement closed the shared cell');
  assert.equal(launched.claim.released, true, 'settlement released the per-attempt mapping');
  const readsAfterSettlement = fake.reads.length;
  const exchangesAfterSettlement = fake.exchanges.length;

  // A late completion after closure is ignored. It cannot reopen the cell, add a
  // follow-up observation or launch again.
  resolveLaunch({
    attempt: launched.attempt,
    pid: 4242,
    frameBytes: 48,
    handles: ['section', 'parent'],
  });
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(startCalls, 1, 'the late completion never schedules another launch');
  assert.equal(fake.recoveryLaunches.length, 1, 'the late completion never authorizes a relaunch');
  assert.equal(launched.claim.closed, true, 'the late completion cannot reopen the cell');
  assert.equal(fake.reads.length, readsAfterSettlement, 'no follow-up ownership observation');
  assert.equal(fake.exchanges.length, exchangesAfterSettlement, 'no follow-up readiness exchange');
});

// Row 10.1 (R2): only the normal configured MCP startup may admit retained-record
// recovery. Every ordinary CLI entry point must leave an eligible retained record
// untouched, so the production opt-in is asserted where it lives, not copied.
test('retained-record recovery admission is wired only into the normal configured MCP startup', () => {
  const optIns = mainSource.match(/admitRetainedRecovery:\s*true/g) ?? [];
  assert.equal(optIns.length, 1, 'exactly one production entry point opts into recovery');

  const serve = mainSource.indexOf('async function runServe(');
  const pair = mainSource.indexOf('async function runPair(');
  const mcp = mainSource.indexOf('async function runMcp(');
  const status = mainSource.indexOf('async function runStatus(');
  const stop = mainSource.indexOf('async function runStop(');
  assert.ok(
    serve >= 0 && serve < pair && pair < mcp && mcp < status && status < stop,
    'the entry points are present in their expected order',
  );

  const optIn = mainSource.indexOf('admitRetainedRecovery: true');
  assert.ok(optIn > mcp && optIn < status, 'the opt-in lives only inside runMcp');

  // Ordinary serve, pair, status and stop never carry the recovery opt-in.
  for (const [label, slice] of [
    ['ordinary serve', mainSource.slice(serve, pair)],
    ['pair', mainSource.slice(pair, mcp)],
    ['status/retry', mainSource.slice(status, stop)],
    ['stop', mainSource.slice(stop)],
  ]) {
    assert.equal(
      slice.includes('admitRetainedRecovery'),
      false,
      `${label} must not enable retained-record recovery`,
    );
  }

  // Every ordinary serve branch that can open the journal supplies the
  // enrollment/lifetime gate, so a participating entry point takes the same
  // exclusion or refuses before journal or poller work.
  const gatedServe = (
    mainSource.slice(serve, pair).match(/loadEnrollmentAdapter: enrollmentAdapterLoader/g) ?? []
  ).length;
  assert.ok(gatedServe >= 2, 'both ordinary serve branches take the lifetime gate');
});

// Row 10.1 (R2): the retained-record decision is an explicit normal-MCP opt-in,
// never environment context. The availability seam reads no environment, and the
// recovery child acts only with the native exact-child bootstrap frame and the
// transferred shared cell, so an observation string alone forges nothing.
test('environment context alone cannot forge retained-record admission', () => {
  const seamStart = availabilitySource.indexOf(
    'export async function awaitSecureAvailability(',
  );
  assert.ok(seamStart >= 0, 'the availability seam is present');
  const seam = availabilitySource.slice(seamStart);
  assert.equal(seam.includes('process.env'), false, 'the admission seam reads no environment');
  assert.match(seam, /admitRetainedRecovery = false/, 'the admission decision defaults closed');

  const serve = mainSource.indexOf('async function runServe(');
  const pair = mainSource.indexOf('async function runPair(');
  const serveBody = mainSource.slice(serve, pair);
  assert.ok(
    serveBody.includes('readBootstrapFrame('),
    'serve requires the exact-child bootstrap frame',
  );
  assert.ok(
    serveBody.includes('openChildEffectClaim('),
    'serve requires the transferred shared cell',
  );
  assert.ok(
    serveBody.includes('recoveryObservationFrom('),
    'serve binds the observation only to the transferred cell',
  );
  assert.ok(
    serveBody.includes('loadNativeOwnershipAdapter()'),
    'the shared cell is opened through the admitted native binding',
  );
});

// Row 10.1 (R2): a non-participating caller (pair, status, stop, ordinary serve)
// never initiates retained-record replacement. Even with both launch hooks wired,
// the missing opt-in leaves the eligible retained record untouched and the attempt
// ends in bounded non-success.
test('a non-participating caller never initiates retained-record replacement', async () => {
  fake.exchanges = ['unreachable'];
  fake.probes = ['refused'];
  await assert.rejects(
    call({ launch: launchRecorder(), launchRecovery: recoveryRecorder() }),
    (error) => error.code === 'BROKER_STARTUP_TIMEOUT',
  );
  assert.equal(fake.launches.length, 0, 'no ordinary candidate is launched');
  assert.equal(fake.recoveryLaunches.length, 0, 'no retained-record candidate is launched');
  assert.equal(fake.participatingReads, 0, 'participation is not revalidated without the opt-in');
  assert.equal(fake.probes.length > 0, true, 'a definite refusal was observed before refusing');
  assert.deepEqual(fake.records[0].bytes, record.bytes, 'the retained record is untouched');
});

// Row 10.1 (M1): concurrent callers adopt only the authenticated matching live
// holder. The winner's record is reused, never replaced, drained or duplicated.
test('concurrent callers reuse the authenticated live holder without replacing its record', async () => {
  fake.exchanges = ['ready', 'ready'];
  const first = await call({
    admitRetainedRecovery: true,
    launch: launchRecorder(),
    launchRecovery: recoveryRecorder(),
  });
  const second = await call({
    admitRetainedRecovery: true,
    launch: launchRecorder(),
    launchRecovery: recoveryRecorder(),
  });
  assert.equal(first, record);
  assert.equal(second, record);
  assert.equal(fake.launches.length, 0, 'an authenticated holder needs no ordinary launch');
  assert.equal(fake.recoveryLaunches.length, 0, 'a live holder is never replaced');
  assert.equal(fake.probes.length, 0, 'reuse never probes occupancy');
  assert.deepEqual(fake.records[0].bytes, record.bytes, 'the matching record is untouched');
});

// Row 16.0 (R1, design `Normal MCP startup and recovery` step 2): the adopted
// record is not sticky. After the adopted broker is gone, the next normal call on
// the same adapter must discover once and return that call's outcome, while a call
// that may already have reached a broker is never replayed.
const successor = {
  ...record,
  path: '/synthetic/ownership',
  instance: 'c'.repeat(32),
  pid: 6789,
  bytes: Buffer.from('synthetic successor identity'),
};

function gateHarness({ attempts, responses }) {
  const started = [];
  const dispatched = [];
  const gate = createAdoptionGate({
    startAttempt: () => {
      const next = attempts.shift();
      started.push(next);
      return next instanceof Error ? Promise.reject(next) : Promise.resolve(next);
    },
  });
  const client = {
    request: (...args) => {
      dispatched.push(args);
      const next = responses.shift();
      return next instanceof Error ? Promise.reject(next) : Promise.resolve(next);
    },
  };
  return { gate, started, dispatched, gated: gate.gateClient(client) };
}

const staleRefusal = () => handshakeFailure({ code: 'ECONNREFUSED' }, false);

test('a definite pre-send refusal discards the stale adoption and the same call recovers once', async () => {
  const outcome = { status: 200, body: { request_id: 'req_synthetic', status: 'resolved' } };
  const { gate, started, dispatched, gated } = gateHarness({
    attempts: [record, successor],
    responses: [staleRefusal(), outcome],
  });
  assert.equal(await gate.availability.acquire(), record, 'the adapter adopted the first broker');
  const result = await gated.request('GET', '/v1/requests/req_synthetic');
  assert.equal(result, outcome, 'the same call returns the recovered outcome');
  assert.equal(started.length, 2, 'exactly one bounded recovery attempt ran for the call');
  assert.equal(dispatched.length, 2, 'the call dispatched once before and once after recovery');
  assert.equal(await gate.availability.acquire(), successor, 'the successor becomes the adoption');
  assert.equal(started.length, 2, 'adopting the successor starts no further attempt');
});

test('a successful exchange starts no second attempt', async () => {
  const outcome = { status: 200, body: { local_ready: true } };
  const { gate, started, dispatched, gated } = gateHarness({
    attempts: [record],
    responses: [outcome],
  });
  await gate.availability.acquire();
  assert.equal(await gated.request('GET', '/v1/ready'), outcome);
  assert.equal(started.length, 1, 'no discovery follows a successful dispatch');
  assert.equal(dispatched.length, 1, 'the call is dispatched exactly once');
});

test('an uncertain post-send failure and a conflict are never replayed', async () => {
  const uncertain = new SecureChannelError(
    'BROKER_UNAVAILABLE',
    'the secure broker did not answer in time',
  );
  const from = (failure) => gateHarness({ attempts: [record], responses: [failure] });

  const first = from(uncertain);
  await first.gate.availability.acquire();
  await assert.rejects(
    first.gated.request('GET', '/v1/requests/req_synthetic'),
    (error) => error === uncertain,
  );
  assert.equal(first.started.length, 1, 'no discovery replaces an uncertain dispatch');
  assert.equal(first.dispatched.length, 1, 'the call is not replayed');
  assert.equal(await first.gate.availability.acquire(), record, 'the adoption is kept');

  const conflict = new SecureChannelError(
    'BROKER_INSTANCE_CONFLICT',
    'the listener could not prove the expected secure channel',
  );
  const second = from(conflict);
  await second.gate.availability.acquire();
  await assert.rejects(
    second.gated.request('GET', '/v1/requests/req_synthetic'),
    (error) => error === conflict,
  );
  assert.equal(second.started.length, 1, 'a conflict never retargets or rediscover');
  assert.equal(second.dispatched.length, 1, 'a conflicting dispatch is not replayed');
});

test('a second pre-send refusal ends the call without a retry loop', async () => {
  const { gate, started, dispatched, gated } = gateHarness({
    attempts: [record, successor],
    responses: [staleRefusal(), staleRefusal()],
  });
  await gate.availability.acquire();
  await assert.rejects(gated.request('GET', '/v1/ready'), (error) =>
    isDefinitePreSendRefusal(error),
  );
  assert.equal(started.length, 2, 'one recovery attempt, never a loop');
  assert.equal(dispatched.length, 2, 'the call dispatches at most twice');
});

test('a failed bounded attempt is reported through the call and a later call may try again', async () => {
  const failure = blockedPrerequisite(
    'the broker did not become ready within the startup deadline (BROKER_STARTUP_TIMEOUT)',
    'BROKER_STARTUP_TIMEOUT',
  );
  const outcome = { status: 200, body: {} };
  const { gate, started, gated } = gateHarness({
    attempts: [failure, record],
    responses: [outcome],
  });
  await assert.rejects(
    gated.request('GET', '/v1/ready'),
    (error) =>
      error instanceof LocalRequestError &&
      error.code === 'BROKER_STARTUP_TIMEOUT' &&
      error.explicitFile === false,
  );
  assert.equal(await gated.request('GET', '/v1/ready'), outcome);
  assert.equal(started.length, 2, 'the later normal call starts a fresh bounded attempt');
});

test('the pre-send classification is limited to a connection that never reached TCP', () => {
  assert.equal(isDefinitePreSendRefusal(handshakeFailure({ code: 'ECONNREFUSED' }, false)), true);
  assert.equal(isDefinitePreSendRefusal(handshakeFailure({ code: 'EHOSTUNREACH' }, false)), true);
  assert.equal(isDefinitePreSendRefusal(handshakeFailure({ code: 'ECONNRESET' }, true)), false);
  assert.equal(
    isDefinitePreSendRefusal(
      new SecureChannelError('BROKER_UNAVAILABLE', 'the broker is not reachable'),
    ),
    false,
    'a post-send transport failure is unclassified and never replayed',
  );
  assert.equal(
    isDefinitePreSendRefusal(new SecureChannelError('BROKER_INSTANCE_CONFLICT', 'mismatch')),
    false,
  );
  assert.equal(isDefinitePreSendRefusal(null), false);
});

test('normal MCP startup wires the adoption gate and keeps no sticky adopted cache', () => {
  assert.equal(mainSource.includes('adoptedAvailability'), false, 'the sticky cache is gone');
  assert.ok(
    mainSource.includes("import { createAdoptionGate } from '../broker/adoption-gate.js';"),
    'the adapter imports the portable gate',
  );
  const mcp = mainSource.indexOf('async function runMcp(');
  const status = mainSource.indexOf('async function runStatus(');
  const body = mainSource.slice(mcp, status);
  assert.ok(body.includes('createAdoptionGate('), 'the normal MCP startup builds the gate');
  assert.ok(body.includes('explicitFile: file !== undefined'), 'the adapter keeps its selection');
});
