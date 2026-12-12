// TEST ONLY. Private automatic-launch admission semantics with synthetic
// channels and clocks. Traceability: active delta "Recovery requires verified
// lifetime exclusion and prior participation" and "Startup ends at its original
// deadline". These units prove the decision and ordering contract; they do not
// prove real cross-process IPC timing, native replacement or reboot persistence.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import {
  LAUNCH_ADMISSION_DENY,
  LAUNCH_ADMISSION_GRANT,
  LAUNCH_ADMISSION_REQUEST,
  LAUNCH_ATTEMPT_ENV,
  answerLaunchAdmission,
  createLaunchAdmission,
  launchAttemptFrom,
} from '../src/broker/launch-admission.js';

const ATTEMPT = 'a'.repeat(32);
const DEADLINE = 1_000;

function syntheticChannel() {
  const listeners = new Set();
  let disconnect = null;
  return {
    sent: [],
    send(message, callback) {
      this.sent.push(message);
      callback?.(null);
    },
    subscribe(onMessage, onDisconnect) {
      listeners.add(onMessage);
      disconnect = onDisconnect;
      return () => {
        listeners.delete(onMessage);
        if (disconnect === onDisconnect) disconnect = null;
      };
    },
    deliver(message) {
      for (const listener of [...listeners]) listener(message);
    },
    drop() {
      disconnect?.();
    },
  };
}

function syntheticScheduler() {
  let next = 0;
  const timers = new Map();
  return {
    schedule(callback, ms) {
      const id = ++next;
      timers.set(id, { callback, ms });
      return id;
    },
    cancel(timer) {
      timers.delete(timer);
    },
    fire(timer) {
      const entry = timers.get(timer);
      timers.delete(timer);
      entry?.callback();
    },
    last() {
      return [...timers.keys()].at(-1) ?? null;
    },
    get size() {
      return timers.size;
    },
  };
}

function admission(overrides = {}) {
  const channel = syntheticChannel();
  const scheduler = syntheticScheduler();
  let clock = overrides.clock ?? 0;
  const instance = createLaunchAdmission({
    attempt: ATTEMPT,
    deadlineAt: DEADLINE,
    send: (message, callback) => channel.send(message, callback),
    subscribe: (onMessage, onDisconnect) => channel.subscribe(onMessage, onDisconnect),
    now: () => clock,
    schedule: (callback, ms) => scheduler.schedule(callback, ms),
    cancelSchedule: (timer) => scheduler.cancel(timer),
    ...overrides,
  });
  return {
    admission: instance,
    channel,
    scheduler,
    setClock: (value) => {
      clock = value;
    },
    clock: () => clock,
  };
}

test('launchAttemptFrom accepts only one bounded lowercase attempt identity', () => {
  assert.equal(launchAttemptFrom({}), null);
  assert.equal(launchAttemptFrom({ [LAUNCH_ATTEMPT_ENV]: '' }), null);
  assert.equal(launchAttemptFrom({ [LAUNCH_ATTEMPT_ENV]: ATTEMPT }), ATTEMPT);
  for (const value of ['A'.repeat(32), 'a'.repeat(31), 'a'.repeat(33), `${ATTEMPT}\n`, 42]) {
    assert.throws(
      () => launchAttemptFrom({ [LAUNCH_ATTEMPT_ENV]: value }),
      (error) => error.code === 'BROKER_INSTANCE_CONFLICT',
    );
  }
});

test('a launch admission cannot be constructed from an environment-only context', () => {
  for (const options of [
    { attempt: undefined },
    { attempt: 'not-an-attempt' },
    { attempt: ATTEMPT, send: undefined, subscribe: () => {} },
    { attempt: ATTEMPT, send: () => {}, subscribe: undefined },
    { attempt: ATTEMPT, send: () => {}, subscribe: () => {}, deadlineAt: null },
  ]) {
    assert.throws(() => createLaunchAdmission(options), (error) => {
      assert.equal(error.code, 'BROKER_INSTANCE_CONFLICT');
      return true;
    });
  }
});

