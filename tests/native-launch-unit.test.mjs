// Row 8.2: exact-child native launch and shared-cell transfer seam.
// Portable unit evidence only. These cases use injected adapters, synthetic
// receipts and source assertions: no Windows API, native build/load, real shared
// memory, process launch, broker, state, bot, Telegram, credential or pinned
// runtime is used. Native build/load and real timing stay rows 13-16.
import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import {
  EFFECT_CLAIM_CELL_BYTES,
  EFFECT_CLAIM_FIELD,
  EFFECT_CLAIM_MAGIC,
  EFFECT_CLAIM_VERSION,
  openEffectClaim,
} from '../src/broker/effect-claim.js';
import {
  BOOTSTRAP_FRAME_BYTES,
  BOOTSTRAP_FRAME_HANDLES,
  BOOTSTRAP_FRAME_LAYOUT,
  BOOTSTRAP_FRAME_MAGIC,
  BOOTSTRAP_FRAME_MAX_BYTES,
  BOOTSTRAP_FRAME_VERSION,
  MAX_CHILD_ARGUMENTS,
  openChildEffectClaim,
  prepareOwnershipLaunch,
  readBootstrapFrame,
} from '../src/state/native-launch.js';

const ATTEMPT = '0123456789abcdef0123456789abcdef';
const COMMAND = 'C:\\Program Files\\Proceed\\proceed-mcp.exe';
const CWD = 'C:\\Program Files\\Proceed';
const DEADLINE = 5_000_000n;

function bufferClaimAdapter(buffer) {
  return {
    readUInt32: (cell, offset) => cell.readUInt32LE(offset),
    readBytes: (cell, offset, length) => cell.subarray(offset, offset + length),
    readBigUInt64: (cell, offset) => cell.readBigUInt64LE(offset),
    compareAndSetUInt32: (cell, offset, expected, next) => {
      const seen = cell.readUInt32LE(offset);
      if (seen === expected) cell.writeUInt32LE(next, offset);
      return seen;
    },
  };
}

// Buffer-backed parent cell: `close` and the 8.1 claim decisions observe and
// change one control word, so a late completion after a close can be exercised.
function validCell({ onRelease = null } = {}) {
  const buffer = Buffer.alloc(EFFECT_CLAIM_CELL_BYTES);
  return {
    byteLength: EFFECT_CLAIM_CELL_BYTES,
    readUInt32: (_cell, offset) => buffer.readUInt32LE(offset),
    orUInt32: (_cell, offset, bits) => {
      const observed = buffer.readUInt32LE(offset);
      buffer.writeUInt32LE((observed | bits) >>> 0, offset);
      return observed;
    },
    release: () => onRelease?.(),
  };
}

function validReceipt(overrides = {}) {
  return {
    attempt: ATTEMPT,
    pid: 4242,
    frameBytes: BOOTSTRAP_FRAME_BYTES,
    handles: [...BOOTSTRAP_FRAME_HANDLES],
    ...overrides,
  };
}

function validTicket({ receipt = validReceipt(), cell = validCell(), launch = null } = {}) {
  return {
    attempt: ATTEMPT,
    cell,
    launch: launch ?? (() => Promise.resolve(receipt)),
  };
}

function captureAdapter(ticket = validTicket()) {
  const calls = [];
  return {
    calls,
    ticket,
    adapter: {
      launch(request) {
        calls.push(request);
        return ticket;
      },
    },
  };
}

function request() {
  return {
    command: COMMAND,
    args: ['serve', '--state-dir', 'C:\\State'],
    cwd: CWD,
    attempt: ATTEMPT,
    deadlineTicks: DEADLINE,
    // A selected child environment map. The token value is synthetic and never
    // inspected by the launch module.
    environment: { PATH: 'C:\\Windows', PROCEED_SELECTED: 'synthetic-selection' },
  };
}

