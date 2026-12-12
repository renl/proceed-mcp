// Row 3.1: native lifetime-lock source binding and its injectable JS seam.
// Portable unit evidence only. These cases use synthetic adapters and path
// strings: no Windows API, native addon load, real state, broker, bot, Telegram
// or credential is accessed. Native build/load and restart behavior are later
// rows and are not claimed here.
import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { statePaths } from '../src/state/paths.js';
import {
  loadNativeOwnershipAdapter,
  nativeOwnershipPath,
} from '../src/state/native-ownership.js';
import { openLifetimeLock } from '../src/state/lifetime-lock.js';

const STATE_DIR = resolve('.scratch/lifetime-lock-unit/state');
const LOCK_FILE = join(STATE_DIR, 'lifetime.lock');
const DIRECTORY_ID = Object.freeze({
  volumeSerial: '0123456789abcdef',
  fileId: '1'.repeat(32),
});
const LOCK_ID = Object.freeze({
  volumeSerial: '0123456789abcdef',
  fileId: '2'.repeat(32),
});
const GENERATION = 'a1'.repeat(16);

function createAdapter({ open, close } = {}) {
  const calls = { open: [], close: [] };
  return {
    calls,
    adapter: {
      async open(request) {
        calls.open.push(request);
        return open(request);
      },
      close(handle) {
        calls.close.push(handle);
        return close ? close(handle) : true;
      },
    },
  };
}

function acquired() {
  return {
    handle: 'synthetic-lock-handle',
    identity: { directory: DIRECTORY_ID, lock: LOCK_ID },
    generation: GENERATION,
  };
}

test('LIFETIME-ACQUIRE: one verified open returns the persisted identity and generation', async () => {
  const { adapter, calls } = createAdapter({ open: () => acquired() });
  const session = await openLifetimeLock({
    adapter,
    stateDir: STATE_DIR,
    lockFile: LOCK_FILE,
    expected: { directory: DIRECTORY_ID, lock: LOCK_ID, generation: GENERATION },
  });

  assert.equal(calls.open.length, 1, 'the adapter is opened exactly once');
  assert.deepEqual(calls.open[0], {
    stateDir: STATE_DIR,
    lockFile: LOCK_FILE,
    expected: { directory: DIRECTORY_ID, lock: LOCK_ID, generation: GENERATION },
  });
  assert.deepEqual(session.identity, { directory: DIRECTORY_ID, lock: LOCK_ID });
  assert.equal(session.generation, GENERATION);
  assert.equal(session.closed, false, 'the handle stays rooted until an explicit close');

  assert.equal(session.close(), true);
  assert.equal(session.closed, true);
  assert.equal(session.close(), false, 'a repeated close is a no-op');
  assert.equal(calls.close.length, 1, 'the adapter close happens once');
});

test('LIFETIME-CONTEND: a held lock refuses with the existing conflict family and no fallback', async () => {
  const { adapter, calls } = createAdapter({
    open: () => {
      throw Object.assign(new Error('synthetic sharing violation'), {
        code: 'LIFETIME_LOCK_CONTENDED',
      });
    },
  });
  await assert.rejects(
    openLifetimeLock({ adapter, stateDir: STATE_DIR, lockFile: LOCK_FILE }),
    (error) => {
      assert.equal(error.name, 'CliError');
      assert.equal(error.code, 'BROKER_INSTANCE_CONFLICT');
      assert.equal(error.exitCode, 3);
      assert.doesNotMatch(error.message, /synthetic/, 'the raw adapter error is not exposed');
      return true;
    },
  );
  assert.equal(calls.open.length, 1, 'contention is not retried through another path');
  assert.equal(calls.close.length, 0, 'no handle was acquired');
});

