# Tasks: reconcile-proceed-first-use-guidance

Finish line: the README and the packaged `proceed` skill teach one supported first-use, decision and recovery path. Independent exact docs-to-contract review and the declared spec author's delta review accept that wording. The single implementation PR into `main` carries the verified delta, the CLI archive and reconciled baseline, and live link repairs, ready for merge under separate authority.

Change: `reconcile-proceed-first-use-guidance` on `implement/reconcile-proceed-first-use-guidance` at `.worktree/implement-reconcile-proceed-first-use-guidance`.
Baseline: plan merge `2a29ff437829ff39bce041e5fa84371d135b4046` on `main`, reviewed plan head `a6b0cb9621106700eaf02485f994a455288d6de8`.
Authorized implementation files: `README.md` and `skills/proceed/SKILL.md`, plus this checklist and the separately authorized CLI archive result. No runtime, credential, configuration, test or harness change.

Total numbered steps: 17 executable rows: 14 main steps plus recovery sub-steps 8a to 8c. Of these, 14 are required (11 main steps and the three recovery rows), plus conditional steps 6, 7 and 11 recorded as no-ops when not triggered. Steps 1 through 9 are Done. Current step: 10, the single CoS-authorized CLI archive, which runs immediately after this pre-archive snapshot. This snapshot is the pre-move record: steps 10 through 14 stay pending and unverified here, and their receipts are recorded on the implementation PR and exact handback, never backfilled into archived content.

## Delivery checklist

- [x] 1. Verify pickup and the worktree at the agreed revision (Done). Fetch and prune, confirm PR #26 is merged at `2a29ff4` with plan head `a6b0cb96`, confirm no newer `main` changes the accepted scope, check branch refs, exact paths, the register reservation and PR #25 overlap.
  - Owner: Software Engineer. Prerequisite: dispatch `PROCEED-FIRST-USE-PICKUP-DEC11`.
  - Evidence: worktree on `implement/reconcile-proceed-first-use-guidance` at `2a29ff437829ff39bce041e5fa84371d135b4046`. Plan-only diff `83081a9..2a29ff4` is 4 files. No `implement/` ref or path existed. Register row was `reserved` at the same path and base. PR #25 is an open README-only insertion outside the targeted sections.

- [x] 2. Author the README guidance candidate in `README.md` (Done). Connect skill installation and loading to empty-state setup, state one harmless first approval that needs separate operator authorization, require private retention of handle, request ID and capability before waiting, separate expected results from observed proof, explain startup and secure reuse against local readiness milestones, explain retained-request recovery, and keep separate manual Reject and exact Respond procedures.
  - Owner: Software Engineer. Prerequisite: step 1 and the CoS sizing check at this handback.
  - Evidence: `README.md` diff touches only the setup preface, the skill-loading preface, the stale-note removal, the new `First harmless approval`, `Persisted first use after a fresh launch`, `If the wait is lost` and `Manual Reject and Respond checks` sections, one `Approval tools` paragraph, and one `Limits` bullet. Traceability: empty state, linked setup and the harmless test -> `## First-time setup` preface plus `### First harmless approval`; separate authorization and no setup side effect -> the paragraph before step 1; private retention before waiting -> steps 1 and 4; expected versus observed proof -> the paragraph after step 5 and the `## Limits` bullet; automatic startup, secure reuse and readiness milestones -> `### Persisted first use after a fresh launch`; retained recovery without a duplicate -> `### If the wait is lost`; separate manual Reject and exact Respond -> `### Manual Reject and Respond checks`; optional trusted operator and no decision from setup or agent text -> the `## Approval tools` paragraph. No secret, stored-data edit or new promise. The stale `SKILL.md` note is removed in the same candidate that corrects the skill in step 3. The PR #25 `### One bot per broker` insertion is untouched. Commit `af48ac1`.

