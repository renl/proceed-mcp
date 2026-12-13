// Portable broker process assembly (design sections 2-4). Production state is
// opened in a fixed order: protected state and credentials are verified, this
// invocation acquires exclusive state-directory ownership, and only then is the
// journal opened for recovery, replay and tail truncation. Recovery completes
// and the exact configured loopback port is bound before the authenticated API
// becomes ready, so no public mutation is exposed from a partially recovered
// state. A partial start closes its own listener, journal and ownership record;
// a graceful stop drains accepted commits before releasing that record.
import { createHash, randomBytes } from 'node:crypto';
import { stat } from 'node:fs/promises';
import { blockedPrerequisite, storageFailure } from '../errors.js';
import { Journal } from '../journal/journal.js';
import { readLocalCredential } from '../state/credentials.js';
import { admitBrokerEnrollment } from '../state/enrollment.js';
import { readOwnerCredential } from '../state/owner-credentials.js';
import {
  acquireStateOwnership,
  ownershipIdentityProblem,
  readParticipatingOwnership,
  replaceExactOwnershipRecord,
} from '../state/ownership.js';
import { verifyOwnerOnly } from '../state/protection.js';
import { startupTimeout, RECOVERY_DIGEST_PATTERN } from './availability.js';
import { startExpirySchedule } from './expiry-schedule.js';
import { createPortableBroker } from './portable.js';
import { createPortableServer } from './portable-server.js';
import { createPortableTelegramPoller } from '../telegram/portable-poller.js';
import { createPortablePresentationWorker } from '../telegram/portable-presentation.js';
import { createPortablePromptWorker } from '../telegram/portable-prompt.js';

// One private, process-local Telegram traffic fence shared by the three owned
// consumers. A rejected credential observed by any of them stops all outbound
// Telegram traffic; the local broker, its readiness, status, cancellation, waiting
// and expiry are deliberately outside this fence. All three admission fences run
// synchronously inside stop(), so a held drain on one side never leaves another
// side admitting scans, polls, sends, replies, prompts, acknowledgements or retries.
function createTelegramTrafficFence() {
  const listeners = new Set();
  let stopped = false;
  return {
    // One way only: the first credential rejection fences every current worker, and
    // a worker created afterwards is fenced on registration instead of starting.
    stop() {
      if (stopped) return;
      stopped = true;
      for (const listener of [...listeners]) listener();
      listeners.clear();
    },
    add(listener) {
      if (stopped) listener();
      else listeners.add(listener);
    },
    remove(listener) {
      listeners.delete(listener);
    },
  };
}

