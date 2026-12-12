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
  launchOwnershipChild,
  MAX_CHILD_ARGUMENTS,
  openChildEffectClaim,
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

function validCell() {
  return {
    byteLength: EFFECT_CLAIM_CELL_BYTES,
    readUInt32: () => 0,
    orUInt32: () => 0,
    release: () => {},
  };
}

function validReceipt(overrides = {}) {
  return {
    attempt: ATTEMPT,
    pid: 4242,
    frameBytes: BOOTSTRAP_FRAME_BYTES,
    handles: [...BOOTSTRAP_FRAME_HANDLES],
    cell: validCell(),
    ...overrides,
  };
}

function captureAdapter(receipt = validReceipt()) {
  const calls = [];
  return {
    calls,
    adapter: {
      launch(request) {
        calls.push(request);
        return receipt;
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

test('LAUNCH-REQUEST: the native request carries no handle and no attempt in arguments or environment', () => {
  const { adapter, calls } = captureAdapter();
  const launch = launchOwnershipChild({ adapter, ...request() });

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

  assert.equal(launch.attempt, ATTEMPT);
  assert.equal(launch.pid, 4242);
  assert.equal(launch.frameBytes, BOOTSTRAP_FRAME_BYTES);
  assert.ok(Object.isFrozen(launch));
  assert.ok(Object.isFrozen(launch.cell));
  assert.equal(launch.cell.byteLength, EFFECT_CLAIM_CELL_BYTES);
  assert.equal(typeof launch.cell.readUInt32, 'function');
  assert.equal(typeof launch.cell.orUInt32, 'function');
  assert.equal(typeof launch.cell.release, 'function', 'the parent owns per-attempt release');
  assert.equal(typeof launch.claim.close, 'function');
  assert.equal(typeof launch.claim.release, 'function');
  assert.equal(launch.claim.deadlineTicks, DEADLINE);
});

test('LAUNCH-CELL-IMAGE: the published image is the open 8.1 cell with the shared deadline', () => {
  const { adapter, calls } = captureAdapter();
  launchOwnershipChild({ adapter, ...request() });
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

test('LAUNCH-FRAME-BOUNDS: a frame that is not the fixed bounded size is refused', () => {
  for (const frameBytes of [
    BOOTSTRAP_FRAME_BYTES - 1,
    BOOTSTRAP_FRAME_BYTES + 1,
    BOOTSTRAP_FRAME_MAX_BYTES,
    0,
    undefined,
    '48',
  ]) {
    const { adapter } = captureAdapter(validReceipt({ frameBytes }));
    assert.throws(
      () => launchOwnershipChild({ adapter, ...request() }),
      { code: 'BROKER_UNAVAILABLE', exitCode: 3 },
      `frameBytes ${String(frameBytes)} is refused`,
    );
  }
});

test('LAUNCH-HANDLES: only the exact section and parent handle set is accepted', () => {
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
    const { adapter } = captureAdapter(validReceipt({ handles }));
    assert.throws(
      () => launchOwnershipChild({ adapter, ...request() }),
      { code: 'BROKER_UNAVAILABLE', exitCode: 3 },
      `handles ${JSON.stringify(handles)} is refused`,
    );
  }
});

test('LAUNCH-RECEIPT: a missing attempt echo, process identity or cell binding is refused', () => {
  const cases = [
    ['attempt', 'b'.repeat(32)],
    ['attempt', undefined],
    ['pid', 0],
    ['pid', -1],
    ['pid', 1.5],
    ['pid', '4242'],
    ['cell', undefined],
    ['cell', { byteLength: EFFECT_CLAIM_CELL_BYTES }],
    ['cell', { byteLength: 32, readUInt32() {}, orUInt32() {} }],
    ['cell', { byteLength: EFFECT_CLAIM_CELL_BYTES, readUInt32() {} }],
  ];
  for (const [key, value] of cases) {
    const { adapter } = captureAdapter(validReceipt({ [key]: value }));
    assert.throws(
      () => launchOwnershipChild({ adapter, ...request() }),
      { code: 'BROKER_UNAVAILABLE', exitCode: 3 },
      `${key} ${String(value)} is refused`,
    );
  }
});

test('LAUNCH-REFUSE: an absent or failing export refuses portably without an unbound spawn', () => {
  assert.throws(
    () => launchOwnershipChild({ ...request() }),
    { code: 'BROKER_UNAVAILABLE', exitCode: 3 },
  );
  assert.throws(
    () => launchOwnershipChild({ adapter: {}, ...request() }),
    { code: 'BROKER_UNAVAILABLE', exitCode: 3 },
  );
  assert.throws(
    () =>
      launchOwnershipChild({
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
    () => launchOwnershipChild({ adapter: { launch: () => null }, ...request() }),
    { code: 'BROKER_UNAVAILABLE', exitCode: 3 },
  );
});

test('LAUNCH-INPUT: malformed launch inputs are rejected before the native adapter runs', () => {
  let launched = 0;
  const adapter = {
    launch() {
      launched += 1;
      return validReceipt();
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
      () => launchOwnershipChild({ adapter, ...request(), [key]: value }),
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
    /DuplicateHandle\(GetCurrentProcess\(\), resources\.section, resources\.child,\s*&child_section,\s*FILE_MAP_READ \| FILE_MAP_WRITE,/,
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
  assert.match(source, /ReleaseCellMapping/);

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

test('PARENT-RELEASE: the launching attempt releases its own mapping per attempt', () => {
  const released = [];
  const receipt = validReceipt({
    cell: {
      byteLength: EFFECT_CLAIM_CELL_BYTES,
      readUInt32: () => 0,
      orUInt32: () => 0,
      release: () => released.push('release'),
    },
  });
  const { adapter } = captureAdapter(receipt);
  const launch = launchOwnershipChild({ adapter, ...request() });
  launch.claim.release();
  assert.deepEqual(released, ['release']);
});