- [x] 3. Author the skill guidance candidate in `skills/proceed/SKILL.md` (Done). Replace the stale no-automatic-startup limit with automatic startup and secure reuse, teach the same harmless first use and the same recovery and acknowledgement path, distinguish the optional trusted enrolled local operator from agent text, and keep failures truthful and blocked.
  - Owner: Software Engineer. Prerequisite: steps 1 and 2.
  - Evidence: skill diff limited to `## Outcome handling`, `## Lost waiting call or uncertain creation`, `## Failures and setup` and `## First harmless use`. Stale no-automatic-startup statement replaced with automatic startup or healthy-broker reuse and with separate readiness milestones. Outcome handling names the optional trusted enrolled operator, keeps that path non-prerequisite, and denies decision status to client responses, agent text, setup, enrollment and a reported eligible channel. Recovery adds acknowledgement of a retrieved matching decision and a capability-free receipt. First use now requires separate operator authorization, private retention before `request_approval`, the matching `approved` result on the original call, matching acknowledgement and a capability-free receipt, with a failed acknowledgement never reported as confirmation. No `doctor`, delivery `retry`, Events, native permission answer or post-timeout continuation is promised. No capability or token echo. Step 3 authoring commit on this branch.

- [x] 4. Reconcile both candidates and complete the requirement mapping below (Done). Check that the two guides agree, that scope is only `README.md`, `skills/proceed/SKILL.md` and this checklist, and that no unrelated wording changed.
  - Owner: Software Engineer. Prerequisite: steps 2 and 3.
  - Evidence: Both guides use one order. Setup and skill loading send no question. The operator authorizes the test separately. Prepare keeps the handle, request ID and capability privately. The original call must return the matching `approved` result. Acknowledgement uses the matching `decision_id`, and a capability-free receipt follows confirmation. Both guides keep one request after a lost wait, block on missing authority, and deny decision status to a read or to agent text. Both state automatic startup or healthy reuse and separate readiness milestones. Both name the optional trusted enrolled operator as non-prerequisite. `git diff --name-only 2a29ff4` lists only `README.md`, `skills/proceed/SKILL.md` and this checklist. `openspec validate reconcile-proceed-first-use-guidance --strict` exits 0. Step commits: `af48ac1` and `83decfe`. The PR #25 `### One bot per broker` text is unchanged.

- [x] 5. Obtain independent exact docs-to-contract review of the candidate commit (Done). Compare both guides with the delta, `proceed-agent-guidance`, `npm-distribution`, `opencode-session-continuation` and `telegram-approval` contracts. Check consistency, private authority, the harmless action, and accurate expected and observed labels.
  - Owner: independent reviewer, dispatched by CoS. Prerequisite: step 4.
  - Evidence: independent review of candidate `8c114674e583112fb8fef78d00fcc87de06d2b91` completed with 2 findings and not a pass. The receipt raised no scope or link issue and reported PR #25 untouched. It named `tests/proceed-agent-guidance.test.mjs` as stale and not a maintained target, so that file stays unrun. Guide consistency only, not runtime proof: no live Telegram, skill loading or cold start.

- [x] 6. Correct the accepted review findings in the authorized files only (Done). Conditional: record the step 5 no-findings receipt and continue as a no-op when the review reports none.
  - Owner: Software Engineer. Prerequisite: step 5.
  - Evidence: finding-to-correction list committed at `bf85b25`. Finding 1, missing empty-state distinction in `### Persisted first use after a fresh launch`: the closing paragraph now states that a cold launch with configuration that already exists can show persisted startup and does not prove installation or supported setup from empty state, and keeps warm reuse, timeout and retrieval unproven (delta `Distinguish existing-config cold startup from full persisted first use`, lines 45 to 54). Finding 2, unqualified adapter reuse in `## Connect an MCP client`: the paragraph now says the configured adapter starts the broker when the configured state is safely unowned, or reuses a matching healthy secure broker, with no separate `serve` terminal (delta `Explain startup, reuse and readiness`, lines 135 to 141). `git diff --name-only 8c11467` lists only `README.md` and this checklist. `openspec validate reconcile-proceed-first-use-guidance --strict` exits 0. No link was added or removed and the referenced anchors are unchanged. `prettier --check` stays not run and advisory, because `node_modules` is absent (see Checks).

