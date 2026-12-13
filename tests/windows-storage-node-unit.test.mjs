// Test-only Node effect doubles, not a production interface or admission model.
// Contract: simplify-windows-storage-admission/design.md decisions 1-5.
// All storage, platform and child-process observations below are synthetic.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mock, test } from 'node:test';
import { win32, posix } from 'node:path';
import { Readable } from 'node:stream';
import {
  EFFECT_CLAIM_CELL_BYTES,
  EFFECT_CLAIM_CLOSED,
  createEffectClaim,
  openEffectClaim,
} from '../src/broker/effect-claim.js';
import { blockedPrerequisite } from '../src/errors.js';

let memory;
let effects;
let hooks;
let serial;
const raw = 'SYNTHETIC-PRIVATE-ERROR';
const token = 'a'.repeat(64);
const channel = { protocol: 'tls-psk-v1', psk: 'b'.repeat(64) };
// Row 16.3: the synthetic native observation returns this record object identity.
const OBSERVED_RECORD_IDENTITY = Object.freeze({
  volumeSerial: '0123456789abcdef',
  fileId: '4'.repeat(32),
});
const pathApi = () => (process.platform === 'win32' ? win32 : posix);
const failure = (code) => Object.assign(new Error(raw), { code });
const names = [
  'join',
  'parse',
  'dirname',
  'basename',
  'isAbsolute',
  'resolve',
  'normalize',
  'relative',
  'extname',
  'format',
  'toNamespacedPath',
];
mock.module('node:path', {
  namedExports: {
    win32,
    posix,
    sep: '\\',
    delimiter: ';',
    ...Object.fromEntries(names.map((name) => [name, (...args) => pathApi()[name](...args)])),
  },
});
mock.module('node:os', { namedExports: { homedir: () => 'C:\\SyntheticHome' } });
function forbiddenProcess(...args) {
  effects.push(['process', ...args]);
  const callback = args.at(-1);
  if (typeof callback === 'function') {
    queueMicrotask(() => callback(failure('ENOENT'), '', ''));
    return { kill() {} };
  }
  throw failure('ENOENT');
}
mock.module('node:child_process', {
  namedExports: { execFile: forbiddenProcess, spawn: forbiddenProcess },
});

function entry(path) {
  const value = memory.get(path);
  if (!value) throw failure('ENOENT');
  return value;
}
function info(value) {
  return {
    dev: 1,
    ino: value.id,
    nlink: value.nlink ?? 1,
    size: value.bytes.length,
    uid: value.uid ?? 99999,
    mode: value.mode ?? (value.kind === 'directory' ? 0o777 : 0o666),
    isFile: () => value.kind === 'file',
    isDirectory: () => value.kind === 'directory',
    isSymbolicLink: () => value.kind === 'link',
  };
}
function put(path, bytes = '', kind = 'file', extra = {}) {
  const value = { id: ++serial, bytes: Buffer.from(bytes), kind, originalKind: kind, ...extra };
  memory.set(path, value);
  return value;
}
async function effect(name, args, action) {
  effects.push([name, ...args]);
  await hooks.before?.(name, args);
  const result = await action();
  await hooks.after?.(name, args, result);
  return result;
}
function asBytes(value) {
  return Buffer.isBuffer(value) ? Buffer.from(value) : Buffer.from(value);
}
function decoded(bytes, options) {
  return (typeof options === 'string' ? options : options?.encoding)
    ? bytes.toString()
    : Buffer.from(bytes);
}
const fs = {
  async lstat(path) {
    return effect('lstat', [path], () => info(entry(path)));
  },
  async stat(path) {
    return effect('stat', [path], () => {
      const value = entry(path);
      // stat follows a link. It cannot stand in for lstat's non-following proof.
      return info(
        value.kind === 'link'
          ? { ...value, kind: value.originalKind, id: value.id + 10000 }
          : value,
      );
    });
  },
  async realpath(path) {
    return effect('realpath', [path], () => path);
  },
  async readdir(path) {
    return effect('readdir', [path], () => {
      assert.equal(entry(path).kind, 'directory');
      return [...memory.keys()]
        .filter((p) => pathApi().dirname(p) === path && p !== path)
        .map((p) => pathApi().basename(p));
    });
  },
  async mkdir(path, options) {
    return effect('mkdir', [path, options], () => {
      if (memory.has(path)) {
        if (options?.recursive) return;
        throw failure('EEXIST');
      }
      if (!memory.has(pathApi().dirname(path)) && !options?.recursive) throw failure('ENOENT');
      if (options?.recursive) {
        const { root, rest } = pathTrust.splitPath(path);
        let prefix = root;
        for (const part of rest.slice(0, -1)) {
          prefix = pathApi().join(prefix, part);
          if (!memory.has(prefix)) put(prefix, '', 'directory', { mode: options.mode });
          else if (entry(prefix).kind !== 'directory') throw failure('ENOTDIR');
        }
      }
      put(path, '', 'directory', {
        mode: options?.mode,
        uid: process.platform === 'win32' ? 99999 : pathTrust.effectiveUid(),
      });
    });
  },
  async readFile(path, options) {
    return effect('readFile', [path], () => decoded(entry(path).bytes, options));
  },
  async chmod(path, mode) {
    return effect('chmod', [path, mode], () => {
      assert.notEqual(process.platform, 'win32', 'Windows chmod is forbidden');
      entry(path).mode = mode;
    });
  },
  async rename(from, to) {
    return effect('rename', [from, to], () => {
      const value = entry(from);
      memory.set(to, value);
      memory.delete(from);
    });
  },
  async unlink(path) {
    return effect('unlink', [path], () => {
      entry(path);
      memory.delete(path);
    });
  },
  async rm(path, options) {
    return effect('rm', [path, options], () => {
      memory.delete(path);
      if (options?.recursive)
        for (const p of memory.keys())
          if (p.startsWith(`${path}${pathApi().sep}`)) memory.delete(p);
    });
  },
  async rmdir(path) {
    return effect('rmdir', [path], () => {
      if ([...memory.keys()].some((p) => p !== path && pathApi().dirname(p) === path))
        throw failure('ENOTEMPTY');
      memory.delete(path);
    });
  },
  async open(path, flags, mode) {
    return effect('open', [path, flags, mode], () => {
      if (flags === 'wx' && memory.has(path)) throw failure('EEXIST');
      if (!memory.has(path)) {
        if (!['wx', 'a'].includes(flags)) throw failure('ENOENT');
        if (entry(pathApi().dirname(path)).kind !== 'directory') throw failure('ENOTDIR');
        put(path, '', 'file', {
          mode,
          uid: process.platform === 'win32' ? 99999 : pathTrust.effectiveUid(),
        });
      }
      const observed = entry(path);
      // An ordinary open follows redirection too. Correctness must come from
      // non-following path observations and comparison with this opened target.
      const value =
        observed.kind === 'link'
          ? { ...observed, kind: observed.originalKind, id: observed.id + 10000 }
          : observed;
      let closed = false;
      return {
        stat: () => effect('handle.stat', [path], () => info(value)),
        chmod: (next) =>
          effect('handle.chmod', [path, next], () => {
            assert.notEqual(process.platform, 'win32', 'Windows handle chmod is forbidden');
            value.mode = next;
          }),
        readFile: (options) =>
          effect('handle.readFile', [path], () => {
            assert.equal(closed, false);
            return decoded(value.bytes, options);
          }),
        writeFile: (bytes) =>
          effect('writeFile', [path], () => {
            assert.equal(closed, false);
            value.bytes = asBytes(bytes);
          }),
        write: (bytes, offset, length) =>
          effect('write', [path], () => {
            assert.equal(closed, false);
            if (hooks.zeroWrite) return { bytesWritten: 0 };
            value.bytes = Buffer.concat([value.bytes, bytes.subarray(offset, offset + length)]);
            return { bytesWritten: length };
          }),
        truncate: (length) =>
          effect('truncate', [path, length], () => {
            value.bytes = value.bytes.subarray(0, length);
          }),
        sync: () => effect('sync', [path], () => {}),
        close: () =>
          effect('close', [path], () => {
            closed = true;
          }),
      };
    });
  },
};
mock.module('node:fs/promises', {
  namedExports: Object.fromEntries(
    [
      'chmod',
      'mkdir',
      'stat',
      'lstat',
      'open',
      'realpath',
      'readFile',
      'writeFile',
      'unlink',
      'rm',
      'rename',
      'readdir',
      'access',
      'rmdir',
      'appendFile',
      'truncate',
    ].map((name) => [
      name,
      fs[name] ??
        (() => {
          throw new Error(`Unbound unit effect: ${name}`);
        }),
    ]),
  ),
});

const protection = await import('../src/state/protection.js');
const store = await import('../src/state/store.js');
const { statePaths } = await import('../src/state/paths.js');
const credentials = await import('../src/state/credentials.js');
const ownerCredentials = await import('../src/state/owner-credentials.js');
const ownership = await import('../src/state/ownership.js');
const operator = await import('../src/harness/operator-key.js');
const files = await import('../src/state/files.js');
const pathTrust = await import('../src/state/path-trust.js');
const credential = await import('../src/state/credential-file.js');
const { Journal } = await import('../src/journal/journal.js');
const { createFileHeader, readJournal } = await import('../src/journal/framing.js');
const config = await import('../src/config/portable-config.js');
const legacyConfig = await import('../src/config/config.js');
const { startupToolFailure } = await import('../src/broker/startup-failure.js');
const { LocalRequestError } = await import('../src/http/local-client.js');
const { createRegistrationBinding } = await import('../src/mcp/registration.js');
const { createToolExecutor } = await import('../src/mcp/execution.js');

// No listener, timer, worker or Telegram client runs. Only runtime assembly and
// the affected storage collaborators remain real.
let runtimeEvents;
let onBind;
let drainFault;
let logs;
mock.module('../src/broker/portable.js', {
  namedExports: {
    createPortableBroker: () => ({
      recover: async () => runtimeEvents.push('recover'),
      sweepExpired: async () => runtimeEvents.push('expiry'),
      close: async () => runtimeEvents.push('broker-close'),
      pairing: () => null,
    }),
  },
});
mock.module('../src/broker/portable-server.js', {
  namedExports: {
    createPortableServer: ({ credentials, secure }) => {
      assert.equal(credentials.control, token);
      assert.equal(secure.key.length, 32);
      return {
        listen: async () => {
          runtimeEvents.push('bind');
          onBind?.();
        },
        markReady: () => runtimeEvents.push('ready'),
        beginDrain: () => runtimeEvents.push('drain'),
        close: async () => {
          runtimeEvents.push('server-close');
          if (drainFault === 'listener') throw failure('EIO');
        },
      };
    },
  },
});
mock.module('../src/broker/expiry-schedule.js', {
  namedExports: {
    startExpirySchedule: () => ({
      failed: false,
      stop: async () => {
        runtimeEvents.push('schedule-stop');
        if (drainFault === 'schedule') throw failure('EIO');
      },
    }),
  },
});
mock.module('../src/telegram/portable-poller.js', {
  namedExports: {
    createPortableTelegramPoller: () => ({
      start: () => runtimeEvents.push('telegram-start'),
      stop: async () => {
        runtimeEvents.push('telegram-stop');
        if (drainFault === 'poller') throw failure('EIO');
      },
    }),
  },
});
const { startPortableRuntime } = await import('../src/broker/portable-runtime.js');

