// TEST ONLY: the shared stopped-broker refusal used by `status` and `retry`
// names the supported flag-free foreground start, not the bare legacy `serve`
// route or an automatic launcher. Real temporary state; no broker, listener,
// journal reader or Telegram client runs.
// Contract: openspec/changes/recover-unreachable-broker-ownership/specs/
// opencode-session-continuation/spec.md (record absence does not bypass
// enrolled admission; clients require operator start when safely stopped).
import assert from 'node:assert/strict';
import { mkdir, mkdtemp, rm } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { after, test } from 'node:test';

const { initializeState } = await import('../src/state/store.js');
const { statePaths } = await import('../src/state/paths.js');
const { run } = await import('../src/cli/main.js');

const scratch = resolve('.scratch/status-retry-guidance');
await mkdir(scratch, { recursive: true });
const directories = [];

after(async () => {
  for (const directory of directories) await rm(directory, { recursive: true, force: true });
});

async function stoppedState() {
  const directory = await mkdtemp(join(scratch, 'run-'));
  directories.push(directory);
  const paths = statePaths(join(directory, 'state'));
  await initializeState(paths);
  return paths;
}

async function invoke(argv, stateDir) {
  let stdout = '';
  let stderr = '';
  const code = await run([...argv, '--state-dir', stateDir], {
    stdout: { write: (text) => (stdout += text) },
    stderr: { write: (text) => (stderr += text) },
    env: {},
  });
  return { code, stdout, stderr };
}

for (const [command, argv] of [
  ['status', ['status']],
  ['retry', ['retry', 'req_synthetic']],
]) {
  test(`GUIDANCE-${command}: stopped state names proceed-mcp start`, async () => {
    const paths = await stoppedState();
    const result = await invoke(argv, paths.stateDir);
    assert.equal(result.code, 3, 'unavailable prerequisite stays a secure refusal');
    assert.equal(result.stdout, '');
    assert.match(result.stderr, /proceed-mcp start/);
    assert.doesNotMatch(result.stderr, /automatically started startup/);
    assert.doesNotMatch(result.stderr, /proceed-mcp serve/);
  });
}
