## Context

This is a guidance correction only. The [proposal](proposal.md) and [guidance delta](specs/proceed-agent-guidance/spec.md) define its scope and acceptance.

## Decisions

- Keep `README.md` as the operator entry point for supported setup, skill installation and loading, and manual checks. Keep `skills/proceed/SKILL.md` as the agent entry point for the same harmless first use and for safe outcome handling. Use the existing setup, skill, and MCP tools. No runtime, client configuration, or platform qualification changes are needed.
- The configured MCP adapter starts the broker when the state is safely unowned or reuses a matching healthy secure broker. Keep the existing authenticated local boundary. Setup and local readiness do not prove Telegram delivery or a received decision. Authority: `openspec/specs/opencode-session-continuation/spec.md`.
- Retain the prepared handle, request ID, and capability privately before waiting. After a lost wait, retrieve the same request under the same transport principal. Acknowledge the matching decision and report the request ID and outcome without the capability. Retrieval does not resume the original call. Respond supplies instructions only and grants no permission. Authority: `openspec/specs/opencode-session-continuation/spec.md` and `openspec/specs/telegram-approval/spec.md`.

## Evidence boundary

Installed persisted first-use proof starts with empty setup as defined in `openspec/specs/npm-distribution/spec.md`. After setup and a supported clean stop, a fresh harness starts without a Telegram token in its actual launch environment or configuration. It uses the same provisioned default file or explicit file path. The paired human selects Approve for one separately authorized harmless test. The original active call must return the matching `approved` result, followed by confirmed acknowledgement and a receipt without the capability. A warm connection can show reuse, not cold startup. Late retrieval can show recovery, not original-call receipt.

Independent review can establish guide consistency, not runtime proof. Under the current unit-only hold, unrun non-unit checks remain deferred and unverified. The existing candidate-specific landing and exposure rules still apply. PR #25's separate README wording and runtime diagnostics are outside this change and are not dependencies.
