# Implementation tasks: fix-cold-start-credential-diagnostic

Base: `273a8aef707e45389d55e272d174cab036ad3784`. Accepted plan: `04e27684b239ecd4cc10f9d98ccac1fe50c51582`, landed at `5b66d7b60b16845d9a001729b10284a4e9069303`.
Branch: `implement/fix-cold-start-credential-diagnostic`. Worktree: `.worktree/implement-fix-cold-start-credential-diagnostic`.

**Finish line.** Both `proceed_prepare_approval` on the first broker-dependent MCP call and `proceed-mcp pair` return the supported safe repair diagnostic for the selected missing, empty or malformed token file instead of readiness-timeout guidance, with unchanged precedence, ownership and secret handling. Delivery is one reviewed implementation PR to `main`. This checklist does not authorize a merge.

**Progress.** Current row: 1.1 (step 1 of 10). Executable rows: 10. Step 4 is split into 4.1 (MCP caller authors the shared wording) and 4.2 (pair caller reuses it). All other rows are Not started.

**Archive snapshot boundary.** `tasks.md` is the pre-archive evidence snapshot. After step 8.1 moves this folder under `openspec/changes/archive/`, its content is immutable. Record every pre-archive command, head and result here before the archive commit. Steps 8.1 and 9.1 complete after the move: record their completion (successful archive exit, archive commit, baseline diff, moved path, final PR URL and exact head) in the PR description and status log. Never mark either row Done in this snapshot in advance.

## Execution checklist

- [ ] 1.1 **Sender: the automatic `serve` child reports only the selected-file credential failure.** Owner: Software Engineer. Prerequisite: CoS check of the repaired split and source-edit handback for this checklist. Status: **Current - blocked** (waits for that handback). In `src/cli/main.js` (`runServe`), after the selected-file load raises `TELEGRAM_CREDENTIAL_UNAVAILABLE`, send the exact string `TELEGRAM_CREDENTIAL_UNAVAILABLE` once over the private child IPC channel, only when the propagated launch context, a connected channel and remaining deadline time are present. Keep stdin, stdout and stderr ignored, keep the existing error and exit behavior, and close the channel when no report is due, before starting the runtime, or on failure. Do not send storage, path, environment, runtime or ownership failures. Observable result: focused serve-path unit shows one exact message before the deadline, no message for the excluded failures or absent context, and a closed channel with no retry.

- [ ] 2.1 **Receiver: one bound report path on this attempt's file-mode spawn.** Owner: Software Engineer. Prerequisite: step 1.1. Status: Not started. In `src/broker/availability.js`, give `spawnDetachedBroker` an IPC stdio channel while stdio output stays ignored, and bind the receiver to the child returned by this attempt's one file-mode spawn. Accept only the first message, only when it is the exact string with no handle, and only before cancellation or expiry. A mismatched first message, exit, channel loss or spawn error closes the report path without a classification. Release the receiver and channel on settlement, cancellation or expiry, and keep neither process alive beyond the existing lifecycle. Observable result: availability-boundary unit shows accepted, mismatched, late, absent and channel-loss cases, with channel release and no extra timer, socket or listener.

- [ ] 3.1 **Result selection: the report is a diagnostic candidate only.** Owner: Software Engineer. Prerequisite: step 2.1. Status: Not started. Consume the candidate only on the existing absent-record, refused-port path, after the absence recheck and the active-attempt check. Raise the fixed credential classification there. Leave authenticated matching reuse, conflict, storage, cancellation and readiness timeout with their existing results. Do not relaunch, signal a PID, delete ownership or mutate state. Observable result: unit matrix shows the credential classification on the admitted path and the unchanged result for healthy reuse, competing record, conflict, cancellation and expiry.

- [ ] 4.1 **MCP caller: `proceed_prepare_approval` returns the conditional repair guidance.** Owner: Software Engineer. Prerequisite: steps 1.1 to 3.1. Status: Not started. In `src/broker/startup-failure.js`, replace the fixed `TELEGRAM_CREDENTIAL_UNAVAILABLE` mapping with the complete conditional repair guidance and export the one shared wording. Pass the parent's explicit-file selection (`file !== undefined`, so an explicit file wins even when a usable environment token exists) through the MCP gate, executor and real registration error path; the parent does not inspect the file. The guidance leads with the normal private prompt in `proceed-mcp telegram provision` in a trusted, unrecorded terminal, presents `--token-stdin` only for trusted nonterminal input, explains create-only provisioning for a missing file at the selected destination with `--telegram-token-file` for an explicit path, directs the operator to leave an existing empty or malformed file untouched and provision to a new safe path, and requires explicit reselection of that path for the next MCP launch or `pair` attempt. Suggest `PROCEED_TELEGRAM_BOT_TOKEN` through the trusted environment only when no explicit file was selected. Never include token values, local paths or raw child text. Observable result: CLI unit for the MCP caller and both selection rows returns `BROKER_UNAVAILABLE` with this exact guidance, keeps initialize and tool listing available, and shows no fallback, path disclosure, registration or handle request.