- [x] 7. Obtain a separate independent recheck of the corrected text (Done). Conditional: only when step 6 changed authorized text; otherwise record the step 5 receipt and skip as a no-op. This recheck covers the corrected text only and is not a second full review.
  - Owner: independent reviewer, dispatched by CoS. Prerequisite: step 6.
  - Evidence: independent recheck PASS at exact candidate `2d03802b07f11f6a9c0f351c6cc56babecfbde5f`; the corrected text is `bf85b25`, and `2d03802` changes only this checklist. The receipt confirms `README.md` line 108 (healthy secure reuse in `## Connect an MCP client`) meets delta `Explain startup, reuse and readiness`, and line 254 (pre-existing-state distinction in `### Persisted first use after a fresh launch`) meets delta `Distinguish existing-config cold startup from full persisted first use`, in receipt order empty-state first, reuse second. The skill, proposal, design and delta are unchanged from the step 5 candidate, and no link was added. `git diff --check` is clean and `openspec validate reconcile-proceed-first-use-guidance --strict` exits 0. Guide-text consistency only: docs-only candidate, no runtime proof, and not a second full review.

- [x] 8. Obtain the declared spec author's delta review of `specs/proceed-agent-guidance/spec.md` against the current baseline and the final guide wording (Done). First attempt failed; completed at the 8c resumed verdict.
  - Owner: `@product-manager`, routed by CoS. Prerequisite: steps 5 through 7, met at `2d03802`. The failed attempt is a guidance wording defect, not a missing prerequisite.
  - First attempt receipt: candidate `9f413d44` returned FAIL. The accepted delta is sound and needs no edit. Findings cover guidance wording only. Actual sequence: 8 first attempt FAIL -> 8a correction -> 8b affected-only independent recheck -> 8c resumed author delta verdict -> 9.
    1. README `### Persisted first use after a fresh launch` steps 3 to 5 load the skill after the broker stop but before the fresh token-free client. Skill loading needs a working client connection. The fresh launch must immediately follow the clean stop, then normal startup, then skill loading and the test. Delta scenario `Distinguish existing-config cold startup from full persisted first use`.
    2. Skill `## Failures and setup` says a launch with existing state shows persisted startup. It must require a successful cold launch for persisted-startup evidence.
    3. Skill opening and current limits do not separate the baseline Telegram first use from the optional trusted enrolled request-bound operator, and could imply support for native permission prompts.
    4. README `### If the wait is lost` and skill `## Lost waiting call or uncertain creation` do not require successful acknowledgement before the confirmation receipt or distinguish a known outcome from an unconfirmed receipt.
  - No delta edit, contract reinterpretation, scope change, or new test.

- [x] 8a. Correct the four author findings in the authorized guides only (Done).
  - Owner: Software Engineer. Prerequisite: step 8 first attempt.
  - Evidence: receipt commit `9c0aaec`. The correction commit on this branch changes only `README.md`, `skills/proceed/SKILL.md` and this checklist. Finding 1: README `### Persisted first use after a fresh launch` now stops the broker, starts the fresh token-free client, confirms normal startup, then loads the skill and runs the harmless approval. Finding 2: skill `## Failures and setup` requires a successful cold launch after a clean stop and no Telegram token in the launch environment or configuration for persisted-startup evidence. Finding 3: the skill opening and current limits separate the baseline Telegram path from the optional trusted enrolled request-bound operator and deny support for native permission prompts. Finding 4: README `### If the wait is lost` and skill `## Lost waiting call or uncertain creation` require a successful matching acknowledgement before the confirmation receipt and distinguish a known outcome from an unconfirmed receipt. `git diff --name-only 9f413d4` lists only the three authorized files. `git diff --check` is clean and `openspec validate reconcile-proceed-first-use-guidance --strict` exits 0. No delta, proposal, design, baseline or PR #25 wording changed. `prettier --check` stays not run and advisory, because `node_modules` is absent.

- [x] 8b. Obtain an affected-only independent recheck of the corrected guide text (Done).
  - Owner: independent reviewer, dispatched by CoS. Prerequisite: step 8a.
  - Evidence: independent affected-only PASS at exact candidate `a2f6f3f94fbf4bb19becaa978bdf7973272098ce`; `a2f6f3f` changes only `README.md`, `skills/proceed/SKILL.md` and this checklist. The receipt covers only the three corrected areas and reports clean scope, diff and anchors. Area 1 (findings 1 and 2): README `### Persisted first use after a fresh launch` stops the broker, starts the fresh token-free client, confirms the client connection, then loads the skill and runs the harmless approval, and skill `## Failures and setup` requires a successful cold launch after a clean stop with no Telegram token for persisted-startup evidence. Area 2 (finding 3): the skill opening and current limits separate the baseline Telegram path from the optional trusted enrolled request-bound operator and deny support for native permission prompts. Area 3 (finding 4): README `### If the wait is lost` and skill `## Lost waiting call or uncertain creation` require a successful matching acknowledgement before the confirmation receipt and distinguish a known outcome from an unconfirmed receipt. `git diff --check` is clean and `openspec validate reconcile-proceed-first-use-guidance --strict` exits 0. Guide-text consistency only: docs-only candidate, no runtime proof, and not a second full review.

