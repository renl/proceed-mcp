# Recover unreachable broker ownership

**Status: Draft. Not ready for implementation or exposure.** No deployment or binary is qualified. Leave the current PC's unreachable ownership record and state untouched. Use the existing supported clean stop only if that same broker becomes authentically reachable and shutdown completion can be confirmed. A timeout, absent PID, or apparent exit does not permit a takeover.

## Why

An abrupt broker exit or an ordinary Windows host restart can leave a record that blocks the next configured OpenCode tool call. The operator should be able to use that tool normally. Loss of local readiness does not show that the previous broker has stopped writing to the journal or polling Telegram.

## Direction Check

- **Subject:** The operator's existing Proceed state, paired chat, and durable approval work in a qualified npm launch cohort.
- **Desired outcome:** Resume normal configured tool use on the same enrolled state after an abrupt broker exit or an ordinary host restart, without re-pairing.
- **Threat/problem:** A retained record blocks restart, but replacing it can admit two writers or pollers. The draft requires verified legacy launch retirement at cutover and verified lifetime exclusion and prior participation at recovery.

## What Changes

**User story:** As a configured OpenCode user on a qualified Windows deployment, I want the next normal broker-dependent tool call to work after the broker exits or Windows restarts, so that I can use my existing approvals without repairing the installation.