async function unit(body, platform = 'win32') {
  const descriptor = Object.getOwnPropertyDescriptor(process, 'platform');
  const uidDescriptor = Object.getOwnPropertyDescriptor(process, 'geteuid');
  const environment = process.env;
  process.env = { SystemRoot: 'C:\\Windows', WINDIR: 'C:\\Windows' };
  Object.defineProperty(process, 'geteuid', { configurable: true, value: () => 1000 });
  Object.defineProperty(process, 'platform', { ...descriptor, value: platform });
  memory = new Map();
  effects = [];
  hooks = {};
  drainFault = null;
  logs = [];
  serial = 0;
  const root = platform === 'win32' ? 'C:\\' : '/';
  put(root, '', 'directory', { mode: 0o755, uid: 0 });
  const base = platform === 'win32' ? 'C:\\Synthetic' : '/synthetic';
  put(base, '', 'directory', { mode: 0o700, uid: pathTrust.effectiveUid() });
  const paths = statePaths(pathApi().join(base, 'state'));
  try {
    await body(paths, base);
  } finally {
    Object.defineProperty(process, 'platform', descriptor);
    if (uidDescriptor) Object.defineProperty(process, 'geteuid', uidDescriptor);
    else delete process.geteuid;
    process.env = environment;
  }
}
function existing(paths) {
  put(paths.stateDir, '', 'directory');
  put(paths.credentialsDir, '', 'directory');
  put(paths.configFile, config.serializeConfig(config.createEmptyConfig()));
  put(paths.controlCredentialFile, `${token}\n`);
  put(paths.journalFile, createFileHeader());
}
function noWindowsPolicy() {
  assert.equal(
    effects.filter(([name]) => ['process', 'chmod', 'handle.chmod'].includes(name)).length,
    0,
    'no custom query, child process or permission repair',
  );
}
function secretFree(error) {
  assert.ok(!error.message.includes(raw));
  assert.ok(!error.message.includes(token));
  assert.ok(!/icacls|NTFS|owner-only protection.*verified/i.test(error.message));
  return true;
}
const mutations = [{ type: 'pairing_set', chat_id: '123', user_id: '456' }];
const committedAt = '2026-11-15T00:00:00.000Z';
const LIFETIME_DIRECTORY = Object.freeze({
  volumeSerial: '0123456789abcdef',
  fileId: '1'.repeat(32),
});
const LIFETIME_LOCK = Object.freeze({
  volumeSerial: '0123456789abcdef',
  fileId: '2'.repeat(32),
});

// Synthetic native boundary: it consults the in-memory stable lock like the
// Windows addon would, so runtime ordering and refusal are exercised without a
// native build, load, Windows API or real state.
function syntheticLifetimeAdapter() {
  return {
    async open(request) {
      effects.push(['lifetime-open', request.lockFile]);
      if (!memory.has(request.lockFile)) {
        throw Object.assign(new Error('synthetic missing stable lock'), {
          code: 'LIFETIME_LOCK_MISSING',
        });
      }
      const generation = entry(request.lockFile).bytes.toString('utf8').trim();
      if (request.expected?.generation !== undefined && generation !== request.expected.generation) {
        throw Object.assign(new Error('synthetic generation mismatch'), {
          code: 'LIFETIME_LOCK_GENERATION_MISMATCH',
        });
      }
      return {
        handle: 'synthetic-lifetime-handle',
        identity: { directory: LIFETIME_DIRECTORY, lock: LIFETIME_LOCK },
        generation,
      };
    },
    close() {
      runtimeEvents.push('lifetime-close');
      return true;
    },
  };
}

// Synthetic stand-in for the admitted native bound replacement. It receives the
// verified directory, the single-component target and staging names and the exact
// prior bytes, then switches the two names inside the in-memory state directory.
// It is not a native, Win32 or restart proof.
function syntheticOwnershipReplacement() {
  const requests = [];
  const observations = [];
  return {
    requests,
    observations,
    // Row 16.3: the exact record observation returns the object identity and the
    // bytes it read. It is synthetic and proves only what the JS attempt binds.
    observe(request) {
      observations.push(request);
      assert.equal(request.targetName, 'broker.lock');
      const target = pathApi().join(request.stateDir, request.targetName);
      return {
        identity: OBSERVED_RECORD_IDENTITY,
        bytes: Buffer.from(entry(target).bytes),
      };
    },
    replace(request) {
      requests.push(request);
      assert.equal(request.targetName, 'broker.lock');
      assert.equal(request.stagedName.includes('/'), false, 'a single staging component');
      assert.equal(request.stagedName.includes('\\'), false, 'a single staging component');
      assert.deepEqual(
        request.expectedTargetIdentity,
        OBSERVED_RECORD_IDENTITY,
        'the observed record identity is bound into the commit',
      );
      const target = pathApi().join(request.stateDir, request.targetName);
      const staged = pathApi().join(request.stateDir, request.stagedName);
      assert.ok(
        entry(target).bytes.equals(Buffer.from(request.expectedTarget)),
        'the boundary compares the exact prior bytes',
      );
      const successorEntry = entry(staged);
      memory.set(target, successorEntry);
      memory.delete(staged);
      return {
        published: true,
        identity: { volumeSerial: '0123456789abcdef', fileId: '3'.repeat(32) },
      };
    },
  };
}

// Synthetic call-bound admission for the runtime tests. It records the boundary
// order and can withdraw one named boundary, so the tests exercise the runtime's
// no-effect-after-denial contract without a real parent or IPC channel.
function syntheticAdmission({ denyAt = null } = {}) {
  const requests = [];
  return {
    requests,
    async request(boundary) {
      requests.push(boundary);
      if (denyAt === boundary) {
        throw blockedPrerequisite(
          'synthetic admission withdrawn (BROKER_UNAVAILABLE)',
          'BROKER_UNAVAILABLE',
        );
      }
    },
  };
}

// Synthetic shared effect claim for the retained-record recovery runtime tests. It
// is fully synchronous, records the boundary order in which the child claimed, and
// can withdraw one boundary (a parent that closed the cell first).
function syntheticClaim({ denyAt = null } = {}) {
  const requests = [];
  return {
    requests,
    claim(boundary) {
      requests.push(boundary);
      if (denyAt === boundary) {
        throw blockedPrerequisite(
          'synthetic shared claim withdrawn (BROKER_UNAVAILABLE)',
          'BROKER_UNAVAILABLE',
        );
      }
      return { boundary };
    },
  };
}

// One real in-memory shared cell: the 8.1 parent controller and the 8.1 child
// protocol over the same buffer. This exercises the actual claim decision at the
// runtime effect boundaries without a native section or Windows API.
function inMemoryCell({ attempt, deadlineTicks, cas = null } = {}) {
  const buffer = Buffer.alloc(EFFECT_CLAIM_CELL_BYTES);
  const parentAdapter = {
    create: () => ({ cell: buffer }),
    writeUInt32: (cell, offset, value) => cell.writeUInt32LE(value >>> 0, offset),
    writeBytes: (cell, offset, bytes) => Buffer.from(bytes).copy(cell, offset),
    writeBigUInt64: (cell, offset, value) => cell.writeBigUInt64LE(value, offset),
    readUInt32: (cell, offset) => cell.readUInt32LE(offset),
    orUInt32: (cell, offset, mask) => {
      const previous = cell.readUInt32LE(offset);
      cell.writeUInt32LE((previous | mask) >>> 0, offset);
      return previous;
    },
  };
  const childAdapter = {
    readUInt32: (cell, offset) => cell.readUInt32LE(offset),
    readBytes: (cell, offset, length) => cell.subarray(offset, offset + length),
    readBigUInt64: (cell, offset) => cell.readBigUInt64LE(offset),
    compareAndSetUInt32:
      cas ??
      ((cell, offset, expected, next) => {
        const seen = cell.readUInt32LE(offset);
        if (seen === expected) cell.writeUInt32LE(next >>> 0, offset);
        return seen;
      }),
  };
  const parent = createEffectClaim({ attempt, deadlineTicks, adapter: parentAdapter });
  const child = openEffectClaim({ attempt, adapter: childAdapter, cell: buffer, now: () => 0n });
  return { buffer, parent, child };
}

function enrollmentRecord(paths, extra = {}) {
  return `${JSON.stringify(
    {
      schema_version: 1,
      state_dir: paths.stateDir,
      creation_id: 'a'.repeat(32),
      ...extra,
    },
    null,
    2,
  )}\n`;
}

function enrolledRecord(paths) {
  return enrollmentRecord(paths, {
    lifetime: {
      generation: 'a1'.repeat(16),
      directory_identity: LIFETIME_DIRECTORY,
      lock_identity: LIFETIME_LOCK,
    },
  });
}

test('WIN-ORDINARY: init then owner creation and unchanged state reuse need no protection query', async () => {
  await unit(async (paths) => {
    const initialized = await store.initializeState(paths);
    assert.equal(initialized.stateDir, paths.stateDir);
    assert.deepEqual(initialized.config.owners, []);
    const added = await store.addOwner(paths, { ownerId: 'test', label: 'Test' });
    assert.equal(added.owner.owner_id, 'test');
    assert.ok(
      !JSON.stringify(added).includes(
        await credentials.readLocalCredential(added.ownerCredentialFile),
      ),
    );
    const snapshot = new Map([...memory].map(([p, value]) => [p, Buffer.from(value.bytes)]));
    const loaded = await store.loadPortableConfiguration(paths);
    assert.equal(loaded.owners[0].owner_id, 'test');
    assert.equal(
      (await ownerCredentials.readOwnerCredential(added.ownerCredentialFile, 'test')).length,
      64,
    );
    for (const [p, bytes] of snapshot) assert.deepEqual(entry(p).bytes, bytes);
    await assert.rejects(store.initializeState(paths), { code: 'STATE_ALREADY_INITIALIZED' });
    await assert.rejects(store.addOwner(paths, { ownerId: 'test', label: 'Again' }), {
      code: 'INVALID_ARGUMENT',
    });
    noWindowsPolicy();
  });
});

test('WIN-ORDINARY: supplied foreign mode/owner and unavailable query do not gate shared callers', async () => {
  await unit(async (paths) => {
    existing(paths);
    await protection.verifyOwnerOnly([paths.stateDir, paths.configFile]);
    assert.equal((await store.loadPortableConfiguration(paths)).schema_version, 2);
    assert.equal(await credentials.readLocalCredential(paths.controlCredentialFile), token);
    await ownerCredentials.writeOwnerCredential(paths.ownerCredentialFile('test'));
    await files.writeFileAtomically(
      paths.configFile,
      config.serializeConfig(config.createEmptyConfig()),
    );
    noWindowsPolicy();
  });
});

