// Minimal local HTTP client for the public CLI and the stdio MCP adapter. It
// speaks only to the configured loopback broker port with a protected local
// credential and never follows a redirect or consults a proxy. A caller may add
// route-specific authority headers, such as a request capability, but never
// replace the protected transport credential.
//
// Secure local mode admits every connection over the per-instance TLS-PSK
// channel in design section 4 before any HTTP authority is sent. The key comes
// only from the stable protected ownership record, the negotiated profile and
// client authorization are required, and the record is compared again before the
// Authorization header and after a readiness response.
import { constants } from 'node:crypto';
import http from 'node:http';
import tls from 'node:tls';
import { readSecureOwnership } from '../state/ownership.js';

// A secure publication is either the earlier secure schema or the participating
// schema that binds enrolled state. Any other record version is not a secure
// broker this client may use.
function secureRecord(record) {
  return record?.schemaVersion === 2 || record?.schemaVersion === 3;
}

export class LocalRequestError extends Error {
  constructor(code, message, { explicitFile = false, credentialProvenance = null } = {}) {
    super(message);
    this.name = 'LocalRequestError';
    this.code = code;
    // The adapter's own explicit-file selection, when this error carries a local
    // startup classification. It lets the fixed tool mapping stay conditional
    // without the adapter reading the file or the child's text.
    this.explicitFile = explicitFile === true;
    // Internal provenance only, such as the parent's own environment input. It
    // keeps the fixed mapping from turning that failure into file repair wording.
    this.credentialProvenance = credentialProvenance;
  }
}

// A failed secure admission is not an ordinary transport error: the caller must
// distinguish a not-yet-listening broker from an endpoint that cannot prove the
// expected channel.
export class SecureChannelError extends LocalRequestError {
  constructor(code, message) {
    super(code, message);
    this.name = 'SecureChannelError';
  }
}

export const LOCAL_CHANNEL_IDENTITY = 'proceed-mcp-local-v1';
export const LOCAL_CHANNEL_PROTOCOL = 'TLSv1.2';
export const LOCAL_CHANNEL_CIPHER = 'PSK-AES256-GCM-SHA384';
export const LOCAL_HANDSHAKE_TIMEOUT_MS = 1000;
export const LOCAL_LIFECYCLE_BYTES = 16384;

// The operator channel's design response ceiling is 64 KiB for one exchange. The
// general client keeps its larger allowance for the existing portable surfaces; a
// caller must not treat that allowance as the operator contract.
export const LOCAL_PRODUCT_RESPONSE_BYTES = 65_536;

export const LOCAL_REQUEST_TIMEOUT_MS = 10_000;

// The exchange-deadline mode is a closed set chosen once at construction. `budget`
// keeps one absolute product-internal budget for the whole exchange; `caller`
// installs no product-internal duration at all, so the caller's own limits are the
// only bound. A caller mode carrying any duration would silently behave as a
// ceiling, so that combination is refused rather than ignored.
const EXCHANGE_MODES = new Set(['budget', 'caller']);

function assertExchangeMode(mode, timeoutMs) {
  if (!EXCHANGE_MODES.has(mode)) {
    throw new LocalRequestError('INVALID_REQUEST', 'the exchange deadline mode is not usable');
  }
  if (mode === 'caller' && typeof timeoutMs === 'number') {
    throw new LocalRequestError('INVALID_REQUEST', 'the caller-bounded exchange takes no duration');
  }
}

// The operation budget of one `budget` exchange: it starts before the first
// protected read, so a slow read is charged to the caller's original limit instead
// of handing the exchange a fresh timer.
function operationBudget(budgetMs, startedAt) {
  return () => budgetMs - (performance.now() - startedAt);
}