// Extract one top-level function body. Nested blocks close with indentation, so
// the first column-zero closing brace ends the function.
function functionBody(source, signature) {
  const start = source.indexOf(signature);
  assert.notEqual(start, -1, `${signature} is present`);
  const end = source.indexOf('\n}\n', start);
  assert.notEqual(end, -1, `${signature} is closed`);
  return source.slice(start, end + 3);
}

test('LAUNCH-REQUEST: the native request carries no handle and no attempt in arguments or environment', async () => {
  const { adapter, calls } = captureAdapter();
  const prepared = prepareOwnershipLaunch({ adapter, ...request() });

  assert.equal(calls.length, 1);
  const sent = calls[0];
  assert.deepEqual(
    Object.keys(sent).sort(),
    ['args', 'attempt', 'cellImage', 'command', 'cwd', 'environment'],
    'the request carries only the fixed launch inputs, the selected environment and no raw handle field',
  );
  assert.equal(sent.command, COMMAND);
  assert.equal(sent.cwd, CWD);
  assert.equal(sent.attempt, ATTEMPT);
  assert.ok(Buffer.isBuffer(sent.cellImage));
  assert.equal(sent.cellImage.length, EFFECT_CLAIM_CELL_BYTES);
  assert.deepEqual(sent.environment, {
    PATH: 'C:\\Windows',
    PROCEED_SELECTED: 'synthetic-selection',
  });
  assert.ok(Object.isFrozen(sent.environment), 'the child environment is passed as a frozen copy');
  assert.ok(
    sent.args.every((argument) => !argument.includes(ATTEMPT)),
    'the attempt identity never travels in the child arguments',
  );
  assert.ok(
    Object.values(sent.environment).every((value) => !value.includes(ATTEMPT)),
    'the attempt identity never travels in the child environment',
  );
  assert.ok(Object.isFrozen(sent.args));

  // Preparation owns the claim synchronously; the blocking launch is a separate
  // asynchronous step.
  assert.equal(prepared.attempt, ATTEMPT);
  assert.ok(Object.isFrozen(prepared));
  assert.equal(typeof prepared.claim.close, 'function');
  assert.equal(typeof prepared.claim.release, 'function');
  assert.equal(prepared.claim.deadlineTicks, DEADLINE);
  assert.equal(typeof prepared.start, 'function');

  const launch = await prepared.start();
  assert.equal(launch.attempt, ATTEMPT);
  assert.equal(launch.pid, 4242);
  assert.equal(launch.frameBytes, BOOTSTRAP_FRAME_BYTES);
  assert.ok(Object.isFrozen(launch));
});

test('LAUNCH-CELL-IMAGE: the published image is the open 8.1 cell with the shared deadline', () => {
  const { adapter, calls } = captureAdapter();
  prepareOwnershipLaunch({ adapter, ...request() });
  const image = calls[0].cellImage;

  assert.equal(image.readUInt32LE(EFFECT_CLAIM_FIELD.control), 0, 'the cell is published open');
  assert.equal(image.readUInt32LE(EFFECT_CLAIM_FIELD.magic), EFFECT_CLAIM_MAGIC);
  assert.equal(image.readUInt32LE(EFFECT_CLAIM_FIELD.version), EFFECT_CLAIM_VERSION);
  assert.deepEqual(
    image.subarray(EFFECT_CLAIM_FIELD.attemptTag, EFFECT_CLAIM_FIELD.attemptTag + 16),
    Buffer.from(ATTEMPT, 'hex'),
    'the cell is bound to the exact attempt',
  );
  assert.equal(image.readBigUInt64LE(EFFECT_CLAIM_FIELD.deadlineTicks), DEADLINE);

  // The image is a valid cell for the 8.1 child protocol: the deadline comes from
  // the cell only, and one boundary claim succeeds while a repeat is refused.
  const claim = openEffectClaim({
    attempt: ATTEMPT,
    adapter: bufferClaimAdapter(image),
    cell: image,
    now: () => 0n,
  });
  assert.equal(claim.deadlineTicks, DEADLINE);
  assert.deepEqual(claim.claim('replacement'), { boundary: 'replacement' });
  assert.throws(() => claim.claim('replacement'), { code: 'BROKER_UNAVAILABLE' });
});