test('WIN-ORDINARY: missing parent directories are supported without permission preparation', async () => {
  await unit(async (_paths, base) => {
    const paths = statePaths(pathApi().join(base, 'missing', 'nested', 'state'));
    await store.initializeState(paths);
    assert.equal((await store.loadPortableConfiguration(paths)).schema_version, 2);
    assert.equal(entry(pathApi().dirname(paths.stateDir)).kind, 'directory');
    noWindowsPolicy();
  });
});

test('WIN-LEGACY: origin setup and subsequent local-credential/config reads use ordinary storage', async () => {
  await unit(async (paths) => {
    existing(paths);
    entry(paths.configFile).bytes = Buffer.from(
      legacyConfig.serializeConfig(legacyConfig.createEmptyConfig()),
    );
    const result = await store.addOrigin(paths, {
      originId: 'test',
      url: 'http://127.0.0.1:4096',
      passwordEnv: 'SYNTHETIC_PASSWORD',
    });
    assert.equal(result.origin.origin_id, 'test');
    assert.equal((await credentials.readLocalCredential(result.originCredentialFile)).length, 64);
    assert.equal((await store.loadConfiguration(paths)).origins[0].origin_id, 'test');
    noWindowsPolicy();
  });
});

test('WIN-OWNER: any existing ownership record blocks owner mutation without reading it', async () => {
  await unit(async (paths) => {
    existing(paths);
    put(paths.brokerLockFile, raw);
    await assert.rejects(store.addOwner(paths, { ownerId: 'test', label: 'Test' }), {
      code: 'BROKER_STATE_PRESENT',
    });
    assert.equal(memory.has(paths.ownerCredentialFile('test')), false);
    assert.equal(
      effects.some(
        ([name, p]) =>
          p === paths.brokerLockFile && ['readFile', 'handle.readFile', 'unlink'].includes(name),
      ),
      false,
    );
    noWindowsPolicy();
  });
});

test('WIN-RUNTIME: shared initial/final admission and recovery ordering are not init-only', async (t) => {
  for (const fault of ['none', 'initial-kind', 'final-kind'])
    await t.test(fault, () =>
      unit(async (paths) => {
        existing(paths);
        runtimeEvents = [];
        onBind = () => {
          if (fault === 'final-kind') entry(paths.stateDir).kind = 'link';
        };
        if (fault === 'initial-kind') entry(paths.stateDir).kind = 'link';
        try {
          const attempt = startPortableRuntime({
            paths,
            config: { broker: { port: 43189 }, owners: [] },
            secure: true,
            telegram: { getUpdates: async () => [] },
          });
          if (fault === 'none') {
            const runtime = await attempt;
            try {
              assert.ok(runtimeEvents.indexOf('recover') < runtimeEvents.indexOf('expiry'));
              assert.ok(runtimeEvents.indexOf('expiry') < runtimeEvents.indexOf('bind'));
              assert.ok(runtimeEvents.indexOf('bind') < runtimeEvents.indexOf('ready'));
              assert.ok(runtimeEvents.indexOf('ready') < runtimeEvents.indexOf('telegram-start'));
            } finally {
              await runtime.stop();
            }
            assert.ok(
              runtimeEvents.indexOf('broker-close') < runtimeEvents.indexOf('server-close'),
            );
          } else {
            await assert.rejects(attempt, secretFree);
            assert.equal(runtimeEvents.includes('ready'), false);
            assert.equal(runtimeEvents.includes('telegram-start'), false);
            if (fault === 'initial-kind') assert.equal(memory.has(paths.brokerLockFile), false);
            else assert.ok(runtimeEvents.includes('server-close'));
          }
          noWindowsPolicy();
        } finally {
          onBind = null;
        }
      }),
    );
});

test('WIN-ENROLL-FIRST: the first broker start of fresh state enrolls before journal or poll work', async () => {
  await unit(async (paths) => {
    existing(paths);
    put(paths.enrollmentFile, enrollmentRecord(paths));
    runtimeEvents = [];
    const runtime = await startPortableRuntime({
      paths,
      config: { broker: { port: 43189 }, owners: [] },
      secure: true,
      telegram: { getUpdates: async () => [] },
      loadEnrollmentAdapter: () => syntheticLifetimeAdapter(),
    });
    try {
      // The dedicated stable lock is created and verified before ownership,
      // journal recovery and listener readiness.
      assert.ok(memory.has(paths.lifetimeLockFile), 'the stable lock is created');
      const persisted = JSON.parse(entry(paths.enrollmentFile).bytes.toString('utf8'));
      assert.equal(persisted.creation_id, 'a'.repeat(32), 'provenance identity is preserved');
      assert.deepEqual(persisted.lifetime, {
        generation: entry(paths.lifetimeLockFile).bytes.toString('utf8').trim(),
        directory_identity: LIFETIME_DIRECTORY,
        lock_identity: LIFETIME_LOCK,
      });
      const lifetimeIndex = effects.findIndex(([name]) => name === 'lifetime-open');
      const journalIndex = effects.findIndex(
        ([name, target]) =>
          target === paths.journalFile && ['open', 'readFile', 'handle.readFile'].includes(name),
      );
      assert.ok(lifetimeIndex >= 0, 'the stable lock is opened');
      assert.ok(journalIndex === -1 || lifetimeIndex < journalIndex, 'enrollment precedes journal access');
      assert.ok(runtimeEvents.indexOf('recover') < runtimeEvents.indexOf('ready'));
      assert.ok(runtimeEvents.includes('telegram-start'), 'the poller starts after readiness');
    } finally {
      await runtime.stop();
    }
    assert.ok(
      runtimeEvents.indexOf('server-close') < runtimeEvents.indexOf('lifetime-close'),
      'the lifetime lock closes last',
    );
    assert.ok(memory.has(paths.lifetimeLockFile), 'the stable lock is never unlinked');
    noWindowsPolicy();
  });
});

test('WIN-ENROLL-RESTART: a cleanly stopped enrolled state verifies without enrolling again', async () => {
  await unit(async (paths) => {
    existing(paths);
    const record = enrolledRecord(paths);
    put(paths.enrollmentFile, record);
    put(paths.lifetimeLockFile, `${'a1'.repeat(16)}\n`);
    runtimeEvents = [];
    const runtime = await startPortableRuntime({
      paths,
      config: { broker: { port: 43189 }, owners: [] },
      secure: true,
      telegram: null,
      loadEnrollmentAdapter: () => syntheticLifetimeAdapter(),
    });
    try {
      assert.equal(entry(paths.enrollmentFile).bytes.toString('utf8'), record, 'the record is unchanged');
      assert.equal(entry(paths.lifetimeLockFile).bytes.toString('utf8'), `${'a1'.repeat(16)}\n`);
      assert.ok(runtimeEvents.includes('recover'), 'ordinary enrolled startup proceeds');
    } finally {
      await runtime.stop();
    }
    noWindowsPolicy();
  });
});

test('WIN-ENROLL-LEGACY: state without provenance keeps ordinary startup and never enrolls', async () => {
  await unit(async (paths) => {
    existing(paths);
    runtimeEvents = [];
    const runtime = await startPortableRuntime({
      paths,
      config: { broker: { port: 43189 }, owners: [] },
      secure: true,
      telegram: null,
      loadEnrollmentAdapter: () => syntheticLifetimeAdapter(),
    });
    try {
      assert.equal(memory.has(paths.lifetimeLockFile), false, 'no stable lock is created');
      assert.equal(memory.has(paths.enrollmentFile), false, 'no enrollment is written');
      assert.equal(
        (await ownership.readSecureOwnership(paths.brokerLockFile)).schemaVersion,
        2,
        'ordinary non-enrolled secure startup keeps the earlier secure record',
      );
      assert.ok(runtimeEvents.includes('recover'), 'ordinary startup still runs');
    } finally {
      await runtime.stop();
    }
    noWindowsPolicy();
  });
});

test('WIN-ENROLL-REFUSE: non-fresh classes refuse before journal or poller work', async (t) => {
  const cases = [
    ['record-absent', (paths) => put(paths.enrollmentFile, enrolledRecord(paths))],
    [
      'interrupted',
      (paths) => {
        put(paths.enrollmentFile, enrollmentRecord(paths));
        put(paths.lifetimeLockFile, 'existing-generation\n');
      },
    ],
    [
      'inconsistent',
      (paths) =>
        put(
          paths.enrollmentFile,
          enrollmentRecord(paths, { state_dir: 'C:\\Synthetic\\other-state' }),
        ),
    ],
    ['downgraded', (paths) => put(paths.enrollmentFile, enrollmentRecord(paths, { schema_version: 2 }))],
    [
      'incomplete',
      (paths) =>
        put(paths.enrollmentFile, enrollmentRecord(paths, { creation_id: 'not-a-creation-id' })),
    ],
    ['malformed', (paths) => put(paths.enrollmentFile, '{not json')],
  ];
  for (const [name, seed] of cases) {
    await t.test(name, () =>
      unit(async (paths) => {
        existing(paths);
        runtimeEvents = [];
        seed(paths);
        const enrollmentBefore = memory.get(paths.enrollmentFile)?.bytes.toString('utf8');
        const lockBefore = memory.get(paths.lifetimeLockFile)?.bytes.toString('utf8');
        await assert.rejects(
          startPortableRuntime({
            paths,
            config: { broker: { port: 43189 }, owners: [] },
            secure: true,
            telegram: { getUpdates: async () => [] },
            loadEnrollmentAdapter: () => syntheticLifetimeAdapter(),
          }),
          secretFree,
        );
        assert.equal(runtimeEvents.includes('recover'), false, 'no journal recovery runs');
        assert.equal(runtimeEvents.includes('ready'), false, 'readiness is never published');
        assert.equal(runtimeEvents.includes('telegram-start'), false, 'no poller starts');
        assert.equal(
          effects.some(
            ([effectName, target]) =>
              target === paths.journalFile &&
              ['open', 'readFile', 'handle.readFile'].includes(effectName),
          ),
          false,
          'no journal content is accessed',
        );
        assert.equal(memory.has(paths.brokerLockFile), false, 'no ownership record is published');
        if (enrollmentBefore !== undefined) {
          assert.equal(
            entry(paths.enrollmentFile).bytes.toString('utf8'),
            enrollmentBefore,
            'the enrollment record is unchanged',
          );
        }
        if (lockBefore !== undefined) {
          assert.equal(
            entry(paths.lifetimeLockFile).bytes.toString('utf8'),
            lockBefore,
            'the stable lock object is unchanged',
          );
        }
        noWindowsPolicy();
      }),
    );
  }
});