test('a request resolves only for a matching grant on this exact attempt', async () => {
  const setup = admission();
  let settled = false;
  const pending = setup.admission.request('journal').then(
    () => {
      settled = true;
    },
    () => {
      settled = true;
    },
  );
  assert.equal(setup.channel.sent.length, 1);
  assert.deepEqual(setup.channel.sent[0], {
    type: LAUNCH_ADMISSION_REQUEST,
    attempt: ATTEMPT,
    id: '1',
    boundary: 'journal',
  });
  setup.channel.deliver({
    type: LAUNCH_ADMISSION_GRANT,
    attempt: 'b'.repeat(32),
    id: '1',
  });
  setup.channel.deliver({ type: LAUNCH_ADMISSION_GRANT, attempt: ATTEMPT, id: '2' });
  await Promise.resolve();
  assert.equal(settled, false, 'a mismatched attempt or unknown request grants nothing');
  setup.channel.deliver({ type: LAUNCH_ADMISSION_GRANT, attempt: ATTEMPT, id: '1' });
  await pending;
  assert.equal(settled, true);
  assert.equal(setup.scheduler.size, 0, 'the accepted grant releases its timer');
});

test('a denial rejects the boundary with a secret-free unavailable classification', async () => {
  const setup = admission();
  const pending = setup.admission.request('replacement');
  setup.channel.deliver({ type: LAUNCH_ADMISSION_DENY, attempt: ATTEMPT, id: '1' });
  await assert.rejects(pending, (error) => {
    assert.equal(error.code, 'BROKER_UNAVAILABLE');
    assert.equal(/SYNTHETIC|secret|token/i.test(error.message), false);
    return true;
  });
  assert.equal(setup.scheduler.size, 0);
});

test('disconnect rejects a pending boundary and every later request', async () => {
  const setup = admission();
  const pending = setup.admission.request('ready');
  setup.channel.drop();
  await assert.rejects(pending, { code: 'BROKER_UNAVAILABLE' });
  await assert.rejects(setup.admission.request('journal'), { code: 'BROKER_UNAVAILABLE' });
});

test('the original deadline rejects a late request and a late grant', async () => {
  const setup = admission();
  setup.setClock(DEADLINE);
  await assert.rejects(setup.admission.request('journal'), { code: 'BROKER_UNAVAILABLE' });

  setup.setClock(DEADLINE - 1);
  const pending = setup.admission.request('journal');
  const id = setup.channel.sent.at(-1).id;
  setup.setClock(DEADLINE);
  setup.channel.deliver({ type: LAUNCH_ADMISSION_GRANT, attempt: ATTEMPT, id });
  await assert.rejects(pending, { code: 'BROKER_UNAVAILABLE' });
});

test('a silent parent times out the pending boundary and leaves no timer', async () => {
  const setup = admission();
  const pending = setup.admission.request('ready');
  setup.scheduler.fire(setup.scheduler.last());
  await assert.rejects(pending, { code: 'BROKER_UNAVAILABLE' });
  assert.equal(setup.scheduler.size, 0);
});

test('closing the admission rejects pending and later boundaries', async () => {
  const setup = admission();
  const pending = setup.admission.request('journal');
  setup.admission.close();
  await assert.rejects(pending, { code: 'BROKER_UNAVAILABLE' });
  await assert.rejects(setup.admission.request('ready'), { code: 'BROKER_UNAVAILABLE' });
  assert.equal(setup.scheduler.size, 0);
});

test('the parent grants only while the attempt is active', () => {
  const child = {
    sent: [],
    send(message, callback) {
      this.sent.push(message);
      callback?.(null);
    },
  };
  let active = true;
  const request = { type: LAUNCH_ADMISSION_REQUEST, attempt: ATTEMPT, id: '7', boundary: 'journal' };
  assert.equal(
    answerLaunchAdmission(request, {
      attempt: ATTEMPT,
      child,
      isActive: () => {
        if (!active) throw new Error('cancelled');
      },
    }),
    true,
  );
  assert.equal(child.sent.at(-1).type, LAUNCH_ADMISSION_GRANT);

  active = false;
  answerLaunchAdmission(request, {
    attempt: ATTEMPT,
    child,
    isActive: () => {
      if (!active) throw new Error('cancelled');
    },
  });
  assert.equal(child.sent.at(-1).type, LAUNCH_ADMISSION_DENY);
});