// One token-backed poller exists only when the assembly supplies a Telegram
// client. Its absence is local-only operation, not a degraded readiness state.
export async function startPortableRuntime({
  paths,
  config,
  clock = () => Date.now(),
  logger = () => {},
  telegram = null,
  secure = false,
  startupDeadlineAt = null,
  // Admission clock for the propagated absolute deadline. The default is the same
  // wall clock the launching attempt used; the injection point exists so unit
  // evidence can settle a delayed prerequisite without real elapsed time.
  startupNow = () => Date.now(),
  loadEnrollmentAdapter = null,
  admission = null,
  claim = null,
  recovery = null,
} = {}) {
  // The automatic child receives the caller's original absolute budget, not a
  // fresh one, so entry and startup-phase latency are charged to the same attempt.
  // Every side-effect submission (successor commit, journal access, readiness and
  // worker start) takes this admission decision as its last synchronous step.
  // Expiry while ownership, recovery or final readiness is pending drains only this
  // candidate's own runtime and forbids any late readiness publication.
  const expired = () => startupDeadlineAt !== null && startupNow() >= startupDeadlineAt;
  const assertNotExpired = () => {
    if (expired()) throw startupTimeout();
  };
  // An automatic attempt must obtain one grant from its launching attempt for each
  // side-effect submission. The grant is the last await before the effect, so a
  // cancellation or expiry decided at the parent boundary stops that effect. A
  // manual foreground start supplies no admission channel and keeps its existing
  // deadline-only behavior.
  const requestAdmission = async (boundary) => {
    if (admission !== null) await admission.request(boundary);
  };
  // The retained-record recovery child takes one fully synchronous claim on the
  // shared cell as the last step before each named effect. A parent cancellation or
  // expiry that closes the cell makes this throw with no await between the decision
  // and the effect. The ordinary absent-record path keeps its existing admission.
  const claimEffect = (boundary) => {
    if (claim !== null) claim.claim(boundary);
  };

  assertNotExpired();
  const protectedTargets = [paths.stateDir, paths.credentialsDir, paths.configFile];
  if ((await stat(paths.journalFile).catch(() => null)) !== null) {
    protectedTargets.push(paths.journalFile);
  }
  await verifyOwnerOnly(protectedTargets);
  assertNotExpired();

  // Observed local transport state, distinct from local readiness. Only the
  // poller's own poll results are reflected, so readiness never implies Telegram
  // availability and no exception message becomes a public value.
  const telegramState = {
    state: telegram === null ? 'disabled' : 'starting',
    code: null,
  };
  const observedTelegram = telegram === null ? null : observeTelegramState(telegram, telegramState);

  // Secure local mode publishes an independent random channel key inside the
  // exclusively created schema-2 record. The key exists only in this process's
  // memory and that protected record; no endpoint or key is learned from the
  // network, and legacy serving publishes nothing.
  const channelKey = secure ? randomBytes(32) : null;
  let enrollment = null;
  let ownership = null;
  let journal = null;
  let broker = null;
  let server = null;
  let schedule = null;
  let poller = null;
  let presentation = null;
  let prompt = null;
  let requestStop = () => {};
  try {
    // Enrollment is verified before ownership is published and before the journal
    // is opened. The first start of fresh state establishes the dedicated stable
    // lock and persists its generation; later starts verify that evidence and
    // never enroll again. Non-enrolled state returns null and keeps its ordinary
    // path. The loader is supplied by the guarded entry point and is called only
    // when enrollment evidence exists.
    if (loadEnrollmentAdapter !== null) {
      enrollment = await admitBrokerEnrollment({ paths, loadAdapter: loadEnrollmentAdapter });
      assertNotExpired();
    }

    // A participating broker publishes the versioned record that binds the exact
    // enrolled state. Non-enrolled state keeps its ordinary record. An enrolled
    // state with no secure channel cannot publish a participating record, so it
    // refuses before ownership publication or journal access instead of
    // downgrading to an ordinary record.
    if (enrollment !== null && channelKey === null) {
      throw blockedPrerequisite(
        'this state is enrolled for the participating release and requires the secure local channel; start the guarded secure broker instead (BROKER_INSTANCE_CONFLICT)',
        'BROKER_INSTANCE_CONFLICT',
      );
    }
    const participation =
      enrollment === null
        ? undefined
        : {
            state_identity: enrollment.session.identity.directory,
            lock_identity: enrollment.session.identity.lock,
            generation: enrollment.session.generation,
          };
    const channel =
      channelKey === null ? undefined : { protocol: 'tls-psk-v1', psk: channelKey.toString('hex') };
    if (recovery !== null && recovery !== undefined) {
      // Private recovery admission seam: only a normal-MCP attempt that already
      // verified the exact retained record and holds the shared effect-claim cell
      // may reach this branch. Without both, the runtime keeps its ordinary
      // behavior and still refuses an existing record. The successor is staged,
      // re-verified at the commit boundary, and committed through the bound native
      // replacement that re-opens the verified directory and target. A missing
      // binding or shared claim refuses: there is no pathname rename fallback and no
      // unguarded start.
      if (claim === null || typeof claim.claim !== 'function') {
        throw blockedPrerequisite(
          'retained-record recovery requires the shared effect-claim cell decided synchronously with cancellation; enrolled recovery is refused (BROKER_INSTANCE_CONFLICT)',
          'BROKER_INSTANCE_CONFLICT',
        );
      }
      if (enrollment === null) {
        throw blockedPrerequisite(
          'retained-record recovery requires verified enrollment for this state (BROKER_INSTANCE_CONFLICT)',
          'BROKER_INSTANCE_CONFLICT',
        );
      }
      if (
        typeof recovery.replacement?.replace !== 'function' ||
        typeof recovery.replacement?.observe !== 'function'
      ) {
        throw blockedPrerequisite(
          'retained-record replacement requires the admitted bound native observation and replacement boundary; enrolled recovery is refused (LIFETIME_LOCK_UNAVAILABLE)',
          'LIFETIME_LOCK_UNAVAILABLE',
        );
      }
      if (
        typeof recovery.observation !== 'string' ||
        !RECOVERY_DIGEST_PATTERN.test(recovery.observation) ||
        ownershipIdentityProblem(recovery.identity, 'recovery observation') !== null
      ) {
        throw blockedPrerequisite(
          'the retained-record recovery observation and record identity bound to this attempt are missing or malformed; enrolled recovery is refused (BROKER_INSTANCE_CONFLICT)',
          'BROKER_INSTANCE_CONFLICT',
        );
      }
      // Bind the exact retained observation to this child. The launching attempt
      // sent the digest of the record it verified and that record object's native
      // identity; the child must observe the same bytes and identity again and never
      // retarget to a changed or newer record. A same-byte swap between the attempt's
      // observation and this one refuses, and the commit binds the conveyed identity.
      const retained = await readParticipatingOwnership(paths.brokerLockFile, {
        expected: {
          generation: enrollment.session.generation,
          state_identity: enrollment.session.identity.directory,
          lock_identity: enrollment.session.identity.lock,
        },
      });
      if (retained.absent === true) {
        throw blockedPrerequisite(
          'the retained ownership record is absent; recovery never creates a missing record (BROKER_INSTANCE_CONFLICT)',
          'BROKER_INSTANCE_CONFLICT',
        );
      }
      if (createHash('sha256').update(retained.bytes).digest('hex') !== recovery.observation) {
        throw blockedPrerequisite(
          'the retained ownership record changed after this attempt observed it; ownership is left untouched (BROKER_INSTANCE_CONFLICT)',
          'BROKER_INSTANCE_CONFLICT',
        );
      }
      // The bound read is a delayed prerequisite: expiry that wins this boundary
      // refuses the successor submission before any commit work begins.
      assertNotExpired();
      ownership = await replaceExactOwnershipRecord({
        lockFile: paths.brokerLockFile,
        expected: {
          bytes: retained.bytes,
          generation: retained.participation.generation,
          state_identity: retained.participation.state_identity,
          lock_identity: retained.participation.lock_identity,
        },
        exclusion: enrollment.session,
        successor: {
          pid: process.pid,
          port: config.broker.port,
          channel,
          participation,
        },
        // The identity the launching attempt observed is bound through the commit.
        // The child's own observation must match it; the commit binds it, so a
        // same-byte swap after the attempt's observation refuses.
        observedTargetIdentity: recovery.identity,
        // The original startup deadline remains the local synchronous gate before
        // staging. The synchronous shared-cell claim is taken after the final prior
        // record verification and immediately before the effect, so a cancelled or
        // expired attempt cannot submit the successor and no queued message can.
        assertAdmitted: assertNotExpired,
        claimCommit: () => claim.claim('replacement'),
        replacement: recovery.replacement,
      });
    } else {
      ownership = await acquireStateOwnership({
        lockFile: paths.brokerLockFile,
        port: config.broker.port,
        channel,
        participation,
      });
    }
    // Expiry while ownership was pending releases only this candidate's exact
    // record, before any journal or listener exists.
    assertNotExpired();

    const control = await readLocalCredential(
      paths.controlCredentialFile,
      'the control credential',
    );
    const owners = new Map();
    for (const owner of config.owners) {
      owners.set(
        owner.owner_id,
        await readOwnerCredential(paths.ownerCredentialFile(owner.owner_id), owner.owner_id),
      );
    }

    // A journal declaring another format is refused by its own reader; nothing
    // in this path migrates, truncates or resets it. Opening can also discard an
    // incomplete tail, so the admission decision is the last step before the access.
    // On the recovery path the shared-cell claim is synchronous with no await; on
    // the ordinary path the existing grant and local expiry check remain.
    if (claim !== null) {
      assertNotExpired();
      claimEffect('journal');
    } else {
      await requestAdmission('journal');
      assertNotExpired();
    }
    journal = await Journal.open(paths.journalFile);
    assertNotExpired();
    broker = createPortableBroker({
      journal,
      owners: config.owners,
      port: config.broker.port,
      clock,
      logger,
    });
    await broker.recover();
    // The serialized startup expiry flushes before the port binds, so overdue work
    // never waits for an observation call.
    await broker.sweepExpired();
    assertNotExpired();

    server = createPortableServer({
      broker,
      credentials: { control, owners },
      port: config.broker.port,
      // One clock drives lease expiry in production; the listener creates its
      // registry from it, so nothing selects a test-only route or interval.
      clock,
      logger,
      secure: channelKey === null ? null : { key: channelKey, instance: ownership.instance },
      lifecycle:
        channelKey === null
          ? null
          : {
              instance: ownership.instance,
              paired: () => broker.pairing() !== null,
              telegram: () => ({ state: telegramState.state, code: telegramState.code }),
              health: () => (schedule?.failed ? 'STORAGE_FAILURE' : null),
              onShutdown: () => requestStop(),
            },
    });
    try {
      await server.listen();
    } catch (cause) {
      if (cause?.code === 'EADDRINUSE' || cause?.code === 'EACCES') {
        throw blockedPrerequisite(
          `the broker port ${config.broker.port} is owned by another process; stop it first`,
          'BROKER_PORT_UNAVAILABLE',
        );
      }
      throw storageFailure('the broker could not bind its loopback port', 'STORAGE_FAILURE', cause);
    }
    // Final readiness and the worker start that follows are one admission boundary.
    // After every delayed prerequisite (listener setup and the final storage
    // verification), the decision is the last step. On the recovery path the
    // shared-cell claim is synchronous with no await; on the ordinary path the
    // existing grant and local expiry check remain. A cancelled or expired attempt
    // cannot publish readiness or start a worker.
    assertNotExpired();
    await verifyOwnerOnly([paths.stateDir, paths.credentialsDir, paths.journalFile]);
    if (claim !== null) {
      assertNotExpired();
      claimEffect('ready');
    } else {
      await requestAdmission('ready');
      assertNotExpired();
    }
    server.markReady();
    schedule = startExpirySchedule({ broker, logger });
    // Exactly one update consumer starts after recovery, startup expiry,
    // listener setup and local readiness, so no poll races an unready broker.
    if (observedTelegram !== null) {
      const traffic = createTelegramTrafficFence();
      poller = createPortableTelegramPoller({
        broker,
        telegram: observedTelegram,
        logger,
        traffic,
      });
      poller.start();
      // Question display is equally a private transport concern: it starts after
      // the same local readiness and only when the client can actually send and
      // perform both terminal edits. Its own failures never withdraw local readiness,
      // and an incomplete UI client leaves the broker in local-only operation.
      if (
        typeof observedTelegram.sendMessage === 'function' &&
        typeof observedTelegram.editMessageReplyMarkup === 'function' &&
        typeof observedTelegram.editMessageText === 'function'
      ) {
        presentation = createPortablePresentationWorker({
          broker,
          telegram: observedTelegram,
          logger,
          traffic,
        });
        presentation.start();
      }
      // A response prompt is one plain-text send with a ForceReply affordance, so
      // this third consumer depends on sendMessage alone and not on the two-edit
      // presentation gate above. Its own failures never withdraw local readiness.
      if (typeof observedTelegram.sendMessage === 'function') {
        prompt = createPortablePromptWorker({
          broker,
          telegram: observedTelegram,
          logger,
          traffic,
        });
        prompt.start();
      }
    }
  } catch (error) {
    // Nothing may outlive a failed start: all three owned Telegram consumers are
    // fenced synchronously first, then only this invocation's own listener, journal
    // activity and ownership record are closed before the cause is reported.
    const pollerDrain = poller?.stop();
    const presentationDrain = presentation?.stop();
    const promptDrain = prompt?.stop();
    await promptDrain?.catch(() => {});
    await presentationDrain?.catch(() => {});
    await pollerDrain?.catch(() => {});
    await schedule?.stop().catch(() => {});
    await server?.close().catch(() => {});
    await broker?.close().catch(() => {});
    await journal?.close().catch(() => {});
    await ownership?.release().catch(() => {});
    try {
      enrollment?.session?.close();
    } catch {
      // The failed start still reports its original refusal. The stable lock
      // object is never removed, so the next attempt verifies it again.
    }
    throw error;
  }

  let stopping = false;
  let stopPromise = null;
  let resolveStopped;
  // Resolves after the complete graceful drain, so a foreground `serve` can end
  // exactly when an authenticated stop finishes instead of waiting for a signal.
  const stopped = new Promise((resolve) => {
    resolveStopped = resolve;
  });
  const runtime = {
    broker,
    port: config.broker.port,
    instance: ownership.instance,
    journalSequence: journal.sequence,
    stopped,
    // Operational health, never the listener's transport admission alone.
    get ready() {
      return !stopping && !schedule.failed;
    },
    stop() {
      if (stopPromise !== null) return stopPromise;
      stopping = true;
      telegramState.state = 'stopped';
      // Local readiness is withdrawn and new business admission fenced
      // synchronously, while the listener itself stays available to authenticated
      // control for the whole unresolved drain (design section 6).
      server.beginDrain();
      // All three owned Telegram consumers are fenced synchronously, before either
      // drain is awaited: a held poll turn cannot admit a later scan or send, and a
      // held receipt write cannot admit a later poll, reply, prompt or acknowledgement.
      const pollerDrain = poller?.stop();
      const presentationDrain = presentation?.stop();
      const promptDrain = prompt?.stop();
      stopPromise = (async () => {
        // Every drain step is attempted and a failure is recorded rather than
        // swallowed: the record is removed only after the complete drain is
        // established. A failed step still closes what it can, but it is never
        // treated as drained.
        let drainFailure = null;
        const drainStep = async (step) => {
          try {
            await step;
          } catch (error) {
            drainFailure ??= error;
          }
        };
        // Update consumption drains first: it fences new sends, aborts actual
        // in-flight poll/reply transport and drains its admitted core turn
        // before the authority closes, while scheduling keeps its own drain.
        await drainStep(pollerDrain);
        // Question display drains next, so an already-admitted send completes and
        // its receipt installs before the authority closes.
        await drainStep(presentationDrain);
        // Response prompts drain next, so an already-admitted prompt send still
        // records its valid late result before the authority closes.
        await drainStep(promptDrain);
        // Scheduling stops next, so a queued attempt settles before any close.
        await drainStep(schedule.stop());
        // The authority drains accepted commits before its journal and record close.
        await drainStep(broker.close());
        await drainStep(journal.close());
        // Sockets close only after the journal drain and before the exact-owned
        // record is released, so an unresolved drain never frees ownership early.
        await drainStep(server.close());
        if (drainFailure === null) {
          // The drain completed, so the exact record may be removed under the
          // still-held lifetime exclusion. Only a `true` result proves the record
          // this invocation published was the one removed; a changed, replaced or
          // unobservable record is preserved and the release is reported as
          // incomplete rather than claimed.
          let released = false;
          try {
            released = (await ownership.release()) === true;
          } catch {
            released = false;
          }
          if (!released) {
            logger(
              'the ownership record was not released; release is incomplete and the record is left untouched',
            );
          }
        } else {
          // The complete drain could not be established. The record is preserved
          // and the stable lifetime lock stays held while this process can still
          // act; process exit releases the OS handle.
          logger(
            'the broker drain did not complete; the ownership record is left untouched and exclusion stays held until this process exits',
          );
        }
        // The stable lifetime lock closes last, after the complete drain and the
        // exact release decision. It is never unlinked; process exit also releases
        // the OS handle. After an incomplete drain it is deliberately not closed,
        // so exclusion is never released while this process may still act.
        if (drainFailure === null) {
          try {
            enrollment?.session?.close();
          } catch {
            logger('the stable lifetime lock was not released; the lock object is left in place');
          }
        }
        resolveStopped();
      })();
      return stopPromise;
    },
  };
  requestStop = () => {
    void runtime.stop();
  };
  return runtime;
}