test('LIFETIME-IDENTITY: a changed lock identity is refused and the rejected handle is released', async () => {
  const changed = { ...LOCK_ID, fileId: '3'.repeat(32) };
  const { adapter, calls } = createAdapter({
    open: () => ({
      handle: 'synthetic-lock-handle',
      identity: { directory: DIRECTORY_ID, lock: changed },
      generation: GENERATION,
    }),
  });
  await assert.rejects(
    openLifetimeLock({
      adapter,
      stateDir: STATE_DIR,
      lockFile: LOCK_FILE,
      expected: { lock: LOCK_ID },
    }),
    { code: 'PROTECTION_UNVERIFIED', exitCode: 4 },
  );
  assert.equal(calls.close.length, 1, 'the opened handle is released after refusal');
});

test('LIFETIME-GENERATION: a changed persisted generation is refused and the handle is released', async () => {
  const { adapter, calls } = createAdapter({
    open: () => ({ ...acquired(), generation: 'b2'.repeat(16) }),
  });
  await assert.rejects(
    openLifetimeLock({
      adapter,
      stateDir: STATE_DIR,
      lockFile: LOCK_FILE,
      expected: { generation: GENERATION },
    }),
    { code: 'PROTECTION_UNVERIFIED', exitCode: 4 },
  );
  assert.equal(calls.close.length, 1);
});

test('LIFETIME-REFUSE: missing, redirected and unsupported locks fail closed', async (t) => {
  const cases = [
    ['LIFETIME_LOCK_MISSING', 'STATE_NOT_OWNED', 3],
    ['LIFETIME_LOCK_REPARSE', 'PROTECTION_UNVERIFIED', 4],
    ['LIFETIME_LOCK_UNSUPPORTED', 'LIFETIME_LOCK_UNAVAILABLE', 3],
  ];
  for (const [adapterCode, expectedCode, exitCode] of cases) {
    await t.test(adapterCode, async () => {
      const { adapter, calls } = createAdapter({
        open: () => {
          throw Object.assign(new Error('synthetic refusal'), { code: adapterCode });
        },
      });
      await assert.rejects(
        openLifetimeLock({ adapter, stateDir: STATE_DIR, lockFile: LOCK_FILE }),
        { code: expectedCode, exitCode },
      );
      assert.equal(calls.open.length, 1);
      assert.equal(calls.close.length, 0);
    });
  }
});

test('LIFETIME-REFUSE: invalid requests are rejected before the adapter opens', async () => {
  let opened = 0;
  const adapter = {
    async open() {
      opened += 1;
      return acquired();
    },
    close() {},
  };

  await assert.rejects(
    openLifetimeLock({ stateDir: STATE_DIR, lockFile: LOCK_FILE, adapter: {} }),
    { code: 'INVALID_LIFETIME_LOCK_ADAPTER' },
  );
  await assert.rejects(
    openLifetimeLock({
      adapter,
      stateDir: STATE_DIR,
      lockFile: join(STATE_DIR, 'nested', 'lifetime.lock'),
    }),
    { code: 'INVALID_LIFETIME_LOCK_PATH' },
  );
  await assert.rejects(
    openLifetimeLock({
      adapter,
      stateDir: STATE_DIR,
      lockFile: LOCK_FILE,
      expected: { generation: 'not a valid generation' },
    }),
    { code: 'INVALID_LIFETIME_LOCK_GENERATION' },
  );
  assert.equal(opened, 0);
});

test('LIFETIME-REFUSE: a malformed adapter result cannot establish ownership', async () => {
  const { adapter, calls } = createAdapter({
    open: () => ({ handle: 'synthetic-lock-handle', identity: null, generation: GENERATION }),
  });
  await assert.rejects(
    openLifetimeLock({ adapter, stateDir: STATE_DIR, lockFile: LOCK_FILE }),
    { code: 'PROTECTION_UNVERIFIED', exitCode: 4 },
  );
  assert.equal(calls.close.length, 1, 'the malformed acquisition is not leaked');
});

