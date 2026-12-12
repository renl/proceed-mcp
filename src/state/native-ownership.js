// Fixed-path loader for the admitted native lifetime-lock addon.
//
// The artifact is one Windows x64 prebuilt at
// prebuilds/win32-x64/proceed-ownership.node relative to the installed package.
// There is no path search, user-selected binary, download or compiler fallback.
// This module never imports the native binary at module load, so other platforms
// keep ordinary non-enrolled behavior without a Windows-only import.
//
// One artifact provides these operations: the lifetime lock open/close pair, the
// bound ownership-record observation and replacement, and the exact-child launch
// that creates and transfers one shared effect-claim cell. A binary that lacks any
// export is refused, so enrolled startup and recovery never fall back to a
// pathname rename, an unobserved replacement, an unbound spawn or an unguarded
// start.
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { blockedPrerequisite } from '../errors.js';

export const NATIVE_OWNERSHIP_INSTALL_PATH = 'prebuilds/win32-x64/proceed-ownership.node';

const REQUIRED_EXPORTS = Object.freeze([
  ['open', 'openLifetimeLock'],
  ['close', 'closeLifetimeLock'],
  ['replace', 'replaceOwnershipRecord'],
  ['observe', 'observeOwnershipRecord'],
  ['launch', 'launchOwnershipChild'],
]);

export function nativeOwnershipPath() {
  return fileURLToPath(new URL(`../../${NATIVE_OWNERSHIP_INSTALL_PATH}`, import.meta.url));
}

function unavailable(message, cause) {
  const error = blockedPrerequisite(message, 'LIFETIME_LOCK_UNAVAILABLE');
  if (cause !== undefined) error.cause = cause;
  return error;
}

// Returns the injectable adapter shape expected by `openLifetimeLock` and by
// `replaceExactOwnershipRecord`. The optional require and platform values are
// injection points for unit evidence only; callers at guarded broker startup use
// the defaults.
export function loadNativeOwnershipAdapter({
  platform = process.platform,
  arch = process.arch,
  requireModule = createRequire(import.meta.url),
} = {}) {
  if (platform !== 'win32' || arch !== 'x64') {
    throw unavailable(
      'the native lifetime lock is available only on supported Windows x64; ordinary non-enrolled startup is unchanged (LIFETIME_LOCK_UNAVAILABLE)',
    );
  }
  const binaryPath = nativeOwnershipPath();
  let addon;
  try {
    addon = requireModule(binaryPath);
  } catch (cause) {
    throw unavailable(
      `the admitted native lifetime lock could not be loaded from ${binaryPath}; enrolled startup is refused (LIFETIME_LOCK_UNAVAILABLE)`,
      cause,
    );
  }
  if (addon === null || typeof addon !== 'object') {
    throw unavailable(
      `the admitted native lifetime lock at ${binaryPath} does not export the required operations; enrolled startup is refused (LIFETIME_LOCK_UNAVAILABLE)`,
    );
  }
  for (const [, exportName] of REQUIRED_EXPORTS) {
    if (typeof addon[exportName] !== 'function') {
      throw unavailable(
        `the admitted native lifetime lock at ${binaryPath} does not export ${exportName}; enrolled startup and recovery are refused without a pathname or unbound-spawn fallback (LIFETIME_LOCK_UNAVAILABLE)`,
      );
    }
  }
  return Object.freeze({
    open: addon.openLifetimeLock,
    close: addon.closeLifetimeLock,
    replace: addon.replaceOwnershipRecord,
    observe: addon.observeOwnershipRecord,
    launch: addon.launchOwnershipChild,
    // Exact-child consumption of the transferred shared cell. It is optional at
    // load time so the lifetime-lock and replacement paths keep their existing
    // contract; the recovery child requires it and refuses when it is absent.
    openChild:
      typeof addon.openOwnershipClaimChild === 'function' ? addon.openOwnershipClaimChild : null,
    binaryPath,
  });
}