// Reflects only what this process actually observes: a completed poll is active,
// a transient transport failure is retrying, and a terminal fence is stopped.
// Codes are the documented closed set; anything else becomes UNKNOWN.
const TELEGRAM_FAILURE_CODES = new Set([
  'TOKEN_MISSING',
  'TOKEN_REJECTED',
  'POLLER_CONFLICT',
  'TELEGRAM_UNAVAILABLE',
  'TELEGRAM_TIMEOUT',
  'TELEGRAM_RATE_LIMITED',
  'TELEGRAM_REJECTED',
  'STORAGE_FAILURE',
]);

function telegramFailureCode(error) {
  const code = error?.code;
  if (code === 'JOURNAL_STATE_INVALID') return 'STORAGE_FAILURE';
  if (typeof code === 'string' && TELEGRAM_FAILURE_CODES.has(code)) return code;
  return 'UNKNOWN';
}

function observeTelegramState(telegram, state) {
  return {
    ...telegram,
    async updates(offset, options) {
      try {
        const value = await telegram.updates(offset, options);
        state.state = 'active';
        state.code = null;
        return value;
      } catch (error) {
        const code = telegramFailureCode(error);
        state.state =
          code === 'TOKEN_REJECTED' || code === 'POLLER_CONFLICT' || code === 'STORAGE_FAILURE'
            ? 'stopped'
            : 'retrying';
        state.code = code;
        throw error;
      }
    },
  };
}