export function createLocalClient({ port, token, timeoutMs = LOCAL_REQUEST_TIMEOUT_MS }) {
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new LocalRequestError('BROKER_UNAVAILABLE', 'the configured broker port is not usable');
  }
  if (typeof token !== 'string' || token === '') {
    throw new LocalRequestError('CREDENTIAL_UNAVAILABLE', 'a local credential is missing');
  }

  return {
    request(method, path, body, extraHeaders = {}, options = {}) {
      return new Promise((resolve, reject) => {
        // A signal that is already aborted must not open anything at all: the
        // caller cancelled before the exchange existed.
        const signal = options?.signal;
        if (signal?.aborted === true) {
          reject(new LocalRequestError('BROKER_UNAVAILABLE', 'the local request was cancelled'));
          return;
        }
        if (typeof path !== 'string' || !path.startsWith('/') || path.startsWith('//')) {
          reject(new LocalRequestError('INVALID_REQUEST', 'local request path must be absolute'));
          return;
        }
        const bytes = body === undefined ? undefined : Buffer.from(JSON.stringify(body), 'utf8');
        const headers = {
          ...extraHeaders,
          authorization: `Bearer ${token}`,
          accept: 'application/json',
        };
        if (bytes !== undefined) {
          headers['content-type'] = 'application/json';
          headers['content-length'] = String(bytes.length);
        }

        let settled = false;
        let request = null;
        const finish = (error, value) => {
          if (settled) return;
          settled = true;
          if (signal !== undefined && signal !== null) signal.removeEventListener('abort', cancel);
          if (error) reject(error);
          else resolve(value);
        };
        // Abort is transport cancellation: it destroys the live request and its
        // socket, so a stalled exchange cannot outlive the caller's decision and
        // no promise timeout has to stand in for real teardown.
        const cancel = () => {
          if (settled) return;
          request?.destroy();
          finish(new LocalRequestError('BROKER_UNAVAILABLE', 'the local request was cancelled'));
        };

        // The address is built as one fixed loopback URL: no configured hostname,
        // redirect or environment proxy can redirect this call elsewhere.
        const address = new URL(`http://127.0.0.1:${port}${path}`);
        request = http.request(address, { method, headers, agent: false }, (response) => {
          const chunks = [];
          response.on('data', (chunk) => chunks.push(chunk));
          response.on('error', () =>
            finish(new LocalRequestError('BROKER_UNAVAILABLE', 'the broker connection failed')),
          );
          response.on('end', () => {
            const text = Buffer.concat(chunks).toString('utf8');
            let parsed = null;
            if (text !== '') {
              try {
                parsed = JSON.parse(text);
              } catch {
                finish(
                  new LocalRequestError(
                    'BROKER_RESPONSE_INVALID',
                    'the broker returned an unreadable response',
                  ),
                );
                return;
              }
            }
            finish(null, { status: response.statusCode, body: parsed });
          });
        });
        // Registered after the request exists, so an abort can always destroy a
        // real transport, and detached on every settlement so a caller's signal
        // never accumulates listeners.
        if (signal !== undefined && signal !== null) {
          signal.addEventListener('abort', cancel, { once: true });
        }

        request.setTimeout(timeoutMs, () => {
          request.destroy();
          finish(new LocalRequestError('BROKER_UNAVAILABLE', 'the broker did not answer in time'));
        });
        request.on('error', () =>
          finish(new LocalRequestError('BROKER_UNAVAILABLE', 'the broker is not reachable')),
        );
        request.end(bytes);
      });
    },
  };
}

// A definite pre-send refusal is a connection that never reached TCP, so no byte
// of any request can have left this process. It is the only transport outcome a
// caller may treat as "nothing was sent" and reuse for a fresh dispatch. Any
// failure after a connection exists keeps its ambiguous or conflicting class.
function unavailableChannel(message, preSend = false) {
  const error = new SecureChannelError('BROKER_UNAVAILABLE', message);
  if (preSend) error.preSend = true;
  return error;
}

// Shared classification for the normal-MCP pre-dispatch gate. It deliberately
// excludes cancellation, expiry and every post-connection failure: a call that may
// already have reached a broker is never replayed.
export function isDefinitePreSendRefusal(error) {
  return (
    error instanceof SecureChannelError &&
    error.code === 'BROKER_UNAVAILABLE' &&
    error.preSend === true
  );
}

function conflictingChannel(message) {
  return new SecureChannelError('BROKER_INSTANCE_CONFLICT', message);
}

// A connection that never reached TCP is one the broker has not started yet; an
// established connection that cannot complete the expected handshake is an
// endpoint this product cannot authenticate. The first case is also the definite
// pre-send refusal: a request that never reached TCP cannot have delivered any
// tool call, so a caller may discard a stale adopted record and discover once.
export function handshakeFailure(error, tcpConnected) {
  const code = error?.code;
  if (
    !tcpConnected &&
    (code === 'ECONNREFUSED' || code === 'EHOSTUNREACH' || code === 'ENETUNREACH')
  ) {
    return unavailableChannel('the broker is not reachable', true);
  }
  return conflictingChannel('the listener could not prove the expected secure channel');
}