test('a queued grant resolves after cancellation and is not proof of effect submission', async () => {
  const setup = admission();
  const child = {
    sent: [],
    send(message, callback) {
      this.sent.push(message);
      callback?.(null);
    },
  };
  let active = true;
  const isActive = () => {
    if (!active) throw new Error('cancelled or expired');
  };

  const replacement = setup.admission.request('replacement');
  const request = setup.channel.sent[0];
  assert.equal(answerLaunchAdmission(request, { attempt: ATTEMPT, child, isActive }), true);
  const grant = child.sent.at(-1);
  assert.equal(grant.type, LAUNCH_ADMISSION_GRANT);

  // Observed: cancellation settles after the boundary decision but before the
  // queued grant reaches the child, and the queued grant still resolves the
  // boundary. That is only message delivery order in this transport. It does not
  // show that the OS replacement, journal access or worker start was submitted
  // before cancellation, so the production recovery path must not treat this grant
  // as effect submission. It is withdrawn and refuses until a shared effect claim
  // can be decided synchronously with cancellation.
  active = false;
  setup.setClock(DEADLINE - 1);
  setup.channel.deliver(grant);
  await replacement;

  const journal = setup.admission.request('journal');
  const journalRequest = setup.channel.sent.at(-1);
  assert.equal(journalRequest.boundary, 'journal');
  assert.equal(
    answerLaunchAdmission(journalRequest, { attempt: ATTEMPT, child, isActive }),
    true,
  );
  assert.equal(child.sent.at(-1).type, LAUNCH_ADMISSION_DENY);
  setup.channel.deliver(child.sent.at(-1));
  await assert.rejects(journal, { code: 'BROKER_UNAVAILABLE' });
  assert.equal(setup.scheduler.size, 0, 'each settled boundary releases its timer');
});

test('the production wiring requires the private channel and has no environment-only fallback', async () => {
  const main = await readFile(new URL('../src/cli/main.js', import.meta.url), 'utf8');
  const runtime = await readFile(new URL('../src/broker/portable-runtime.js', import.meta.url), 'utf8');
  const ownership = await readFile(new URL('../src/state/ownership.js', import.meta.url), 'utf8');
  const availability = await readFile(
    new URL('../src/broker/availability.js', import.meta.url),
    'utf8',
  );

  assert.match(main, /createLaunchAdmission\(/);
  assert.match(main, /process\.connected !== true/);
  assert.match(main, /admission,/);
  assert.match(main, /launchAttemptFrom\(env\)/);
  assert.match(runtime, /if \(admission === null \|\| typeof admission\.request !== 'function'\)/);
  assert.match(runtime, /await requestAdmission\('journal'\)/);
  assert.match(runtime, /await requestAdmission\('ready'\)/);
  assert.match(runtime, /submissionAdmission: \(\) => admission\.request\('replacement'\)/);
  assert.match(ownership, /await submissionAdmission\(\)/);
  assert.equal(
    /assertNotExpired:\s*assertNotExpired[\s\S]{0,120}replacement:\s*recovery\.replacement/.test(
      runtime,
    ),
    false,
    'the replacement never falls back to a deadline-only admission',
  );
  // The guarded recovery effect wiring is withdrawn from production: the normal-MCP
  // entry refuses a recovery observation, and availability never launches a
  // recovery candidate. The runtime primitive stays for its isolated unit evidence
  // but is not reachable from the normal-MCP path until a shared effect claim exists.
  assert.match(main, /recoveryObservation !== null/);
  assert.match(main, /effect-bound admission decision shared with cancellation/);
  assert.equal(
    /recovery:\s*recoveryObservation/.test(main),
    false,
    'the normal-MCP entry no longer forwards a recovery observation to the runtime',
  );
  assert.match(availability, /effect-bound admission decision shared with cancellation/);
  assert.equal(
    /startCandidate\('starting one recovery candidate/.test(availability),
    false,
    'availability launches no recovery candidate while the effect claim is missing',
  );
});

test('the parent never answers an unbound attempt and ignores non-request messages', () => {
  const child = {
    sent: [],
    send(message, callback) {
      this.sent.push(message);
      callback?.(null);
    },
  };
  const handled = answerLaunchAdmission(
    { type: LAUNCH_ADMISSION_REQUEST, attempt: 'b'.repeat(32), id: '1', boundary: 'journal' },
    { attempt: ATTEMPT, child, isActive: () => {} },
  );
  assert.equal(handled, true);
  assert.equal(child.sent.length, 0);
  assert.equal(
    answerLaunchAdmission('TELEGRAM_CREDENTIAL_UNAVAILABLE', {
      attempt: ATTEMPT,
      child,
      isActive: () => {},
    }),
    false,
  );
});
