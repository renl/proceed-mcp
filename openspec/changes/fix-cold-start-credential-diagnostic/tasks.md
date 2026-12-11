# Implementation tasks: fix-cold-start-credential-diagnostic

Base: `273a8aef707e45389d55e272d174cab036ad3784`. Accepted plan: `04e27684b239ecd4cc10f9d98ccac1fe50c51582`, landed at `5b66d7b60b16845d9a001729b10284a4e9069303`.
Branch: `implement/fix-cold-start-credential-diagnostic`. Worktree: `.worktree/implement-fix-cold-start-credential-diagnostic`.

**Finish line.** Both `proceed_prepare_approval` on the first broker-dependent MCP call and `proceed-mcp pair` return the supported safe repair diagnostic for the selected missing, empty or malformed token file instead of readiness-timeout guidance, with unchanged precedence, ownership and secret handling. Delivery is one reviewed implementation PR to `main`. This checklist does not authorize a merge.

**Progress.** Current row: step 1 of 9. Executable rows: 9. Rows 2 to 9 are Not started.

## Execution checklist

- [ ] 1.1 **Sender: the automatic `serve` child reports only the selected-file credential failure.** Owner: Software Engineer. Prerequisite: CoS sizing check and source-edit handback for this checklist. Status: **Current - blocked** (waits for that handback). In `src/cli/main.js` (`runServe`), after the selected-file load raises `TELEGRAM_CREDENTIAL_UNAVAILABLE`, send the exact string `TELEGRAM_CREDENTIAL_UNAVAILABLE` once over the private child IPC channel, only when the propagated launch context, a connected channel and remaining deadline time are present. Keep stdin, stdout and stderr ignored, keep the existing error and exit behavior, and close the channel when no report is due, before starting the runtime, or on failure. Do not send storage, path, environment, runtime or ownership failures. Observable result: focused serve-path unit shows one exact message before the deadline, no message for the excluded failures or absent context, and a closed channel with no retry.

- [ ] 2.1 **Receiver: one bound report path on this attempt's file-mode spawn.** Owner: Software Engineer. Prerequisite: step 1.1. Status: Not started. In `src/broker/availability.js`, give `spawnDetachedBroker` an IPC stdio channel while stdio output stays ignored, and bind the receiver to the child returned by this attempt's one file-mode spawn. Accept only the first message, only when it is the exact string with no handle, and only before cancellation or expiry. A mismatched first message, exit, channel loss or spawn error closes the report path without a classification. Release the receiver and channel on settlement, cancellation or expiry, and keep neither process alive beyond the existing lifecycle. Observable result: availability-boundary unit shows accepted, mismatched, late, absent and channel-loss cases, with channel release and no extra timer, socket or listener.

- [ ] 3.1 **Result selection: the report is a diagnostic candidate only.** Owner: Software Engineer. Prerequisite: step 2.1. Status: Not started. Consume the candidate only on the existing absent-record, refused-port path, after the absence recheck and the active-attempt check. Raise the fixed credential classification there. Leave authenticated matching reuse, conflict, storage, cancellation and readiness timeout with their existing results. Do not relaunch, signal a PID, delete ownership or mutate state. Observable result: unit matrix shows the credential classification on the admitted path and the unchanged result for healthy reuse, competing record, conflict, cancellation and expiry.

- [ ] 4.1 **Caller diagnostics: both entry points return the conditional repair guidance.** Owner: Software Engineer. Prerequisite: steps 1.1 to 3.1. Status: Not started. Update the fixed classification in `src/broker/startup-failure.js` and pass the parent's explicit-file selection through both callers. The guidance leads with the normal private prompt in `proceed-mcp telegram provision` in a trusted, unrecorded terminal, presents `--token-stdin` only for trusted nonterminal input, explains create-only provisioning for a missing file at the selected destination with `--telegram-token-file` for an explicit path, directs the operator to leave an existing empty or malformed file untouched and provision to a new safe path, and requires explicit reselection of that path on retry. Suggest `PROCEED_TELEGRAM_BOT_TOKEN` through the trusted environment only when no explicit file was selected. Never include token values, local paths or raw child text. `proceed_prepare_approval` returns `BROKER_UNAVAILABLE` with this guidance through the real executor and registration error path. `proceed-mcp pair` exits `3`, reports `TELEGRAM_CREDENTIAL_UNAVAILABLE` with the same guidance, and issues no pairing code, Telegram request or approval request. Observable result: CLI unit for both callers and both selection rows returns the specified result and guidance, with no fallback, path disclosure or side effect.