function profileProblem(socket) {
  if (socket.authorized !== true) return 'the secure channel was not authorized';
  if (socket.authorizationError) return 'the secure channel reported a verification error';
  if (socket.getProtocol() !== LOCAL_CHANNEL_PROTOCOL) return 'the negotiated TLS version differs';
  if (socket.getCipher()?.name !== LOCAL_CHANNEL_CIPHER) return 'the negotiated cipher differs';
  if (socket.isSessionReused()) return 'a resumed TLS session was offered';
  return null;
}

// One TLS-PSK connection using only the protected record key. No certificate is
// presented or accepted, strict client validation stays on, and the callbacks
// select the fixed public identity rather than a peer-supplied key. Cancellation
// is transport cancellation here too: an aborted attempt destroys the socket it
// already owns rather than waiting for the handshake timer. A caller-bounded
// attempt installs no handshake timer, so only `secureConnect`, a socket error or
// cancellation settles it.
function openSecureSocket({ port, psk, timeoutMs, signal = undefined }) {
  return new Promise((resolve, reject) => {
    let tcpConnected = false;
    let settled = false;
    let timer;
    const key = Buffer.from(psk, 'hex');
    const socket = tls.connect({
      host: '127.0.0.1',
      port,
      minVersion: LOCAL_CHANNEL_PROTOCOL,
      maxVersion: LOCAL_CHANNEL_PROTOCOL,
      ciphers: LOCAL_CHANNEL_CIPHER,
      secureOptions: constants.SSL_OP_NO_TICKET,
      rejectUnauthorized: true,
      checkServerIdentity: () => undefined,
      pskCallback: () => ({ identity: LOCAL_CHANNEL_IDENTITY, psk: key }),
    });
    const cancel = () => finish(unavailableChannel('the local request was cancelled'));
    const finish = (error, value) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      signal?.removeEventListener('abort', cancel);
      if (error !== null) {
        socket.destroy();
        reject(error);
        return;
      }
      resolve(value);
    };
    if (timeoutMs !== undefined) {
      timer = setTimeout(
        () => {
          if (tcpConnected) {
            finish(conflictingChannel('the secure channel did not establish in time'));
            return;
          }
          // No TCP connection means no request byte can have been sent.
          finish(unavailableChannel('the broker is not reachable', true));
        },
        Math.max(1, timeoutMs),
      );
    }
    if (signal !== undefined && signal !== null) {
      if (signal.aborted) {
        cancel();
        return;
      }
      signal.addEventListener('abort', cancel, { once: true });
    }
    socket.once('connect', () => {
      tcpConnected = true;
    });
    socket.once('secureConnect', () => {
      const problem = profileProblem(socket);
      if (problem !== null) {
        finish(conflictingChannel(problem));
        return;
      }
      socket.disableRenegotiation();
      finish(null, socket);
    });
    socket.once('error', (error) => finish(handshakeFailure(error, tcpConnected)));
  });
}

async function stableRecord(lock) {
  if (lock.path === undefined) return null;
  const current = await readSecureOwnership(lock.path);
  if (current.absent === true || !secureRecord(current)) {
    throw conflictingChannel('the broker ownership record is no longer usable');
  }
  if (!current.bytes.equals(lock.bytes)) {
    throw conflictingChannel('the broker ownership record changed during admission');
  }
  return current;
}

// One `budget` exchange owns one absolute budget. The protected-record comparisons,
// TLS establishment and the HTTP exchange all spend that same remaining time
// instead of each starting a fresh timer, so a slow handshake cannot buy a slow
// response extra time beyond the caller's deadline. A `caller` exchange creates
// none, so no product-internal duration exists to consume.
function exchangeDeadline(budgetMs) {
  const endsAt = performance.now() + Math.max(1, budgetMs);
  return () => endsAt - performance.now();
}

// A socket that this exchange already owns is bounded even while the caller is
// awaiting a protected-record read that cannot itself be cancelled: expiry or
// cancellation destroys the live transport, and the pending read's later result
// is refused by the next budget check instead of authorizing continuation. A
// caller-bounded exchange keeps the cancellation listener and installs no timer.
function guardOwnedSocket(socket, signal, remainingTime) {
  const abort = () => socket.destroy();
  const timer =
    remainingTime === null ? undefined : setTimeout(abort, Math.max(1, remainingTime()));
  if (signal !== undefined && signal !== null) {
    if (signal.aborted) abort();
    else signal.addEventListener('abort', abort, { once: true });
  }
  return () => {
    clearTimeout(timer);
    signal?.removeEventListener('abort', abort);
  };
}