test('WIN-OWNERSHIP: acquire, secure read and exact-instance release without protection admission', async () => {
  await unit(async (paths) => {
    existing(paths);
    const lock = await ownership.acquireStateOwnership({
      lockFile: paths.brokerLockFile,
      port: 43189,
      channel,
    });
    assert.ok(effects.some(([name, p]) => name === 'sync' && p === paths.brokerLockFile));
    entry(paths.brokerLockFile).mode = 0o666;
    const record = await ownership.readSecureOwnership(paths.brokerLockFile);
    assert.equal(record.instance, lock.instance);
    assert.equal(record.channel.psk, channel.psk);
    await assert.rejects(
      ownership.acquireStateOwnership({ lockFile: paths.brokerLockFile, port: 43189, channel }),
      { code: 'STATE_NOT_OWNED' },
    );
    assert.equal(await lock.release(), true);
    assert.equal(memory.has(paths.brokerLockFile), false);
    noWindowsPolicy();
  });
});

test('WIN-OWNERSHIP-PARTICIPATE: enrolled startup publishes a participating record bound to the state', async () => {
  await unit(async (paths) => {
    existing(paths);
    put(paths.enrollmentFile, enrolledRecord(paths));
    put(paths.lifetimeLockFile, `${'a1'.repeat(16)}\n`);
    runtimeEvents = [];
    const runtime = await startPortableRuntime({
      paths,
      config: { broker: { port: 43189 }, owners: [] },
      secure: true,
      telegram: null,
      loadEnrollmentAdapter: () => syntheticLifetimeAdapter(),
    });
    try {
      const published = JSON.parse(entry(paths.brokerLockFile).bytes.toString('utf8'));
      assert.equal(published.schema_version, 3, 'the enrolled broker publishes the participating record');
      assert.deepEqual(published.participation, {
        release: ownership.PARTICIPATING_RELEASE,
        lifetime_protocol: ownership.PARTICIPATING_LIFETIME_PROTOCOL,
        state_identity: LIFETIME_DIRECTORY,
        lock_identity: LIFETIME_LOCK,
        generation: 'a1'.repeat(16),
      });
      assert.equal(published.channel.protocol, 'tls-psk-v1');
      const record = await ownership.readSecureOwnership(paths.brokerLockFile);
      assert.equal(record.schemaVersion, 3);
      assert.equal(record.instance, runtime.instance);
      const participating = await ownership.readParticipatingOwnership(paths.brokerLockFile, {
        expected: {
          generation: 'a1'.repeat(16),
          state_identity: LIFETIME_DIRECTORY,
          lock_identity: LIFETIME_LOCK,
          bytes: record.bytes,
        },
      });
      assert.equal(participating.instance, runtime.instance, 'the exact record is admitted');
    } finally {
      await runtime.stop();
    }
    assert.equal(memory.has(paths.brokerLockFile), false, 'clean stop releases the record');
    assert.ok(memory.has(paths.lifetimeLockFile), 'the stable lock object is never unlinked');
    noWindowsPolicy();
  });
});

test('WIN-OWNERSHIP-PARTICIPATE: enrolled state refuses a non-secure start before ownership or journal', async () => {
  await unit(async (paths) => {
    existing(paths);
    put(paths.enrollmentFile, enrolledRecord(paths));
    put(paths.lifetimeLockFile, `${'a1'.repeat(16)}\n`);
    runtimeEvents = [];
    await assert.rejects(
      startPortableRuntime({
        paths,
        config: { broker: { port: 43189 }, owners: [] },
        secure: false,
        telegram: null,
        loadEnrollmentAdapter: () => syntheticLifetimeAdapter(),
      }),
      (error) => secretFree(error) && error.code === 'BROKER_INSTANCE_CONFLICT',
    );
    assert.equal(memory.has(paths.brokerLockFile), false, 'no ownership record is published');
    assert.equal(runtimeEvents.includes('recover'), false, 'no journal recovery runs');
    assert.equal(runtimeEvents.includes('ready'), false, 'readiness is never published');
    assert.equal(
      effects.some(
        ([effectName, target]) =>
          target === paths.journalFile &&
          ['open', 'readFile', 'handle.readFile'].includes(effectName),
      ),
      false,
      'no journal content is accessed',
    );
    noWindowsPolicy();
  });
});

test('WIN-DRAIN: the fence precedes the async drain, only exact release closes the handle last', async (t) => {
  const startEnrolledRuntime = (paths) =>
    startPortableRuntime({
      paths,
      config: { broker: { port: 43189 }, owners: [] },
      secure: true,
      telegram: { getUpdates: async () => [] },
      loadEnrollmentAdapter: () => syntheticLifetimeAdapter(),
      logger: (line) => logs.push(line),
    });

  await t.test('complete drain keeps the fence synchronous and the close order exact', () =>
    unit(async (paths) => {
      existing(paths);
      put(paths.enrollmentFile, enrolledRecord(paths));
      put(paths.lifetimeLockFile, `${'a1'.repeat(16)}\n`);
      runtimeEvents = [];
      const runtime = await startEnrolledRuntime(paths);
      hooks.after = (name, args) => {
        if (name === 'unlink' && args[0] === paths.brokerLockFile) runtimeEvents.push('record-release');
      };
      const stop = runtime.stop();
      assert.equal(runtime.ready, false, 'local readiness is withdrawn by the synchronous fence');
      assert.equal(runtime.stop(), stop, 'stop is idempotent');
      assert.ok(runtimeEvents.includes('drain'), 'new business admission is fenced synchronously');
      assert.ok(runtimeEvents.includes('telegram-stop'), 'owned workers are fenced synchronously');
      assert.equal(
        runtimeEvents.includes('schedule-stop'),
        false,
        'no drain step is awaited synchronously',
      );
      await stop;
      assert.ok(runtimeEvents.indexOf('drain') < runtimeEvents.indexOf('telegram-stop'));
      assert.ok(runtimeEvents.indexOf('telegram-stop') < runtimeEvents.indexOf('schedule-stop'));
      assert.ok(runtimeEvents.indexOf('schedule-stop') < runtimeEvents.indexOf('broker-close'));
      assert.ok(runtimeEvents.indexOf('broker-close') < runtimeEvents.indexOf('server-close'));
      assert.ok(runtimeEvents.indexOf('server-close') < runtimeEvents.indexOf('record-release'));
      assert.ok(runtimeEvents.indexOf('record-release') < runtimeEvents.indexOf('lifetime-close'));
      assert.equal(memory.has(paths.brokerLockFile), false, 'the exact record is released');
      assert.equal(memory.has(paths.lifetimeLockFile), true, 'the stable lock object is never unlinked');
      assert.deepEqual(logs, [], 'a complete exact release reports nothing');
      noWindowsPolicy();
    }));

  await t.test('a changed record is preserved and reported as an incomplete release', () =>
    unit(async (paths) => {
      existing(paths);
      put(paths.enrollmentFile, enrolledRecord(paths));
      put(paths.lifetimeLockFile, `${'a1'.repeat(16)}\n`);
      const runtime = await startEnrolledRuntime(paths);
      const published = Buffer.from(entry(paths.brokerLockFile).bytes);
      // Same bytes, different object identity: the exact-record proof fails.
      put(paths.brokerLockFile, published);
      runtimeEvents = [];
      await runtime.stop();
      assert.equal(memory.has(paths.brokerLockFile), true, 'the changed record is preserved');
      assert.equal(
        effects.some(([name, target]) => name === 'unlink' && target === paths.brokerLockFile),
        false,
        'no unlink is attempted for an unproven record',
      );
      assert.ok(runtimeEvents.includes('lifetime-close'), 'the handle closes after the complete drain');
      assert.ok(logs.some((line) => line.includes('release is incomplete')));
      noWindowsPolicy();
    }));

  await t.test('a release failure preserves the record and reports the incomplete release', () =>
    unit(async (paths) => {
      existing(paths);
      put(paths.enrollmentFile, enrolledRecord(paths));
      put(paths.lifetimeLockFile, `${'a1'.repeat(16)}\n`);
      const runtime = await startEnrolledRuntime(paths);
      hooks.before = (name, args) => {
        if (name === 'unlink' && args[0] === paths.brokerLockFile) throw failure('EACCES');
      };
      runtimeEvents = [];
      await runtime.stop();
      assert.equal(memory.has(paths.brokerLockFile), true, 'the record is preserved');
      assert.ok(runtimeEvents.includes('lifetime-close'), 'the handle closes after the complete drain');
      assert.ok(logs.some((line) => line.includes('release is incomplete')));
      assert.ok(logs.every((line) => !line.includes(raw)), 'no private error text is reported');
      noWindowsPolicy();
    }));

  await t.test('a drain that cannot be established preserves the record and holds exclusion', () =>
    unit(async (paths) => {
      existing(paths);
      put(paths.enrollmentFile, enrolledRecord(paths));
      put(paths.lifetimeLockFile, `${'a1'.repeat(16)}\n`);
      const runtime = await startEnrolledRuntime(paths);
      drainFault = 'poller';
      runtimeEvents = [];
      await runtime.stop();
      assert.equal(memory.has(paths.brokerLockFile), true, 'the record is preserved');
      assert.equal(
        effects.some(([name, target]) => name === 'unlink' && target === paths.brokerLockFile),
        false,
        'release is not attempted after an incomplete drain',
      );
      assert.ok(runtimeEvents.includes('schedule-stop'), 'the remaining drain steps still run');
      assert.ok(runtimeEvents.includes('server-close'));
      assert.equal(
        runtimeEvents.includes('lifetime-close'),
        false,
        'exclusion stays held while this process may still act',
      );
      assert.ok(logs.some((line) => line.includes('drain did not complete')));
      assert.ok(logs.every((line) => !line.includes(raw)), 'no private error text is reported');
      noWindowsPolicy();
    }));
});

