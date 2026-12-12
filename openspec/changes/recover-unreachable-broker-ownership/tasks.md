# Implementation tasks - recover-unreachable-broker-ownership

**Finish line:** On a disposable Windows 11 x64 host with the pinned Node.js 24.22.2 x64 runtime and
local non-redirected NTFS, a fresh state created and enrolled by the candidate survives an abrupt
broker termination so that the next normal `proceed_get_approval` call starts exactly one broker and
returns the same precommitted terminal representation with pairing, credentials and committed
authority intact. The change is delivered through one reviewed implementation PR that contains the
CLI archive, with no merge in this task.

**Status: Step 2 of 16 - Current.** Steps 1 Done; 2 Current; 3-16 Not started.

## Verified baseline at pickup

- Worktree: `.worktree/implement-recover-unreachable-broker-ownership`
- Branch: `implement/recover-unreachable-broker-ownership`
- HEAD: `f788e9a74e836eed32c3d9b832ab96d2a9b7d070` (accepted plan-only revision)
- Target ancestor: `main@30843c396c3db866c63e8c9ee5bc4e610738b91a` (equals `origin/main`; local root
  `main` is 7 commits behind and dirty, and is not a baseline)
- Plan-only commits: `badae4290de5465f55f61f492ff6a92ce92fb072`, then `f788e9a`; together they add
  only `.openspec.yaml`, `proposal.md`, `design.md` and `specs/opencode-session-continuation/spec.md`
- Worktree register: exact `reserved` row matches path, branch, change ID and baseline
- OpenSpec CLI `1.15.0`; `openspec validate recover-unreachable-broker-ownership --strict` reports
  valid; artifacts were 3/4 with only `tasks` absent

## Working rules for this change

- Automated tests stay pure unit tests in JavaScript/TypeScript using the normal unit runner. They
  must run on Linux CI (Ubuntu 24.04, Node 24.22.2) without PowerShell, Windows APIs, a native
  Windows helper or a Windows compiler. Injected storage/clock/transport/native adapters carry the
  Windows-specific behavior in unit tests.
- Step 12 is the user's explicit exception: one representative isolated interruption-and-restart
  proof on a disposable host. It is run once, never against a live installation, bot, Telegram
  account, credential store or real product state. It is not added to CI and never becomes a
  reusable harness.
- No live broker start on real state, no real credentials/bot/Telegram access, no installation,
  publication, merge or version/release change in this task. Release and package-admission decisions
  stay separate.
- The change keeps the unit-only restriction, the Windows ordinary-access policy and the
  npm-distribution contract unchanged.

## 1. Preparation and accepted baseline

- [x] 1.1 Verify and record the accepted plan baseline in the assigned worktree. **Done.** Owner:
  SE. Evidence: worktree HEAD equals `f788e9a`; `main@30843c39` is an ancestor; the two plan commits
  add only the four plan files; the register `reserved` row matches; strict OpenSpec validation
  reports valid. Recorded above.

## 2. Fresh-state enrollment provenance

- [ ] 2.1 Implement durable creation provenance and guarded enrollment verification. **Current.**
  Owner: SE. Work: write state-bound creation provenance during `init`; verify exact enrollment on
  the first broker start (including the `pair` launch path) before journal access or polling;
  incomplete, missing, inconsistent or downgraded evidence refuses without unguarded fallback;
  existing, adopted, cleanly stopped and record-absent state never enrolls. Files:
  `src/state/enrollment.js` (new), `src/state/store.js`, `src/broker/portable-runtime.js`,
  `src/cli/main.js`. Verify: new `tests/enrollment-unit.test.mjs` plus affected
  `tests/windows-storage-node-unit.test.mjs` cases pass with `node --test`; existing-state and
  clean-stop scenarios that must not enroll remain refused. Covers R3 and the fresh-setup scenario
  of R5.

## 3. Participating ownership record version

- [ ] 3.1 Publish and read the participating ownership record that binds the exact state. Owner: SE.
  Work: add the participating record version binding release, lifetime protocol, state identity,
  lock identity, generation, instance and secure channel; update participating readers together;
  refuse schema 1 (legacy), schema 2 (earlier release, not enrolled), malformed, changed or
  uncertain records; record absence after clean stop never admits enrolled startup; ordinary
  non-enrolled startup and refusal stay unchanged. Files: `src/state/ownership.js`,
  `src/state/paths.js`, `src/cli/main.js`. Verify: extend
  `tests/windows-storage-node-unit.test.mjs` and add `tests/participating-record-unit.test.mjs`;
  `node --test` on both passes. Covers R4, R5 and the legacy-upgrade boundary.

## 4. Native lifetime-exclusion boundary

