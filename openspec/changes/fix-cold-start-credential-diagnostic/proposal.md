## Why

On an ordinary cold start, the broker can detect a missing or malformed Telegram token file while the caller reports only a readiness timeout. The timeout tells the operator to inspect status, not how to repair the selected credential. The baseline already requires an actionable credential failure. This change makes that failure visible at the entry points that need it.

## Direction Check

**Subject and outcome:** A Proceed operator can identify and repair the selected token-file prerequisite on the first failed operation.
**Problem and fit:** A known credential failure looks like a slow broker. Report the existing repair guidance to the operator without exposing credentials or granting authority.

## What Changes

- On a safe cold start, return the existing credential-repair diagnostic on the first broker-dependent MCP call and on `proceed-mcp pair` when the selected file is missing, empty or malformed. Only a valid report from the child for that attempt, accepted before the original deadline, can supply this diagnostic. Authenticated matching reuse or a fail-closed identity, configuration, conflict or cancellation result takes precedence. Without a valid report accepted in time, discovery and genuine readiness timeouts stay unchanged.
- Keep the current credential selection, provisioning, foreground serving, authenticated readiness and ownership rules. Do not redefine storage failures, add a Telegram validation step, or change the first-use instructions, README or skill.

## Capabilities

### Modified Capabilities

- `opencode-session-continuation`: Add separate caller scenarios and clarify result precedence in [Automatic broker availability for normal MCP use](../../specs/opencode-session-continuation/spec.md#requirement-automatic-broker-availability-for-normal-mcp-use). The existing [credential failure](../../specs/opencode-session-continuation/spec.md#requirement-credential-provisioning-and-loading-fail-closed) and [source selection and broker-only loading](../../specs/opencode-session-continuation/spec.md#requirement-automatic-startup-preserves-credential-and-readiness-boundaries) rules still govern. See the [delta spec](specs/opencode-session-continuation/spec.md).

## Impact

**First useful action:** On initialized, safely stopped state, the configured owner can see the repair guidance on `proceed_prepare_approval`. The operator can see the same repair direction on `proceed-mcp pair`, including before initial pairing. Provision a missing file or select a correctly provisioned safe file. The failed operation never requests approval or issues a pairing code.

**Independent landing:** This is a complete correction against the current baseline. It uses the existing credential-failure result and the two existing entry points. It needs no other change, external service change, or unexposed foundation. It can land on its own if the diagnostic works on both entry points and the existing controls below remain intact. Landing does not authorize deployment or public exposure.

**Acceptance evidence for later authorized implementation:** Use focused portable Node unit tests with synthetic inputs and controlled readiness and failure outcomes. Assert the returned results at both entry points, not only the file loader or the diagnostic mapping. For both file cases below, assert no token, local path or raw child output in the diagnostics. Assert no Telegram request, pairing code, approval request or decision. This is planned evidence, not runtime proof.

| Case | Observable result |
| --- | --- |
| First broker-dependent MCP call, with a valid report accepted before the original deadline and no result that takes precedence | MCP initialization and tool listing remain available. `proceed_prepare_approval` returns `BROKER_UNAVAILABLE` with the existing credential-repair guidance, not readiness-timeout guidance. |
| `proceed-mcp pair`, with a valid report accepted before the original deadline and no result that takes precedence | The command reports `TELEGRAM_CREDENTIAL_UNAVAILABLE` with the existing credential-repair guidance, not readiness-timeout guidance. It issues no pairing code. |
| Explicit file missing, empty or malformed, with an otherwise usable launch-environment token | Each entry point returns its result above. Neither falls back to the environment or default file. |
| Default file missing, empty or malformed, with no explicit file and an absent or exactly empty environment value | Each entry point returns its result above. Neither tries another source. |
| Environment-only selection, with no explicit file | A usable supplied environment token still needs no file inspection. An invalid selected environment token still fails without falling back to a file. |
| Silent child or late, invalid or unrelated report | Existing discovery continues within the original deadline. If readiness never arrives and no more specific failure applies, the existing readiness timeout and its guidance remain unchanged. |
| A valid report competes with authenticated matching reuse or a fail-closed result | Current discovery and authenticated readiness checks decide reuse. A matching healthy broker wins if verified while the attempt is active. Identity, configuration, conflict or cancellation failures keep their existing results. Unverified identity, missing authorization and uncertain ownership still fail closed. Reuse needs no Telegram credential access and starts no second broker or poller. No bypass, takeover or mutation of existing owner state, keys, pairing or durable work. |
| File access boundary | Only broker startup reads persisted token contents. OS access, file type, path identity and storage-separation failures keep their current classifications and safeguards. |

**Baseline evidence:** In the assigned base `2a29ff437829ff39bce041e5fa84371d135b4046`, the [credential loader](../../../src/state/credential-file.js#L567) classifies missing and malformed files. [Broker startup](../../../src/cli/main.js#L436) loads the file before starting the runtime. The [detached launch and readiness wait](../../../src/broker/availability.js#L136) do not surface that classification. [`pair`](../../../src/cli/main.js#L637) and [the MCP adapter](../../../src/cli/main.js#L689) use that shared wait. The [fixed diagnostic mapping](../../../src/broker/startup-failure.js#L17) and [MCP registration error handling](../../../src/mcp/registration.js#L261) already support safe repair guidance.

Historical decisions: [bounded startup and errors](../archive/2026-11-07-add-automatic-broker-startup/design.md#5-bounded-timing-and-failure-results), [environment precedence](../archive/2026-11-10-support-startup-token-environment/design.md#1-select-the-source-only-when-a-cold-launch-is-admitted), [file storage and classifications](../archive/2026-11-12-simplify-telegram-credential-storage/design.md), and [authenticated readiness](../archive/2026-11-13-fix-authenticated-readiness-deadline/design.md#preserve-authentication-and-ownership-checks).
