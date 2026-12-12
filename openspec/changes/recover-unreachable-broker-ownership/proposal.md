# Recover unreachable broker ownership

## Why

An abrupt broker exit or an ordinary Windows host restart can leave a record that blocks the next configured OpenCode tool call. The operator should be able to use that tool normally. Loss of local readiness does not show that the previous broker has stopped writing to the journal or polling Telegram.

## Direction Check

- **Subject:** The OpenCode operator and the pairing and approval history in state created and enrolled by the new Proceed release on Windows.
- **Desired outcome:** Resume normal tool use on the same state after an abrupt broker exit or Windows restart, without repair or re-pairing.
- **Threat/problem:** A retained record blocks restart, but replacing it blindly can admit two writers or pollers. Recovery requires proof that both owners use the same lifetime lock.

## What Changes

**User story:** As a configured OpenCode user on Windows, I want the next normal broker-dependent tool call to work after an abrupt broker exit or Windows restart, so that I can use my existing approvals without repair.

- On [supported Windows storage and runtime](design.md#candidate-windows-boundary), use ordinary first-time setup with the new release to create fresh state, pair privately, and complete the first authorized approval from configured OpenCode. The release verifies enrollment before the broker opens the journal or starts polling.
- The next normal broker-dependent call starts or reuses one authenticated broker on that same state within the original 150-second budget. Replace only a verified record from a prior broker that used the same OS-held lifetime lock for that state. Refuse active or uncertain ownership when matching readiness cannot be verified.
- Keep authenticated matching reuse and fail-closed results ahead of credential reports. Preserve credential selection, authentication, pairing, journal validation and replay, expiry, and cursor rules.

### Boundary and Landing

The first useful recovery is `proceed_get_approval` returning the same precommitted terminal result to the original principal and capability, with no Telegram exchange for that read. Prove this separately after abrupt broker exit and after restarting Windows with the broker running beforehand. A clean broker stop alone, an open listener, or a successful process launch does not prove recovery.

Fresh enrollment, lifetime exclusion, and guarded replacement land together against the current baseline. No separate foundation, deployment work, or other active change is required. Landing and exposure are separate decisions.

### Exclusions

- No legacy or adopted state until a separate, verified clean-cutover design exists. No same-state downgrade. The current live incident is outside this change. Leave its record and state untouched.
- No recovery from an incompatible or unknown owner. No repair command, reset, file deletion, forced stop, process sweeper, or background retry.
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
| The new release has no product state on supported Windows | Use supported initialization and private pairing, then use the normal configured OpenCode approval flow | The release creates fresh state and verifies its enrollment before the broker opens the journal or starts polling. The operator completes the first authorized approval. |
| A qualified, enrolled broker exits abruptly without clean stop and leaves its participating record | Invoke `proceed_get_approval` from the still-connected configured OpenCode adapter with the original principal and capability | Exactly one authenticated broker serves the same state. The call returns the same terminal representation. Pairing, credentials, committed history, and the pending request remain intact. No repair action or re-pairing is needed. |
| The same preconditions on a separate run, with the broker running before an ordinary Windows restart | Restart Windows normally. Reopen configured OpenCode and invoke the same tool | The same result follows without repair. Test the restart path independently of abrupt broker exit, whether Windows left valid participating ownership or cleanly stopped the broker. |
| Eligible retained ownership and several configured clients | Race normal calls and ordinary broker startup against the same state | At most one broker opens the journal and at most one update poller runs. Successful calls use the same authenticated winner. A matching active broker is reused. |
| Existing state was created by an earlier release, or fresh creation and enrollment by this release cannot be verified | Invoke the normal tool, including when no ownership record remains | Do not enroll the state or enable recovery. Leave baseline behavior for ordinary non-enrolled use unchanged. |
| A legacy or unknown record, uncertain state identity or participation, or a live holder whose readiness cannot be verified | Invoke the normal tool | Refuse within the startup deadline without a takeover, new poller, or durable-state changes. Missing PID, refused port, timeout, record age, and adapter count do not change the result. |

### Readiness

Architecture owns the [feasibility review](design.md#readiness-and-scoped-review) of fresh-state enrollment, exact-record replacement under continuous exclusion, and persistence across Windows restart. Windows recovery and package behavior are unverified.

The unit-only restriction, independent review, and [npm distribution contract](../../specs/npm-distribution/spec.md#scenario-install-without-credential-side-effects) still apply. This scope correction does not authorize implementation or exposure.
