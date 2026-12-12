// Normal-MCP availability cache and its pre-dispatch gate (design `Normal MCP
// startup and recovery` steps 1-2).
//
// One shared bounded attempt serves concurrent broker-dependent calls, an
// authenticated record is reused, and a later normal call may start a fresh
// attempt once the previous attempt has settled as failed. The adopted record is
// not sticky: if a call's own pre-dispatch check fails with a definite pre-send
// refusal, nothing of that call reached a broker, so the stale record is discarded
// and this call may run exactly one bounded discovery before it dispatches once.
// An uncertain post-send outcome, a conflict or a second pre-send refusal is never
// replayed.
import { LocalRequestError, isDefinitePreSendRefusal } from '../http/local-client.js';
import { startupToolFailure } from './startup-failure.js';

export function createAdoptionGate({ startAttempt, explicitFile = false }) {
  if (typeof startAttempt !== 'function') {
    throw new TypeError('the availability gate needs one attempt starter');
  }
  let adopted = null;
  let currentAttempt = null;
  let failureReported = false;

  const acquire = () => {
    if (adopted !== null) return Promise.resolve(adopted);
    if (currentAttempt !== null) {
      // A failed attempt that no call has reported yet is reported first; only a
      // later call clears it and starts again, so one call never double-launches.
      if (!failureReported) return currentAttempt;
      currentAttempt = null;
      failureReported = false;
    }
    const pending = startAttempt();
    currentAttempt = pending;
    pending.then(
      (record) => {
        adopted = record;
        if (currentAttempt === pending) currentAttempt = null;
      },
      () => {
        if (currentAttempt === pending) failureReported = false;
      },
    );
    return pending;
  };

  // A fixed tool classification from this adapter's own selection: the raw
  // exception or child text is never forwarded.
  const mappedFailure = (error) =>
    new LocalRequestError(
      error?.code ?? 'BROKER_UNAVAILABLE',
      startupToolFailure(error, { explicitFile }).message,
      { explicitFile, credentialProvenance: error?.credentialProvenance ?? null },
    );

  const availability = {
    acquire,
    reportFailure() {
      if (currentAttempt !== null) failureReported = true;
    },
    // Identity-bound invalidation: only the record this call reused is discarded.
    // A record adopted by someone else, or a concurrent successor, is untouched.
    invalidate(record) {
      if (adopted === null || adopted !== record) return false;
      adopted = null;
      return true;
    },
  };

  const gateClient = (client) => ({
    async request(...args) {
      let record;
      try {
        record = await acquire();
      } catch (error) {
        // The failed attempt is reported through this call; a later normal call
        // may then start a fresh bounded attempt.
        availability.reportFailure();
        throw mappedFailure(error);
      }
      try {
        return await client.request(...args);
      } catch (error) {
        // Nothing left this process before this refusal, so the adopted record is
        // stale or gone. Discover once for this call, then dispatch exactly once.
        if (!isDefinitePreSendRefusal(error) || !availability.invalidate(record)) throw error;
        try {
          await acquire();
        } catch (retryError) {
          availability.reportFailure();
          throw mappedFailure(retryError);
        }
        // No further invalidation or retry: a second pre-send refusal or any
        // uncertain failure from this dispatch ends the call.
        return client.request(...args);
      }
    },
  });

  return { availability, gateClient };
}