test('LAUNCH-FRAME-BOUNDS: a frame that is not the fixed bounded size is refused', async () => {
  for (const frameBytes of [
    BOOTSTRAP_FRAME_BYTES - 1,
    BOOTSTRAP_FRAME_BYTES + 1,
    BOOTSTRAP_FRAME_MAX_BYTES,
    0,
    undefined,
    '48',
  ]) {
    const ticket = validTicket({ receipt: validReceipt({ frameBytes }) });
    const { adapter } = captureAdapter(ticket);
    const prepared = prepareOwnershipLaunch({ adapter, ...request() });
    await assert.rejects(
      prepared.start(),
      { code: 'BROKER_UNAVAILABLE', exitCode: 3 },
      `frameBytes ${String(frameBytes)} is refused`,
    );
  }
});

test('LAUNCH-HANDLES: only the exact section and parent handle set is accepted', async () => {
  const wrong = [
    [],
    ['section'],
    ['parent', 'section'],
    ['section', 'parent', 'lifetime'],
    ['section', 'lifetime'],
    ['section', 'parent', 'section'],
    undefined,
  ];
  for (const handles of wrong) {
    const ticket = validTicket({ receipt: validReceipt({ handles }) });
    const { adapter } = captureAdapter(ticket);
    const prepared = prepareOwnershipLaunch({ adapter, ...request() });
    await assert.rejects(
      prepared.start(),
      { code: 'BROKER_UNAVAILABLE', exitCode: 3 },
      `handles ${JSON.stringify(handles)} is refused`,
    );
  }
});

test('LAUNCH-RECEIPT: a missing attempt echo, process identity or cell binding is refused', async () => {
  const cases = [
    ['attempt', 'b'.repeat(32)],
    ['attempt', undefined],
    ['pid', 0],
    ['pid', -1],
    ['pid', 1.5],
    ['pid', '4242'],
  ];
  for (const [key, value] of cases) {
    const ticket = validTicket({ receipt: validReceipt({ [key]: value }) });
    const { adapter } = captureAdapter(ticket);
    const prepared = prepareOwnershipLaunch({ adapter, ...request() });
    await assert.rejects(
      prepared.start(),
      { code: 'BROKER_UNAVAILABLE', exitCode: 3 },
      `${key} ${String(value)} is refused`,
    );
  }
});

test('LAUNCH-PREPARED: a ticket without a closeable cell or asynchronous start is refused', () => {
  const { adapter } = captureAdapter({
    attempt: ATTEMPT,
    cell: undefined,
    launch: () => Promise.resolve(validReceipt()),
  });
  assert.throws(
    () => prepareOwnershipLaunch({ adapter, ...request() }),
    { code: 'BROKER_UNAVAILABLE', exitCode: 3 },
  );

  const syncOnly = {
    launch() {
      return validReceipt();
    },
  };
  assert.throws(
    () => prepareOwnershipLaunch({ adapter: syncOnly, ...request() }),
    /async/i,
    'a synchronous-only receipt exposes no asynchronous start and is refused',
  );
});

test('LAUNCH-REFUSE: an absent or failing export refuses portably without an unbound spawn', () => {
  assert.throws(
    () => prepareOwnershipLaunch({ ...request() }),
    { code: 'BROKER_UNAVAILABLE', exitCode: 3 },
  );
  assert.throws(
    () => prepareOwnershipLaunch({ adapter: {}, ...request() }),
    { code: 'BROKER_UNAVAILABLE', exitCode: 3 },
  );
  assert.throws(
    () =>
      prepareOwnershipLaunch({
        adapter: {
          launch() {
            throw Object.assign(new Error('synthetic native refusal'), { code: 'LAUNCH_FAILED' });
          },
        },
        ...request(),
      }),
    (error) => {
      assert.equal(error.code, 'BROKER_UNAVAILABLE');
      assert.equal(error.exitCode, 3);
      assert.doesNotMatch(error.message, /synthetic/, 'the raw adapter error is not exposed');
      return true;
    },
  );
  assert.throws(
    () => prepareOwnershipLaunch({ adapter: { launch: () => null }, ...request() }),
    { code: 'BROKER_UNAVAILABLE', exitCode: 3 },
  );
});