test('WIN-RECOVERY-REPLACE: a verified retained participating record is replaced once under held exclusion', async () => {
  await unit(async (paths) => {
    existing(paths);
    put(paths.enrollmentFile, enrolledRecord(paths));
    put(paths.lifetimeLockFile, `${'a1'.repeat(16)}\n`);
    const prior = await ownership.acquireStateOwnership({
      lockFile: paths.brokerLockFile,
      port: 43189,
      channel,
      participation: {
        state_identity: LIFETIME_DIRECTORY,
        lock_identity: LIFETIME_LOCK,
        generation: 'a1'.repeat(16),
      },
    });
    const priorBytes = Buffer.from(prior.bytes);
    runtimeEvents = [];
    const replacement = syntheticOwnershipReplacement();
    const claim = syntheticClaim();
    const runtime = await startPortableRuntime({
      paths,
      config: { broker: { port: 43189 }, owners: [] },
      secure: true,
      telegram: null,
      loadEnrollmentAdapter: () => syntheticLifetimeAdapter(),
      claim,
      recovery: {
        observation: createHash('sha256').update(priorBytes).digest('hex'),
        identity: OBSERVED_RECORD_IDENTITY,
        replacement,
      },
    });
    try {
      assert.deepEqual(
        claim.requests,
        ['replacement', 'journal', 'ready'],
        'each named effect takes one synchronous shared claim in order',
      );
      assert.equal(replacement.observations.length, 1, 'exactly one record-object observation');
      assert.equal(replacement.requests.length, 1, 'exactly one bound replacement');
      const observation = replacement.observations[0];
      assert.equal(observation.stateDir, paths.stateDir, 'the verified state directory binds observation');
      assert.equal(observation.targetName, 'broker.lock', 'the observed target is a single component');
      assert.deepEqual(observation.expectedDirectory, LIFETIME_DIRECTORY);
      const request = replacement.requests[0];
      assert.equal(request.stateDir, paths.stateDir, 'the verified state directory is bound');
      assert.deepEqual(
        request.expectedTargetIdentity,
        OBSERVED_RECORD_IDENTITY,
        'the observed record identity travels through to the commit',
      );
      assert.equal(request.targetName, 'broker.lock', 'the retained target is a single component');
      assert.ok(
        request.stagedName.startsWith('broker.lock.tmp-'),
        'the successor is a private staging sibling',
      );
      assert.deepEqual(request.expectedDirectory, LIFETIME_DIRECTORY);
      assert.deepEqual(Buffer.from(request.expectedTarget), priorBytes);
      assert.equal(
        effects.some(
          ([name, target]) =>
            pathApi().resolve(target) === pathApi().resolve(paths.brokerLockFile) &&
            ['rename', 'unlink'].includes(name),
        ),
        false,
        'no pathname rename or unlink touches the record',
      );
      assert.notEqual(runtime.instance, prior.instance, 'the successor has a fresh instance');
      const published = JSON.parse(entry(paths.brokerLockFile).bytes.toString('utf8'));
      assert.equal(published.schema_version, 3);
      assert.equal(published.instance, runtime.instance);
      assert.deepEqual(published.participation, {
        release: ownership.PARTICIPATING_RELEASE,
        lifetime_protocol: ownership.PARTICIPATING_LIFETIME_PROTOCOL,
        state_identity: LIFETIME_DIRECTORY,
        lock_identity: LIFETIME_LOCK,
        generation: 'a1'.repeat(16),
      });
      assert.ok(runtimeEvents.includes('recover'));
      assert.ok(runtimeEvents.includes('ready'));
    } finally {
      await runtime.stop();
    }
    assert.equal(memory.has(paths.brokerLockFile), false, 'clean stop releases the successor record');
    noWindowsPolicy();
  });
});

test('WIN-RECOVERY-REPLACE: a changed, non-participating or unbound record refuses without mutation', async (t) => {
  for (const fault of ['changed', 'legacy', 'unbound'])
    await t.test(fault, () =>
      unit(async (paths) => {
        existing(paths);
        put(paths.enrollmentFile, enrolledRecord(paths));
        put(paths.lifetimeLockFile, `${'a1'.repeat(16)}\n`);
        const participation = {
          state_identity: LIFETIME_DIRECTORY,
          lock_identity: LIFETIME_LOCK,
          generation: 'a1'.repeat(16),
        };
        const prior =
          fault === 'legacy'
            ? await ownership.acquireStateOwnership({ lockFile: paths.brokerLockFile, port: 43189 })
            : await ownership.acquireStateOwnership({
                lockFile: paths.brokerLockFile,
                port: 43189,
                channel,
                participation,
              });
        const before = Buffer.from(entry(paths.brokerLockFile).bytes);
        runtimeEvents = [];
        const replacement = syntheticOwnershipReplacement();
        // The child binds to the digest of the exact record its launching attempt
        // observed. The `changed` fault binds a different digest, so the child's
        // re-read refuses instead of retargeting to the recorded bytes. The
        // `legacy` fault is refused as a non-participating record before matching.
        const observation = createHash('sha256')
          .update(fault === 'changed' ? Buffer.from('a different prior record') : prior.bytes)
          .digest('hex');
        const recovery = {
          observation,
          // The unbound fault supplies no bound replacement boundary at all.
          ...(fault === 'unbound' ? {} : { replacement }),
        };
        await assert.rejects(
          startPortableRuntime({
            paths,
            config: { broker: { port: 43189 }, owners: [] },
            secure: true,
            telegram: null,
            loadEnrollmentAdapter: () => syntheticLifetimeAdapter(),
            claim: syntheticClaim(),
            recovery,
          }),
          fault === 'unbound'
            ? { code: 'LIFETIME_LOCK_UNAVAILABLE', exitCode: 3 }
            : secretFree,
        );
        assert.equal(replacement.requests.length, 0, 'no bound replacement was requested');
        assert.equal(runtimeEvents.includes('recover'), false, 'no journal recovery runs');
        assert.equal(runtimeEvents.includes('ready'), false, 'readiness is never published');
        assert.equal(
          effects.some(
            ([name, target]) =>
              target === paths.journalFile &&
              ['open', 'readFile', 'handle.readFile'].includes(name),
          ),
          false,
          'no journal content is accessed',
        );
        assert.deepEqual(entry(paths.brokerLockFile).bytes, before, 'the record is untouched');
        assert.equal(
          effects.some(([name, target]) => name === 'rename' && target === paths.brokerLockFile),
          false,
          'no replacement is attempted',
        );
        noWindowsPolicy();
      }),
    );
});

test('WIN-ADMISSION: a delayed credential prerequisite past the deadline cannot admit journal access or polling', async () => {
  await unit(async (paths) => {
    existing(paths);
    runtimeEvents = [];
    const deadline = 10_000;
    let clock = deadline - 1;
    // The credential read is a delayed prerequisite: it settles after the original
    // deadline has already expired.
    hooks.before = async (name, args) => {
      if (args?.[0] === paths.controlCredentialFile) clock = deadline;
    };
    await assert.rejects(
      startPortableRuntime({
        paths,
        config: { broker: { port: 43189 }, owners: [] },
        secure: true,
        telegram: { getUpdates: async () => [] },
        startupDeadlineAt: deadline,
        startupNow: () => clock,
        loadEnrollmentAdapter: () => syntheticLifetimeAdapter(),
      }),
      (error) => secretFree(error) && error.code === 'BROKER_STARTUP_TIMEOUT',
    );
    assert.equal(runtimeEvents.includes('recover'), false, 'no journal recovery runs');
    assert.equal(runtimeEvents.includes('ready'), false, 'readiness is never published');
    assert.equal(runtimeEvents.includes('telegram-start'), false, 'no poller starts');
    assert.equal(
      effects.some(
        ([effectName, target]) =>
          target === paths.journalFile &&
          ['open', 'readFile', 'handle.readFile'].includes(effectName),
      ),
      false,
      'a late prerequisite cannot open the journal',
    );
    noWindowsPolicy();
  });
});

test('WIN-ADMISSION: a delayed retained observation past the deadline cannot submit a replacement', async () => {
  await unit(async (paths) => {
    existing(paths);
    put(paths.enrollmentFile, enrolledRecord(paths));
    put(paths.lifetimeLockFile, `${'a1'.repeat(16)}\n`);
    const prior = await ownership.acquireStateOwnership({
      lockFile: paths.brokerLockFile,
      port: 43189,
      channel,
      participation: {
        state_identity: LIFETIME_DIRECTORY,
        lock_identity: LIFETIME_LOCK,
        generation: 'a1'.repeat(16),
      },
    });
    const priorBytes = Buffer.from(prior.bytes);
    runtimeEvents = [];
    const deadline = 10_000;
    let clock = deadline - 1;
    // The exact-observation re-read is the last prerequisite before the successor
    // submission; it settles after the original deadline.
    hooks.after = async (name, args) => {
      if (args?.[0] === paths.brokerLockFile) clock = deadline;
    };
    const replacement = syntheticOwnershipReplacement();
    await assert.rejects(
      startPortableRuntime({
        paths,
        config: { broker: { port: 43189 }, owners: [] },
        secure: true,
        telegram: null,
        startupDeadlineAt: deadline,
        startupNow: () => clock,
        loadEnrollmentAdapter: () => syntheticLifetimeAdapter(),
        claim: syntheticClaim(),
        recovery: {
          observation: createHash('sha256').update(priorBytes).digest('hex'),
          identity: OBSERVED_RECORD_IDENTITY,
          replacement,
        },
      }),
      (error) => secretFree(error) && error.code === 'BROKER_STARTUP_TIMEOUT',
    );
    assert.equal(replacement.requests.length, 0, 'no successor is submitted');
    assert.deepEqual(
      entry(paths.brokerLockFile).bytes,
      priorBytes,
      'the retained record is untouched',
    );
    assert.equal(runtimeEvents.includes('recover'), false, 'no journal recovery runs');
    assert.equal(runtimeEvents.includes('ready'), false, 'readiness is never published');
    noWindowsPolicy();
  });
});

test('WIN-ADMISSION: a denied replacement grant leaves the prior record and starts no work', async () => {
  await unit(async (paths) => {
    existing(paths);
    put(paths.enrollmentFile, enrolledRecord(paths));
    put(paths.lifetimeLockFile, `${'a1'.repeat(16)}\n`);
    const prior = await ownership.acquireStateOwnership({
      lockFile: paths.brokerLockFile,
      port: 43189,
      channel,
      participation: {
        state_identity: LIFETIME_DIRECTORY,
        lock_identity: LIFETIME_LOCK,
        generation: 'a1'.repeat(16),
      },
    });
    const priorBytes = Buffer.from(prior.bytes);
    runtimeEvents = [];
    const replacement = syntheticOwnershipReplacement();
    const claim = syntheticClaim({ denyAt: 'replacement' });
    await assert.rejects(
      startPortableRuntime({
        paths,
        config: { broker: { port: 43189 }, owners: [] },
        secure: true,
        telegram: { getUpdates: async () => [] },
        loadEnrollmentAdapter: () => syntheticLifetimeAdapter(),
        claim,
        recovery: {
          observation: createHash('sha256').update(priorBytes).digest('hex'),
          identity: OBSERVED_RECORD_IDENTITY,
          replacement,
        },
      }),
      (error) => secretFree(error) && error.code === 'BROKER_UNAVAILABLE',
    );
    assert.deepEqual(claim.requests, ['replacement']);
    assert.equal(replacement.requests.length, 0, 'no successor is submitted');
    assert.deepEqual(entry(paths.brokerLockFile).bytes, priorBytes, 'the prior record survives');
    assert.equal(runtimeEvents.includes('recover'), false, 'no journal recovery runs');
    assert.equal(runtimeEvents.includes('ready'), false, 'readiness is never published');
    assert.equal(runtimeEvents.includes('telegram-start'), false, 'no poller starts');
    noWindowsPolicy();
  });
});

