# Align agent-assisted Proceed installation

**Document type:** General writing, proposal and candidate requirement changes\
**Purpose:** Preserve the installation direction for review and later conversion to OpenSpec.\
**Audience:** Product and documentation reviewers.\
**Status:** Nonnormative draft against `83081a9ce89539c8815e0a26aea56fbe9d3c9554`. The pinned OpenSpec scaffold is incomplete. Strict OpenSpec validation has not run. The current specs still govern.

## Proposal

### Direction Check

**Subject and outcome:** A person installing Proceed with an agent can set up one chosen MCP client and confirm one harmless Telegram approval.\
**Problem and fit:** Scattered instructions and a stale skill can lead to needless setup or false readiness claims. A single README handoff clarifies who acts, what to preserve, and what counts as success.

### Why

The [README](../README.md) explains supported setup but makes the operator assemble the path from separate sections. The [Proceed skill](../skills/proceed/SKILL.md) still says automatic broker startup is unavailable. The instructions should agree. The README should guide installation before the skill is available, and the skill should guide the first use without becoming a second installation guide.

### What changes

**User story:** As a person setting up Proceed with an agent, I want one README handoff for my chosen client, so that I can keep working settings and confirm the Telegram approval path without running a real action.

1. **Start with the README and choose one client.** Find the client's documented configuration and existing Proceed setup. Confirm the actual Node.js runtime used for installation and the runtime the client will use to launch Proceed. Apply the README's Node.js 24 or newer requirement. Before installing, confirm that npm has the exact package version that matches the instructions. If the runtime or version cannot be confirmed, report the missing prerequisite. Do not silently substitute a tag or an older version.
2. **Set up only what is missing.** On an empty installation, use the documented secret-free npm install and supported Proceed setup to create state and the chosen client's owner, supply a credential through a supported private route, and pair a private chat. Empty state starts unpaired with no requests or decisions. The human uses BotFather only if a bot is missing, enters any required token through the supported private input path, and completes private Telegram pairing only if pairing is missing. An existing credential is not a reason to read it or ask for it again. Keep secrets out of chat, commands, client configuration, diagnostics and receipts.
3. **Connect only the chosen client.** Use its documented configuration and reuse its working Proceed entry, or add or update only the authorized Proceed entry. Preserve unrelated MCP entries and settings, usable state, owner records, keys, credentials, pairing, pending requests and recorded decisions. Do not enable a disabled integration without authorization. Do not reset existing state or set up another client to make the chosen client work. Keep skill installation separate from MCP setup. Reuse a suitable skill or install it at the documented location, then explicitly load and confirm the selected copy through the client's supported route.
4. **Explain startup and report only what is known.** Normal MCP startup can start the configured broker when state is safely unowned and the required credential source is available. It can reuse a matching healthy secure broker without reading the token again. Neither case needs a separate broker terminal. Keep the documented startup deadline and client limits visible. If setup or readiness cannot be established, give a safe diagnostic and a supported next step. An open port, local connection, listed tools or a written credential file does not prove pairing, Telegram receipt or decision delivery.
5. **Ask separately before sending a test question.** Setup authorization does not authorize the agent to send a Telegram request. With separate authorization, use `prepare_approval` to obtain private request authority and `request_approval` to send and wait on one clearly labeled no-op question. Use the tool names and definitions the client exposes. The paired human selects Approve while the original waiting call is active. Success requires matching `approved` on that call, successful `acknowledge_approval` of the matching `decision_id`, and a receipt with the request ID and outcome but no private capability. The test runs no command, modifies no file and performs no other action. The result grants no permission for subsequent work.
6. **Keep a lost wait distinct from success.** If the wait ends before the matching result returns, report that the same-call check did not pass. A lost wait is not cancellation. In a later authorized turn, use `get_approval` for the same request under the same transport principal if private request authority is still available. Retrieval is not same-call proof and does not resume the agent. Report blocked retrieval if the required authority is missing. Do not send or prepare a duplicate, even if creation is uncertain.

### Scope, prerequisites and delivery

