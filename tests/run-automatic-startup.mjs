// TEST ONLY. One maintained, bounded Docker lifecycle for the safety checkpoint.
// No image pull/build, host runtime bootstrap, user-state or whole-worktree mount.
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { createHash, randomUUID } from 'node:crypto';
import { mkdir, mkdtemp, writeFile, copyFile, lstat, readFile, rm } from 'node:fs/promises';
import { resolve, join, dirname, basename } from 'node:path';
import { tmpdir } from 'node:os';

// A Windows host has no enclosing container namespace. That mode runs only the
// one authorized native interruption case; every other mode keeps the pinned
// Docker lifecycle below unchanged.
if (process.argv[2] === 'windows-interruption') {
  await windowsInterruption();
  process.exit(process.exitCode ?? 0);
}

const image = 'sha256:3d1ccf6e73ee91da722f2d84469c2b451af45451921856f869d12569ddb2ce1e';
const deadline = performance.now() + 600000;
const root = resolve('.scratch/automatic-startup-checkpoint');
const ignored = spawnSync(
  'git',
  ['check-ignore', '--quiet', '.scratch/automatic-startup-checkpoint/run'],
  { timeout: 5000 },
);
assert.equal(ignored.status, 0, 'run backing path must be ignored before creation');
await mkdir(root, { recursive: true });
const directory = await mkdtemp(join(root, 'run-'));
const payload = join(directory, 'candidate');
const evidence = join(directory, 'evidence');
await mkdir(evidence);
const name = `proceed-startup-${randomUUID()}`;
const progress = (phase) =>
  writeFile(join(directory, 'progress.json'), JSON.stringify({ phase, container: name, image }));
let inner = 'NOT RUN',
  cleanup = false,
  command;
const watchdog = setTimeout(
  () => {
    command?.kill();
    const removal = spawn('docker', ['rm', '--force', name], { shell: false, stdio: 'ignore' });
    const finish = () => {
      writeFile(
        join(directory, 'watchdog.json'),
        JSON.stringify({ inner: 'FAIL', containerCleanup: 'UNVERIFIED' }),
      ).finally(() => process.exit(1));
    };
    removal.once('error', finish);
    removal.once('close', finish);
    setTimeout(() => {
      removal.kill();
      finish();
    }, 5000);
  },
  Math.max(1, deadline - performance.now() - 5000),
);

function docker(args, timeout) {
  return new Promise((done, reject) => {
    const child = spawn('docker', args, { shell: false, stdio: ['ignore', 'pipe', 'pipe'] });
    let stdout = '',
      size = 0;
    const timer = setTimeout(() => {
      child.kill();
      reject(Error('bounded Docker operation'));
    }, timeout);
    child.stdout.on('data', (chunk) => {
      size += chunk.length;
      if (size <= 131072) stdout += chunk;
      else {
        child.kill();
        reject(Error('Docker output limit'));
      }
    });
    // Do not publish raw daemon/application error output.
    child.stderr.on('data', (chunk) => {
      size += chunk.length;
      if (size > 131072) child.kill();
    });
    child.once('error', () => {
      clearTimeout(timer);
      reject(Error('Docker invocation failed'));
    });
    child.once('close', (code) => {
      clearTimeout(timer);
      done({ code, stdout });
    });
    command = child;
  });
}