- After verified enrollment, the next normal broker-dependent call starts or adopts exactly one authenticated broker on the same state. Startup keeps the original 150-second budget and refuses if ownership or readiness cannot be verified.
- Recovery requires OS-held lifetime exclusion for the exact state and proof that the prior owner participated in that same exclusion. Replace the verified record atomically under exclusion. Keep authenticated matching reuse and fail-closed results ahead of credential reports. Keep credential selection, authentication, pairing, journal validation and replay, expiry, and cursor rules.
- The [selected design](design.md#candidate-windows-boundary) uses a first-party, in-process Node-API 8 addon with Windows `CreateFileW` no-share handle semantics. The candidate boundary is native Windows 11 x64, Node.js 24 x64 (first exact runtime `24.22.2`), and nonredirected local NTFS on that host. This boundary applies to recovery, not ordinary Windows storage admission. No other command gains recovery behavior.
- [Ship the Windows x64 addon prebuilt](design.md#package-and-load-boundary) in the same `@meshimize/proceed-mcp` npm tarball, with no user compiler or install scripts. Packaging does not enforce deployment isolation. The binary and package are not qualified.

### Boundary and Landing

The smallest useful outcome is the first normal broker-dependent call after either interruption. `proceed_get_approval` returns the same precommitted terminal result with the original principal and capability, without contacting Telegram for that result. After an abrupt exit, this works with the OpenCode adapter still connected. After an ordinary Windows restart, the operator reopens configured OpenCode. Neither path requires re-pairing. A removed record, open listener, or successful process launch is not enough.

A manual recovery command would still need the same OS-held exclusion and participation proof. Asking the operator to invoke it adds a step without resolving the ownership risk, and it fails the ordinary-restart outcome. Use the lifetime exclusion in normal MCP startup instead. Exclusion, safe enrollment, and the guarded ownership transition are inseparable from this outcome. This change can land against the current baseline only as that complete increment once its safety conditions hold. No manual fallback, separate foundation landing, or active-change dependency is proposed.

**Owner decision:** Accept recovery through ordinary npm for controlled cohorts that can prove a clean-stop cutover, or defer recovery under ordinary npm. A controlled cohort has an accountable deployment owner and a closed launch inventory for the exact state and bot. The deployment owner must quiesce legacy starts and account for all legacy launchers, adapters and detached children. The owner must then verify authenticated shutdown and complete drain of the exact prior broker, and verify retirement of all legacy launch routes before enrollment. The deployment must keep nonparticipating starts out while the broker runs or is stopped, including through reinstall and rollback. A package replacement or the absence of a process or ownership record is not proof of exclusion.

The first normal configured MCP startup after that cutover enrolls the same state before journal access or polling. Enrollment does not convert a retained legacy record. It preserves existing configuration, keys, credential selection, pairing, journal and cursor. Only the exact qualified participating package may later restart, recover, or reinstall against enrolled state. Clean stop does not end enrollment. Rollback uses the same admitted artifact or leaves the state stopped, isolated and intact. There is no same-state legacy downgrade or handback.

Fresh setup is not a fallback that this change performs. For the current unreachable case, it is a separate owner choice only with a separate bot and separate state, and only if the owner accepts that the new setup does not preserve the existing pairing or journal continuity. Do not start a second poller for the original bot while its old poller is uncertain.

### Exclusions

- No recovery for the current incident or from a legacy, incompatible, or unknown owner. No repair command, reset, file deletion, forced stop, process sweeper, or background retry.
- No ownership inference from unreachability, missing or present PID, adapter count, timeout, record age, port result, or operator assertion.
- No other-host, shared-state, or bot-wide exclusion guarantee. Do not broaden the scope to another platform or change Windows permission policy.
- No journal rewrite or migration for recovery, credential change, pairing change, new authority, lost-call reattachment, or automatic agent resumption. Keep normal journal validation, replay, expiry, and cursor behavior.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `opencode-session-continuation`: [automatic recovery for guarded same-host startup](specs/opencode-session-continuation/spec.md). Ordinary setup, authenticated reuse, Windows ordinary-access admission, and concurrent-adapter independence remain in force.

## Impact

### Source Evidence

Baseline reference: `30843c396c3db866c63e8c9ee5bc4e610738b91a`. These are source findings, not observations of the installed build, actual process state, or the proposed Windows mechanism.

| Source | Current behavior |
|---|---|
| [README](../../../README.md#state-and-privacy) and [first-time setup](../../../README.md#first-time-setup) | Use clean stop and do not delete the lock or journal to get past a failure. Initialization and pairing are setup, not repair. |
| [`src/state/ownership.js`](../../../src/state/ownership.js), `acquireStateOwnership` and `readSecureOwnership` | Exclusive file creation refuses an existing record. It closes the creation handle after publication. Its own release checks the record's bytes and identity. This is not proof of a shared kernel lifetime exclusion. |
| [`src/broker/availability.js`](../../../src/broker/availability.js), `awaitSecureAvailability` | Automatic launch needs an absent record and a refused port. Reuse needs authenticated matching readiness. A port probe does not establish ownership. |
| [`src/broker/portable-runtime.js`](../../../src/broker/portable-runtime.js), `startPortableRuntime` and `stop` | Ownership precedes journal open and replay. Polling starts after readiness. The stop path fences and drains workers and accepted work before attempting release. A conditional cleanup log is not a supported recovery procedure. |
| [`src/cli/main.js`](../../../src/cli/main.js), `runStop` and `dispatch` | `stop` uses authenticated instance matching and checks for completion. The no-broker result needs an absent record and a refused port. There is no recovery command. |
| [Baseline lifecycle spec](../../specs/opencode-session-continuation/spec.md#requirement-automatic-broker-availability-for-normal-mcp-use), [initial recovery boundary](../archive/2026-11-05-add-telegram-approval-opencode-v2/design.md#4-durable-data-and-single-winner-transactions), and [concurrent adapter design](../archive/2026-11-15-support-concurrent-owner-adapters/design.md#5-preserve-request-and-broker-independence) | Automatic startup cannot recover uncertain ownership. The original design did not authorize removal. Independent adapter registrations do not grant broker ownership or alter durable request recovery. |

### Existing Unit Evidence

These are assertions in the pinned source, not results from a new run. Use the existing disposable fixtures as evidence sources, not as proof of Windows recovery.

| Unit test and fixture | What the current assertions cover |
|---|---|
| [`windows-storage-node-unit.test.mjs`](../../../tests/windows-storage-node-unit.test.mjs#L468), `unit` / `existing`, cases `WIN-RUNTIME: shared initial/final admission and recovery ordering are not init-only`, `WIN-OWNERSHIP: acquire, secure read and exact-instance release without protection admission`, and [`WIN-PRESERVE: ownership release never deletes a same-byte replacement or uncertain entry`](../../../tests/windows-storage-node-unit.test.mjs#L667) | Injected storage and workers check replay, expiry and readiness before polling, refusal of a second acquisition under the current record gate, and preservation of replaced or uncertain records. They do not exercise a Windows handle or cross-process race. |
| [`authenticated-readiness-deadline.test.mjs`](../../../tests/authenticated-readiness-deadline.test.mjs#L187), injected clock, discovery and readiness exchange, cases `initial ownership work is subtracted, never replaced by a fresh exchange budget`, `HTTP settlement at the original deadline cannot authorize final identity read or adoption`, and `authenticated but mismatched lifecycle identity cannot be adopted` | Current authenticated reuse keeps the original budget and refuses late or mismatched adoption. It does not exercise an ownership transition. |
| [`harness-revocation-unit.test.mjs`](../../../tests/harness-revocation-unit.test.mjs#L13), `memory replay control retains the existing enrollment and pending request` and [`decision queued before revoke retains its one outcome through revocation and memory replay`](../../../tests/harness-revocation-unit.test.mjs#L87), using [`memoryHarness`](../../../tests/support/harness-memory-unit.mjs#L19) | The fixture seeds private pairing and retained authority in memory without Telegram. The assertions check pending work and enrollment replay, and the same terminal decision ID and outcome on a matching core create replay. They do not check the exact paired user/chat after a Windows restart or prove public read-only MCP retrieval. |
| [`harness-context-unit.test.mjs`](../../../tests/harness-context-unit.test.mjs#L204), `core ${resolution} takes closed precedence in read, replay and acknowledgement`, using the same `memoryHarness` | The authorized core read returns a closed result, and a read after memory replay still reports the closed channel. This does not assert equality of the full terminal result after replay or exercise the public MCP client. |

### Prospective Acceptance Evidence

Use disposable state and synthetic authority only. For positive cases, precommit a terminal decision and a not-yet-due pending request. Record the paired user and chat identity, valid journal history, and terminal result before interruption. The terminal read must work without real Telegram or a request, acknowledgement, decision, or receipt write. Normal startup can still apply ordinary expiry and poller rules.

| GIVEN | Action through normal use | Required assertion |
|---|---|---|
| A controlled cohort has a closed launch inventory, verified legacy retirement with a sustained rollback fence, and authenticated completion of the exact prior broker's shutdown and drain | Install the exact participating package through ordinary npm and start it through configured OpenCode | The same state enrolls before journal access or polling. The original terminal result and existing pairing, keys, credential selection, history, pending work and cursor are preserved under normal validation, replay and expiry. |
| A qualified, enrolled broker exits abruptly without clean stop and leaves its participating record | Invoke `proceed_get_approval` from the still-connected configured OpenCode adapter with the original principal and capability | Exactly one authenticated broker serves the same state. The call returns the same terminal representation. Pairing, credentials, committed history, and the pending request remain intact. No repair action or re-pairing is needed. |
| The same preconditions on a separate run, with the broker running before an ordinary Windows restart | Restart Windows normally. Reopen configured OpenCode and invoke the same tool | The same result follows without repair. Test the restart path independently of abrupt broker exit, whether Windows left valid participating ownership or cleanly stopped the broker. |
| Eligible retained ownership and several configured clients | Race normal calls and ordinary broker startup against the same state | At most one broker opens the journal and at most one update poller runs. Successful calls use the same authenticated winner. A matching active broker is reused. |
| Shutdown completion or launch retirement cannot be verified, including an outstanding detached child or an enabled legacy rollback route | Attempt in-place enrollment | Do not enroll or bypass existing startup rules. Leave uncertain ownership and state intact. |
| A legacy or unknown record, uncertain state identity or participation, or a live holder whose readiness cannot be verified | Invoke the normal tool | Refuse within the startup deadline without a takeover, new poller, or durable-state changes. Missing PID, refused port, timeout, record age, and adapter count do not change the result. |

### Readiness

1. **Pickup blocker: cohort and enrollment feasibility.** If the owner accepts the scope, the deployment owner must identify one exact old-to-new cohort and supply evidence of completed shutdown, closed launch retirement and continued exclusion through rollback. Architecture must establish how guarded startup verifies state-bound cutover evidence without treating a stop message, operator assertion or absent record as enrollment authority. Neither prerequisite is verified.
2. **Pickup blocker: native transition verification.** Architecture owns the [unverified feasibility gaps](design.md#readiness-and-scoped-review): bound exact-record replacement under lifetime exclusion, persistence across host restart, and admission revocation for a delayed child. Selecting the native mechanism does not verify these or change ordinary storage admission or private setup. The unit-only restriction stays in force.
3. **Pickup authority is separate.** Exact product sign-off and implementation authorization against an agreed committed plan are not recorded here. After the blockers clear, the existing Proceed MCP Implementation lane owns implementation if separately authorized. This draft accepts no risk exception.
4. **Distribution and exposure remain unverified.** The exact Windows package must qualify under the [npm distribution contract](../../specs/npm-distribution/spec.md#scenario-install-without-credential-side-effects), without a custom installer, user compiler, or install scripts. Independent review and authorized exact-package evidence must cover the normal OpenCode path, Windows lifetime exclusion and persistence, and the cohort's launch controls. Linux-runnable JavaScript/TypeScript units cannot establish those platform results. Record candidate-specific landing and exposure decisions separately.