- [ ] 4.1 Implement the Node-API lifetime lock and its injectable JS binding. Owner: SE. Work:
  `native/ownership/` Node-API 8 addon source for a dedicated stable lock object; open the existing
  object with data-read access, no sharing, open-existing disposition, no inheritance, reparse
  refusal, and handle-relative verified directory/volume-serial/file-ID identity; read and compare
  the persisted generation; root the handle outside garbage collection for the process lifetime and
  never inherit or duplicate it; never unlink the stable lock on normal stop, failure or recovery.
  JS: `src/state/lifetime-lock.js` with an injectable adapter and `src/state/native-ownership.js`
  fixed-path loader; resolve the dedicated path in `src/state/paths.js`. Verify: new
  `tests/lifetime-lock-unit.test.mjs` proves acquire/contend/identity-mismatch/refusal and release
  safety through the injected adapter; `node scripts/build.mjs` parses all touched sources; no
  Windows-only module is imported on other platforms. Covers R6 and the unchanged Windows
  ordinary-access constraint in M2.

## 5. Windows x64 prebuilt and admitted package boundary

- [ ] 5.1 Build, package and load the Windows x64 prebuilt only at the guarded boundary. Owner: SE.
  Work: build `prebuilds/win32-x64/proceed-ownership.node` with `NAPI_VERSION=8` from the pinned
  toolchain before packing; add the exact path to the `package.json` `files` allowlist; load only by
  the fixed installed-package path at guarded broker startup; refuse enrolled startup before journal
  or poller work when the binary is missing, incompatible, unloadable, or the runtime/platform/state
  binding is unverified; keep other platforms inert; ship no `binding.gyp`, install hook, download or
  compiler fallback. Verify: built artifact hash and a clean load under Windows 11 x64 with Node
  24.22.2; package/files and installed-byte digest unit checks pass; `npm pack --dry-run` lists the
  prebuilt without publishing. Prerequisites: MSVC build tools (present: VS Build Tools 2026, MSVC
  14.51.36231) and the exact Node 24.22.2 runtime/headers (absent on this host; installing it
  requires scoped authorization). Covers R4 and R5.

## 6. Normal-MCP recovery admission

- [ ] 6.1 Admit recovery only through normal configured MCP startup with one bounded attempt. Owner:
  SE. Work: reuse a matching healthy broker first; admit one recovery candidate only for a valid
  retained participating record plus a definite connection refusal; treat unreachability as
  admission to check, never as ownership; fail closed on unrelated listeners, identity or
  authentication conflicts, mismatched records and uncertain state; one launch per attempt; share
  the per-adapter attempt and allow a later normal call to attempt again; keep the original
  150-second budget across discovery, launch and authenticated readiness without resetting it at
  handoff; keep authenticated reuse and fail-closed results ahead of credential reports. Files:
  `src/broker/availability.js`, `src/cli/main.js`. Verify: extend
  `tests/authenticated-readiness-deadline.test.mjs` and add `tests/recovery-admission-unit.test.mjs`;
  `node --test` on both passes. Covers R1, R6 (deadline and uncertainty), R7 (adoption) and M1
  (live holder not displaced).

## 7. Atomic replacement without an ownership gap

- [ ] 7.1 Replace only the exact verified record under continuous exclusion. Owner: SE. Work:
  prepare and flush a complete successor in a unique sibling of the record; verify the prior record
  bytes, object and identity and the active admission at the commit boundary while the exclusion
  handle is held; perform one atomic same-directory, handle-bound replacement with no unlink-first
  gap; a process exit before commit leaves the prior record; after restart accept missing ownership
  as clean only with verified enrollment, exclusion and a publication/release invariant that rules
  out lost ownership for a broker that could act, otherwise refuse absent or ambiguous records;
  ignore uncommitted staging files; never retarget to a newer record. Files:
  `src/state/ownership.js`, `src/state/lifetime-lock.js`, `src/broker/portable-runtime.js`. Verify:
  extend `tests/windows-storage-node-unit.test.mjs` and add
  `tests/recovery-replacement-unit.test.mjs`; `node --test` on both passes. Covers R6 (interruption
  during replacement) and R7.

## 8. Exclusion across operation, drain and release

- [ ] 8.1 Hold exclusion through journal work, polling and the complete drain. Owner: SE. Work: hold
  the lifetime handle across journal open, validation, replay, due expiry, readiness and polling with
  the committed cursor; publish the successor's fresh channel key; keep the existing authenticated
  `GET /v1/ready` exchange and final matching-instance check; withdraw readiness, fence admission and
  workers, drain polling/presentation/prompts/expiry/accepted work/journal/listener, remove only the
  proven record under exclusion, then close the handle last; preserve the record and report
  incomplete release if exact release is not established; never force-stop or take over an unrelated
  broker. Files: `src/broker/portable-runtime.js` (and the listener only if needed). Verify: affected
  `tests/windows-storage-node-unit.test.mjs` records and existing portable-runtime unit selections
  pass. Covers M1, R1 (truthful readiness) and R6.