test('WIN-ADMISSION: a denied journal grant refuses before journal access or readiness', async () => {
  await unit(async (paths) => {
    existing(paths);
    put(paths.enrollmentFile, enrolledRecord(paths));
    put(paths.lifetimeLockFile, `${'a1'.repeat(16)}\n`);
    runtimeEvents = [];
    const admission = syntheticAdmission({ denyAt: 'journal' });
    await assert.rejects(
      startPortableRuntime({
        paths,
        config: { broker: { port: 43189 }, owners: [] },
        secure: true,
        telegram: { getUpdates: async () => [] },
        loadEnrollmentAdapter: () => syntheticLifetimeAdapter(),
        admission,
      }),
      (error) => secretFree(error) && error.code === 'BROKER_UNAVAILABLE',
    );
    assert.deepEqual(admission.requests, ['journal']);
    assert.equal(runtimeEvents.includes('recover'), false, 'no journal recovery runs');
    assert.equal(runtimeEvents.includes('ready'), false, 'readiness is never published');
    assert.equal(runtimeEvents.includes('telegram-start'), false, 'no poller starts');
    assert.equal(
      effects.some(
        ([effectName, target]) =>
          target === paths.journalFile &&
          ['open', 'readFile', 'handle.readFile'].includes(effectName),
      ),
      false,
      'a denied boundary cannot open the journal',
    );
    assert.equal(memory.has(paths.brokerLockFile), false, 'the failed attempt releases its record');
    noWindowsPolicy();
  });
});

test('WIN-ADMISSION: an ordinary automatic start takes journal and readiness grants before work', async () => {
  await unit(async (paths) => {
    existing(paths);
    put(paths.enrollmentFile, enrolledRecord(paths));
    put(paths.lifetimeLockFile, `${'a1'.repeat(16)}\n`);
    runtimeEvents = [];
    const admission = syntheticAdmission();
    const runtime = await startPortableRuntime({
      paths,
      config: { broker: { port: 43189 }, owners: [] },
      secure: true,
      telegram: { getUpdates: async () => [] },
      loadEnrollmentAdapter: () => syntheticLifetimeAdapter(),
      admission,
    });
    try {
      assert.deepEqual(admission.requests, ['journal', 'ready']);
      assert.equal(runtimeEvents.includes('recover'), true);
      assert.equal(runtimeEvents.includes('ready'), true);
      assert.equal(runtimeEvents.includes('telegram-start'), true);
    } finally {
      await runtime.stop();
    }
    assert.equal(memory.has(paths.brokerLockFile), false, 'clean stop releases the record');
    noWindowsPolicy();
  });
});

test('WIN-ADMISSION: a denied readiness grant refuses readiness and worker start', async () => {
  await unit(async (paths) => {
    existing(paths);
    put(paths.enrollmentFile, enrolledRecord(paths));
    put(paths.lifetimeLockFile, `${'a1'.repeat(16)}\n`);
    runtimeEvents = [];
    const admission = syntheticAdmission({ denyAt: 'ready' });
    await assert.rejects(
      startPortableRuntime({
        paths,
        config: { broker: { port: 43189 }, owners: [] },
        secure: true,
        telegram: { getUpdates: async () => [] },
        loadEnrollmentAdapter: () => syntheticLifetimeAdapter(),
        admission,
      }),
      (error) => secretFree(error) && error.code === 'BROKER_UNAVAILABLE',
    );
    assert.deepEqual(admission.requests, ['journal', 'ready']);
    assert.equal(runtimeEvents.includes('bind'), true, 'the listener setup preceded readiness');
    assert.equal(runtimeEvents.includes('ready'), false, 'readiness is never published');
    assert.equal(runtimeEvents.includes('telegram-start'), false, 'no poller starts');
    assert.equal(memory.has(paths.brokerLockFile), false, 'the failed attempt releases its record');
    noWindowsPolicy();
  });
});

test('WIN-ADMISSION: recovery without a call-bound admission refuses before reading the retained record', async () => {
  await unit(async (paths) => {
    existing(paths);
    put(paths.enrollmentFile, enrolledRecord(paths));
    put(paths.lifetimeLockFile, `${'a1'.repeat(16)}\n`);
    const prior = await ownership.acquireStateOwnership({
      lockFile: paths.brokerLockFile,
      port: 43189,
      channel,
      participation: {
        state_identity: LIFETIME_DIRECTORY,
        lock_identity: LIFETIME_LOCK,
        generation: 'a1'.repeat(16),
      },
    });
    const priorBytes = Buffer.from(prior.bytes);
    runtimeEvents = [];
    const replacement = syntheticOwnershipReplacement();
    await assert.rejects(
      startPortableRuntime({
        paths,
        config: { broker: { port: 43189 }, owners: [] },
        secure: true,
        telegram: null,
        loadEnrollmentAdapter: () => syntheticLifetimeAdapter(),
        recovery: {
          observation: createHash('sha256').update(priorBytes).digest('hex'),
          identity: OBSERVED_RECORD_IDENTITY,
          replacement,
        },
      }),
      (error) => secretFree(error) && error.code === 'BROKER_INSTANCE_CONFLICT',
    );
    assert.equal(replacement.requests.length, 0, 'no successor is submitted');
    assert.deepEqual(entry(paths.brokerLockFile).bytes, priorBytes, 'the prior record survives');
    assert.equal(runtimeEvents.includes('recover'), false, 'no journal recovery runs');
    assert.equal(runtimeEvents.includes('ready'), false, 'readiness is never published');
    noWindowsPolicy();
  });
});

test('WIN-ADMISSION: a late listener completion past the deadline cannot publish readiness or polling', async () => {
  await unit(async (paths) => {
    existing(paths);
    runtimeEvents = [];
    const deadline = 10_000;
    let clock = deadline - 1;
    onBind = () => {
      clock = deadline;
    };
    try {
      await assert.rejects(
        startPortableRuntime({
          paths,
          config: { broker: { port: 43189 }, owners: [] },
          secure: true,
          telegram: { getUpdates: async () => [] },
          startupDeadlineAt: deadline,
          startupNow: () => clock,
          loadEnrollmentAdapter: () => syntheticLifetimeAdapter(),
        }),
        (error) => secretFree(error) && error.code === 'BROKER_STARTUP_TIMEOUT',
      );
    } finally {
      onBind = null;
      assert.equal(runtimeEvents.includes('bind'), true, 'the listener was attempted');
      assert.equal(runtimeEvents.includes('ready'), false, 'readiness is never published');
      assert.equal(runtimeEvents.includes('telegram-start'), false, 'no poller starts');
      assert.equal(memory.has(paths.brokerLockFile), false, 'the failed attempt releases its record');
      noWindowsPolicy();
    }
  });
});

test('WIN-KEY: create-only operator key and subsequent load retain fingerprint and no secret result', async () => {
  await unit(async (paths, base) => {
    existing(paths);
    const file = pathApi().join(base, 'operator', 'operator.key');
    const created = await operator.createOperatorKeyFile({ file, stateDir: paths.stateDir });
    assert.deepEqual(Object.keys(created).sort(), ['file', 'keyId']);
    entry(file).mode = 0o666;
    entry(pathApi().dirname(file)).mode = 0o777;
    const loaded = await operator.loadOperatorKeyFile({ file, stateDir: paths.stateDir });
    assert.equal(loaded.keyId, created.keyId);
    assert.equal(operator.operatorKeyId(loaded.credential), created.keyId);
    assert.equal(entry(file).bytes.toString(), `${loaded.credential}\n`);
    const before = Buffer.from(entry(file).bytes);
    await assert.rejects(operator.createOperatorKeyFile({ file, stateDir: paths.stateDir }));
    assert.deepEqual(entry(file).bytes, before);
    noWindowsPolicy();
  });
});

test('WIN-JOURNAL: header creation, append, incomplete-tail recovery and format upgrade preserve history', async () => {
  await unit(async (paths) => {
    existing(paths);
    entry(paths.journalFile).bytes = Buffer.alloc(0);
    let journal = await Journal.open(paths.journalFile);
    try {
      assert.equal((await journal.append(mutations, { committedAt })).sequence, 1);
    } finally {
      await journal.close();
    }
    const committed = Buffer.from(entry(paths.journalFile).bytes);
    entry(paths.journalFile).bytes = Buffer.concat([committed, Buffer.from([0, 0])]);
    journal = await Journal.open(paths.journalFile);
    try {
      assert.equal(journal.sequence, 1);
      assert.deepEqual(entry(paths.journalFile).bytes, committed);
      assert.equal(await journal.ensureHarnessFormat(), true);
      assert.equal(await journal.ensureHarnessFormat(), false);
      const replay = readJournal(entry(paths.journalFile).bytes);
      assert.deepEqual(replay.transactions[0].mutations, mutations);
      assert.equal(replay.transactions[0].committed_at, committedAt);
      assert.equal(replay.transactions[0].sequence, 1);
      assert.equal((await journal.append(mutations, { committedAt })).sequence, 2);
    } finally {
      await journal.close();
    }
    noWindowsPolicy();
  });
});

test('WIN-IO: access denial is not absence and diagnostics are secret-free', async (t) => {
  for (const operation of [
    (p) => store.loadPortableConfiguration(p),
    (p) => credentials.readLocalCredential(p.controlCredentialFile),
    (p) => Journal.open(p.journalFile),
    (p) => ownerCredentials.writeOwnerCredential(p.ownerCredentialFile('test')),
  ])
    await t.test(operation.toString(), () =>
      unit(async (paths) => {
        existing(paths);
        hooks.before = (name) => {
          if (['lstat', 'stat', 'readFile', 'open'].includes(name)) throw failure('EACCES');
        };
        await assert.rejects(operation(paths), secretFree);
        assert.equal(
          effects.some(([name]) => ['write', 'writeFile', 'rename', 'unlink', 'rm'].includes(name)),
          false,
        );
      }),
    );
});

test('WIN-INTEGRITY: reads reject wrong kind, redirected ancestry and handle/path replacement', async (t) => {
  for (const reader of ['config', 'credential', 'record', 'operator']) {
    for (const fault of ['directory', 'link', 'ancestor', 'opened', 'after-read']) {
      await t.test(`${reader}/${fault}`, () =>
        unit(async (paths, base) => {
          existing(paths);
          const file =
            reader === 'config'
              ? paths.configFile
              : reader === 'credential'
                ? paths.controlCredentialFile
                : reader === 'record'
                  ? paths.brokerLockFile
                  : pathApi().join(base, 'operator.key');
          const bytes =
            reader === 'operator'
              ? `hop_${token}\n`
              : reader === 'record'
                ? JSON.stringify({
                    schema_version: 2,
                    instance: 'a'.repeat(32),
                    pid: 1234,
                    port: 43189,
                    started_at: committedAt,
                    channel,
                  })
                : entry(file).bytes;
          put(file, bytes);
          if (fault === 'directory' || fault === 'link') entry(file).kind = fault;
          if (fault === 'ancestor')
            entry(reader === 'operator' ? base : paths.stateDir).kind = 'link';
          hooks.after = (name, args, result) => {
            if (args[0] !== file) return;
            if (fault === 'opened' && name === 'handle.stat') result.ino += 10000;
            if (fault === 'after-read' && ['readFile', 'handle.readFile'].includes(name))
              put(file, bytes);
          };
          const read =
            reader === 'config'
              ? () => store.loadPortableConfiguration(paths)
              : reader === 'credential'
                ? () => credentials.readLocalCredential(file)
                : reader === 'record'
                  ? () => ownership.readSecureOwnership(file)
                  : () => operator.loadOperatorKeyFile({ file, stateDir: paths.stateDir });
          await assert.rejects(read(), secretFree);
          if (['directory', 'link', 'ancestor', 'opened'].includes(fault))
            assert.equal(
              effects.some(
                ([name, p]) => p === file && ['readFile', 'handle.readFile'].includes(name),
              ),
              false,
              'refuse before private bytes',
            );
        }),
      );
    }
  }
});