function httpOverSocket({
  socket,
  port,
  token,
  method,
  path,
  body,
  headers,
  timeoutMs,
  maxBytes,
  signal,
}) {
  return new Promise((resolve, reject) => {
    let settled = false;
    let timer;
    const bytes = body === undefined ? undefined : Buffer.from(JSON.stringify(body), 'utf8');
    const merged = {
      ...headers,
      authorization: `Bearer ${token}`,
      accept: 'application/json',
    };
    if (bytes !== undefined) {
      merged['content-type'] = 'application/json';
      merged['content-length'] = String(bytes.length);
    }
    const agent = new http.Agent({ keepAlive: false });
    agent.createConnection = (_options, done) => {
      done(null, socket);
    };
    const finish = (error, value) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      signal?.removeEventListener('abort', cancel);
      agent.destroy();
      if (error !== null) {
        socket.destroy();
        reject(error);
        return;
      }
      resolve(value);
    };
    const cancel = () => finish(unavailableChannel('the local request was cancelled'));
    if (timeoutMs !== undefined) {
      timer = setTimeout(
        () => finish(unavailableChannel('the secure broker did not answer in time')),
        Math.max(1, timeoutMs),
      );
    }
    if (signal !== undefined && signal !== null) {
      if (signal.aborted) {
        cancel();
        return;
      }
      signal.addEventListener('abort', cancel, { once: true });
    }
    const request = http.request(
      {
        host: '127.0.0.1',
        port,
        path,
        method,
        agent,
        headers: merged,
      },
      (response) => {
        const chunks = [];
        let size = 0;
        response.on('data', (chunk) => {
          size += chunk.length;
          if (size > maxBytes) {
            finish(unavailableChannel('the broker response exceeded its bound'));
            return;
          }
          chunks.push(chunk);
        });
        response.once('error', () => finish(unavailableChannel('the broker connection failed')));
        response.once('end', () => {
          const text = Buffer.concat(chunks).toString('utf8');
          let parsed = null;
          if (text !== '') {
            try {
              parsed = JSON.parse(text);
            } catch {
              finish(unavailableChannel('the broker returned an unreadable response'));
              return;
            }
          }
          finish(null, { status: response.statusCode, body: parsed });
        });
      },
    );
    request.once('error', () => finish(unavailableChannel('the broker is not reachable')));
    request.end(bytes);
  });
}

// One authenticated exchange over a fresh channel. The stable protected record
// is compared before the Authorization header and again after a readiness
// response, so a later substitution never inherits an earlier success. In `budget`
// mode a single absolute budget covers every phase, and the actual socket is
// aborted when it expires: a phase that starts, or a response that settles, after
// the deadline never authorizes a later exchange or adoption. `caller` mode
// installs no product-internal duration at all, so only a settled response, a
// response-size breach, a transport error or end, or caller abort ends it.
export async function secureExchange({
  lock,
  token,
  method,
  path,
  body,
  headers = {},
  mode = 'budget',
  timeoutMs,
  maxBytes = LOCAL_LIFECYCLE_BYTES * 64,
  signal,
}) {
  // An invalid mode or a duration handed to a caller-bounded exchange is refused
  // before any protected read, so no caller can pass a number that behaves as a
  // ceiling.
  assertExchangeMode(mode, timeoutMs);
  if (lock === undefined || !secureRecord(lock)) {
    throw conflictingChannel('the broker ownership record is not a secure publication');
  }
  if (signal?.aborted === true) {
    throw unavailableChannel('the local request was cancelled');
  }
  const callerBounded = mode === 'caller';
  const budgetMs = timeoutMs === undefined ? LOCAL_REQUEST_TIMEOUT_MS : timeoutMs;
  const remainingTime = callerBounded ? null : exchangeDeadline(budgetMs);
  // Check remaining budget before starting any phase. A protected-record read
  // cannot be cancelled, so its result only authorizes the next phase while time
  // remains. A caller-bounded exchange refuses only on the caller's own decision.
  const expired = () => {
    if (signal?.aborted === true) {
      throw unavailableChannel('the local request was cancelled');
    }
    if (remainingTime !== null && remainingTime() <= 0) {
      throw unavailableChannel('the secure broker did not answer in time');
    }
  };
  expired();
  if (lock.path !== undefined) await stableRecord(lock);
  expired();
  const handshakeLimit =
    remainingTime === null
      ? undefined
      : Math.min(LOCAL_HANDSHAKE_TIMEOUT_MS, Math.max(1, remainingTime()));
  const socket = await openSecureSocket({
    port: lock.port,
    psk: lock.channel.psk,
    timeoutMs: handshakeLimit,
    signal,
  });
  // The socket is owned from here until the exchange settles: a deadline or
  // cancellation during either protected-read window destroys it, so no later
  // phase can reuse a transport the caller no longer permits.
  const releaseGuard = guardOwnedSocket(socket, signal, remainingTime);
  try {
    expired();
    await stableRecord(lock);
    // No Authorization byte leaves for a phase the remaining budget cannot cover.
    expired();
    const response = await httpOverSocket({
      socket,
      port: lock.port,
      token,
      method,
      path,
      body,
      headers,
      timeoutMs: remainingTime === null ? undefined : Math.max(1, remainingTime()),
      maxBytes,
      signal,
    });
    // A response that settled after the deadline, or a cancellation during
    // synchronous parsing, is refused before another read or any success return.
    expired();
    if (path === '/v1/ready' && lock.path !== undefined) {
      await stableRecord(lock);
      // Adoption is authority, not an observation: a readiness response that
      // settled at or after the absolute deadline is refused rather than reused.
      expired();
    }
    return response;
  } finally {
    releaseGuard();
    socket.destroy();
  }
}

