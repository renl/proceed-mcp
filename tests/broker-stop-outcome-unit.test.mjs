// TEST ONLY: the reused graceful drain reports its own outcome instead of a clean
// stop, with an injected broker assembly and a synthetic ownership record.
// Contract: openspec/changes/recover-unreachable-broker-ownership/design.md
// "Start and stop" steps 3-4 and the shared-startup delta.
// No listener binds, no journal opens, no Telegram client exists and no broker
// state is real.
import assert from 'node:assert/strict';
import { mock, test } from 'node:test';

let scenario;

const protection = await import('../src/state/protection.js');
mock.module('../src/state/protection.js', {
  namedExports: { ...protection, verifyOwnerOnly: async () => {} },
});
const credentials = await import('../src/state/credentials.js');
mock.module('../src/state/credentials.js', {
  namedExports: { ...credentials, readLocalCredential: async () => 'synthetic-control' },
});
const ownerCredentials = await import('../src/state/owner-credentials.js');
mock.module('../src/state/owner-credentials.js', {
  namedExports: { ...ownerCredentials, readOwnerCredential: async () => 'synthetic-owner' },
});
const ownership = await import('../src/state/ownership.js');
mock.module('../src/state/ownership.js', {
  namedExports: {
    ...ownership,
    acquireStateOwnership: async () => ({
      instance: 'a'.repeat(32),
      async release() {
        scenario.releases += 1;
        if (scenario.releaseError) throw new Error('synthetic release failure');
        return scenario.released;
      },
    }),
  },
});
mock.module('../src/journal/journal.js', {
  namedExports: { Journal: { open: async () => ({ sequence: 0, close: async () => {} }) } },
});
mock.module('../src/broker/portable.js', {
  namedExports: {
    createPortableBroker: () => ({
      recover: async () => {},
      sweepExpired: async () => {},
      pairing: () => null,
      close: async () => {
        if (scenario.commitDrainError) throw new Error('synthetic commit drain failure');
      },
    }),
  },
});
mock.module('../src/broker/portable-server.js', {
  namedExports: {
    createPortableServer: () => ({
      listen: async () => {},
      markReady() {},
      beginDrain() {},
      close: async () => {},
    }),
  },
});
mock.module('../src/broker/expiry-schedule.js', {
  namedExports: {
    startExpirySchedule: () => ({
      failed: null,
      stop: async () => {
        if (scenario.scheduleStopError) throw new Error('synthetic scheduling drain failure');
      },
    }),
  },
});

const { startPortableRuntime } = await import('../src/broker/portable-runtime.js');

function reset() {
  scenario = {
    releases: 0,
    released: true,
    releaseError: false,
    commitDrainError: false,
    scheduleStopError: false,
  };
}

function start() {
  return startPortableRuntime({
    paths: {},
    config: { broker: { port: 1 }, owners: [] },
  });
}

test('STOP-OUTCOME: a confirmed drain and release is the only complete stop', async () => {
  reset();
  const runtime = await start();
  assert.equal(runtime.ready, true);
  const outcome = await runtime.stop();
  assert.deepEqual(outcome, { complete: true, uncertainty: [] });
  assert.deepEqual(await runtime.stopped, outcome, 'the stop promise reports the same outcome');
  assert.equal(await runtime.stop(), outcome, 'a repeated stop never starts another drain');
  assert.equal(scenario.releases, 1, 'the exact owned record is released once');
});

test('STOP-OUTCOME: a failed commit drain is reported instead of a clean stop', async () => {
  reset();
  scenario.commitDrainError = true;
  const outcome = await (await start()).stop();
  assert.equal(outcome.complete, false);
  assert.deepEqual(outcome.uncertainty, ['admitted commit drain']);
});

test('STOP-OUTCOME: a failed scheduling drain is reported instead of a clean stop', async () => {
  reset();
  scenario.scheduleStopError = true;
  const outcome = await (await start()).stop();
  assert.equal(outcome.complete, false);
  assert.deepEqual(outcome.uncertainty, ['expiry scheduling drain']);
});

test('STOP-OUTCOME: an unproven release keeps ownership and is never a clean stop', async () => {
  reset();
  scenario.released = false;
  const outcome = await (await start()).stop();
  assert.equal(outcome.complete, false);
  assert.deepEqual(outcome.uncertainty, ['ownership release']);
});

test('STOP-OUTCOME: a rejecting release is reported as uncertain ownership', async () => {
  reset();
  scenario.releaseError = true;
  const outcome = await (await start()).stop();
  assert.equal(outcome.complete, false);
  assert.deepEqual(outcome.uncertainty, ['ownership release']);
});