test('WIN-PRESERVE: ownership release never deletes a same-byte replacement or uncertain entry', async (t) => {
  for (const fault of ['replacement', 'unavailable'])
    await t.test(fault, () =>
      unit(async (paths) => {
        existing(paths);
        const lock = await ownership.acquireStateOwnership({
          lockFile: paths.brokerLockFile,
          port: 43189,
          channel,
        });
        if (fault === 'replacement') put(paths.brokerLockFile, lock.contents);
        else
          hooks.before = (name, [p]) => {
            if (p === paths.brokerLockFile && ['lstat', 'stat', 'open'].includes(name))
              throw failure('EACCES');
          };
        assert.equal(await lock.release(), false);
        assert.equal(memory.has(paths.brokerLockFile), true);
        noWindowsPolicy();
      }),
    );
});

test('WIN-PRESERVE: create collisions do not read, overwrite or remove existing owner/lock/upgrade', async (t) => {
  for (const kind of ['owner', 'lock', 'upgrade'])
    await t.test(kind, () =>
      unit(async (paths) => {
        existing(paths);
        const file =
          kind === 'owner'
            ? paths.ownerCredentialFile('test')
            : kind === 'lock'
              ? paths.brokerLockFile
              : `${paths.journalFile}.upgrade`;
        put(file, raw);
        let journal;
        if (kind === 'upgrade') journal = await Journal.open(paths.journalFile);
        effects.length = 0;
        try {
          await assert.rejects(
            kind === 'owner'
              ? ownerCredentials.writeOwnerCredential(file)
              : kind === 'lock'
                ? ownership.acquireStateOwnership({ lockFile: file, port: 43189, channel })
                : journal.ensureHarnessFormat(),
          );
          assert.equal(entry(file).bytes.toString(), raw);
          assert.equal(
            effects.some(
              ([name, p]) =>
                p === file &&
                ['readFile', 'handle.readFile', 'write', 'writeFile', 'unlink', 'rm'].includes(
                  name,
                ),
            ),
            false,
          );
          noWindowsPolicy();
        } finally {
          await journal?.close();
        }
      }),
    );
});

test('WIN-ATOMIC: write and flush precede rename and success observes published identity', async (t) => {
  for (const fault of ['none', 'flush', 'replaced-sibling', 'replaced-destination'])
    await t.test(fault, () =>
      unit(async (paths) => {
        existing(paths);
        const before = Buffer.from(entry(paths.configFile).bytes);
        hooks.before = (name) => {
          if (fault === 'flush' && name === 'sync') throw failure('EIO');
        };
        hooks.after = (name, [from, to]) => {
          if (fault === 'replaced-sibling' && name === 'sync') put(from, raw);
          if (fault === 'replaced-destination' && name === 'rename') put(to, raw);
        };
        const attempt = files.writeFileAtomically(paths.configFile, 'SYNTHETIC-NEW');
        if (fault === 'none') {
          await attempt;
          assert.equal(entry(paths.configFile).bytes.toString(), 'SYNTHETIC-NEW');
          const order = effects.map(([name]) => name);
          assert.ok(order.indexOf('writeFile') < order.indexOf('sync'));
          assert.ok(order.indexOf('sync') < order.indexOf('rename'));
        } else {
          await assert.rejects(attempt, secretFree);
          if (fault === 'flush' || fault === 'replaced-sibling')
            assert.deepEqual(entry(paths.configFile).bytes, before);
          if (fault === 'replaced-destination')
            assert.equal(entry(paths.configFile).bytes.toString(), raw);
        }
        noWindowsPolicy();
      }),
    );
});

test('WIN-ROLLBACK: init failure preserves preexisting/replaced objects and uncertain subtree', async () => {
  await unit(async (paths) => {
    let replacement;
    hooks.before = (name, [from]) => {
      if (name === 'rename' && from.startsWith(paths.journalFile)) {
        replacement = put(paths.controlCredentialFile, raw);
        put(pathApi().join(paths.stateDir, 'unknown'), raw);
        throw failure('EIO');
      }
    };
    await assert.rejects(store.initializeState(paths));
    assert.equal(memory.get(paths.controlCredentialFile), replacement);
    assert.equal(entry(pathApi().join(paths.stateDir, 'unknown')).bytes.toString(), raw);
    assert.equal(
      effects.some(([name, , options]) => name === 'rm' && options?.recursive),
      false,
    );
    noWindowsPolicy();
  });
});

test('WIN-ROLLBACK: owner config failure preserves replaced credential', async () => {
  await unit(async (paths) => {
    existing(paths);
    const file = paths.ownerCredentialFile('test');
    let replacement;
    hooks.before = (name, [from]) => {
      if (name === 'rename' && from.startsWith(paths.configFile)) {
        replacement = put(file, raw);
        throw failure('EIO');
      }
    };
    await assert.rejects(store.addOwner(paths, { ownerId: 'test', label: 'Test' }));
    assert.ok(replacement, 'the config rename hook created the replacement before rollback');
    assert.equal(memory.get(file), replacement);
    assert.deepEqual((await store.loadPortableConfiguration(paths)).owners, []);
    noWindowsPolicy();
  });
});

test('WIN-JOURNAL: flush failure never acknowledges a sequence and corrupt history is not rewritten', async (t) => {
  for (const fault of ['flush', 'corrupt', 'replaced'])
    await t.test(fault, () =>
      unit(async (paths) => {
        existing(paths);
        if (fault === 'corrupt') {
          const bytes = Buffer.from('not a journal');
          entry(paths.journalFile).bytes = bytes;
          await assert.rejects(Journal.open(paths.journalFile), secretFree);
          assert.deepEqual(entry(paths.journalFile).bytes, bytes);
        } else {
          const journal = await Journal.open(paths.journalFile);
          try {
            if (fault === 'flush')
              hooks.before = (name) => {
                if (name === 'sync') throw failure('EIO');
              };
            else put(paths.journalFile, createFileHeader());
            await assert.rejects(journal.append(mutations, { committedAt }), secretFree);
            assert.equal(journal.sequence, 0);
          } finally {
            await journal.close();
          }
        }
        noWindowsPolicy();
      }),
    );
});

test('WIN-KEY: single-link, bounded malformed key/record, separation and conservative cleanup retained', async (t) => {
  for (const kind of ['links', 'oversized', 'malformed', 'separation', 'cleanup'])
    await t.test(kind, () =>
      unit(async (paths, base) => {
        existing(paths);
        const file =
          kind === 'separation'
            ? pathApi().join(paths.stateDir, 'operator.key')
            : pathApi().join(base, 'operator.key');
        const value = put(
          file,
          kind === 'oversized' ? 'x'.repeat(4097) : kind === 'malformed' ? raw : `hop_${token}\n`,
        );
        if (kind === 'links') value.nlink = 2;
        if (kind === 'cleanup') {
          assert.equal(await pathTrust.removeExactCreated(file, info(value)), false);
          assert.equal(memory.get(file), value);
        } else
          await assert.rejects(
            operator.loadOperatorKeyFile({ file, stateDir: paths.stateDir }),
            secretFree,
          );
        put(paths.brokerLockFile, raw);
        await assert.rejects(ownership.readSecureOwnership(paths.brokerLockFile), {
          code: 'BROKER_INSTANCE_CONFLICT',
        });
        noWindowsPolicy();
      }),
    );
});

test('WIN-PUBLICATION: create-only key/record and journal append discard replacement observed after flush', async (t) => {
  for (const kind of ['owner', 'operator', 'lock', 'journal'])
    await t.test(kind, () =>
      unit(async (paths, base) => {
        existing(paths);
        const file =
          kind === 'owner'
            ? paths.ownerCredentialFile('test')
            : kind === 'operator'
              ? pathApi().join(base, 'operator.key')
              : kind === 'lock'
                ? paths.brokerLockFile
                : paths.journalFile;
        const journal = kind === 'journal' ? await Journal.open(file) : null;
        let replacement;
        hooks.after = (name, [p]) => {
          if (name === 'sync' && p === file) replacement = put(file, raw);
        };
        try {
          const attempt =
            kind === 'owner'
              ? ownerCredentials.writeOwnerCredential(file)
              : kind === 'operator'
                ? operator.createOperatorKeyFile({ file, stateDir: paths.stateDir })
                : kind === 'lock'
                  ? ownership.acquireStateOwnership({ lockFile: file, port: 43189, channel })
                  : journal.append(mutations, { committedAt });
          await assert.rejects(attempt, secretFree);
          assert.ok(replacement, 'the effect reached the changed publication boundary');
          assert.equal(memory.get(file), replacement, 'a replacement is preserved');
          if (journal) assert.equal(journal.sequence, 0);
          noWindowsPolicy();
        } finally {
          await journal?.close();
        }
      }),
    );
});

// Design decisions 1 and 3 require observations at recovery and mutation
// boundaries, not only append. These effects use the existing memory double.
test('WIN-JOURNAL: recovery discards history replaced after its read', async () => {
  await unit(async (paths) => {
    existing(paths);
    let replacement;
    hooks.after = (name, [file]) => {
      if (name === 'readFile' && file === paths.journalFile)
        replacement = put(file, createFileHeader());
    };
    let journal;
    try {
      await assert.rejects(async () => {
        journal = await Journal.open(paths.journalFile);
      }, secretFree);
    } finally {
      await journal?.close();
    }
    assert.ok(replacement, 'recovery read completed before replacement');
    assert.equal(memory.get(paths.journalFile), replacement);
    noWindowsPolicy();
  });
});

test('WIN-JOURNAL: tail recovery preserves replacement opened for truncation', async () => {
  await unit(async (paths) => {
    existing(paths);
    entry(paths.journalFile).bytes = Buffer.concat([createFileHeader(), Buffer.from([0, 0])]);
    const unknown = Buffer.from('SYNTHETIC-UNKNOWN-REPLACEMENT-MUST-NOT-BE-TRUNCATED');
    let replacement;
    hooks.before = (name, [file, flags]) => {
      if (name === 'open' && file === paths.journalFile && flags === 'r+')
        replacement = put(file, unknown);
    };
    let journal;
    let error;
    try {
      journal = await Journal.open(paths.journalFile);
    } catch (cause) {
      error = cause;
    } finally {
      await journal?.close();
    }
    assert.ok(replacement, 'incomplete-tail recovery reached the mutation open');
    assert.deepEqual(entry(paths.journalFile).bytes, unknown, 'unknown replacement stays intact');
    assert.ok(error, 'changed opened identity cannot report successful recovery');
    secretFree(error);
    noWindowsPolicy();
  });
});