- [ ] 5.1 **Verification pass on the final code head.** Owner: Software Engineer. Prerequisite: step 4.1. Status: Not started. Run the focused maintained unit command `node --test tests/cold-start-credential-diagnostic.test.mjs tests/startup-token-environment.test.mjs tests/authenticated-readiness-deadline.test.mjs`, then `npm run format:check`, then `openspec validate fix-cold-start-credential-diagnostic --strict`. Record the exact head, commands and results in this file, confirm the diff holds only the change's code, tests and OpenSpec files, and commit the implementation on the branch. Observable result: every focused check passes on one recorded head, or the exact failure and its bounded next action is recorded.

- [ ] 6.1 **Independent exact-candidate review.** Owner: independent reviewer, dispatched by CoS. Prerequisite: step 5.1 with a pushed exact head. Status: Not started. Review the pushed candidate for the agreed outcome, the precedence rules, secret handling and the unit evidence against the requirement mapping below. Observable result: an independent review receipt names the exact reviewed head and its verdict.

- [ ] 7.1 **Owner delta review.** Owner: declared `opencode-session-continuation` spec author, routed by CoS. Prerequisite: step 6.1. Status: Not started. Review the active delta against the current baseline spec for approved scope and conflicts. Correct only owner-owned content. Observable result: the owner confirms the delta for archive, or names the exact correction.

- [ ] 8.1 **Authorized CLI archive inside the implementation branch.** Owner: Software Engineer. Prerequisite: steps 5.1 to 7.1 and separate CoS archive authorization. Status: Not started. Run `openspec archive fix-cold-start-credential-diagnostic --yes` once on this branch, inspect the exit, output and `git diff` for the merged baseline spec and the moved change folder, then commit the result with the task evidence. Do not hand-merge the delta, edit archived content or use `--no-validate`. Observable result: the baseline spec holds the reconciled requirement and the change folder is at `openspec/changes/archive/<archive-date>-fix-cold-start-credential-diagnostic/` with its content unchanged by the move.

- [ ] 9.1 **One reviewed implementation PR to `main`, no merge.** Owner: Software Engineer. Prerequisite: step 8.1. Status: Not started. Push the final head and open exactly one ready PR with base `main`. Record the review guide (review units, order, changed contract, verification evidence and deferred checks), the independently reviewed code revision, the archive result and the docs-only finalization delta. Do not merge. Observable result: one PR URL, title, base and exact head are recorded, with all pre-merge evidence linked, and the merge remains a separate authorization.

## Conditional repair (outside the executable count)

If unit evidence shows that the child-to-parent report cannot be observed through the intended caller paths with the existing unit seams, stop and report to CoS with the exact evidence and the smallest design correction. Do not change the agreed outcome, the precedence rules or the spec, and do not add a custom harness. Real detached native IPC behavior stays unverified under the unit-only testing restriction.

## Acceptance traceability