// Per-request secure client: each new business, wait or lifecycle exchange
// performs its own handshake and stable-record comparison. A successful check on
// an earlier socket never authorizes a later one. The exchange-deadline mode is
// chosen here, once, so no ordinary exchange can become unbounded by accident.
export function createSecureLocalClient({
  port,
  lockFile,
  token,
  mode = 'budget',
  timeoutMs,
  maxResponseBytes = LOCAL_LIFECYCLE_BYTES * 64,
}) {
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new LocalRequestError('BROKER_UNAVAILABLE', 'the configured broker port is not usable');
  }
  if (typeof token !== 'string' || token === '') {
    throw new LocalRequestError('CREDENTIAL_UNAVAILABLE', 'a local credential is missing');
  }
  assertExchangeMode(mode, timeoutMs);
  const callerBounded = mode === 'caller';
  const budgetMs = timeoutMs === undefined ? LOCAL_REQUEST_TIMEOUT_MS : timeoutMs;
  return {
    async request(method, path, body, extraHeaders = {}, options = {}) {
      const signal = options?.signal;
      // One operation budget starts before the first protected read: a slow record
      // read is charged to the caller's original limit instead of handing the
      // exchange a fresh timer, and an already-cancelled call touches no file. A
      // caller-bounded client has no such budget and refuses only on cancellation.
      const startedAt = performance.now();
      const remainingTime = callerBounded ? null : operationBudget(budgetMs, startedAt);
      const expired = () => {
        if (signal?.aborted === true) {
          throw new LocalRequestError('BROKER_UNAVAILABLE', 'the local request was cancelled');
        }
        if (remainingTime !== null && remainingTime() <= 0) {
          throw new LocalRequestError('BROKER_UNAVAILABLE', 'the broker did not answer in time');
        }
      };
      expired();
      let lock;
      try {
        lock = await readSecureOwnership(lockFile);
      } catch (error) {
        throw new LocalRequestError(
          error?.code ?? 'BROKER_UNAVAILABLE',
          'the broker ownership record is not usable',
        );
      }
      // The pending read cannot be cancelled, so its result does not authorize a
      // later exchange once the caller has cancelled or the budget has expired.
      expired();
      if (lock.absent === true) {
        throw new LocalRequestError('BROKER_UNAVAILABLE', 'the broker is not running');
      }
      if (!secureRecord(lock)) {
        throw new LocalRequestError(
          'BROKER_INSTANCE_CONFLICT',
          lock.schemaVersion === 1
            ? 'the broker uses the legacy channel; stop it and restart with secure mode'
            : 'the broker ownership record is not a secure publication',
        );
      }
      return secureExchange({
        lock,
        token,
        method,
        path,
        body,
        headers: extraHeaders,
        mode,
        timeoutMs: remainingTime === null ? undefined : remainingTime(),
        maxBytes: maxResponseBytes,
        signal,
      });
    },
  };
}

// The product operator transport: the same protected TLS-PSK admission, fixed
// 10000 ms exchange budget and the design's 64 KiB response ceiling. Operator
// routes never inherit the general client's larger response allowance.
export function createOperatorLocalClient({ port, lockFile, token }) {
  return createSecureLocalClient({
    port,
    lockFile,
    token,
    timeoutMs: LOCAL_REQUEST_TIMEOUT_MS,
    maxResponseBytes: LOCAL_PRODUCT_RESPONSE_BYTES,
  });
}
