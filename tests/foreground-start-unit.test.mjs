// TEST ONLY: public CLI `start` boundary with memory-only dependencies.
// Contract: openspec/changes/recover-unreachable-broker-ownership/design.md
// "Start and stop" and the explicit-restart and shared-startup deltas.
// This unit proves argument, source-selection, refusal-precedence and stop-report
// behavior. It proves no installed first use, real Telegram delivery, real-client
// approval or physical reboot.
import assert from 'node:assert/strict';
import { mock, test } from 'node:test';
import { resolve } from 'node:path';

const TOKEN_ENV = 'PROCEED_TELEGRAM_BOT_TOKEN';
const TOKEN_FILE_ENV = 'PROCEED_TELEGRAM_TOKEN_FILE';
const stateDir = resolve('synthetic-start-state');
const defaultFile = resolve('synthetic-start-default-token');
const selectedFile = resolve('synthetic-start-selected-token');
let scenario;

const store = await import('../src/state/store.js');
mock.module('../src/state/store.js', {
  namedExports: {
    ...store,
    loadPortableConfiguration: async () => {
      scenario.configLoads += 1;
      return { broker: { port: 43189 }, owners: [{ owner_id: 'unit_owner' }] };
    },
  },
});

const ownership = await import('../src/state/ownership.js');
mock.module('../src/state/ownership.js', {
  namedExports: {
    ...ownership,
    inspectOrdinaryStartAdmission: async () => {
      scenario.admissionReads += 1;
      if (scenario.admissionError !== null) throw scenario.admissionError;
      return scenario.admission;
    },
  },
});

const files = await import('../src/state/credential-file.js');
mock.module('../src/state/credential-file.js', {
  namedExports: {
    ...files,
    defaultCredentialFile() {
      scenario.defaultSelections += 1;
      return defaultFile;
    },
    async loadCredentialFile({ file }) {
      scenario.fileLoads.push(file);
      if (scenario.fileError !== null) throw scenario.fileError;
      return scenario.fileToken;
    },
  },
});

mock.module('../src/broker/portable-runtime.js', {
  namedExports: {
    startPortableRuntime(options) {
      scenario.runtimeOptions.push(options);
      return {
        port: options.config.broker.port,
        stopped: Promise.resolve(),
        stop() {
          scenario.stops += 1;
          return Promise.resolve(scenario.stopOutcome);
        },
      };
    },
  },
});

const { blockedPrerequisite } = await import('../src/errors.js');
const { run } = await import('../src/cli/main.js');

function reset() {
  scenario = {
    configLoads: 0,
    admissionReads: 0,
    admission: { absent: true },
    admissionError: null,
    defaultSelections: 0,
    fileLoads: [],
    fileError: null,
    fileToken: 'synthetic-file-token',
    runtimeOptions: [],
    stops: 0,
    stopOutcome: { complete: true, uncertainty: [] },
  };
}

async function invoke(args, env) {
  let stdout = '';
  let stderr = '';
  const code = await run(args, {
    env,
    stdout: { write: (value) => (stdout += value) },
    stderr: { write: (value) => (stderr += value) },
  });
  return { code, stdout, stderr };
}

test('START-ARGS: start rejects every flag and positional without reading state', async () => {
  reset();
  for (const args of [
    ['start', '--state-dir', 'synthetic-state'],
    ['start', 'unexpected'],
    ['start', '--secure-local'],
  ]) {
    const result = await invoke(args, { PROCEED_STATE_DIR: stateDir });
    assert.equal(result.code, 2, `${args.join(' ')} is invalid input`);
    assert.equal(result.stdout, '');
    assert.ok(result.stderr.length > 0);
  }
  assert.deepEqual(
    {
      configLoads: scenario.configLoads,
      admissionReads: scenario.admissionReads,
      fileLoads: scenario.fileLoads,
      starts: scenario.runtimeOptions.length,
    },
    { configLoads: 0, admissionReads: 0, fileLoads: [], starts: 0 },
    'invalid input consults no state and starts nothing',
  );
});

test('START-READY: start runs the shared secure broker and stops on the reused path', async () => {
  reset();
  const result = await invoke(['start'], {
    PROCEED_STATE_DIR: stateDir,
    [TOKEN_ENV]: 'synthetic-env-token',
  });
  assert.equal(result.code, 0);
  assert.match(result.stdout, /broker ready on https:\/\/127\.0\.0\.1:43189/);
  assert.match(result.stdout, /state directory/);
  assert.match(result.stdout, /broker stopped/);
  assert.equal(scenario.runtimeOptions.length, 1);
  const options = scenario.runtimeOptions[0];
  assert.equal(options.secure, true, 'start shares the secure serve assembly');
  assert.equal(options.startupDeadlineAt, null, 'a foreground start keeps its open lifetime');
  assert.equal(typeof options.telegram, 'object', 'the selected environment token supplies the poller');
  assert.equal(scenario.stops, 1, 'the runtime stop runs exactly once');
  assert.deepEqual(scenario.fileLoads, [], 'an environment token reads no token file');
});

test('START-SOURCE: an explicit launch file wins over the environment and default', async () => {
  reset();
  const result = await invoke(['start'], {
    PROCEED_STATE_DIR: stateDir,
    [TOKEN_ENV]: 'synthetic-env-token',
    [TOKEN_FILE_ENV]: selectedFile,
  });
  assert.equal(result.code, 0);
  assert.deepEqual(scenario.fileLoads, [selectedFile], 'the explicit file is the only source read');
  assert.equal(scenario.defaultSelections, 0);
  assert.equal(scenario.runtimeOptions.length, 1);
});