test('LIFETIME-RELEASE: close is idempotent, does not remove the lock, and reports incomplete close', async () => {
  let attempts = 0;
  const { adapter, calls } = createAdapter({
    open: () => acquired(),
    close: () => {
      attempts += 1;
      if (attempts === 1) {
        throw Object.assign(new Error('synthetic close failure'), {
          code: 'LIFETIME_LOCK_FAILED',
        });
      }
      return true;
    },
  });
  const session = await openLifetimeLock({ adapter, stateDir: STATE_DIR, lockFile: LOCK_FILE });

  assert.throws(
    () => session.close(),
    (error) => {
      assert.equal(error.code, 'STORAGE_FAILURE');
      assert.equal(error.exitCode, 4);
      assert.equal(session.closed, false, 'a failed close is not reported as released');
      return true;
    },
  );
  assert.equal(session.close(), true);
  assert.equal(session.closed, true);
  assert.equal(calls.close.length, 2);
  assert.equal(session.lockFile, LOCK_FILE, 'the stable lock path is never replaced or removed');
});

test('LIFETIME-PATH: the dedicated stable lock is separate from the broker record', () => {
  const paths = statePaths(STATE_DIR);
  assert.equal(paths.lifetimeLockFile, LOCK_FILE);
  assert.notEqual(paths.lifetimeLockFile, paths.brokerLockFile);
  assert.match(paths.lifetimeLockFile, /lifetime\.lock$/);
});

test('NATIVE-LOADER: other platforms refuse without importing the binary', () => {
  let required = 0;
  for (const platform of ['linux', 'darwin']) {
    assert.throws(
      () =>
        loadNativeOwnershipAdapter({
          platform,
          arch: 'x64',
          requireModule: () => {
            required += 1;
          },
        }),
      { code: 'LIFETIME_LOCK_UNAVAILABLE', exitCode: 3 },
    );
  }
  assert.throws(
    () =>
      loadNativeOwnershipAdapter({
        platform: 'win32',
        arch: 'arm64',
        requireModule: () => {
          required += 1;
        },
      }),
    { code: 'LIFETIME_LOCK_UNAVAILABLE', exitCode: 3 },
  );
  assert.equal(required, 0, 'no Windows-only module is imported elsewhere');
  assert.match(nativeOwnershipPath(), /prebuilds[\\/]win32-x64[\\/]proceed-ownership\.node$/);
});

test('NATIVE-LOADER: only the fixed admitted path and required exports are accepted', () => {
  const loaded = [];
  const open = () => {};
  const close = () => {};
  const replace = () => {};
  const observe = () => {};
  const launch = () => {};
  const adapter = loadNativeOwnershipAdapter({
    platform: 'win32',
    arch: 'x64',
    requireModule: (path) => {
      loaded.push(path);
      return {
        openLifetimeLock: open,
        closeLifetimeLock: close,
        replaceOwnershipRecord: replace,
        observeOwnershipRecord: observe,
        launchOwnershipChild: launch,
      };
    },
  });
  assert.deepEqual(loaded, [nativeOwnershipPath()]);
  assert.equal(adapter.open, open);
  assert.equal(adapter.close, close);
  assert.equal(adapter.replace, replace);
  assert.equal(adapter.observe, observe);
  assert.equal(adapter.launch, launch);
  assert.equal(adapter.binaryPath, nativeOwnershipPath());
  assert.ok(Object.isFrozen(adapter));

  assert.throws(
    () =>
      loadNativeOwnershipAdapter({
        platform: 'win32',
        arch: 'x64',
        requireModule: () => {
          throw Object.assign(new Error('synthetic load failure'), { code: 'MODULE_NOT_FOUND' });
        },
      }),
    { code: 'LIFETIME_LOCK_UNAVAILABLE', exitCode: 3 },
  );
  assert.throws(
    () =>
      loadNativeOwnershipAdapter({
        platform: 'win32',
        arch: 'x64',
        requireModule: () => ({ openLifetimeLock: open }),
      }),
    { code: 'LIFETIME_LOCK_UNAVAILABLE', exitCode: 3 },
  );
  // A binary without the bound replacement export is refused: enrolled recovery
  // never falls back to a pathname rename.
  assert.throws(
    () =>
      loadNativeOwnershipAdapter({
        platform: 'win32',
        arch: 'x64',
        requireModule: () => ({ openLifetimeLock: open, closeLifetimeLock: close }),
      }),
    { code: 'LIFETIME_LOCK_UNAVAILABLE', exitCode: 3 },
  );
  // A binary without the exact-record observation export is refused: the commit
  // could otherwise bind only the bytes and accept a same-byte object swap.
  assert.throws(
    () =>
      loadNativeOwnershipAdapter({
        platform: 'win32',
        arch: 'x64',
        requireModule: () => ({
          openLifetimeLock: open,
          closeLifetimeLock: close,
          replaceOwnershipRecord: replace,
          launchOwnershipChild: launch,
        }),
      }),
    { code: 'LIFETIME_LOCK_UNAVAILABLE', exitCode: 3 },
  );
  // A binary without the exact-child launch export is refused: recovery never
  // falls back to an unbound spawn that could not carry the shared claim.
  assert.throws(
    () =>
      loadNativeOwnershipAdapter({
        platform: 'win32',
        arch: 'x64',
        requireModule: () => ({
          openLifetimeLock: open,
          closeLifetimeLock: close,
          replaceOwnershipRecord: replace,
        }),
      }),
    { code: 'LIFETIME_LOCK_UNAVAILABLE', exitCode: 3 },
  );
});

