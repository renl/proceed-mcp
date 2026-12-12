// Private, per-attempt automatic-launch admission.
//
// The automatic launcher keeps the child's one private IPC channel open until
// startup finishes and decides each side-effect boundary itself, in its own event
// loop, while that attempt is still active and not expired. The environment
// carries only the attempt identity and the exact-record observation: neither is
// authority to replace ownership, open the journal or start workers. A detached
// child never acts on the environment digest or the propagated deadline alone.
import { blockedPrerequisite } from '../errors.js';

export const LAUNCH_ATTEMPT_ENV = 'PROCEED_STARTUP_ATTEMPT';
export const LAUNCH_ATTEMPT_PATTERN = /^[a-f0-9]{32}$/;
export const LAUNCH_ADMISSION_REQUEST = 'proceed-launch-admission-request';
export const LAUNCH_ADMISSION_GRANT = 'proceed-launch-admission-grant';
export const LAUNCH_ADMISSION_DENY = 'proceed-launch-admission-deny';
export const LAUNCH_ADMISSION_BOUNDARIES = Object.freeze(['replacement', 'journal', 'ready']);

function conflict(message) {
  return blockedPrerequisite(`${message} (BROKER_INSTANCE_CONFLICT)`, 'BROKER_INSTANCE_CONFLICT');
}

function withdrawn(message) {
  return blockedPrerequisite(`${message} (BROKER_UNAVAILABLE)`, 'BROKER_UNAVAILABLE');
}

// The private attempt identity is a non-secret binding value. It is not a
// credential and never substitutes for the live channel decision.
export function launchAttemptFrom(env) {
  const raw = env?.[LAUNCH_ATTEMPT_ENV];
  if (raw === undefined || raw === '') return null;
  if (typeof raw !== 'string' || !LAUNCH_ATTEMPT_PATTERN.test(raw)) {
    throw conflict('the private launch attempt identity is malformed; automatic startup is refused');
  }
  return raw;
}

// Child-side admission. Every request is one shot and bound to the exact attempt.
// A grant received after the original deadline, a denial, a channel disconnect, a
// timeout or close refuses the boundary. There is no environment-only fallback.
export function createLaunchAdmission({
  attempt,
  send,
  subscribe,
  deadlineAt,
  now = () => Date.now(),
  schedule = (callback, ms) => setTimeout(callback, ms),
  cancelSchedule = (timer) => clearTimeout(timer),
} = {}) {
  if (typeof attempt !== 'string' || !LAUNCH_ATTEMPT_PATTERN.test(attempt)) {
    throw conflict(
      'the private launch attempt identity is missing or malformed; automatic startup is refused',
    );
  }
  if (typeof send !== 'function' || typeof subscribe !== 'function') {
    throw conflict(
      'the private launch admission channel is unavailable; automatic startup is refused',
    );
  }
  if (typeof deadlineAt !== 'number' || !Number.isFinite(deadlineAt)) {
    throw conflict('the private launch attempt carries no original deadline; automatic startup is refused');
  }

  let sequence = 0;
  let closed = false;
  const pending = new Map();

  const rejectPending = (error) => {
    for (const [id, entry] of [...pending]) {
      pending.delete(id);
      cancelSchedule(entry.timer);
      entry.reject(error);
    }
  };

  const onMessage = (message) => {
    if (closed || message === null || typeof message !== 'object') return;
    if (message.attempt !== attempt || typeof message.id !== 'string') return;
    const entry = pending.get(message.id);
    if (entry === undefined) return;
    if (message.type === LAUNCH_ADMISSION_GRANT) {
      pending.delete(message.id);
      cancelSchedule(entry.timer);
      if (now() >= deadlineAt) {
        entry.reject(
          withdrawn(
            'the original startup deadline expired before this step was admitted; ownership is left untouched',
          ),
        );
      } else {
        entry.resolve();
      }
      return;
    }
    if (message.type === LAUNCH_ADMISSION_DENY) {
      pending.delete(message.id);
      cancelSchedule(entry.timer);
      entry.reject(
        withdrawn(
          'the launching attempt refused to admit this startup step; ownership is left untouched',
        ),
      );
    }
  };

  const onDisconnect = () => {
    if (closed) return;
    closed = true;
    rejectPending(
      withdrawn('the launching attempt is no longer available; ownership is left untouched'),
    );
  };

  const unsubscribe = subscribe(onMessage, onDisconnect);

  return {
    request(boundary) {
      if (closed) {
        return Promise.reject(
          withdrawn('the launch admission channel is closed; this startup step is refused'),
        );
      }
      if (!LAUNCH_ADMISSION_BOUNDARIES.includes(boundary)) {
        return Promise.reject(
          conflict('the launch admission boundary is invalid; this startup step is refused'),
        );
      }
      const remaining = deadlineAt - now();
      if (remaining <= 0) {
        return Promise.reject(
          withdrawn(
            'the original startup deadline expired before this step was admitted; ownership is left untouched',
          ),
        );
      }
      const id = String(++sequence);
      return new Promise((resolve, reject) => {
        const timer = schedule(
          () => {
            if (!pending.delete(id)) return;
            reject(
              withdrawn(
                'the launching attempt did not admit this startup step before the original deadline; ownership is left untouched',
              ),
            );
          },
          Math.max(1, remaining),
        );
        pending.set(id, { resolve, reject, timer });
        const fail = () => {
          const entry = pending.get(id);
          if (entry === undefined) return;
          pending.delete(id);
          cancelSchedule(entry.timer);
          reject(
            withdrawn('the private launch admission channel failed; this startup step is refused'),
          );
        };
        try {
          send({ type: LAUNCH_ADMISSION_REQUEST, attempt, id, boundary }, (error) => {
            if (error) fail();
          });
        } catch {
          fail();
        }
      });
    },
    close() {
      if (closed) return;
      closed = true;
      unsubscribe?.();
      rejectPending(
        withdrawn(
          'the launch admission channel was closed before this startup step was admitted; ownership is left untouched',
        ),
      );
    },
  };
}

// Parent-side answer for one request on the exact child channel. The decision is
// synchronous on this event loop: if cancellation or expiry has already won, the
// request is denied. A request not bound to this exact attempt is never answered.
export function answerLaunchAdmission(message, { attempt, child, isActive } = {}) {
  if (message === null || typeof message !== 'object') return false;
  if (message.type !== LAUNCH_ADMISSION_REQUEST) return false;
  if (message.attempt !== attempt || typeof message.id !== 'string') return true;
  if (!LAUNCH_ADMISSION_BOUNDARIES.includes(message.boundary)) return true;
  let granted = false;
  try {
    isActive();
    granted = true;
  } catch {
    granted = false;
  }
  const reply = {
    type: granted ? LAUNCH_ADMISSION_GRANT : LAUNCH_ADMISSION_DENY,
    attempt,
    id: message.id,
  };
  try {
    child.send(reply, () => {});
  } catch {
    // The child observes channel closure or its own bounded wait.
  }
  return true;
}