test('START-DEFAULT: with no explicit or environment token the default file is selected', async () => {
  reset();
  const result = await invoke(['start'], {
    PROCEED_STATE_DIR: stateDir,
    [TOKEN_ENV]: '',
  });
  assert.equal(result.code, 0);
  assert.equal(scenario.defaultSelections, 1);
  assert.deepEqual(scenario.fileLoads, [defaultFile]);
});

test('START-INVALID-SETTING: an empty or invalid explicit setting fails without fallback', async () => {
  reset();
  for (const [value, fragment] of [
    ['', 'requires a path'],
    ['relative-token-file', 'absolute'],
  ]) {
    const result = await invoke(['start'], {
      PROCEED_STATE_DIR: stateDir,
      [TOKEN_ENV]: 'synthetic-env-token',
      [TOKEN_FILE_ENV]: value,
    });
    assert.equal(result.code, 2);
    assert.ok(result.stderr.includes(TOKEN_FILE_ENV), 'the diagnostic names its own selection site');
    assert.ok(result.stderr.includes(fragment));
  }
  assert.deepEqual(scenario.fileLoads, [], 'no lower-priority source is tried');
  assert.equal(scenario.runtimeOptions.length, 0, 'no broker starts after an invalid selection');
});

test('START-INVALID-ENV-TOKEN: an invalid environment token never falls back to the file', async () => {
  reset();
  const result = await invoke(['start'], {
    PROCEED_STATE_DIR: stateDir,
    [TOKEN_ENV]: 'not a token',
  });
  assert.equal(result.code, 3);
  assert.equal(scenario.defaultSelections, 0, 'the default file is not a fallback');
  assert.deepEqual(scenario.fileLoads, []);
  assert.equal(scenario.runtimeOptions.length, 0);
  assert.ok(!(result.stdout + result.stderr).includes('not a token'), 'the value is not repeated');
});

test('START-FILE-FAILURE: a selected-file failure keeps start guidance and no fallback', async () => {
  reset();
  scenario.fileError = blockedPrerequisite(
    'the automatic-startup Telegram credential is missing (TELEGRAM_CREDENTIAL_UNAVAILABLE)',
    'TELEGRAM_CREDENTIAL_UNAVAILABLE',
  );
  const result = await invoke(['start'], {
    PROCEED_STATE_DIR: stateDir,
    [TOKEN_ENV]: 'synthetic-env-token',
    [TOKEN_FILE_ENV]: selectedFile,
  });
  assert.equal(result.code, 3);
  assert.deepEqual(scenario.fileLoads, [selectedFile], 'the failed source is not replaced');
  assert.equal(scenario.runtimeOptions.length, 0, 'startup fails without selecting another source');
  assert.ok(result.stderr.includes(TOKEN_FILE_ENV), 'the next start names its explicit setting');
  assert.ok(result.stderr.includes('proceed-mcp start'));
  assert.ok(!result.stderr.includes(selectedFile), 'the selected path is not repeated');
});

test('START-OWNERSHIP: a known or enrolled state refuses before credential advice', async () => {
  reset();
  scenario.admission = { schemaVersion: 2, instance: 'a'.repeat(32) };
  const locked = await invoke(['start'], { PROCEED_STATE_DIR: stateDir });
  assert.equal(locked.code, 3);
  assert.ok(locked.stderr.includes('ownership record'));
  assert.deepEqual(scenario.fileLoads, [], 'a locked state is not reported as a credential problem');
  assert.equal(scenario.defaultSelections, 0);
  assert.equal(scenario.runtimeOptions.length, 0);

  reset();
  scenario.admissionError = blockedPrerequisite(
    'the state directory carries ownership enrollment evidence (enrollment.json)',
    'STATE_ENROLLMENT_REFUSED',
  );
  const enrolled = await invoke(['start'], { PROCEED_STATE_DIR: stateDir });
  assert.equal(enrolled.code, 3);
  assert.ok(enrolled.stderr.includes('enrollment.json'));
  assert.deepEqual(scenario.fileLoads, []);
  assert.equal(scenario.defaultSelections, 0);
  assert.equal(scenario.runtimeOptions.length, 0);

  reset();
  scenario.admission = { schemaVersion: 1 };
  const legacy = await invoke(['start'], { PROCEED_STATE_DIR: stateDir });
  assert.equal(legacy.code, 3);
  assert.ok(legacy.stderr.includes('proceed-mcp start'), 'the legacy step names the secure start');
  assert.deepEqual(scenario.fileLoads, []);
  assert.equal(scenario.runtimeOptions.length, 0);
});

test('START-STOP-INCOMPLETE: an unproven drain or release is never a clean stop', async () => {
  reset();
  scenario.stopOutcome = { complete: false, uncertainty: ['ownership release'] };
  const result = await invoke(['start'], {
    PROCEED_STATE_DIR: stateDir,
    [TOKEN_ENV]: 'synthetic-env-token',
  });
  assert.equal(result.code, 4, 'an incomplete stop is a storage-condition outcome, not success');
  assert.ok(!result.stdout.includes('broker stopped'), 'the promise settling is not a clean stop');
  assert.ok(result.stderr.includes('incomplete'));
  assert.ok(result.stderr.includes('ownership release'));
  assert.ok(result.stderr.includes('must not be removed by hand'));
});
