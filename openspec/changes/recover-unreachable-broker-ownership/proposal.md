# Recover unreachable broker ownership

## Why

Make broker start an explicit operator action. Clients connect to the configured broker instead of trying to launch it. This change covers normal exit and restart from safely stopped state. It does not resolve the observed Windows startup refusal after abrupt loss.

## Direction Check

- **Subject:** The operator and existing pairing and approval history on configured Windows and Linux installations.
- **Desired outcome:** Start one foreground broker with `proceed-mcp start` and complete a fresh approval after a normal stop without re-pairing. Restart after reboot uses the same path only if the broker is safely stopped and existing admission checks permit startup.
- **Threat/problem:** Implicit launch hides broker startup failures. Explicit startup gives the operator control without letting clients bypass uncertain ownership.

## What Changes

**User story:** As a Proceed operator, I want to start the broker with one command, so that my configured clients can continue using the same journal and private pairing.

- For first use, initialize state, configure a transport principal, and select a supported credential source. Run the exact flag-free `proceed-mcp start` command. Run `proceed-mcp pair` against that same ready broker, then complete the first separately authorized approval.
- After normal exit, including a reboot that leaves the broker safely stopped, run `proceed-mcp start` again. Use the same configured state, credentials and pairing. Normal clients authenticate the ready broker and do not launch it. `pair` does not launch it either.
- Preserve one broker and one Telegram update poller per configured state, ordinary source selection, and fail-closed enrolled, unknown and legacy ownership boundaries. Keep the journal, request authority, and explicit authorized retrieval unchanged.

### Boundary and Landing

The useful outcome is a new approval on the original waiting call after the operator restarts the safely stopped broker. The same journal and private pairing remain in use. A saved-decision lookup, a process launch or a ready listener is not proof. Only a check on a restarted host can establish the reboot outcome for that host.

The foreground start and client reuse behavior must land together with their contract and setup guidance. Neither half delivers the workflow alone. This change relies on the existing secure broker, pairing and waiting-call contract. It does not depend on another active change. Landing and exposure are separate decisions.

### Exclusions

- No stale-record takeover or claim that explicit start fixes abrupt-loss native refusal. The existing incident remains untouched. No legacy state adoption into enrollment, same-state downgrade, manual file repair, forced stop, or background retry.
- No automatic service, new UI, custom harness, or other-host, shared-state or bot-wide exclusion. No change to platform storage or permission policy.
- No state or authority migration, credential or pairing change, resend or replay as a new approval, lost-call reattachment, or automatic agent resumption.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `opencode-session-continuation`: [operator-started foreground broker and authenticated client reuse](specs/opencode-session-continuation/spec.md).
- `npm-distribution`: [installed first use and package replacement](specs/npm-distribution/spec.md) follow the foreground start and client reuse sequence.
- `proceed-agent-guidance`: [first-use instructions and evidence limits](specs/proceed-agent-guidance/spec.md) follow the same lifecycle.

## Impact

The [landed lifecycle](../../../specs/opencode-session-continuation/spec.md#requirement-automatic-broker-availability-for-normal-mcp-use) promises client launch. Architecture must reconcile the [design](design.md) with the new start, readiness, pairing and clean exit sequence before code follows it.

The prior abrupt-loss run did not reach journal access or authenticated readiness. Diagnostics did not establish the cause of the Windows startup refusal. That defect is separate and unresolved. The corrected runtime and physical reboot outcomes remain unverified.

The unit-only restriction, independent review and [npm distribution contract](../../../specs/npm-distribution/spec.md#scenario-install-without-credential-side-effects) still apply. This correction does not authorize runtime checks, merge or exposure.