- [x] 8c. Resume the declared spec author's delta review (Done).
  - Owner: `@product-manager`, routed by CoS. Prerequisite: step 8b.
  - Evidence: author PASS at exact candidate `82994e397ec44b6d7db077d34354ee47a6171233`, the branch head after step 8b. The unchanged delta reconciles with the current baseline and the final guide wording. All three corrected finding areas are resolved: the four first-attempt findings grouped as persisted first-use launch order and cold-launch persisted-startup evidence, baseline Telegram path versus the optional trusted enrolled operator with no native-permission support, and confirmed acknowledgement before the confirmation receipt. No requirement loss, no scope expansion, and no delta edit requested. `82994e3` changes only this checklist.

- [x] 9. Finish in-folder content before archive (Done). Update checkboxes, evidence references and links using the post-archive path or a move-stable target. Do not edit baseline or archived files.
  - Owner: Software Engineer. Prerequisite: steps 5 through 8c.
  - Evidence: final `tasks.md` diff in the step 9 commit. Steps 1 through 9 each carry their evidence reference. Steps 10 through 14 stay pending and unverified in this snapshot and name the implementation PR as their receipt destination. Link audit: the only relative links in this folder are intra-folder (`proposal.md` from `design.md`; `specs/proceed-agent-guidance/spec.md` from `proposal.md` and `design.md`), so they resolve from both the active and the archived location. Repository paths elsewhere in the folder are plain code spans, not links, and stay valid. No move-fragile link, so no post-move repair is expected inside this folder. No baseline or archived file was edited.

- [ ] 10. Run the authorized CLI archive and baseline reconciliation on the implementation branch, once per change (Pending). CoS authorized exactly one `openspec archive reconcile-proceed-first-use-guidance --yes` once steps 8c and 9 and the documented preconditions are complete. It runs immediately after this snapshot.
  - Owner: Software Engineer. Prerequisite: steps 5 through 9.
  - Evidence: receipt on the implementation PR. Expected: `openspec archive reconcile-proceed-first-use-guidance --yes` exits 0. `openspec/specs/proceed-agent-guidance/spec.md` gains the reviewed delta exactly once. The change folder moves to `openspec/changes/archive/2026-12-11-reconcile-proceed-first-use-guidance` with unchanged content. `git diff` shows no unrelated baseline edit. Not marked done here.

- [ ] 11. Repair links in live referring documents outside the archive only when the archive move breaks one (Pending). Conditional: record "no live link repairs" and skip as a no-op when no live referring link breaks. This is a separately fallible repair step, not part of the post-archive verification result.
  - Owner: Software Engineer. Prerequisite: step 10.
  - Evidence: receipt on the implementation PR: link diff in live files only, or the recorded no-repair result. Not marked done here.

- [ ] 12. Verify the post-archive candidate (Pending). Confirm the delta beyond the reviewed candidate is docs-only. Recheck the changed paths, the archive location and the unchanged archived content. Record deferred and unverified first-use checks here and, where a landing or exposure decision is needed, request it from the project owner through CoS for `docs/status_log.md`.
  - Owner: Software Engineer. Prerequisite: step 10, plus step 11 when link repairs were needed.
  - Evidence: receipt on the implementation PR: exact scope check of the docs-only delta. Archived folder content check unchanged. Deferred-check list with owner and trigger. CoS or owner decision reference when one is required. Not marked done here.

- [ ] 13. Raise the single implementation PR into `main` from this worktree at the final approved handoff, with the review guide, verification evidence and archive result in the description (Pending). Opening this PR does not require a merge-readiness ask.
  - Owner: Software Engineer. Prerequisite: step 12 and final handoff authorization.
  - Evidence: receipt on the implementation PR and exact handback: PR URL, title, target `main` and exact head SHA. PR body states the reviewed candidate revision, the docs-only finalization delta, the check results and the deferred evidence. One PR only. Not marked done here.