test('LAUNCH-ASYNC-FAILURE: a failed asynchronous launch refuses without exposing the raw error', async () => {
  const { adapter } = captureAdapter({
    attempt: ATTEMPT,
    cell: validCell(),
    launch: () =>
      Promise.reject(Object.assign(new Error('synthetic worker failure'), { code: 'LAUNCH_FAILED' })),
  });
  const prepared = prepareOwnershipLaunch({ adapter, ...request() });
  await assert.rejects(prepared.start(), (error) => {
    assert.equal(error.code, 'BROKER_UNAVAILABLE');
    assert.equal(error.exitCode, 3);
    assert.doesNotMatch(error.message, /synthetic/);
    return true;
  });
});

test('LAUNCH-INPUT: malformed launch inputs are rejected before the native adapter runs', () => {
  let launched = 0;
  const adapter = {
    launch() {
      launched += 1;
      return validTicket();
    },
  };
  const cases = [
    ['command', 'proceed-mcp.exe'],
    ['command', ''],
    ['command', '/opt/proceed/proceed-mcp'],
    ['cwd', 'relative\\state'],
    ['attempt', 'not-an-attempt'],
    ['attempt', 'A'.repeat(32)],
    ['deadlineTicks', 0n],
    ['deadlineTicks', 0],
    ['deadlineTicks', '5000'],
    ['args', 'serve'],
    ['args', ['serve', 42]],
    ['args', ['serve', `--attempt=${ATTEMPT}`]],
    ['args', new Array(MAX_CHILD_ARGUMENTS + 1).fill('x')],
  ];
  for (const [key, value] of cases) {
    assert.throws(
      () => prepareOwnershipLaunch({ adapter, ...request(), [key]: value }),
      { code: 'INVALID_NATIVE_LAUNCH_REQUEST', exitCode: 2 },
      `${key} ${String(value)} is rejected`,
    );
  }
  assert.equal(launched, 0, 'no invalid request reaches the native launch');
});