try {
  await progress('setup');
  // Tracked production JavaScript only. No .env, settings, credential or recovery mounts.
  const tracked = spawnSync('git', ['ls-files', '--', 'bin', 'src'], {
    encoding: 'utf8',
    timeout: 5000,
    maxBuffer: 65536,
  });
  assert.equal(tracked.status, 0);
  const files = [
    'package.json',
    'package-lock.json',
    'server.json',
    'README.md',
    'LICENSE',
    ...tracked.stdout
      .trim()
      .split(/\r?\n/)
      .filter((path) => path.endsWith('.js')),
    'tests/automatic-startup-checkpoint.mjs',
    'tests/automatic-startup-cli.test.mjs',
    'tests/support/automatic-startup.mjs',
    'tests/fixtures/automatic-startup-preload.mjs',
    'tests/fixtures/automatic-startup-certificate.mjs',
    'tests/automatic-startup-regressions.mjs',
    'tests/harness-checkpoint.test.mjs',
    'tests/automatic-startup-remaining.mjs',
    'tests/automatic-startup-admission.mjs',
    'tests/automatic-startup-package.mjs',
    'tests/release-pack.mjs',
    'tests/release-metadata.test.mjs',
    'tests/release-installed.test.mjs',
    'tests/support/release-artifact.mjs',
    'tests/fixtures/release-observer.mjs',
    'tests/portable-runtime-scheduling.test.mjs',
    'tests/portable-activation.test.mjs',
    'tests/fixtures/runtime-scheduling-preload.mjs',
    'tests/fixtures/portable-telegram-preload.mjs',
    'tests/fixtures/portable-clock-preload.mjs',
    'tests/fixtures/portable-faults-preload.mjs',
    // Existing Telegram fixture's static dependency closure. No live suites are run.
    'tests/support/portable-waiting.mjs',
    'tests/support/managed-spike.mjs',
    'tests/support/startup-guards.mjs',
    'tests/support/spike-rpc.mjs',
    'tests/support/catalog-consumer.mjs',
  ];
  for (const file of files) {
    assert.equal((await lstat(file)).isFile(), true, 'allowlisted payload is an ordinary file');
    const destination = join(payload, file);
    await mkdir(dirname(destination), { recursive: true });
    await copyFile(file, destination);
  }
  await writeFile(join(directory, 'input-paths.json'), JSON.stringify(files));
  const mode = process.argv[2] ?? 'checkpoint';
  if (mode === 'remaining' && process.argv[3]) assert.match(process.argv[3], /^[A-Z0-9,-]+$/);
  assert.ok(
    [
      'checkpoint',
      'platform',
      'dispatcher',
      'regressions',
      'file-safety',
      'deadline',
      'remaining',
      'package',
      'health',
      'identity',
      'drain',
      'package-fixture',
      'admission',
      'harness',
      'scheduling',
    ].includes(mode),
    'explicit bounded checkpoint selection',
  );
  const args =
    mode === 'admission'
      ? ['tests/automatic-startup-admission.mjs']
      : mode === 'package' || mode === 'package-fixture'
        ? [
            'tests/automatic-startup-package.mjs',
            ...(mode === 'package-fixture' ? ['--fixture-only'] : []),
          ]
        : ['regressions', 'health', 'identity', 'drain', 'harness', 'scheduling'].includes(mode)
          ? [
              'tests/automatic-startup-regressions.mjs',
              ...(mode === 'health' ? ['--health-only'] : []),
              ...(['identity', 'drain', 'harness', 'scheduling'].includes(mode)
                ? [`--only=${mode}`]
                : []),
            ]
          : mode === 'dispatcher'
            ? ['--test', '--test-reporter=tap', '/workspace/tests/automatic-startup-cli.test.mjs']
            : [
                'tests/automatic-startup-checkpoint.mjs',
                ...(mode === 'platform' ? ['--tls-platform-only'] : []),
                ...(mode === 'file-safety' ? ['--file-safety-only'] : []),
                ...(mode === 'deadline' ? ['--deadline-only'] : []),
                ...(mode === 'deadline' && process.argv[3]
                  ? [`--deadline-stage=${process.argv[3]}`]
                  : []),
                ...(mode === 'remaining' ? ['--remaining-only'] : []),
                ...(mode === 'remaining' && process.argv[3]
                  ? [`--remaining-cases=${process.argv[3]}`]
                  : []),
              ];
  await progress(`run-${mode}`);
  const result = await docker(
    [
      'run',
      '--pull=never',
      '--rm',
      '--init',
      '--name',
      name,
      '--network=none',
      '--read-only',
      '--cap-drop=ALL',
      ...(mode === 'remaining' ? ['--cap-add=CHOWN'] : []),
      '--security-opt=no-new-privileges',
      '--memory=512m',
      '--cpus=2',
      '--pids-limit=256',
      '--tmpfs',
      mode === 'package' || mode === 'package-fixture'
        ? '/fixtures:rw,exec,mode=0700'
        : '/fixtures:rw,mode=0700',
      '--tmpfs',
      '/tmp:rw,mode=0700',
      '--mount',
      `type=bind,source=${payload},target=/workspace,readonly`,
      '--mount',
      `type=bind,source=${evidence},target=/evidence`,
      '--workdir',
      mode === 'dispatcher' ? '/fixtures' : '/workspace',
      '--env',
      'PROCEED_TEST_FIXTURES=/fixtures',
      '--env',
      'PROCEED_TEST_ISOLATED_PID_NAMESPACE=1',
      '--env',
      'HOME=/fixtures',
      '--env',
      'TMPDIR=/fixtures',
      '--env',
      'TEMP=/fixtures',
      '--env',
      'TMP=/fixtures',
      image,
      'node',
      ...args,
    ],
    Math.max(1, deadline - performance.now() - 45000),
  );
  inner = result.code === 0 ? 'PASS' : 'FAIL';
  if (mode !== 'dispatcher') {
    const summary = JSON.parse(result.stdout.trim());
    assert.ok(['PASS', 'FAIL'].includes(summary.assertions));
    assert.ok(['PASS', 'UNVERIFIED'].includes(summary.cleanup));
    // Export only allowlisted classifications. Never export fixtures or raw output.
    const sanitized = {
      assertions: summary.assertions,
      cleanup: summary.cleanup,
      provisioningExitCodes: (summary.provisioningExitCodes ?? []).filter(Number.isInteger),
      results: summary.results.map((item) => ({
        id: String(item.id).replace(/[^A-Z0-9-]/g, ''),
        status: item.status === 'PASS' ? 'PASS' : 'FAIL',
      })),
    };
    await writeFile(join(directory, 'assertions.json'), JSON.stringify(sanitized));
    console.log(JSON.stringify(sanitized));
  } else {
    // TAP diagnostics may contain synthetic values. Keep only numeric result counts.
    const counts = Object.fromEntries(
      ['tests', 'pass', 'fail', 'cancelled', 'skipped'].map((key) => [
        key,
        Number(new RegExp(`^# ${key} (\\d+)$`, 'm').exec(result.stdout)?.[1] ?? -1),
      ]),
    );
    assert.ok(counts.tests > 0, 'dispatcher result must contain actual TAP counts');
    await writeFile(join(directory, 'dispatcher-counts.json'), JSON.stringify(counts));
    console.log(JSON.stringify(counts));
  }
} catch {
  inner = 'FAIL';
} finally {
  await progress('teardown');
  command?.kill();
  try {
    // Exact unique runner-owned container only, including a timed-out detached child namespace.
    await docker(
      ['rm', '--force', name],
      Math.min(15000, Math.max(1, deadline - performance.now() - 5000)),
    );
    const check = await docker(
      ['ps', '--all', '--filter', `name=^/${name}$`, '--format', '{{.ID}}'],
      Math.min(10000, Math.max(1, deadline - performance.now())),
    );
    cleanup = check.code === 0 && check.stdout.trim() === '';
  } catch {
    cleanup = false;
  }
  const summary = { inner, containerCleanup: cleanup ? 'PASS' : 'UNVERIFIED', image };
  await writeFile(join(directory, 'result.json'), JSON.stringify(summary));
  await progress('complete');
  clearTimeout(watchdog);
  console.log(JSON.stringify(summary));
  console.log(JSON.stringify({ evidence: directory }));
  process.exitCode = inner === 'PASS' && cleanup ? 0 : 1;
}