## 9. Entry-point restrictions and concurrent behavior

- [ ] 9.1 Restrict retained-record replacement to normal MCP startup and keep live holders safe.
  Owner: SE. Work: `pair`, `status`, `stop`, ordinary `serve` and adapter close never initiate
  retained-record replacement; every participating entry point that can act on enrolled state takes
  the same lifetime lock or refuses before journal or poller work; a manually started matching broker
  is reused and is not stopped when an adapter closes; concurrent attempts adopt only the
  authenticated matching winner; a winning record is never replaced, drained or duplicated. Files:
  `src/cli/main.js`, `src/broker/portable-runtime.js`. Verify: extend
  `tests/concurrent-owner-adapters-unit.test.mjs` and `tests/recovery-admission-unit.test.mjs`;
  `node --test` passes. Covers R2 and M1.

## 10. Maintained static, unit and build validation

- [ ] 10.1 Run the maintained checks and register the new unit tests in CI. Owner: SE. Work: run
  `node node_modules/prettier/bin/prettier.cjs --check .` (after restoring pinned dev dependencies
  only if needed), `node scripts/build.mjs`, the affected and new unit files with `node --test`, and
  `openspec validate recover-unreachable-broker-ownership --strict`; add the new unit files to the
  explicit file lists in `.github/workflows/ci.yml` so they run on Ubuntu 24.04 with Node 24.22.2.
  Verify: every command exits 0 and the checklist evidence records command, counts and exit status;
  no new harness, PowerShell, Windows API or compiler dependency enters the unit set. Covers the
  unchanged baseline checks and the unit-only restriction.

## 11. Pushed-candidate CI gate

- [ ] 11.1 Prove the required CI check on the exact pushed head. Owner: SE (trigger) with CI.
  Prerequisite: 10. Work: push the candidate; confirm the `ci` workflow completes successfully on
  the exact head that will be reviewed. Verify: the check result and its head SHA match the reviewed
  head; a failure is corrected inside this sequence and only affected checks are rerun.

## 12. One representative isolated restart proof

- [ ] 12.1 Run the single authorized isolated interruption-and-restart proof. Owner: SE on the
  disposable host. Prerequisites: 5-9 implemented and built; Node 24.22.2 x64 runtime installed under
  scoped authorization. Work: create fresh disposable state under `.scratch/restart-proof/` with the
  candidate (never `~/.proceed-mcp`), pair with synthetic authority, precommit one terminal decision
  and one not-yet-due pending request, and start the candidate broker. Abruptly terminate that broker
  without a clean stop, then invoke `proceed_get_approval` through the maintained stdio MCP path with
  the original principal and retained capability. Verify: exactly one authenticated broker, one
  journal writer and one synthetic update poller; the call returns the same precommitted terminal
  representation with no Telegram exchange and no receipt or duplicate decision; paired user/chat,
  credentials, committed history and the pending request are intact; no absent-record interval is
  observed; and the candidate does not take over uncertain ownership. Map the run to the named risk
  (a stale retained record blocks startup while blind replacement can admit two writers/pollers) and
  to the exact PR head artifact. Limits: one run, plus only a correction after a real failure;
  disposable host and state only, never live. Not covered by this single run and left unverified:
  the separate ordinary Windows-reboot case, a real OpenCode client, and the user's installed
  package. Covers R1 (abrupt-exit scenario), R6 and R7 in the real boundary.

## 13. Independent candidate review

- [ ] 13.1 Independent review of the exact candidate. Owner: independent reviewer dispatched by CoS.
  Prerequisites: 10-12. Work: review the exact head for requirement-to-evidence coverage, fail-closed
  boundaries, exclusion/replacement correctness and absence of live-state exposure. Findings inside
  the agreed scope are corrected in the owning row (2-12) and only affected checks are rerun; that is
  corrective work in the same sequence, not an extra review gate. Verify: a recorded review result
  tied to the exact head; unresolved findings keep the relevant row blocked and are never reported
  as passed.

## 14. Declared spec-author delta review

- [ ] 14.1 Delta review by the declared author. Owner: `@product-manager` via CoS. Prerequisites:
  13. Work: confirm the delta and implemented behavior still match the accepted scenarios, with no
  scope expansion and no edited acceptance criteria. Verify: recorded acceptance, or one precise
  correction routed to its owner before archive.

## 15. Baseline reconciliation, archive, links and one PR

