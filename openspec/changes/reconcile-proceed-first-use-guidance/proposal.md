# Reconcile Proceed first-use guidance

Status: Draft. Read next: [product acceptance](specs/proceed-agent-guidance/spec.md).

## Why

The README describes automatic startup, but the installable skill still says it is unavailable. The README introduces recovery authority in the timeout instructions, but the caller needs to keep it before waiting. Both guides should teach the same path and distinguish connection from a completed approval.

## Direction Check

Subject: the operator setting up Proceed and the agent using it. Desired outcome: complete one safe first approval and know what it proves.
Problem: conflicting startup and recovery instructions can leave setup unfinished or lead to a duplicate question. Align the guidance without changing who can decide or what approval permits.

## What Changes

- Align the README and installable skill with supported setup, automatic startup and secure reuse. Distinguish installation, skill loading, provisioning, pairing and local readiness from a confirmed first approval.
- Teach one separately authorized, harmless Telegram Approve. Retain the prepared request authority privately before waiting. Confirm the matching result, acknowledge the matching decision and report the request ID and outcome without the capability.
- If the wait is lost, recover the same request in a later authorized turn. Do not create a duplicate or claim the original call resumed. Keep the separate manual Reject and exact Respond checks in the README, not in the first-use demonstration.

### User Story

As an operator setting up Proceed, I want the README and skill to guide the same harmless first approval, so that I can tell whether approval works without authorizing consequential work.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `proceed-agent-guidance`: align the documented first-use, decision and recovery paths with the landed contracts.

## Boundary and Dependencies

This change delivers usable guidance, not an unexposed foundation. Updating only one guide leaves conflicting instructions at the point of use. Updating both can land independently against the existing runtime, subject to applicable review and evidence rules. It does not depend on PR #25's separate one-bot README wording. Both edits can land in either order if each preserves the other's wording and scope.

The change replaces only the overlapping first-approval guidance from the unaccepted `docs/align-agent-assisted-proceed-installation-draft.md` at `42959c8cace6f1c900be2f16c1e69a5855aaef2c`. It is not a second installation project.

### Evidence at the Plan Base

Repository-relative references below are against `83081a9ce89539c8815e0a26aea56fbe9d3c9554` unless noted:

- `README.md:98-106` describes pairing and normal broker startup or reuse. `README.md:215` calls out the stale claim in `skills/proceed/SKILL.md:111-114`. `README.md:225-229` explains retention in the timeout paragraph, while `skills/proceed/SKILL.md:31-51,82-99` teaches retention before waiting and same-request retrieval.
- `openspec/specs/opencode-session-continuation/spec.md`: `Automatic broker availability for normal MCP use`, `Automatic startup preserves credential and readiness boundaries`, `Startup preserves local authority and truthful readiness`, and `Portable waiting-call outcome delivery` define the prerequisites and distinct outcomes. The startup decision is recorded in `openspec/changes/archive/2026-11-07-add-automatic-broker-startup/proposal.md` under **Impact and Design Decisions**. Use the current spec for credential and storage policy, not the historical policy in that proposal.
- `openspec/specs/telegram-approval/spec.md`: `Explicit approval and rejection` and `Responses are instructions only` govern decision authority. The additional trusted local operator and Telegram fallback are recorded in `openspec/changes/archive/2026-11-09-add-harness-approval-channel/proposal.md` under **What Changes** and **Acceptance and Delivery Boundary**. Optional enrollment or routing eligibility is not proof of client qualification or approval.
- `openspec/specs/npm-distribution/spec.md`: `Complete first useful action from empty state` governs installed persisted first use and the separate manual decision procedures. The prior guidance acceptance order is in `openspec/changes/archive/2026-11-07-add-proceed-agent-skill/proposal.md` under **Delivery and Acceptance Order**.

### Exclusions

Implementation targets are `README.md` and `skills/proceed/SKILL.md`. Do not rewrite unrelated setup or client examples, change qualification claims, or add an installer. No CLI, broker, state, authorization, timeout, security policy, or other runtime change is needed. This plan authorizes no tests, live Telegram or credential use, deployment, package publication, PR, merge or push. Do not edit baseline or archived artifacts in planning.

## Acceptance and Delivery Order

1. For the exact guidance candidate, independent review compares both guides with the landed contracts and the delta. It checks consistency, private authority handling, the harmless action, and accurate labels for expected and observed results. This review does not prove installed skill loading, cold startup or Telegram delivery.
2. Under the project unit-only hold, keep unrun real-host, cold-start and first-use checks deferred and unverified. Independent review remains required. If missing required proof affects landing or exposure, the project owner records an eligible, explicit candidate-specific decision for that step in `docs/status_log.md`, or the step stays blocked. Prior preview exceptions do not transfer.
3. After authorized deployment of the complete preview, full persisted first-use proof starts with a normal npm installation from the empty state defined by the npm-distribution spec. Follow supported setup to initialize state, add a transport principal, privately provision the separate credential, and authorize private-chat pairing. Cleanly stop that broker through the supported path. Start a fresh supported harness with no Telegram token in its actual launch environment or configuration. Keep the newly configured state unchanged and use the default credential file or the same explicit file path used in setup. Normal MCP startup must work without token re-entry or a separate broker terminal. Load the installed skill and perform one separately authorized, harmless Telegram Approve while the original call waits. Record the skill load, the matching `approved` result on that call, confirmed acknowledgement of its matching decision, and a receipt with the request ID and outcome but no capability. A cold launch with pre-existing configuration can show persisted startup, but it does not prove installation and supported setup from empty state. A warm connection can show reuse, not cold startup. A recovered outcome cannot prove original-call receipt. Record the exact candidate, host and observed scope without secrets. Keep Reject and exact Respond available as separate manual checks, not conditions of this one-approval demonstration.

## Impact

No new behavior contract, mechanism or interaction design is needed. The guidance uses the existing setup and tools. Any schema-required planning artifact must follow the normal OpenSpec workflow without expanding scope.