// The one authorized native Windows interruption case. It runs only from a clean
// exact source tree under the pinned portable runtime and the admitted prebuilt,
// keeps its state in ignored scratch and its synthetic credential outside this
// repository worktree, blocks non-loopback provider traffic through the existing
// fixture preload, and bounds the whole run.
function gitValue(args) {
  const result = spawnSync('git', args, { encoding: 'utf8', timeout: 15000, maxBuffer: 65536 });
  assert.equal(result.status, 0, `git ${args[0]}`);
  return result.stdout.trim();
}

async function killObservedProcesses(directory) {
  try {
    const events = (await readFile(join(directory, 'owned-processes.jsonl'), 'utf8'))
      .trim()
      .split('\n')
      .filter(Boolean)
      .map((line) => JSON.parse(line));
    for (const pid of new Set(events.filter((event) => event.event === 'start').map((event) => event.pid))) {
      try {
        process.kill(pid, 'SIGKILL');
      } catch {
        /* already absent */
      }
    }
  } catch {
    /* no observed process state */
  }
}

async function windowsInterruption() {
  const pinnedPrebuilt = 'f9af71a53be4223edaa95628d9f8728765fff9b85b112148ed694584e90f2a8d';
  const prebuiltPath = 'prebuilds/win32-x64/proceed-ownership.node';
  const startedAt = performance.now();
  assert.equal(process.platform, 'win32', 'native Windows proof required');
  assert.equal(process.arch, 'x64', 'x64 runtime required');
  assert.equal(process.versions.node, '24.22.2', 'exact pinned runtime required');
  const head = gitValue(['rev-parse', 'HEAD']);
  assert.equal(gitValue(['status', '--porcelain']), '', 'exact clean source required');
  const prebuilt = createHash('sha256').update(await readFile(prebuiltPath)).digest('hex');
  assert.equal(prebuilt, pinnedPrebuilt, 'exact admitted prebuilt required');
  assert.equal(
    spawnSync('git', ['check-ignore', '--quiet', '.scratch/restart-proof/run'], { timeout: 5000 })
      .status,
    0,
    'run backing path must be ignored',
  );
  const root = resolve('.scratch/restart-proof');
  await mkdir(root, { recursive: true });
  const directory = await mkdtemp(join(root, 'run-'));
  const evidence = join(root, `evidence-${basename(directory)}`);
  await mkdir(evidence);
  const credentialParent = join(tmpdir(), 'opencode');
  await mkdir(credentialParent, { recursive: true });
  const credentialDirectory = await mkdtemp(join(credentialParent, 'proceed-restart-proof-'));
  let exitCode = 1;
  try {
    const systemRoot = process.env.SystemRoot ?? process.env.WINDIR;
    assert.ok(systemRoot, 'system root required');
    const temp = join(directory, 'temp');
    const profile = join(directory, 'profile');
    await mkdir(temp, { recursive: true });
    await mkdir(profile, { recursive: true });
    const env = {
      SystemRoot: systemRoot,
      WINDIR: process.env.WINDIR ?? systemRoot,
      SystemDrive: process.env.SystemDrive ?? 'C:',
      PATH: join(systemRoot, 'System32'),
      PATHEXT: process.env.PATHEXT ?? '.COM;.EXE;.BAT;.CMD',
      NUMBER_OF_PROCESSORS: process.env.NUMBER_OF_PROCESSORS ?? '1',
      TEMP: temp,
      TMP: temp,
      USERPROFILE: profile,
      PROCEED_TEST_FIXTURES: directory,
      PROCEED_TEST_EVIDENCE: evidence,
      PROCEED_TEST_CREDENTIAL_DIR: credentialDirectory,
    };
    const child = spawn(
      process.execPath,
      ['tests/automatic-startup-checkpoint.mjs', '--windows-interruption-only'],
      { cwd: resolve('.'), env, shell: false, stdio: ['ignore', 'pipe', 'pipe'] },
    );
    let stdout = '';
    let stderrBytes = 0;
    const watchdog = setTimeout(() => {
      child.kill('SIGKILL');
      void killObservedProcesses(directory);
    }, 570000);
    child.stdout.on('data', (chunk) => {
      if (stdout.length + chunk.length <= 131072) stdout += chunk;
    });
    child.stderr.on('data', (chunk) => {
      stderrBytes += chunk.length;
    });
    const checkpointExitCode = await new Promise((done, reject) => {
      child.once('error', reject);
      child.once('close', done);
    });
    clearTimeout(watchdog);
    let summary = null;
    for (const line of stdout.trim().split('\n').reverse()) {
      try {
        const value = JSON.parse(line);
        if (value !== null && typeof value === 'object' && value.assertions) {
          summary = value;
          break;
        }
      } catch {
        /* not the summary line */
      }
    }
    const cleanAfter = spawnSync('git', ['status', '--porcelain'], {
      encoding: 'utf8',
      timeout: 15000,
      maxBuffer: 65536,
    });
    const result = {
      mode: 'windows-interruption',
      head,
      target: '30843c396c3db866c63e8c9ee5bc4e610738b91a',
      prebuilt: pinnedPrebuilt,
      node: process.version,
      platform: process.platform,
      arch: process.arch,
      checkpointExitCode,
      stderrBytes,
      worktreeCleanAfter: cleanAfter.status === 0 && cleanAfter.stdout.trim() === '',
      assertions: summary?.assertions ?? 'FAIL',
      cleanup: summary?.cleanup ?? 'UNVERIFIED',
      results: summary?.results ?? [],
      detail: summary?.detail ?? null,
      evidence,
      runDirectory: directory,
      durationMs: Math.round(performance.now() - startedAt),
    };
    await writeFile(join(evidence, 'summary.json'), JSON.stringify(result));
    console.log(
      JSON.stringify({
        assertions: result.assertions,
        cleanup: result.cleanup,
        detail: result.detail,
        evidence,
      }),
    );
    exitCode =
      result.checkpointExitCode === 0 &&
      result.assertions === 'PASS' &&
      result.cleanup === 'PASS' &&
      result.worktreeCleanAfter
        ? 0
        : 1;
  } finally {
    await rm(credentialDirectory, {
      recursive: true,
      force: true,
      maxRetries: 5,
      retryDelay: 100,
    }).catch(() => {});
  }
  process.exitCode = exitCode;
}