- **Smallest useful change:** Update the README handoff and the skill together. One tells the installer what to do. The other must not contradict it when the agent loads it. Either edit alone leaves that path inconsistent. This is a guidance change, not a hidden foundation or a runtime change.
- **Separate work:** No changes to Windows or POSIX storage rules, owner or broker ownership policy, decision authority, native permissions, broker recovery or takeover. The bot-sharing edit and review in [PR #25](https://github.com/renl/proceed-mcp/pull/25) stay separate. Do not rely on that PR to land this guidance or resolve its review here.
- **Dependencies:** The guidance uses the landed npm, startup and waiting-call contracts linked below. Before an actual install, the installer needs the selected client's supported configuration, the verified runtime and an exact available package version. The operator supplies any missing private prerequisites. Only a separately authorized demonstration uses the paired chat and sends a question.
- **Evidence and exposure:** `@meshimize/proceed-mcp@0.1.0-preview.11` is published and is the version described by this checkout. It is not a permanent pin or a verified live result. The [recorded same-call success](status_log.md#current-summary) is one Windows/OpenCode V2 `0.1.0-preview.7` run with normal automatic startup and confirmed acknowledgement. Do not transfer that result to preview.11, other clients or broader platform claims. Review the aligned guidance against the landed contracts before landing. Preserve the existing post-deployment order for the operator demonstration and all independent proof and exposure obligations. Installation and local readiness are not a completed live test.

## Minimum candidate guidance deltas

These notes identify the requirements to modify and the checks to carry forward. They are not replacement requirements. Preserve unaffected text and scenarios when preparing the canonical delta.

### `Installable and explicitly loadable guidance`

Add the README-first entry for an operator or agent setting up one chosen client. Require the entry to distinguish package installation, client wiring and explicit skill loading. Before installation, require confirmation of the actual applicable Node runtime and the exact published package version that matches the guide. Use the existing client instructions. Do not add a new installer or skill discovery mechanism.

- **Check:** Given a chosen client with other MCP entries, following the handoff confirms the runtime and exact version before any install. It preserves the other entries and settings. It confirms the selected skill only through actual loading, not a listing alone.
- **Check:** If the runtime is unsupported or unknown, or the exact version is unavailable or unconfirmed, the handoff stops the install and names the prerequisite without substituting another release.

### `Supported first use from empty state`

Extend the README's first-use path to cover both empty and already working setups. Identify the operator-only BotFather, private credential input and private pairing steps as conditional. Require separate authorization for one no-op question and distinguish success on the original waiting call from recovery.

- **Check, empty state:** With access to the documented prerequisites, the path uses supported setup for state, owner, the selected credential route and operator-authorized private pairing. It requires no hand-edit of stored product data. With separate test authorization, the paired human sees one no-op question and selects Approve during the wait. The original call returns matching `approved`, acknowledgement succeeds and the human gets a capability-free receipt. No proposed action runs.
- **Check, working setup:** The path keeps the existing working MCP entry and product state. It asks for no duplicate setup, credential input or pairing. Without separate test authorization, it sends no question.
- **Check, lost wait:** The path reports no same-call success. It directs retrieval of the same request only in a later authorized turn with retained private authority under the same principal. It sends no replacement and claims no automatic resumption.

### `Actionable failures without unsupported promises`

Replace the stale startup restriction with conditional automatic startup and healthy secure reuse under the existing delivery contract. Keep the requirement's existing troubleshooting checks and remaining limits. Remove the stale startup warning from the README only when the corresponding skill guidance is corrected.

- **Check, configured setup:** The guidance describes starting from safely unowned state with the selected credential source, or reusing a matching healthy secure broker without rereading the token. It does not require a recurring manual broker terminal.
- **Check, incomplete setup or uncertain readiness:** The guidance distinguishes local broker readiness, pairing, Telegram availability, receipt and outcome delivery. It names the missing prerequisite or uncertainty without exposing secrets or asking the operator to bypass an ownership or permission check.

## Convert to OpenSpec when authorized

The permitted fallback is this document only. The sandbox and CLI approval is still pending. No active scaffold, generated metadata or strict validation result is supplied by this draft.

1. When approval clears and pinned OpenSpec CLI v1.15.0 is available, run `openspec new change align-agent-assisted-proceed-installation` in the assigned planning worktree. Use CLI-generated metadata and the artifact instructions for that change.
2. Transfer the proposal into `openspec/changes/align-agent-assisted-proceed-installation/proposal.md`. Recheck the current baseline. Convert only the three affected guidance requirements into complete `MODIFIED` requirements and scenarios in `openspec/changes/align-agent-assisted-proceed-installation/specs/proceed-agent-guidance/spec.md`. Preserve unaffected scenarios within each modified requirement. Reference the other capability specs without changing them.
3. Run `openspec validate align-agent-assisted-proceed-installation --strict` after conversion and record the actual result. Recheck the links and scope before plan review. Do not create tasks or tests as part of this conversion.

## Governing baseline

- [Proceed agent guidance](../openspec/specs/proceed-agent-guidance/spec.md): skill installation, supported first use, acceptance order and guidance boundaries.
- [Session continuation](../openspec/specs/opencode-session-continuation/spec.md): startup, verified readiness, request authority, original-call delivery and lost-call retrieval.
- [npm distribution](../openspec/specs/npm-distribution/spec.md): exact publication check, secret-free installation and verification limits.
- [README](../README.md) and [Proceed skill](../skills/proceed/SKILL.md): the existing installation and use instructions to align.