test('LAUNCH-SOURCE: the addon creates a non-executable cell and transfers exactly two handles', async () => {
  const source = await readFile(
    new URL('../native/ownership/proceed-ownership.cc', import.meta.url),
    'utf8',
  );

  // One unnamed, bounded, read/write-only section. No execute right anywhere.
  assert.match(source, /CreateFileMappingW\(INVALID_HANDLE_VALUE, nullptr, PAGE_READWRITE/);
  assert.match(source, /kCellBytes = 64/);
  assert.doesNotMatch(source, /PAGE_EXECUTE|SEC_IMAGE|FILE_MAP_EXECUTE/);

  // The exact child, no shell and no wait.
  assert.match(source, /CreateProcessW\(/, 'starts the exact child by direct executable path');
  assert.match(source, /CREATE_SUSPENDED/, 'starts suspended so the frame precedes any child read');
  assert.match(source, /ResumeThread\(/, 'resumes only after the frame is written');
  assert.doesNotMatch(source, /cmd\.exe|powershell/i, 'never launches through a shell');
  assert.doesNotMatch(source, /WaitForSingleObject/, 'the parent never waits for child launch or exit');

  // Preparation creates the claim only. Process creation and bootstrap run on the
  // Node-API thread pool through an asynchronous work item.
  assert.match(source, /napi_create_promise\(/);
  assert.match(source, /napi_create_async_work\(/);
  assert.match(source, /napi_queue_async_work\(/);
  assert.match(source, /napi_resolve_deferred\(/);
  assert.match(source, /napi_reject_deferred\(/);
  const prepareBody = functionBody(source, 'napi_value LaunchOwnershipChild(');
  assert.doesNotMatch(
    prepareBody,
    /CreateProcessW\(/,
    'preparation schedules no blocking process creation',
  );
  const executeBody = functionBody(
    source,
    'void ExecuteOwnershipLaunch(napi_env /*env*/, void* data) {',
  );
  assert.match(executeBody, /CreateProcessW\(/, 'process creation runs in the asynchronous work');
  assert.match(
    executeBody,
    /InterlockedCompareExchange\([\s\S]*?kCellControlOffset[\s\S]*?ResumeThread\(/,
    'the shared cell is checked after preparation and before the child can act',
  );

  // A late completion cannot report an admitted launch after the parent closed
  // the shared cell.
  const completeBody = functionBody(
    source,
    'void CompleteOwnershipLaunch(napi_env env, napi_status status, void* data) {',
  );
  assert.match(completeBody, /InterlockedCompareExchange\(/);
  assert.match(completeBody, /BROKER_UNAVAILABLE/);

  // Exact inherited handle set: the bootstrap pipe and NUL only.
  assert.match(source, /PROC_THREAD_ATTRIBUTE_HANDLE_LIST/);
  assert.match(source, /UpdateProcThreadAttribute\(attribute_list, 0,/);
  assert.match(source, /HANDLE inherit_list\[2\] = \{resources\.stdin_read, resources\.null_output\}/);
  assert.doesNotMatch(source, /inherit_list\[[^\]]*\]\s*=\s*g_lock_handle/);

  // Exactly two duplicated handles: the section and a SYNCHRONIZE-only parent.
  assert.equal((source.match(/DuplicateHandle\(/g) ?? []).length, 2);
  assert.match(
    source,
    /DuplicateHandle\(GetCurrentProcess\(\), GetCurrentProcess\(\), resources\.child,\s*&child_parent,\s*SYNCHRONIZE,/,
    'the parent handle grants SYNCHRONIZE only',
  );
  assert.match(
    source,
    /DuplicateHandle\(GetCurrentProcess\(\), job->section, resources\.child,\s*&child_section,\s*FILE_MAP_READ \| FILE_MAP_WRITE,/,
  );
  assert.doesNotMatch(source, /DuplicateHandle\([^;]*g_lock_handle/, 'never duplicates the lifetime lock');
  assert.doesNotMatch(source, /PROCESS_ALL_ACCESS/, 'no broad parent process access');

  // The frame is bounded and carries only the two child-local handles and the tag.
  assert.match(source, /sizeof\(BootstrapFrame\) == kFrameBytes/);
  assert.match(source, /kFrameBytes = 48/);
  assert.match(source, /offsetof\(BootstrapFrame, section_handle\) == 16/);
  assert.match(source, /offsetof\(BootstrapFrame, parent_handle\) == 24/);
  assert.match(source, /offsetof\(BootstrapFrame, attempt\) == 32/);
  assert.match(source, /frame\.section_handle/);
  assert.match(source, /frame\.parent_handle/);
  assert.match(source, /frame\.attempt/);
  assert.match(source, /WriteFile\(resources\.stdin_write, &frame, sizeof\(frame\)/);
  assert.equal(
    BOOTSTRAP_FRAME_LAYOUT.attempt + BOOTSTRAP_FRAME_LAYOUT.attemptBytes,
    BOOTSTRAP_FRAME_BYTES,
    'the portable frame contract covers exactly the fixed frame',
  );
  assert.equal(BOOTSTRAP_FRAME_LAYOUT.sectionHandle, 16);
  assert.equal(BOOTSTRAP_FRAME_LAYOUT.parentHandle, 24);

  // No attempt value travels through arguments or the environment. The selected
  // child environment is passed as one bounded block, never the parent raw block.
  assert.doesNotMatch(source, /PROCEED_STARTUP_ATTEMPT/);
  assert.doesNotMatch(source, /EnvironmentVariableW/);
  assert.match(source, /CREATE_UNICODE_ENVIRONMENT/, 'passes one selected environment block');
  assert.match(source, /environment_block\.data\(\)/, 'the selected environment reaches the child');
  assert.doesNotMatch(
    source,
    /GetEnvironmentStrings/,
    'the child never inherits the parent raw environment',
  );

  // The parent-side cell decision is one interlocked OR, not read-then-write.
  assert.match(source, /InterlockedOr\s*\(/);
  assert.match(source, /InterlockedExchange\s*\(/, 'publishes the magic last');
  assert.match(source, /napi_add_env_cleanup_hook/);

  // The launching attempt owns per-attempt release, not only environment teardown.
  assert.match(source, /CellRelease/);
  assert.match(source, /ReleaseLaunchView/);
  assert.match(source, /ReleaseLaunchView\(static_cast<LaunchJob\*>\(data\)\)/);
  assert.doesNotMatch(source, /ReleaseCellMapping|CleanupCellMapping/, 'the old sync mapping is gone');

  // The exact child maps the transferred cell and releases its handles; the child
  // boundary decision is one interlocked compare-and-set.
  assert.match(source, /openOwnershipClaimChild/);
  assert.match(source, /MapViewOfFile\(section, FILE_MAP_READ \| FILE_MAP_WRITE/);
  assert.match(source, /ChildCompareAndSetUInt32/);
  assert.match(source, /InterlockedCompareExchange/);
  assert.match(source, /ReleaseChildClaim/);

  // The portable seam passes no OS handle and never relies on a Node spawn that
  // could not accept one. Environment-based coordination is not used either.
  const seam = await readFile(
    new URL('../src/state/native-launch.js', import.meta.url),
    'utf8',
  );
  assert.doesNotMatch(seam, /child_process|spawn\(/, 'no Node spawn path carries the cell');
  assert.doesNotMatch(seam, /process\.env/, 'no launch value travels in the environment');
  assert.doesNotMatch(seam, /nativeHandle|\bhandle\s*:/, 'no raw OS handle is a request field');
  assert.match(seam, /export function prepareOwnershipLaunch\(/);
  assert.match(seam, /prepared\.launch\(\)/, 'the blocking launch is scheduled after preparation');
  assert.match(
    seam,
    /claim\.inspect\(\)\.closed/,
    'a close before or after the launch refuses the result',
  );

  // main.js passes the exact installed Node executable as CreateProcessW's
  // application and the package entry point as the first child argument, matching
  // the ordinary spawn(process.execPath, [entry, ...args]) launch.
  const main = await readFile(new URL('../src/cli/main.js', import.meta.url), 'utf8');
  assert.match(main, /prepareOwnershipLaunch\(/);
  assert.match(main, /command: process\.execPath/);
  assert.match(main, /args: \[packageEntryPoint\(\), \.\.\.args\]/);
});

function frameBytes(overrides = {}) {
  const {
    attempt = ATTEMPT,
    magic = BOOTSTRAP_FRAME_MAGIC,
    version = BOOTSTRAP_FRAME_VERSION,
    byteLength = BOOTSTRAP_FRAME_BYTES,
    sectionHandle = 0x1234n,
    parentHandle = 0x5678n,
  } = overrides;
  const frame = Buffer.alloc(BOOTSTRAP_FRAME_BYTES);
  frame.writeUInt32LE(magic >>> 0, BOOTSTRAP_FRAME_LAYOUT.magic);
  frame.writeUInt16LE(version, BOOTSTRAP_FRAME_LAYOUT.version);
  frame.writeUInt32LE(byteLength, BOOTSTRAP_FRAME_LAYOUT.byteLength);
  frame.writeBigUInt64LE(sectionHandle, BOOTSTRAP_FRAME_LAYOUT.sectionHandle);
  frame.writeBigUInt64LE(parentHandle, BOOTSTRAP_FRAME_LAYOUT.parentHandle);
  Buffer.from(attempt, 'hex').copy(frame, BOOTSTRAP_FRAME_LAYOUT.attempt);
  return frame;
}

function validChildCell({ onRelease = null, onCas = null } = {}) {
  return {
    byteLength: EFFECT_CLAIM_CELL_BYTES,
    readUInt32: (_cell, offset) => {
      if (offset === EFFECT_CLAIM_FIELD.magic) return EFFECT_CLAIM_MAGIC;
      if (offset === EFFECT_CLAIM_FIELD.version) return EFFECT_CLAIM_VERSION;
      return 0;
    },
    readBytes: () => Buffer.from(ATTEMPT, 'hex'),
    readBigUInt64: () => DEADLINE,
    compareAndSetUInt32: (_cell, _offset, _expected, _next) => (onCas ? onCas() : 0),
    release: () => onRelease?.(),
  };
}

test('CHILD-BOOTSTRAP: the consumer validates the frame and opens the transferred cell', () => {
  const frame = readBootstrapFrame(frameBytes());
  assert.deepEqual(frame, {
    attempt: ATTEMPT,
    sectionHandle: 0x1234n,
    parentHandle: 0x5678n,
  });

  const released = [];
  const calls = [];
  const cell = validChildCell({ onRelease: () => released.push('release') });
  const adapter = {
    openChild(request) {
      calls.push(request);
      return cell;
    },
  };
  const opened = openChildEffectClaim({ adapter, frame, now: () => 0n });
  assert.equal(opened.attempt, ATTEMPT);
  assert.equal(opened.deadlineTicks, DEADLINE);
  assert.deepEqual(calls, [{ sectionHandle: 0x1234n, parentHandle: 0x5678n, attempt: ATTEMPT }]);
  assert.deepEqual(opened.claim('journal'), { boundary: 'journal' });
  opened.release();
  assert.deepEqual(released, ['release'], 'the mapped child handles are released per attempt');
});

test('CHILD-BOOTSTRAP-REFUSE: a malformed frame or a missing child open refuses', () => {
  for (const bad of [
    frameBytes({ magic: BOOTSTRAP_FRAME_MAGIC + 1 }),
    frameBytes({ version: BOOTSTRAP_FRAME_VERSION + 1 }),
    frameBytes({ byteLength: BOOTSTRAP_FRAME_BYTES - 1 }),
    frameBytes().subarray(0, BOOTSTRAP_FRAME_BYTES - 1),
  ]) {
    assert.throws(() => readBootstrapFrame(bad), { code: 'BROKER_UNAVAILABLE' });
  }
  assert.throws(() => readBootstrapFrame('not-bytes'), { code: 'BROKER_UNAVAILABLE' });

  const frame = readBootstrapFrame(frameBytes());
  assert.throws(() => openChildEffectClaim({ frame, now: () => 0n }), {
    code: 'BROKER_UNAVAILABLE',
  });
  assert.throws(() => openChildEffectClaim({ adapter: {}, frame, now: () => 0n }), {
    code: 'BROKER_UNAVAILABLE',
  });
  assert.throws(
    () => openChildEffectClaim({ adapter: { openChild: () => null }, frame, now: () => 0n }),
    { code: 'BROKER_UNAVAILABLE' },
  );
});

test('PARENT-RELEASE: the launching attempt releases its own mapping and a late completion is refused', async () => {
  const released = [];
  let resolveLaunch;
  const pending = new Promise((resolve) => {
    resolveLaunch = resolve;
  });
  const cell = validCell({ onRelease: () => released.push('release') });
  const { adapter } = captureAdapter(validTicket({ cell, launch: () => pending }));
  const prepared = prepareOwnershipLaunch({ adapter, ...request() });
  const started = prepared.start();
  prepared.claim.close();
  resolveLaunch(validReceipt());
  await assert.rejects(started, { code: 'BROKER_UNAVAILABLE' });
  assert.deepEqual(released, ['release'], 'the refused late completion releases the mapping');
  assert.equal(prepared.claim.inspect().closed, true, 'the late completion cannot reopen the cell');
});