- [ ] 14. Report readiness for the merge ask (Pending). Verify the live pushed head equals the reported head, the required checks pass or an eligible decision covers the step, and no condition is unmet. Merge only under separate CoS or user authorization.
  - Owner: Software Engineer. Prerequisite: step 13.
  - Evidence: receipt on the implementation PR and exact handback: readiness report with URL, target, exact head, check results, independent review and spec-author review links, unresolved conditions and the bounded continuation. Merge and cleanup evidence later recorded on the PR. Not marked done here.

## Requirement mapping

Delta: `openspec/changes/reconcile-proceed-first-use-guidance/specs/proceed-agent-guidance/spec.md`. It has 5 modified requirements and 15 scenarios.

| Governing requirement | Baseline authority | Steps | Acceptance evidence |
|---|---|---|---|
| Supported first use from empty state | `npm-distribution` `Complete first useful action from empty state` | 2, 3, 4, 5, 8 | README links setup and skill loading to one authorized harmless approval with private retention and a capability-free receipt. Separate manual Reject and exact Respond procedures stay in the README. Setup alone never sends a question. |
| First-use acceptance order | `npm-distribution` first-use scenarios and the proposal Acceptance and Delivery Order | 2, 4, 5, 12 | Wording schedules the hands-on demonstration after deployment of the complete preview and separates cold persisted first use from warm reuse and late retrieval. Deferred live checks are recorded as unverified. |
| Human decisions do not widen permissions | `telegram-approval` explicit approval, rejection and instruct-only responses | 2, 3, 5 | Both guides state that only an explicit Approve from the paired human or the trusted enrolled operator produces `approved`, within existing permissions. Respond stays instructions. The optional path is not a prerequisite. |
| Retained request recovery without duplicate questions | `opencode-session-continuation` portable waiting-call outcome and recovery | 2, 3, 5 | Both guides keep the same request after a lost wait, require explicit `get_approval` under the same principal, and state that retrieval does not resume the agent. Missing authority is a reported blocker. |
| Actionable failures without unsupported promises | `opencode-session-continuation` automatic startup and readiness, `npm-distribution` prerequisites | 2, 3, 5 | Both guides give next steps for missing skill, missing tools, incomplete setup and tool errors. They describe automatic startup or secure reuse and keep installation, skill loading, provisioning, pairing and local connection separate from a confirmed decision. |

## Checks

Pre-merge, required for this change.
- `openspec validate reconcile-proceed-first-use-guidance` before archive, plus the archived form after it when the CLI supports that form. Structural only.
- Independent exact docs review receipt, step 5. Step 7 recheck applies only when corrections were made.
- Declared spec author delta confirmation, step 8.
- PR CI `ci` on Ubuntu 24.04 with Node 24.22.2 on the exact head. The maintained unit suite stays allowed and meaningful where it covers maintained behavior; this docs-only change does not alter runtime code, so reuse the existing workflow result and do not add a runner or replay unrelated suites.
- Generated or archived content unchanged except the CLI archive result. Scope delta is docs-only.

Advisory and unavailable without a dependency install, which this change does not authorize.
- `prettier --check README.md skills/proceed/SKILL.md` needs `node_modules`. CI does not format-check these files. Record it as not run and not gating.

Pre-exposure, deferred and unverified under the project unit-only hold.
- Installed persisted first use from empty state, cold startup after a supported stop, skill discovery and loading on a real host, Telegram delivery of a question, live Reject and exact Respond, Windows storage path and multi-harness behavior.

Post-deploy.
- Operator hands-on demonstration after deployment of the complete preview, per the proposal Acceptance and Delivery Order step 3. The owner records the result within its observed scope.

Deferred outside this change.
- Integration, renderer, end-to-end, preflight and calibration checks under the unit-only hold. Not prerequisites for this guidance change.

## Execution notes

- Work only in `.worktree/implement-reconcile-proceed-first-use-guidance` on `implement/reconcile-proceed-first-use-guidance`. Do not switch or edit the shared root checkout.
- No install, provider or Telegram call, credential or configuration edit, newly authored test, or ad hoc harness.
- On a failed review or check, correct the affected guide text, rerun only the affected review or check, and keep earlier valid evidence for unchanged text.
- Steps 11 through 14 are delivery evidence reported on the PR and exact handback, per the merge terminal rule. Their executed state stays out of the archived snapshot.
