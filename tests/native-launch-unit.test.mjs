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
  BOOTSTRAP_FRAME_MAX_BYTES,
  launchOwnershipChild,
  MAX_CHILD_ARGUMENTS,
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
  };
}

test('LAUNCH-REQUEST: the native request carries no handle and no attempt in arguments or environment', () => {
  const { adapter, calls } = captureAdapter();
  const launch = launchOwnershipChild({ adapter, ...request() });

  assert.equal(calls.length, 1);
  const sent = calls[0];
  assert.deepEqual(
    Object.keys(sent).sort(),
    ['args', 'attempt', 'cellImage', 'command', 'cwd'],
    'the request carries only the fixed launch inputs; there is no environment or handle field',
  );
  assert.equal(sent.command, COMMAND);
  assert.equal(sent.cwd, CWD);
  assert.equal(sent.attempt, ATTEMPT);
  assert.ok(Buffer.isBuffer(sent.cellImage));
  assert.equal(sent.cellImage.length, EFFECT_CLAIM_CELL_BYTES);
  assert.ok(
    sent.args.every((argument) => !argument.includes(ATTEMPT)),
    'the attempt identity never travels in the child arguments',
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

  // No attempt value travels through arguments or the environment.
  assert.doesNotMatch(source, /PROCEED_STARTUP_ATTEMPT/);
  assert.doesNotMatch(source, /EnvironmentVariableW/);
  assert.match(source, /\/\*lpEnvironment=\*\/nullptr/, 'inherits no custom environment block');

  // The parent-side cell decision is one interlocked OR, not read-then-write.
  assert.match(source, /InterlockedOr\s*\(/);
  assert.match(source, /InterlockedExchange\s*\(/, 'publishes the magic last');
  assert.match(source, /napi_add_env_cleanup_hook/);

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