| Requirement or case | Step and evidence |
| --- | --- |
| Proposal: first broker-dependent MCP call returns repair guidance, not timeout | Steps 1 to 4 and 5. MCP caller unit asserts `BROKER_UNAVAILABLE`, the guidance and available initialize and tool listing. |
| Proposal: `proceed-mcp pair` exits `3` with `TELEGRAM_CREDENTIAL_UNAVAILABLE` and no pairing code | Steps 1 to 4 and 5. Pair caller unit asserts code, stderr guidance and no `/v1/pairing` request or pairing code. |
| Proposal: repair guidance for both entry points, conditional on explicit file | Step 4 and 5. Caller unit asserts private prompt first, `--token-stdin` alternative wording, create-only missing-file step, untouched existing file, new safe path, explicit reselection. |
| Proposal: explicit file with usable environment token never suggests environment mode | Step 4 and 5. Explicit-file row asserts no environment alternative with a usable environment token. |
| Proposal: default file with absent or exactly empty environment offers the environment alternative | Step 4 and 5. Default-file row asserts the private environment alternative for the next launch. |
| Proposal: environment-only selection needs no file inspection | Step 5 regression in `tests/startup-token-environment.test.mjs`. |
| Proposal: silent, late, invalid or unrelated report keeps discovery and timeout | Steps 2, 3 and 5. Receiver and selection units assert unchanged timeout path. |
| Proposal: report competes with reuse or a fail-closed result | Step 3 and 5. Selection unit asserts reuse, conflict, cancellation and expiry precedence. |
| Proposal: file access boundary stays broker-only | Step 4 and 5. Caller unit asserts no token-file read or fallback by the parent and unchanged storage classifications. |
| Delta: start from a safely stopped configured broker | Steps 3 to 5. Regression unit keeps the ready path unchanged. |
| Delta: reuse an existing healthy broker | Step 3 and 5. Reuse unit asserts no launch and no credential diagnosis. |
| Delta: readiness never arrives | Steps 2, 3 and 5. Timeout unit keeps the existing classification. |
| Delta: first MCP call reports a missing or malformed cold-start token file | Steps 1 to 5. MCP caller unit covers the scenario assertions. |
| Delta: pair reports a missing or malformed cold-start token file | Steps 1 to 5. Pair caller unit covers the scenario assertions. |
| Delta: authenticated matching reuse takes precedence | Step 3 and 5. Reuse-before-report unit. |
| Delta: fail-closed result takes precedence | Step 3 and 5. Conflict, storage, identity and cancellation units. |
| Delta: no valid credential report arrives in time | Steps 2, 3 and 5. Late, invalid, unrelated, silent and channel-loss units. |
| Baseline: shared startup preserves exclusive ownership and client independence | Steps 2, 3 and 5. Matrix asserts no second launch, signal or ownership change. |
| Baseline: automatic startup preserves credential and readiness boundaries | Steps 3 to 5. Selection and caller units assert no fallback and broker-only loading. |
| Baseline: provisioning and startup prevent token disclosure | Steps 1, 4 and 5. Canary assertions across child, receiver and caller output. |
| Baseline: credential provisioning and loading fail closed | Steps 1, 4 and 5. Serve-path unit keeps the existing error and exit behavior. |
| Baseline: credential limitations and foreground compatibility remain explicit | Step 4 and 5. Documentation and foreground paths are unchanged, and the diff review confirms it. |
| Baseline: startup preserves local authority and truthful readiness | Steps 3 to 5. Precedence units assert no readiness or authority claim from a report. |

## Checks block

**Pre-merge, required for this change**

- `node --test tests/cold-start-credential-diagnostic.test.mjs tests/startup-token-environment.test.mjs tests/authenticated-readiness-deadline.test.mjs`
- `npm run format:check`
- `openspec validate fix-cold-start-credential-diagnostic --strict`
- Independent exact-candidate review and owner delta review receipts.

**Pre-exposure**

- None beyond landing. No deployment, Telegram validation, provider call or publication is in scope.

**Post-deploy, owner signal**

- Owner manual first use on the deployed installation confirms the repair diagnostic on both entry points and reports the result.

**Deferred, unverified, outside this change's proof**

- Native detached child IPC behavior with a real OS process tree. Reason: unit-only testing restriction. Owner: CoS records the risk decision. Trigger: authorized non-unit verification or owner first use after deployment.
- Real first use with a real Telegram token and provider connectivity. Reason: the same restriction and no live credentials in tests. Owner: owner manual verification after deployment.
- Windows runtime behavior of the IPC channel. Reason: CI unit coverage only, with no Windows runtime check in this scope.