test('LIFETIME-SOURCE: the addon source has no delete, duplicate or inherit path', async () => {
  const source = await readFile(
    new URL('../native/ownership/proceed-ownership.cc', import.meta.url),
    'utf8',
  );
  assert.match(source, /NtCreateFile/, 'opens handle-relative objects');
  assert.match(source, /kFileOpenReparsePoint/, 'observes reparse points instead of following');
  assert.match(source, /kShareNone/, 'opens the stable lock without sharing');
  assert.match(source, /kFileOpen = 1/, 'uses open-existing disposition');
  assert.doesNotMatch(source, /\bDeleteFile[AW]?\s*\(/, 'never deletes the stable lock');
  assert.doesNotMatch(source, /\bMoveFile[AW]?\s*\(/, 'never renames by pathname');
  assert.doesNotMatch(
    source,
    /DuplicateHandle\([^;]*g_lock_handle/,
    'never duplicates the lifetime handle',
  );
  assert.doesNotMatch(source, /\bSetFileInformationByHandle\s*\(/, 'never rewrites the lock object');
  assert.doesNotMatch(source, /OBJ_INHERIT/, 'never makes the lifetime handle inheritable');

  // The record replacement is bound to the verified directory handle and is
  // published only after that handle is flushed. It passes no absolute pathname
  // to the rename.
  assert.match(source, /NtSetInformationFile/, 'replaces the record through the handle-relative call');
  assert.match(source, /RootDirectory = directory/, 'binds the rename parent to the verified directory');
  assert.match(source, /kRenameReplaceIfExists/, 'replaces the existing record name');
  assert.match(source, /FlushFileBuffers\(directory\)/, 'publishes the replaced directory entry');
  assert.doesNotMatch(source, /std::rename\s*\(/, 'never renames by pathname');
  assert.doesNotMatch(source, /\bReplaceFile[AW]?\s*\(/, 'never uses the pathname replace API');

  // Row 16.3: the commit requires the observed record object identity in addition
  // to the exact bytes, and the addon exports the exact-record observation.
  assert.match(source, /observeOwnershipRecord/, 'exports the exact-record observation');
  assert.match(
    source,
    /expectedTargetIdentity/,
    'the commit requires the observed target object identity',
  );
  assert.match(
    source,
    /SameIdentity\(target_identity, expected_target_volume/,
    'the commit compares the observed object identity, not only bytes',
  );
  assert.match(
    source,
    /OWNERSHIP_REPLACE_TARGET_IDENTITY_MISMATCH/,
    'a different record object fails closed with its distinct code',
  );
});