- [ ] 4.2 **Pair caller: `proceed-mcp pair` returns the same conditional repair guidance.** Owner: Software Engineer. Prerequisite: step 4.1 (reuses its exported shared wording). Status: Not started. In `src/cli/main.js` (`runPair`), classify the accepted report with that shared guidance and the parent's explicit-file selection. The command exits `3`, reports `TELEGRAM_CREDENTIAL_UNAVAILABLE` with the same wording, and makes no fallback or file inspection. It issues no pairing code, `/v1/pairing` request, Telegram request or approval request. Observable result: CLI unit for the pair caller and both selection rows returns the specified exit code and stderr guidance, with no side effect or disclosure.

- [ ] 5.1 **Verification pass on the final code head.** Owner: Software Engineer. Prerequisite: steps 1.1 to 4.2. Status: Not started. Reuse each implemented row's exact focused command and result when that row's test file and relevant source are unchanged; do not replay unchanged assertions merely to fill this row. On the final code head, run the affected focused units once: `node --experimental-test-module-mocks --test tests/startup-token-environment.test.mjs` (confirmed for its `mock.module` seam), the new file with the command its chosen seam requires (`node --experimental-test-module-mocks --test ...` for module mocks, otherwise `node --test ...`), and `node --test tests/authenticated-readiness-deadline.test.mjs` (its `registerHooks` seam needs no flag). Then run `npm run format:check` only if Prettier 3.9.10 is installed and executable in this worktree; otherwise record the exact missing tool, run `git diff --check`, and use the eligible CI format job, without installing or making unrelated formatting a merge gate. Run `openspec validate fix-cold-start-credential-diagnostic --strict`. Record the exact head, commands and results in this file, confirm the diff holds only the change's code, tests and OpenSpec files, and commit the implementation on the branch. Observable result: every applicable focused check passes on one recorded head, or the exact failure and its bounded next action is recorded.

- [ ] 6.1 **Independent exact-candidate review.** Owner: independent reviewer, dispatched by CoS. Prerequisite: step 5.1 with a pushed exact head. Status: Not started. Review the single pushed candidate for the agreed outcome, the precedence rules, secret handling and the unit evidence against the requirement mapping below. Observable result: an independent review receipt names the exact reviewed head and its verdict.

- [ ] 7.1 **Owner delta review.** Owner: declared `opencode-session-continuation` spec author, routed by CoS. Prerequisite: step 6.1. Status: Not started. Review the active delta against the current baseline spec for approved scope and conflicts. Correct only owner-owned content. Observable result: the owner confirms the delta for archive, or names the exact correction.

- [ ] 8.1 **Authorized CLI archive inside the implementation branch.** Owner: Software Engineer. Prerequisite: steps 5.1 to 7.1 and separate CoS archive authorization. Status: Not started. Before archiving, record the final code/test head, commands, results and review receipts in this file; this is the last editable snapshot. Run `openspec archive fix-cold-start-credential-diagnostic --yes` once on this branch, inspect the exit and output, and inspect `git status` and `git diff` for the merged baseline spec and the moved change folder. Commit the archive result with the recorded pre-archive evidence. Do not hand-merge the delta, edit archived content, rerun a failed archive without CoS instruction, or use `--no-validate`. Do not mark this row Done in this snapshot: the post-archive PR receipt proves successful completion after the move. If the command fails, keep the branch and report; do not record success. Observable result: the baseline spec holds the reconciled requirement, one archive commit exists, and the moved folder is unchanged.

- [ ] 9.1 **One reviewed implementation PR to `main`, no merge.** Owner: Software Engineer. Prerequisite: step 8.1. Status: Not started. Push the final head and open exactly one ready PR with base `main`; this is the single candidate handoff. Record the review guide (review units, order, changed contract, verification evidence and deferred checks), the independently reviewed code revision, the archive commit and moved path, the baseline diff, and the docs-only finalization delta in the PR description and status log. Do not edit the archived `tasks.md` or mark this row Done in the archived snapshot. Do not merge. Observable result: one PR URL, title, base, exact final head and all pre-merge evidence are recorded, and the merge remains a separate authorization.

## Conditional repair (outside the executable count)

If unit evidence shows that the child-to-parent report cannot be observed through the intended caller paths with the existing unit seams, stop and report to CoS with the exact evidence and the smallest design correction. Do not change the agreed outcome, the precedence rules or the spec, and do not add a custom harness. Real detached native IPC behavior stays unverified under the unit-only testing restriction.

## Acceptance traceability