test('WIN-JOURNAL: a write without progress never acknowledges a transaction', async () => {
  await unit(async (paths) => {
    existing(paths);
    const journal = await Journal.open(paths.journalFile);
    hooks.zeroWrite = true;
    try {
      await assert.rejects(journal.append(mutations, { committedAt }), { code: 'STORAGE_FAILURE' });
      assert.equal(journal.sequence, 0);
      noWindowsPolicy();
    } finally {
      await journal.close();
    }
  });
});

test('POSIX: shared admission still rejects foreign mode and directory creation requires chmod', async () => {
  await unit(async (paths) => {
    existing(paths);
    await assert.rejects(protection.verifyOwnerOnly([paths.configFile]), {
      code: 'PROTECTION_UNVERIFIED',
    });
    await protection.createProtectedDirectory(pathApi().join(paths.stateDir, 'new'));
    assert.ok(effects.some(([name, , mode]) => name === 'chmod' && mode === 0o700));
    assert.equal(pathTrust.ancestorProtects({ mode: 0o777, uid: 99999 }), false);
    assert.equal(pathTrust.ancestorProtects({ mode: 0o1777, uid: 0 }), true);
  }, 'linux');
});

test('POSIX: operator and ownership exact modes/UID remain enforced before private reads', async (t) => {
  for (const reader of ['operator', 'record'])
    for (const fault of ['mode', 'uid']) {
      await t.test(`${reader}/${fault}`, () =>
        unit(async (paths, base) => {
          existing(paths);
          for (const [p, value] of memory) {
            value.mode = value.kind === 'directory' ? 0o700 : 0o600;
            value.uid = pathTrust.effectiveUid();
            if (p === '/') value.mode = 0o755;
          }
          const file =
            reader === 'operator' ? pathApi().join(base, 'operator.key') : paths.brokerLockFile;
          put(file, reader === 'operator' ? `hop_${token}\n` : raw, 'file', {
            mode: fault === 'mode' ? 0o640 : 0o600,
            uid: fault === 'uid' ? 99999 : pathTrust.effectiveUid(),
          });
          await assert.rejects(
            reader === 'operator'
              ? operator.loadOperatorKeyFile({ file, stateDir: paths.stateDir })
              : ownership.readSecureOwnership(file),
          );
          assert.equal(
            effects.some(
              ([name, p]) => p === file && ['readFile', 'handle.readFile'].includes(name),
            ),
            false,
          );
        }, 'linux'),
      );
    }
});

test('POSIX: operator and secure ownership creation still chmod their actual handles', async (t) => {
  for (const kind of ['operator', 'record'])
    await t.test(kind, () =>
      unit(async (paths, base) => {
        existing(paths);
        for (const value of memory.values()) {
          value.mode = value.kind === 'directory' ? 0o700 : 0o600;
          value.uid = pathTrust.effectiveUid();
        }
        const file =
          kind === 'operator' ? pathApi().join(base, 'operator.key') : paths.brokerLockFile;
        if (kind === 'operator') {
          const created = await operator.createOperatorKeyFile({ file, stateDir: paths.stateDir });
          assert.equal(
            (await operator.loadOperatorKeyFile({ file, stateDir: paths.stateDir })).keyId,
            created.keyId,
          );
        } else {
          const lock = await ownership.acquireStateOwnership({
            lockFile: file,
            port: 43189,
            channel,
          });
          assert.equal((await ownership.readSecureOwnership(file)).instance, lock.instance);
          assert.equal(await lock.release(), true);
        }
        assert.ok(
          effects.some(
            ([name, p, mode]) => name === 'handle.chmod' && p === file && mode === 0o600,
          ),
        );
        assert.equal(
          effects.some(([name]) => name === 'process'),
          false,
        );
      }, 'linux'),
    );
});

test('POSIX: removed Windows-only read snapshots do not add new POSIX permission gates', async () => {
  await unit(async (paths) => {
    existing(paths);
    assert.equal(await credentials.readLocalCredential(paths.controlCredentialFile), token);
    assert.equal((await store.loadPortableConfiguration(paths)).schema_version, 2);
    const journal = await Journal.open(paths.journalFile);
    try {
      assert.equal((await journal.append(mutations, { committedAt })).sequence, 1);
    } finally {
      await journal.close();
    }
    assert.equal(
      effects.some(([name]) => name === 'chmod' || name === 'handle.chmod'),
      false,
    );
  }, 'linux');
});

// WINDOWS-STARTUP-GUIDANCE-01, design decision 5. Only an injected in-memory
// client runs. Registration fails before any heartbeat or transport is created.
for (const [code, message] of [
  [
    'PROTECTION_UNVERIFIED',
    'broker storage checks failed. Preserve the state directory and investigate OS access, file type, path identity and storage separation before a new attempt. POSIX state/key ownership and permission requirements still apply.',
  ],
  [
    'STORAGE_FAILURE',
    'broker storage or journal state failed. Preserve the state directory and investigate storage before a new attempt. POSIX state/key ownership and permission requirements still apply.',
  ],
]) {
  test(`WIN-GUIDANCE: ${code} has fixed redacted nonretryable MCP guidance`, async () => {
    const expected = {
      schema_version: 1,
      error: { code: 'STORAGE_FAILURE', message, retryable: false },
    };
    const outputs = [];
    for (const canary of ['SYNTHETIC-SECRET-ONE', 'SYNTHETIC-SECRET-TWO']) {
      const pathCanary = `C:\\SYNTHETIC-PRIVATE-PATH\\${canary}`;
      const error = Object.assign(new LocalRequestError(code, `${canary} ${pathCanary}`), {
        cause: { message: canary, path: pathCanary },
        credential: canary,
        record: pathCanary,
      });
      const mapped = startupToolFailure(error);
      assert.deepEqual(Object.keys(mapped).sort(), ['code', 'message']);
      assert.equal(mapped.code, 'STORAGE_FAILURE');
      let calls = 0;
      const client = {
        async request() {
          calls++;
          throw error;
        },
      };
      const registration = createRegistrationBinding({ client });
      const executor = createToolExecutor({ client, registration });
      try {
        const result = await executor.execute('prepare_approval', {});
        assert.equal(result.isError, true);
        const body = result.structuredContent;
        assert.deepEqual(Object.keys(body).sort(), ['error', 'schema_version']);
        assert.deepEqual(Object.keys(body.error).sort(), ['code', 'message', 'retryable']);
        assert.equal(body.schema_version, 1);
        assert.equal(body.error.code, 'STORAGE_FAILURE');
        assert.equal(body.error.retryable, false);
        assert.equal(calls, 1, 'one failed memory request, no retry');
        assert.ok(!JSON.stringify(result).includes(canary));
        assert.ok(!JSON.stringify(result).includes(pathCanary));
        assert.deepEqual(JSON.parse(result.content[0].text), body);
        outputs.push({ mapped, body });
      } finally {
        await executor.close();
      }
    }
    assert.deepEqual(outputs[0], outputs[1], 'underlying exception text cannot affect output');
    for (const output of outputs) {
      assert.deepEqual(output.mapped, { code: 'STORAGE_FAILURE', message });
      assert.deepEqual(output.body, expected);
    }
  });
}

test('TOKEN: syntax, ordinary parsing and private memory input retain independent policy', async () => {
  await unit(async () => {
    for (const file of [
      'C:relative',
      '\\\\server\\share\\key',
      '\\\\?\\C:\\key',
      'C:\\safe\\NUL',
      'C:\\safe\\key:stream',
      'C:\\safe\\..\\key',
    ]) {
      assert.throws(() => credential.validateCredentialFileOption(file), {
        code: 'INVALID_ARGUMENT',
      });
      assert.throws(() => operator.validateOperatorKeyFileOption(file), {
        code: 'INVALID_ARGUMENT',
      });
    }
    assert.equal(credential.parseTokenInput(Buffer.from('SYNTHETIC\n')), 'SYNTHETIC');
    assert.equal(
      await credential.readTokenFromStdin(Readable.from([Buffer.from('SYNTHETIC\n')])),
      'SYNTHETIC',
    );
    assert.deepEqual(effects, []);
  });
});

test('WIN-CLAIM-ORDER: a close before a claim and a close that wins the CAS both suppress the replacement effect', async (t) => {
  for (const ordering of ['closed-first', 'cas-loses']) {
    await t.test(ordering, () =>
      unit(async (paths) => {
        existing(paths);
        put(paths.enrollmentFile, enrolledRecord(paths));
        put(paths.lifetimeLockFile, `${'a1'.repeat(16)}\n`);
        const prior = await ownership.acquireStateOwnership({
          lockFile: paths.brokerLockFile,
          port: 43189,
          channel,
          participation: {
            state_identity: LIFETIME_DIRECTORY,
            lock_identity: LIFETIME_LOCK,
            generation: 'a1'.repeat(16),
          },
        });
        const priorBytes = Buffer.from(prior.bytes);
        runtimeEvents = [];
        const attempt = 'c'.repeat(32);
        // The 'cas-loses' adapter simulates the parent close winning the interlocked
        // decision after the child's read but before its compare-and-set.
        const cas =
          ordering === 'cas-loses'
            ? (cell, offset) => {
                const closed = cell.readUInt32LE(offset) | EFFECT_CLAIM_CLOSED;
                cell.writeUInt32LE(closed >>> 0, offset);
                return closed;
              }
            : null;
        const { parent, child } = inMemoryCell({ attempt, deadlineTicks: 10_000n, cas });
        // The 'closed-first' ordering closes the cell before the first claim.
        if (ordering === 'closed-first') parent.close();
        const replacement = syntheticOwnershipReplacement();
        await assert.rejects(
          startPortableRuntime({
            paths,
            config: { broker: { port: 43189 }, owners: [] },
            secure: true,
            telegram: null,
            loadEnrollmentAdapter: () => syntheticLifetimeAdapter(),
            claim: child,
            recovery: {
              observation: createHash('sha256').update(priorBytes).digest('hex'),
              identity: OBSERVED_RECORD_IDENTITY,
              replacement,
            },
          }),
          (error) => secretFree(error) && error.code === 'BROKER_UNAVAILABLE',
        );
        assert.equal(replacement.requests.length, 0, 'no replacement effect is submitted');
        assert.deepEqual(
          entry(paths.brokerLockFile).bytes,
          priorBytes,
          'the prior record survives',
        );
        assert.equal(runtimeEvents.includes('recover'), false, 'no journal recovery runs');
        assert.equal(runtimeEvents.includes('ready'), false, 'readiness is never published');
        assert.equal(runtimeEvents.includes('telegram-start'), false, 'no poller starts');
      }),
    );
  }
});