- [ ] 15.1 Finalize and deliver through one implementation PR. Owner: SE. Prerequisites: 13-14.
  Work: run `openspec archive recover-unreachable-broker-ownership --yes` once on the implementation
  branch with CLI 1.15.0; verify the delta specs merged into `openspec/specs/` and the change folder
  moved to the archive with its content unchanged; repair links only in live referring documents
  outside the archive; update the status log current summary; commit the docs-only finalization.
  Then push and open one PR to `main` from the branch, with the internal-commit/file map, evidence,
  and open gaps in the description. Verify: PR URL, title, target and exact head recorded; the PR
  contains the verified implementation, baseline specs, moved change folder and link repairs;
  canonical post-archive validation and link checks pass; archived content is not edited.

## 16. Closeout handback without merge

- [ ] 16.1 Hand back the exact state and keep the PR open. Owner: SE. Prerequisite: 15. Work: report
  the PR URL, title, target, exact head, check and review results, unresolved conditions, the bounded
  continuation CoS would resume, and the worktree cleanup state (`cleanup-ready` or the exact
  blocker). Do not merge, publish or bump the version. Verify: the report matches the live PR head
  and check state.

## Required checks

Pre-merge (this change's review and readiness):

- `ci` workflow succeeds on the exact reviewed head (Ubuntu 24.04, Node 24.22.2).
- Independent candidate review and declared spec-author delta review are complete on that head.
- The PR contains the authorized CLI archive, merged baseline specs and the moved unchanged change
  folder; archived content is untouched; link repairs are outside the archive.
- Checklist static/build/unit evidence passes; no version or release change is included.

Pre-exposure: none is gated by this PR. Package admission, publication and any release-version
decision remain in their separate process.

Post-deploy (owner, after an authorized deployment, not claimed here): actual ordinary Windows
restart with a real OpenCode client and the installed package. Record the result as verified or
failed; until then it stays unverified.

Deferred / unrun (never counted as passed):

- The separate Windows-reboot acceptance case (step 12 covers only abrupt broker interruption).
- A real OpenCode client and the user's installed package.
- Recovery on other Windows/Node versions, emulation, redirected storage, or other platforms.
- Reproducing the native prebuilt on a second host/toolchain, and npm publish/package admission.

## Requirement traceability

| Governing requirement | Executable rows | Primary evidence |
|---|---|---|
| R1 Normal MCP use recovers enrolled ownership after interruption | 6, 8, 12 | Admission/deadline units, drain units, isolated proof |
| R2 Recovery limited to normal MCP startup | 9 | Entry-point unit cases |
| R3 Enrollment limited to fresh Windows state | 2 | Enrollment units |
| R4 Enrollment persists and limits use to the admitted package | 3, 5 | Record and package units |
| R5 Refuse without a usable admitted package | 2, 3, 5 | Enrollment, record and load-refusal units |
| R6 Verified lifetime exclusion and prior participation | 4, 6, 7, 8, 12 | Lock units, admission units, replacement units, proof |
| R7 Replace only the verified record without an ownership gap | 6, 7 | Adoption and replacement units, proof |
| M1 Shared startup preserves exclusive ownership and client independence | 6, 8, 9 | Concurrency/live-holder units |
| M2 Windows ordinary-access policy unchanged | 4, 8 | No new permission gate in lock/runtime units |

Baseline requirements that must not regress: automatic startup credential and readiness boundaries
(6, 10, 11), automatic startup preserves existing durable work (8, 12), legacy upgrade refusal (3),
concurrent adapters share an owner without registration conflict (9), and Windows state/credential
admission (4, 8).

## Proof environment evidence (established, not inferred)

| Input | State on the desktop host |
|---|---|
| Windows 11 Pro x64 (10.0.26300) | Present |
| Local non-redirected NTFS (`C:`) | Present, healthy NTFS |
| Visual Studio Build Tools 2026, MSVC 14.51.36231 | Present |
| OpenSpec CLI 1.15.0 | Present |
| Ignored disposable scratch (`.scratch/`) | Present in the worktree |
| Node.js 24.22.2 x64 (qualified runtime) | **Absent**; nvm holds 20.11.1, 22.23.1, 26.3.1, 26.13.0. Required for the step 5 load check and step 12 proof. Installing it needs scoped authorization and is not performed in this task. |
| Real installation, bot, Telegram, credentials | Out of scope and not accessed |

## Workflow follow-up (outside tracked progress)

- Merge only under explicit user approval or a scoped authorization covering that PR, after verifying
  the live head and pinning the merge to it.
- After a verified merge, the assigned custodian performs ordinary cleanup of this worktree/branch
  and records the register tombstone and branch disposition.
- Post-deploy owner verification of the Windows-reboot case and the real OpenCode client stays open
  until separately performed.