| Requirement or case | Step and evidence |
| --- | --- |
| Proposal: first broker-dependent MCP call returns repair guidance, not timeout | Steps 1.1 to 3.1, 4.1 and 5.1. MCP caller unit asserts `BROKER_UNAVAILABLE`, the guidance and available initialize and tool listing. |
| Proposal: `proceed-mcp pair` exits `3` with `TELEGRAM_CREDENTIAL_UNAVAILABLE` and no pairing code | Steps 1.1 to 3.1, 4.2 and 5.1. Pair caller unit asserts code, stderr guidance and no `/v1/pairing` request or pairing code. |
| Proposal: repair guidance for both entry points, conditional on explicit file | Steps 4.1, 4.2 and 5.1. Caller unit asserts private prompt first, `--token-stdin` alternative wording, create-only missing-file step, untouched existing file, new safe path, explicit reselection. |
| Proposal: explicit file with usable environment token never suggests environment mode | Steps 4.1, 4.2 and 5.1. Explicit-file row asserts no environment alternative with a usable environment token. |
| Proposal: default file with absent or exactly empty environment offers the environment alternative | Steps 4.1, 4.2 and 5.1. Default-file row asserts the private environment alternative for the next launch. |
| Proposal: environment-only selection needs no file inspection | Step 5.1 regression in `tests/startup-token-environment.test.mjs`. |
| Proposal: silent, late, invalid or unrelated report keeps discovery and timeout | Steps 2.1, 3.1 and 5.1. Receiver and selection units assert unchanged timeout path. |
| Proposal: report competes with reuse or a fail-closed result | Steps 3.1 and 5.1. Selection unit asserts reuse, conflict, cancellation and expiry precedence. |
| Proposal: file access boundary stays broker-only | Steps 4.1, 4.2 and 5.1. Caller unit asserts no token-file read or fallback by the parent and unchanged storage classifications. |
| Delta: start from a safely stopped configured broker | Steps 3.1 to 5.1. Regression unit keeps the ready path unchanged. |
| Delta: reuse an existing healthy broker | Steps 3.1 and 5.1. Reuse unit asserts no launch and no credential diagnosis. |
| Delta: readiness never arrives | Steps 2.1, 3.1 and 5.1. Timeout unit keeps the existing classification. |
| Delta: first MCP call reports a missing or malformed cold-start token file | Steps 1.1 to 5.1. MCP caller unit covers the scenario assertions. |
| Delta: pair reports a missing or malformed cold-start token file | Steps 1.1 to 5.1. Pair caller unit covers the scenario assertions. |
| Delta: authenticated matching reuse takes precedence | Step 3.1 and 5.1. Reuse-before-report unit. |
| Delta: fail-closed result takes precedence | Step 3.1 and 5.1. Conflict, storage, identity and cancellation units. |
| Delta: no valid credential report arrives in time | Steps 2.1, 3.1 and 5.1. Late, invalid, unrelated, silent and channel-loss units. |
| Baseline: shared startup preserves exclusive ownership and client independence | Steps 2.1, 3.1 and 5.1. Matrix asserts no second launch, signal or ownership change. |
| Baseline: automatic startup preserves credential and readiness boundaries | Steps 3.1 to 5.1. Selection and caller units assert no fallback and broker-only loading. |
| Baseline: provisioning and startup prevent token disclosure | Steps 1.1, 4.1, 4.2 and 5.1. Canary assertions across child, receiver and caller output. |
| Baseline: credential provisioning and loading fail closed | Steps 1.1, 4.1, 4.2 and 5.1. Serve-path unit keeps the existing error and exit behavior. |
| Baseline: credential limitations and foreground compatibility remain explicit | Steps 4.1, 4.2 and 5.1. Documentation and foreground paths are unchanged, and the diff review confirms it. |
| Baseline: startup preserves local authority and truthful readiness | Steps 3.1 to 5.1. Precedence units assert no readiness or authority claim from a report. |

## Checks block

**Pre-merge, required for this change**

- The new focused cold-start file with its seam-appropriate command: add `--experimental-test-module-mocks` for `mock.module`, otherwise use plain `node --test`.
- `node --experimental-test-module-mocks --test tests/startup-token-environment.test.mjs`
- `node --test tests/authenticated-readiness-deadline.test.mjs`
- `openspec validate fix-cold-start-credential-diagnostic --strict`
- Independent exact-candidate review and owner delta review receipts.

**Conditional format check (not a merge gate when unavailable)**

- `npm run format:check` only if Prettier 3.9.10 is installed and executable in this worktree. Otherwise record the exact missing tool, run `git diff --check`, and use the eligible CI format job. Do not install or make missing unrelated formatting a merge gate.

**Pre-exposure**

- None beyond landing. No deployment, Telegram validation, provider call or publication is in scope.

**Post-deploy, owner signal**

- Owner manual first use on the deployed installation confirms the repair diagnostic on both entry points and reports the result.

**Deferred, unverified, outside this change's proof**

- Native detached child IPC behavior with a real OS process tree. Reason: unit-only testing restriction. Owner: CoS records the risk decision. Trigger: authorized non-unit verification or owner first use after deployment.
- Real first use with a real Telegram token and provider connectivity. Reason: the same restriction and no live credentials in tests. Owner: owner manual verification after deployment.
- Windows runtime behavior of the IPC channel. Reason: CI unit coverage only, with no Windows runtime check in this scope.
