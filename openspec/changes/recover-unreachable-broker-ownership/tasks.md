# Implementation tasks - recover-unreachable-broker-ownership

**Finish line:** On a disposable Windows 11 x64 host with the pinned Node.js 24.22.2 x64 runtime and
local non-redirected NTFS, fresh state created and enrolled by the candidate supports guarded
recovery. The implementation covers an abrupt broker exit and, separately, an ordinary Windows
restart: after interruption, the next normal configured OpenCode use starts or reuses one ready
broker on the same state, and the operator completes one new, explicitly authorized approval on the
same journal and private pairing through the existing waiting-call workflow, which returns the
matching approval to the originating call. A saved-decision lookup or replay, a clean stop, a
simulated restart, an open listener or a process launch is not recovery acceptance. Authorized
evidence in this change is unit and static evidence plus one isolated abrupt-interruption proof. The
ordinary Windows-restart case, a real OpenCode client and the installed package remain separate
post-deploy owner obligations and are never counted as passed here. Delivery is one reviewed
implementation PR containing the CLI archive, with no merge in this task.

**Status: Step 21 of 28 - Current (`16.2`, blocked; remaining technical hold now that `16.5` is Done).
`15.1` is now Done: the re-admitted artifact `prebuilds/win32-x64/proceed-ownership.node` at 81,920
bytes and SHA-256 `35f76a1b6d1a8706f4ea4211d0943782c38e55ff1d0e89503f42e9d90b5f054d` loaded clean
from its fixed installed-package path through the maintained loader under the staged official Node
`v24.22.2` win32 x64 runtime, exit 0, and its frozen adapter exposed all five required operations
including the new `observe` (row 15.1 receipt). `13.1` had rebuilt that artifact once on the final
`16.3` native source with the retained portable Node 24.22.2 input and MSVC 14.51.36231, exit 0,
changing it from 78,336 bytes /
`f9af71a53be4223edaa95628d9f8728765fff9b85b112148ed694584e90f2a8d`. `14.1` is Done on those exact
bytes with no manifest change: the `files` allowlist is unchanged, the installed-byte digest binds
exactly one `prebuilds/` entry at that path, hash and length, and the offline isolated
`npm pack --dry-run` listed it with no tarball written. `16.3`
stays Done at the source and focused-unit boundary after the attempt-bound identity correction: the
launching MCP attempt now observes the exact retained record object, conveys its native identity with
the verified bytes through the existing private recovery context, and the child requires and binds
that identity at the commit, so a same-byte swap between the attempt observation and the child
observation refuses. `16.2` is again the sole Current row (step 21 of 28) and remains the remaining
blocked technical hold: the exact handled refusal class is still unverified and needs the separately
authorized fixed-code-only native report, so no diagnostic run or product change was made here. `16.5`
is Done: the declared Product author shortened only the `Normal MCP use recovers enrolled ownership
after interruption` requirement body to 500 ASCII characters with no semantic change, every scenario
and all other requirements are unchanged, and `openspec validate
recover-unreachable-broker-ownership --strict` now exits 0 with no >500-character warning (receipt in
row 16.5). Total 28 executable rows; last row `21.1`.**
Revised governing revision: `9a6c182a0f57175be14b98d80a44dda42f6a2f36` (the three owner edits to
`proposal.md`, `design.md` and `specs/opencode-session-continuation/spec.md`), on the accepted
plan-only revision `f788e9a74e836eed32c3d9b832ab96d2a9b7d070` and target ancestor
`main@30843c396c3db866c63e8c9ee5bc4e610738b91a`. Current governing delta revision:
`9e768edc4be32c1b0f1d1086550d31eaada1f95a` (row `16.5`, the nonmaterial authorized length-only
correction to `specs/opencode-session-continuation/spec.md`; `proposal.md` and `design.md` remain as
at `9a6c182`). Rows 1.1-12.1 and 16.0 Done. Row `16.1` is
superseded and withdrawn: its retained-result acceptance is replaced by the new-approval outcome,
and its crash and diagnostic evidence is retained as history only. Row `16.3` was reopened because
its first-pass binding observed the record object only after admission, and the pinned `design.md`
Normal MCP startup and recovery steps 1 and 3 and the narrow source work require the candidate to be
launched for the launching attempt's exact observation and to recheck that exact prior record object
and bytes through the native commit. The correction is now Done at the local source and unit
boundary; its commit-side observation and focused unit result are retained and extended. Rows `13.1`,
`14.1` and `15.1` were reopened because their recorded prebuilt and clean-load evidence covers the
superseded native source. The `13.1` rebuild, the `14.1` re-admission and the `15.1` clean load are now
Done for this source. The blocked step `16.2` remains unfinished and is the remaining technical hold;
with `16.5` Done it is again the sole Current row: the authorized crash run's successor started once
and failed at its last JS-observed `enrollment-access` boundary with exit 3, before the
JS ownership-record open, journal open, readiness publication or polling. Row `16.5` was independent
of `16.2` and is now Done; it had blocked strict validation, `18.1` and the `19.1` archive gate, and
that structural blocker is cleared. That pre-readiness failure,
the `lifetime.lock` observer correction `3104ffb`, and the two diagnostic repetitions on `0816e03`
and `5a0148b` remain valid evidence of the failure and are not rerun; no refusal class is claimed.
Rows 16.4 (revised isolated new-approval proof), 17.1 (independent review), 18.1 (spec-author delta
review), 19.1 (authorized CLI archive), 19.2 (one PR), 20.1 (CI) and 21.1 (closeout) are Not started.
The ordinary Windows-restart case stays a deferred post-deploy owner obligation with no physical
reboot pass here.

Section 8 is split into three independently finishable source results in real prerequisite order:
the shared effect-claim cell and its synchronous claim protocol (8.1), the exact-child native launch
that creates and transfers that cell (8.2), and the effect wiring that withdraws the queued IPC grant
and the safe refusal (8.3). The first authorized crash attempt (`2f0d125`) failed at setup before any
product work; its test-only root-guard blocker and the deeper stale-adoption source defect (`16.0`)
are corrected. The corrected attempt on `c53e1ba` then reached the live broker and failed at the
test's pre-loss `lifetime.lock` snapshot before any abrupt loss (see rows 16.0 and 16.1 and the
blockers section). The test-only observer defect was corrected in `3104ffb`, and the one authorized
crash case then ran once on that clean candidate: the abrupt loss executed and exactly one successor
started, but the successor exited before journal-open and the post-loss call returned
`BROKER_UNAVAILABLE` (see row 16.1). The crash check has executed; the recovery result failed and
remains blocked. One authorized diagnostic repetition on `0816e03` observed fixed successor exit code
3 and no uncaught code. It added no recovery evidence and did not change the blocked state. Rows
17.1-21.1 are Not started. Row 11.1 recorded the maintained CI selection
decision: the changed existing affected files are already CI-selected, the new units stay local-only
under the recorded workflow-push denial, and no binding contract requires new CI registration.

`8.3` was reopened in this checkpoint after CoS found a prerequisite defect in the first pass: the
recovery path still performed `CreateProcessW` inline on the parent's settlement thread, so a slow
launch could prevent cancellation and expiry from settling independently. The corrected 8.3 evidence
below prepares the closeable claim first and runs the blocking launch as Node-API async work. The
earlier 8.1 and 8.2 evidence is retained. Reachable recovery stays fail closed until the admitted
native artifact carries the asynchronous launch.

After `19.1` archives this change, this file moves into the archive and becomes read-only. Receipts
for `19.2`, `20.1` and `21.1` are recorded on the PR or status log, never by editing archived
content.

## Verified baseline at pickup

- Worktree: `.worktree/implement-recover-unreachable-broker-ownership`
- Branch: `implement/recover-unreachable-broker-ownership`
- Original pickup HEAD: `b9d06507ecaaf29025770e0de2ea671b6a985858` (the first checklist commit). The
  accepted plan-only revision is `f788e9a74e836eed32c3d9b832ab96d2a9b7d070`. The revised governing
  revision is `9a6c182a0f57175be14b98d80a44dda42f6a2f36`, which changes only the three owner files
  in this change and supersedes the earlier acceptance wording; the checklist reconciliation is the
  next commit on top of it.
- Target ancestor: `main@30843c396c3db866c63e8c9ee5bc4e610738b91a` (equals `origin/main`). The
  local root `main` is 7 commits behind and dirty, so it is not a baseline.
- Plan-only commits `badae4290de5465f55f61f492ff6a92ce92fb072` and `f788e9a` add only
  `.openspec.yaml`, `proposal.md`, `design.md` and
  `specs/opencode-session-continuation/spec.md`. The checklist commit `b9d0650` adds only
  `tasks.md`.
- Worktree register: the exact `reserved` row matches path, branch, change ID and baseline
  (verified at pickup).
- OpenSpec CLI `1.15.0`. `openspec validate recover-unreachable-broker-ownership --strict`
  reports valid. Artifacts were 3/4 with only `tasks` absent before the checklist commit.
- Source scope is the pinned baseline above. This sizing correction reuses that scope and does not
  reopen planning or legacy artifacts.

## Working rules for this change

- Automated tests stay pure unit tests in JavaScript/TypeScript with the normal unit runner. They
  must run on Linux CI (Ubuntu 24.04, Node 24.22.2) without PowerShell, Windows APIs, a native
  Windows helper or a Windows compiler. Injected storage, clock, transport and native adapters carry
  the Windows-specific behavior in unit tests.
- Row 16 is the user's explicit single exception: one representative isolated
  interruption proof on a disposable host. It runs once, never against a live
  installation, bot, Telegram account, credential store or real product state. It is not added to CI
  and never becomes a reusable harness. It covers abrupt broker interruption only. It does not cover
  an ordinary Windows restart, a real OpenCode client or the installed package.
- No live broker start on real state, no real credentials, bot or Telegram access, no installation,
  publication, merge or version/release change in this task. Release and package-admission decisions
  stay separate.
- The change keeps the unit-only restriction, the Windows ordinary-access policy and the
  npm-distribution contract unchanged.
- `.github/workflows/ci.yml` triggers only on `pull_request`. It has no `push` trigger. The one PR
  opens in row 19.2, so the workflow can run only after that PR exists and never gates opening it. CI
  registration is row 11.
- Recorded constraint: a prior workflow push was denied. Do not bypass it. If the branch push that
  includes `.github/workflows/ci.yml` is denied, stop and report the exact error to CoS. Do not use
  another credential or path, and do not open the PR with an unregistered CI file.
- The pinned Node 24.22.2 x64 runtime, headers and import library are staged as one official portable
  input under the ignored `.scratch/node-v24.22.2-win-x64-inputs/` path. Nothing is installed and no
  global environment changed. The input is required by rows 13-16 and is retained until the last
  native row; SE is the sole custodian and disposes it with the worktree or after that row. Rows 2-12
  do not depend on it.
- Deferred host and runtime checks stay at the rows and post-deploy obligations they actually
  protect. They are not preconditions for independent source rows.

## 1. Preparation and accepted baseline

- [x] 1.1 Verify and record the accepted plan baseline in the assigned worktree. **Done.** Owner:
  SE. Evidence: worktree HEAD equals `b9d0650`, and `b9d0650` adds only `tasks.md` over the accepted
  plan revision `f788e9a`. `main@30843c39` is an ancestor. The two plan commits add only the four
  plan files. The register `reserved` row matches. Strict OpenSpec validation reports valid.
  Recorded above.

## 2. Fresh-state creation provenance

- [x] 2.1 Write durable new-state creation provenance during `init`. **Done.** Owner: SE. Work:
  in `initializeState`, write a flushed, state-bound creation provenance record through a new
  `src/state/enrollment.js`. Bind it to the trusted state directory and a random non-secret creation
  identifier. The stable-lock generation is created and verified at first enrollment, not here.
  Write it before any ownership record is published. `init` still refuses existing non-empty or
  already initialized state and never enrolls existing or adopted state. Do not verify first-broker
  enrollment in this row. Files: `src/state/enrollment.js` (new), `src/state/store.js`,
  `src/state/paths.js`. Verify: new `tests/enrollment-unit.test.mjs` cases pass with `node --test`
  for provenance creation, atomic and flushed write, repeated-init refusal and existing-state
  refusal. Existing state cannot gain provenance. Covers R3 and the fresh-creation half of R5.
  Prerequisite: 1.1. Blocker: none. This is the smallest independently finishable source row and is
  executable now. Evidence: `src/state/enrollment.js` publishes
  `{schema_version, state_dir, creation_id}` through the maintained `writeFileAtomically` helper,
  and `initializeState` writes it before the configuration and includes it in attempt-owned rollback
  and the shared state verification. `node --test tests/enrollment-unit.test.mjs` -> 4/4 pass.
  `node --experimental-test-module-mocks --test tests/windows-storage-node-unit.test.mjs` -> 83/83
  pass. `node scripts/build.mjs` -> 60 production modules parse. `openspec validate
  recover-unreachable-broker-ownership --strict` -> valid. Local Node v26.13.0, development feedback
  only. No live state, bot or Telegram access. It covers fresh provenance creation, not enrollment
  verification or recovery.

## 3. Native lifetime-exclusion source

- [x] 3.1 Implement the native lifetime-lock source and its injectable JS binding. **Done.**
  Owner: SE. Work: add `native/ownership/` Node-API 8 addon source for a dedicated stable lock
  object. Open the existing object with data-read access, no sharing, open-existing disposition, no
  inheritance, reparse refusal, and handle-relative verified directory, volume-serial and file-ID
  identity. Read and compare the persisted generation. Root the handle outside garbage collection for
  the process lifetime and never inherit or duplicate it. Never unlink the stable lock on normal stop,
  failure or recovery. Add `src/state/lifetime-lock.js` with an injectable adapter,
  `src/state/native-ownership.js` fixed-path loader and the dedicated path in `src/state/paths.js`.
  Verify: new `tests/lifetime-lock-unit.test.mjs` proves acquire, contend, identity-mismatch, refusal
  and release safety through the injected adapter. `node scripts/build.mjs` parses all touched
  sources. No Windows-only module is imported on other platforms. Covers R6 and the unchanged
  Windows ordinary-access constraint in M2. Prerequisite: 1.1. The injected-adapter units and source
  parse do not need a compiler or the pinned runtime. The prebuilt artifact build is row 13.
  Evidence: `native/ownership/proceed-ownership.cc` opens the existing stable lock relative to a
  verified state directory with data-read access, no sharing, open-existing disposition, no
  inheritance and reparse refusal. It returns volume-serial/file-ID identity, reads and compares the
  persisted generation, roots one handle outside garbage collection, and has no delete, rename or
  duplicate path. `src/state/lifetime-lock.js`, `src/state/native-ownership.js` and the
  `lifetime.lock` path in `src/state/paths.js` provide the injectable binding and the fixed
  `prebuilds/win32-x64/proceed-ownership.node` loader. `node --test
  tests/lifetime-lock-unit.test.mjs` -> 15/15 pass (12 top-level tests plus 3 refusal cases).
  Adjacent `tests/enrollment-unit.test.mjs` -> 4/4 and the combined run -> 19/19 pass.
  `node scripts/build.mjs` -> 62 production modules parse. Local Node v26.13.0, development feedback
  only; the pinned Node 24.22.2 runtime is not used or qualified. No native build/load, integration
  run, real state, broker, bot, Telegram or credentials. Prettier is not run in this row because this
  worktree has no installed dev dependencies and no install is authorized; row 12 covers the
  maintained format check. This covers the R6 source binding and the unchanged Windows
  ordinary-access constraint in M2. It does not prove native build/load or restart.

## 4. First broker and pair enrollment verification

- [x] 4.1 Verify exact enrollment at the first broker start, including the `pair` launch path.
  **Done.** Owner: SE. Work: `runPair` can launch the broker through `awaitSecureAvailability` and
  `launchAutomaticBroker` before the pairing challenge. Verify enrollment from the row 2 provenance
  before journal access or polling on that first start. Create or verify the stable lock only for the
  first verified enrollment of fresh state. Require the row 3 binding, trusted state and lock
  identity, and the persisted generation. Refuse incomplete, missing, inconsistent, downgraded,
  legacy, adopted, cleanly stopped and record-absent state without unguarded fallback. Existing,
  adopted, cleanly stopped and record-absent state never enrolls. Files: `src/state/enrollment.js`,
  `src/broker/portable-runtime.js`, `src/cli/main.js`. Verify: extend
  `tests/enrollment-unit.test.mjs` and `tests/windows-storage-node-unit.test.mjs`. One fresh
  first-start admission passes. Each non-fresh class refuses without mutation, journal access or
  poller start. `node --test` passes. Covers R3, R5 and the legacy-upgrade boundary. Prerequisites:
  2.1 (provenance) and 3.1 (native binding). This ordering is the real prerequisite order.
  Evidence: `admitBrokerEnrollment` reads the provenance record through ordinary storage admission,
  refuses malformed, unknown-version, mismatched-directory and incomplete evidence, and returns
  `null` only for genuine non-enrolled state. A valid provenance-only record creates the dedicated
  stable lock create-only with a flushed random generation, opens it through the injected row 3
  binding, and persists the generation plus directory/lock identity in `enrollment.json` before
  returning. Enrolled records verify the persisted generation and identities and never re-enroll. A
  stable lock without provenance, a missing lock on enrolled state, an interrupted first enrollment,
  and a changed generation or identity each refuse without mutation. `startPortableRuntime` runs the
  gate after storage admission and before ownership publication, journal open and poller start, holds
  the lifetime handle through the runtime, and closes it last. `runServe` supplies the loader, so the
  broker that `pair` launches uses the same gate and loads the native package only when enrollment
  evidence exists; unsupported platforms keep ordinary startup. `node --test
  tests/enrollment-unit.test.mjs` -> 18/18 pass. `node --experimental-test-module-mocks --test
  tests/windows-storage-node-unit.test.mjs` -> 93/93 pass, including first-start admission, clean
  restart verification, legacy ordinary startup, and six refusal classes with no journal read,
  ownership record or poller. Adjacent `node --experimental-test-module-mocks --test
  tests/startup-token-environment.test.mjs tests/cold-start-credential-diagnostic.test.mjs` ->
  69/69 pass. `node scripts/build.mjs` -> 62 production modules parse. Local Node v26.13.0,
  development feedback only; the pinned Node 24.22.2 runtime is not used or qualified. No native
  build/load, spawned pair, real state, broker, bot, Telegram or credentials. Prettier is not run in
  this row because this worktree has no installed dev dependencies and no install is authorized; row
  12 covers the maintained format check. Covers the R3/R5 source gate and the legacy-upgrade
  boundary. It does not prove native load, a spawned pair, abrupt interruption or restart; those are
  rows 13-16.

## 5. Participating ownership record version

- [x] 5.1 Publish and read the participating ownership record that binds the exact state.
  **Done.** Owner: SE. Work: add the participating record version binding release, lifetime protocol, state identity,
  lock identity, generation, instance and secure channel. Update participating readers together.
  Refuse schema 1 (legacy), schema 2 (earlier release, not enrolled), malformed, changed or uncertain
  records. Record absence after clean stop never admits enrolled startup. Ordinary non-enrolled
  startup and refusal stay unchanged. Files: `src/state/ownership.js`, `src/state/paths.js`,
  `src/cli/main.js`. Verify: extend `tests/windows-storage-node-unit.test.mjs` and add
  `tests/participating-record-unit.test.mjs`. `node --test` on both passes. Covers R4, R5 and the
  legacy-upgrade boundary. Prerequisites: 3.1 (lock identity) and 4.1 (verified enrollment).
  Evidence: `ownership.js` publishes schema 3 when verified enrollment and the secure channel are
  both present. The record binds `release` (`@meshimize/proceed-mcp@<version>` from the package
  manifest), the `ntfs-no-share-handle-v1` lifetime protocol, state-directory and stable-lock
  `volumeSerial`/`fileId` identities, the persisted generation, the existing instance and the secure
  channel. `readSecureOwnership` validates the exact schema-3 shape and still returns schema 1 and 2
  for their existing ordinary uses. The new `readParticipatingOwnership` refuses schema 1, schema 2
  (earlier release without participating enrollment), a different release, malformed evidence, and
  changed bytes/identity/generation, and reports absence without treating it as participation proof.
  `portable-runtime` publishes schema 3 only under verified enrollment and refuses an enrolled
  non-secure start before ownership or journal work; non-enrolled secure startup still publishes
  schema 2. `local-client` accepts the participating schema for the secure exchange while keeping
  the legacy refusal. `path` resolution needed no change beyond the existing `broker.lock` and
  `lifetime.lock` entries, and `main.js` needed no change because `secureRecordOrThrow` already
  accepts every non-legacy secure record and defers participation to the guarded runtime.
  `node --experimental-test-module-mocks --test tests/windows-storage-node-unit.test.mjs
  tests/participating-record-unit.test.mjs` -> 113/113 pass (95 extended windows-storage cases plus
  18 new record cases). `node --test tests/participating-record-unit.test.mjs` -> 18/18 pass.
  Affected adjacent: `authenticated-readiness-deadline`, `ordinary-exchange-deadline`,
  `wait-exchange-deadline` and `local-client-abort` -> 67/67 pass; `startup-token-environment` and
  `cold-start-credential-diagnostic` -> 69/69 pass; `concurrent-owner-adapters-unit`,
  `portable-wait-unit` and `portable-execution-cancel` -> 92/92 pass. `node scripts/build.mjs` -> 62
  production modules parse. `openspec validate recover-unreachable-broker-ownership --strict` ->
  valid. Local Node v26.13.0, development feedback only; the pinned Node 24.22.2 runtime is not used
  or qualified. Prettier is not run because this worktree has no installed dev dependencies and no
  install is authorized; row 12 covers the maintained format check. No native build/load, real
  state, broker, bot, Telegram, credentials or `pair` run. The non-CI scheduling spikes
  `tests/portable-runtime-scheduling.test.mjs` and `tests/portable-scheduling-callbacks.test.mjs`
  fail on this host, and the recorded `SCHED-CORRUPT` failure reproduces with the row edits stashed on
  unmodified HEAD, so they are pre-existing environment/runtime failures, not row 5.1 regressions;
  they are not in the maintained CI file lists and remain unverified here. Covers R4, R5 and the
  legacy-upgrade boundary. Retained-record replacement stays for rows 6-8.

## 6. Normal-MCP recovery admission

- [x] 6.1 Admit recovery only through normal configured MCP startup with one bounded attempt. Owner:
  SE. Work: reuse a matching healthy broker first. Admit one recovery candidate only for a valid
  retained participating record plus a definite connection refusal. Treat unreachability as
  admission to check, never as ownership. Fail closed on unrelated listeners, identity or
  authentication conflicts, mismatched records and uncertain state. One launch per attempt. Share
  the per-adapter attempt and allow a later normal call to attempt again. Keep the original
  150-second budget across discovery, launch and authenticated readiness without resetting it at
  handoff. Keep authenticated reuse and fail-closed results ahead of credential reports. Files:
  `src/broker/availability.js`, `src/cli/main.js`. Verify: extend
  `tests/authenticated-readiness-deadline.test.mjs` and add `tests/recovery-admission-unit.test.mjs`.
  One launch per attempt, reuse-first and fail-closed cases pass. `node --test` on both passes.
  Covers R1, R6 (deadline and uncertainty), R7 (adoption) and M1 (live holder not displaced).
  Prerequisite: 5.1. **Done.** Evidence: `awaitSecureAvailability` keeps reuse-first adoption of an
  authenticated matching broker. A separate `admitRetainedRecovery` option, set only by the normal
  `runMcp` startup, splits a retained participating (schema 3) record that is not reachable from a
  live listener that is still starting. Only a definite `ECONNREFUSED` occupancy observation after
  an authenticated unreachable exchange, with the exact record bytes and release revalidated through
  `readParticipatingOwnership`, admits one launch. A legacy (schema 1), earlier secure (schema 2),
  changed, mixed-release, occupied or indeterminate observation never launches; a starting or
  draining listener is waited on and never displaced; conflicts and mismatches fail closed before
  any launch. `runMcp` now shares one in-flight attempt, reports a settled failure through the next
  broker-dependent call, and lets a later normal call start a fresh bounded attempt, so one call
  never double-launches. The absolute startup deadline still travels to the child unchanged.
  `node --test tests/recovery-admission-unit.test.mjs tests/authenticated-readiness-deadline.test.mjs`
  -> 27/27 pass (8 new recovery-admission cases plus the extended readiness suite, including the new
  not-ready live-holder case). Affected adjacent:
  `node --test tests/concurrent-owner-adapters-unit.test.mjs tests/portable-wait-unit.test.mjs
  tests/participating-record-unit.test.mjs tests/recovery-admission-unit.test.mjs
  tests/authenticated-readiness-deadline.test.mjs tests/ordinary-exchange-deadline.test.mjs
  tests/wait-exchange-deadline.test.mjs tests/local-client-abort.test.mjs` -> 184/184 pass.
  `node --experimental-test-module-mocks --test tests/windows-storage-node-unit.test.mjs` ->
  95/95 pass. `node --experimental-test-module-mocks --test tests/startup-token-environment.test.mjs
  tests/cold-start-credential-diagnostic.test.mjs` -> 69/69 pass. `node scripts/build.mjs` -> 62
  production modules parse. `openspec validate recover-unreachable-broker-ownership --strict` ->
  valid. Local Node v26.13.0, development feedback only; the pinned Node 24.22.2 runtime is not used
  or qualified. No native build/load, real state, broker, bot, Telegram, credentials, spawned
  candidate or `pair` run. Prettier is not run because this worktree has no installed dev
  dependencies and no install is authorized; row 12 covers the maintained format check. Covers the
  R1 normal-MCP admission, R6 deadline/uncertainty, R7 adoption and M1 live-holder-not-displaced
  source boundaries. Retained-record replacement (7.1), cancellation and deadline settlement (8.1)
  and entry-point restrictions (10.1) stay in their own rows.

## 7. Atomic replacement without an ownership gap

- [x] 7.1 Replace only the exact verified record through a bound native replacement. Owner: SE.
  **Reopened as the then-current prerequisite defect in the first pass.** The first pass completed
  the surrounding checks but left two source gaps against the pinned plan, so its Done mark is
  withdrawn. (a) `replaceExactOwnershipRecord` defaulted to Node's path-based `rename(staged,
  lockFile)`, an unbound pathname operation. (b) No commit-bound publication existed between the
  verified exclusion and the replacement. Pinned `design.md` -> Normal MCP startup and recovery
  steps 3-4 require the replacement to be "bound to the verified directory and target" with "no
  unbound pathname operation" and durable publication before the broker can act. The delta
  requirement `Recovery replaces only the verified record without an ownership gap` and its
  `Interruption during replacement does not create an ownership gap` scenario require the same. This
  is missing source, not merely missing native qualification. Actual order: this correction was
  Current because rows 8-10 build on a correctly bound commit boundary. Work: add the
  `replaceOwnershipRecord` export to `native/ownership/proceed-ownership.cc`. It opens the state
  directory through the existing verified, reparse-refusing, per-component handle walk and requires
  its volume-serial/file-ID identity to equal the retained enrollment identity. It opens the target
  and the staged successor relative to that directory handle, refuses a redirected, multi-link or
  non-regular object, compares the target bytes with the exact retained bytes at the commit
  boundary, and performs one replace-if-exists rename whose parent is that directory handle. It
  flushes the directory handle before reporting publication and re-verifies the target identity
  afterwards. Expose the export through `src/state/native-ownership.js` and require it in
  `replaceExactOwnershipRecord`, which refuses when the bound binding is absent and has no pathname
  fallback. The runtime recovery seam passes the binding and refuses without it. The post-restart
  rule is unchanged: missing ownership is accepted as clean only with verified enrollment, exclusion
  and a publication/release invariant that rules out lost ownership for a broker that could act.
  Otherwise the record is absent and ambiguous records are refused. Verified-enrollment admission
  stays in rows 4-6 and the release invariant stays in 9.1; this row only keeps the replacement from
  creating an absent-record interval. Files:
  `src/state/ownership.js`, `src/state/native-ownership.js`,
  `native/ownership/proceed-ownership.cc`, `src/broker/portable-runtime.js`
  (`src/state/lifetime-lock.js` is reused unchanged). Verify: extend
  `tests/recovery-replacement-unit.test.mjs` and `tests/windows-storage-node-unit.test.mjs`. One
  replacement whose request carries the verified directory path, the single-component target and
  staging names, the expected directory identity and the exact prior bytes; no absent-record
  interval; prior-record survival before commit; refusal on change; refusal when the bound binding is
  absent or fails; no pathname rename in `src/state/ownership.js`. `node --test` on both passes.
  Covers R6 (interruption during replacement) and R7. Prerequisite: 6.1. The injected units prove
  the JS request and the no-fallback refusal only. Native build/load and reboot persistence stay
  unqualified in rows 13-16. **Retained evidence from the first pass (still valid):**
  `replaceExactOwnershipRecord` requires the exact retained bytes, generation, state and lock
  identity and the still-held lifetime session. It re-verifies the prior record before staging and
  at the commit boundary, runs the admission gate there, stages and flushes a complete successor in
  a unique `.tmp-` sibling, ignores staging siblings as ownership, refuses an absent, changed, legacy
  or mixed-release record without retargeting, and shares the exact-instance release with a fresh
  acquisition. `requireHeldExclusion` refuses a closed or mismatched session before staging.
  `node --test tests/recovery-replacement-unit.test.mjs` -> 8/8 pass.
  `node --experimental-test-module-mocks --test tests/windows-storage-node-unit.test.mjs` -> 99/99
  pass. Those counts are the first-pass state of the same files; the counts below supersede them.
  **Correction evidence - Done.** The addon exports `replaceOwnershipRecord`. It re-opens the
  state directory through the verified, reparse-refusing per-component handle walk with the ordinary
  write access the rename and directory flush need, and refuses unless its volume-serial/file-ID
  identity equals the retained enrollment identity. The target and the staged successor are opened
  by single-component name relative to that directory handle; a redirected, multi-link or
  non-regular object is refused, and the target bytes are compared with the exact retained bytes at
  the commit boundary. One `NtSetInformationFile` `FileRenameInformationEx` call with `RootDirectory`
  set to the verified directory handle and replace-if-exists then publishes the staged name.
  `FlushFileBuffers` on that directory handle reports publication, and the published name is
  re-opened and matched to the staged object identity. A refused, changed, redirected, unsupported
  or unpublished commit rejects the attempt. `native-ownership.js` requires all three exports of the
  one fixed-path artifact and exposes `replace`. `replaceExactOwnershipRecord` requires that binding
  and refuses with `LIFETIME_LOCK_UNAVAILABLE` when it is absent, before staging and with no
  pathname fallback. The runtime recovery seam passes the binding and refuses without it.
  `node --test tests/recovery-replacement-unit.test.mjs` -> 13/13 pass (bound request shape,
  prior-record survival, changed and absent refusal, the refusal cases, missing/failing/unpublished
  binding, and a source assertion that the module has no pathname rename). `node --test
  tests/lifetime-lock-unit.test.mjs` -> 15/15 pass (the loader accepts exactly the three exports,
  refuses a binary without the replacement export, and source assertions cover the bound rename and
  directory flush). `node --experimental-test-module-mocks --test
  tests/windows-storage-node-unit.test.mjs` -> 100/100 pass (the runtime replacement asserts the
  bound request and that no pathname rename or unlink touches the record; the refusal table gains an
  unbound case). Focused affected: `node --test tests/recovery-replacement-unit.test.mjs
  tests/participating-record-unit.test.mjs tests/lifetime-lock-unit.test.mjs
  tests/enrollment-unit.test.mjs tests/recovery-admission-unit.test.mjs` -> 72/72 pass. Adjacent:
  `node --test tests/authenticated-readiness-deadline.test.mjs
  tests/ordinary-exchange-deadline.test.mjs tests/wait-exchange-deadline.test.mjs
  tests/local-client-abort.test.mjs tests/concurrent-owner-adapters-unit.test.mjs
  tests/portable-wait-unit.test.mjs` -> 158/158 pass; `node --experimental-test-module-mocks --test
  tests/startup-token-environment.test.mjs tests/cold-start-credential-diagnostic.test.mjs` -> 69/69
  pass. `node scripts/build.mjs` -> 62 production modules parse. Local Node v26.13.0, development
  feedback only; the pinned Node 24.22.2 runtime is not used or qualified. No native build/load,
  real state, broker, bot, Telegram, credentials, spawned candidate or `pair` run. Prettier is not
  run because this worktree has no installed dev dependencies and no install is authorized; row 12
  covers the maintained format check. The directory flush is an attempted durable publication, not
  proof of survival across a Windows restart, and no Win32 or restart behavior is claimed here;
  rows 13-16 keep that qualification. Cancellation settlement is 8.1, drain/release under exclusion
  is 9.1, and entry-point restrictions are 10.1.

## 8. Admission-boundary cancellation and deadline settlement

Section split (in-place checklist correction, 2026-12-12). The prior single row proved a per-attempt
IPC grant, and that transport is message delivery order, not effect submission: a grant decided while
the parent was active can reach the child after the caller cancelled, and a spawned child is not a
submitted replacement. The owner-selected interface is one unnamed bounded non-executable shared cell
with the shared original monotonic deadline, a fully synchronous claim at each actual effect, and an
exact-child native launch that transfers that cell. The three source results are independently
finishable and ordered by real prerequisite: the claim protocol (8.1), the native exact-child launch
and transfer (8.2), then the effect wiring that withdraws the safe refusal (8.3). The current safe
refusal stays in force until 8.3 is implemented and its units pass; no retained recovery is wired
before the claim invariants exist.

- [x] 8.1 Implement the shared effect-claim cell and its synchronous claim protocol. **Done.**
  Owner: SE. Work: add `src/broker/effect-claim.js`. It owns one fixed 64-byte cell: a
  little-endian `control` word (bit 0 CLOSED, bits 1-3 one-shot claims for replacement, journal, and
  readiness plus worker start), magic, version, a 16-byte attempt tag from the exact private attempt,
  and one 64-bit shared monotonic deadline. The launching attempt creates the cell through an
  injected adapter, publishes the body before the magic, and closes it synchronously at the
  cancellation or expiry effect with one interlocked OR of CLOSED; an abort binding does the same at
  the cancellation effect. The child side validates magic, version and attempt tag, reads the
  original deadline from the cell only, and performs one fully synchronous compare-and-set per
  boundary immediately before its effect: a closed cell, a repeated boundary, a mismatched attempt or
  an expired shared deadline refuses with no effect. The module imports no IPC or Node clock, reads
  no environment value, accepts no caller-supplied deadline, and has no wall-clock fallback. Files:
  `src/broker/effect-claim.js` (new). Verify: add `tests/effect-claim-unit.test.mjs` with injected
  cell and clock; prove the parent observes claimed boundaries for uncertainty reporting, a close
  before a claim and a close that wins the interlocked decision both suppress the effect without
  setting a claim bit, a second contender for a boundary loses, each boundary is one-shot, the
  deadline is read from the cell, malformed cells/adapters/attempts/clock refuse, and the decision is
  synchronous and portable by source assertion. `node --test tests/effect-claim-unit.test.mjs`
  passes. Prerequisite: 7.1 (the bound replacement primitive the wiring will gate). No native source,
  compiler, pinned runtime, IPC or real shared memory is needed. Retained recovery stays withheld.
  Covers R6 and the `Startup ends at its original deadline` and `A transition does not prove
  readiness or rollback` scenarios at the decision semantics only. Evidence: `effect-claim.js` owns
  the fixed 64-byte layout (`control`, magic, version, reserved, 16-byte attempt tag, 64-bit
  deadline), parent `createEffectClaim`/`close`, child `openEffectClaim`/`claim`, and
  `closeEffectClaimOnCancel`. The parent publishes the body before the magic and closes with one
  synchronous interlocked OR of CLOSED. `claim` validates magic, version and the exact attempt tag,
  reads the deadline from the cell only, checks the shared monotonic deadline immediately before one
  synchronous compare-and-set, and refuses with a secret-free `BROKER_UNAVAILABLE` without setting a
  bit on a closed cell, a repeated boundary or expiry; it returns no promise. The module imports no
  Node IPC or clock and reads no environment value. `node --test tests/effect-claim-unit.test.mjs` ->
  11/11 pass. Focused adjacent `node --test tests/effect-claim-unit.test.mjs
  tests/launch-admission-unit.test.mjs tests/recovery-admission-unit.test.mjs
  tests/recovery-replacement-unit.test.mjs tests/lifetime-lock-unit.test.mjs` -> 69/69 pass. `node
  scripts/build.mjs` -> 64 production modules parse. `openspec validate
  recover-unreachable-broker-ownership --strict` -> valid. Local Node v26.13.0, development feedback
  only; the pinned Node 24.22.2 runtime is not used or qualified. Prettier is not run because this
  worktree has no installed dev dependencies and no install is authorized; row 12 covers the
  maintained format check. No native source, compile or load, no real shared memory, no live state,
  broker, bot, Telegram, credentials, PR, archive, merge or publish. Retained recovery stays withheld.
  This covers the decision semantics only; 8.2 adds the exact-child binding and 8.3 the effect wiring,
  and rows 13-16 keep real timing, native replacement and reboot persistence. Blocker: none.

- [x] 8.2 Implement the exact-child native launch and shared-cell transfer source. **Done.**
  Prerequisite: 8.1. Owner: SE. Work: extend `native/ownership/proceed-ownership.cc` with one
  `launchOwnershipChild` export. It creates the unnamed bounded non-executable section with
  `CreateFileMappingW` (`PAGE_READWRITE`, no execute), starts the child detached with
  `CreateProcessW` (no shell, no inherited lifetime-lock handle), duplicates the section handle and a
  `SYNCHRONIZE`-only parent process handle into that exact child with `DuplicateHandle`, and writes
  one bounded private bootstrap frame to the child's stdin that carries only the child-local section
  handle, the child-local parent handle and the expected attempt identity. No value travels in
  arguments or the environment, the exact child is the only target, and the parent never waits for
  launch I/O or child exit. Expose the required export through `src/state/native-ownership.js` and
  add `src/state/native-launch.js` with an injectable adapter and a portable refusal when the export
  is absent. Files: `native/ownership/proceed-ownership.cc`, `src/state/native-ownership.js`,
  `src/state/native-launch.js` (new). Verify: extend `tests/lifetime-lock-unit.test.mjs` for the new
  required export and add injected-adapter cases for the bootstrap frame shape, the exact-child
  handle set, bounded frame size, missing-export refusal and the absence of any attempt value in
  arguments or environment; source assertions cover `CreateFileMappingW`, `CreateProcessW`,
  `DuplicateHandle` with only `SYNCHRONIZE` for the parent handle, no lifetime-lock inheritance and
  no execute permission on the section. `node --test` passes. Covers R6 and the exact-child binding
  half of the deadline paragraph. Prerequisite: 8.1 because the frame carries the 8.1 cell. Native
  build and load stay rows 13-15; no compiler or pinned runtime is used here. Blocker: none.
  Evidence (source commit `a9f7c71`): the addon opens one unnamed 64-byte section with
  `CreateFileMappingW(INVALID_HANDLE_VALUE, nullptr, PAGE_READWRITE, 0, 64, nullptr)` and no
  execute permission anywhere. It maps the section, writes the 8.1 cell body (control, version,
  attempt tag, shared deadline) and then the magic with `InterlockedExchange`, before any child
  exists. It starts the exact child with `CreateProcessW` by direct executable path
  (`EXTENDED_STARTUPINFO_PRESENT | CREATE_SUSPENDED | DETACHED_PROCESS`, no shell, no custom
  environment block), constrains inheritance to the bootstrap stdin pipe and NUL with
  `PROC_THREAD_ATTRIBUTE_HANDLE_LIST`, and never lists or duplicates `g_lock_handle`. It
  duplicates only the section handle and a `SYNCHRONIZE`-only parent process handle into that
  child, writes one fixed 48-byte `BootstrapFrame` (magic `PXBF`, version, length, child-local
  section handle, child-local parent handle, 16-byte attempt tag) to the child's stdin, then
  resumes the child and closes its own process, thread and section handles without waiting. A
  failure before resume terminates only this attempt's suspended child. The receipt exposes the
  parent-side `readUInt32` (interlocked read) and `orUInt32` (one `InterlockedOr`) over the
  mapping; the mapping is unmapped at environment teardown. `native-ownership.js` requires
  `launchOwnershipChild` and exposes `launch`; a binary without it is refused with
  `LIFETIME_LOCK_UNAVAILABLE`. `native-launch.js` builds the cell image from the 8.1 constants
  (magic last), rejects an attempt identity in any argument, sends only
  `{command, args, cwd, attempt, cellImage}` with no handle and no environment, requires absolute
  Windows paths and a bounded argument array, and refuses an absent export, a non-48-byte frame,
  a handle set other than `section, parent`, a different attempt, an invalid pid or a cell without
  the two parent operations with `BROKER_UNAVAILABLE`. `node --test
  tests/native-launch-unit.test.mjs tests/lifetime-lock-unit.test.mjs
  tests/effect-claim-unit.test.mjs tests/launch-admission-unit.test.mjs
  tests/recovery-admission-unit.test.mjs tests/recovery-replacement-unit.test.mjs
  tests/enrollment-unit.test.mjs` -> 95/95 pass (8 new launch cases plus the extended loader and
  source assertions, 72 focused adjacent). `node scripts/build.mjs` -> 65 production modules
  parse. `openspec validate recover-unreachable-broker-ownership --strict` -> valid. Local Node
  v26.13.0, development feedback only; the pinned Node 24.22.2 runtime is not used or qualified.
  No native compile or load, no Windows API execution, no real shared memory, process launch,
  state, broker, bot, Telegram, credentials, PR, archive, merge or publish. Prettier is not run
  because this worktree has no installed dev dependencies and no install is authorized; row 12
  covers the maintained format check. The seam is not imported by any production module and no
  recovery effect is wired, so retained recovery stays withheld. Covers R6 and the exact-child
  binding half of the deadline paragraph at the source boundary only; real timing, native
  build/load and restart stay rows 13-16. Blocker: none.

- [x] 8.3 Wire the shared claim into each recovery effect and withdraw the safe refusal. **Done after
  a prerequisite correction.** Prerequisites: 8.1 and 8.2 (satisfied). Owner: SE. Work: replace the queued IPC
  `launch-admission` grant on the retained-record path with the 8.1 claim. Successor replacement
  submission, journal access, and readiness plus worker start each take one claim as the last
  synchronous step before the effect. The parent closes the cell synchronously at cancellation,
  expiry and settlement. Settlement reports uncertainty when the replacement claim is set and the
  outcome is unknown, and never claims rollback. Remove the safe refusal and the
  withdrawn-observation refusal only after the 8.1 and 8.2 invariants are implemented in source. The
  ordinary absent-record launch, its exact-child binding and the legacy and refusal behavior change
  only where the shared claim is the required guard. Files: `src/broker/availability.js`,
  `src/broker/portable-runtime.js`, `src/broker/launch-admission.js`, `src/cli/main.js`,
  `src/state/ownership.js`, `src/state/native-launch.js`. Verify: extend
  `tests/launch-admission-unit.test.mjs`, `tests/recovery-admission-unit.test.mjs`,
  `tests/authenticated-readiness-deadline.test.mjs`,
  `tests/windows-storage-node-unit.test.mjs`, `tests/recovery-replacement-unit.test.mjs` and
  `tests/effect-claim-unit.test.mjs`; prove a parent cancellation or expiry that closes the cell
  suppresses each named effect, leaves the prior record untouched and starts no journal or poller,
  and that the child refuses without a transferred cell. `node --test` on the affected files passes.
  Covers R6 and both named scenarios. Real IPC timing, native replacement and reboot persistence stay
  rows 13-16. Blocker: none. **Correction evidence - Done.** CoS found that the first pass still
  called `launchOwnershipChild` synchronously from `availability.js` and that the addon ran
  `CreateProcessW` inline in the exported N-API call, so a slow launch held the parent's event-loop
  settlement thread and the original timer or cancellation could not settle independently. The
  corrected boundary is two-phase. `prepareOwnershipLaunch` synchronously creates only the bounded
  shared cell and returns the parent's closeable claim plus an asynchronous `start`. The addon's
  exported `launchOwnershipChild` now publishes that cell and returns the ticket without creating a
  process. `start` queues one Node-API async work item; `CreateProcessW`, the two handle duplicates,
  the bootstrap frame write and `ResumeThread` run in `ExecuteOwnershipLaunch` on the worker thread.
  The parent binds `closeEffectClaimOnCancel` to the owned claim before it calls `start`, so
  cancellation and expiry close the cell without waiting for launch or bootstrap. A close observed
  before `ResumeThread` terminates the suspended child, and `CompleteOwnershipLaunch` re-reads the
  control word before resolving, so a late completion rejects with `BROKER_UNAVAILABLE` instead of
  admitting the child. `availability.js` observes the launch promise without awaiting it and ignores
  a completion after settlement (`settled`); a pre-settlement rejection is surfaced at the normal
  admission gate. `main.js` now passes the exact installed Node runtime (`process.execPath`) as
  `CreateProcessW`'s application and this package's entry point as the first child argument
  (`[packageEntryPoint(), ...args]`), matching the ordinary
  `spawn(process.execPath, [entry, ...args])` launch. The shared deadline remains
  `process.hrtime.bigint()` on both sides: libuv derives it from the system-wide high-resolution
  monotonic source (QueryPerformanceCounter on Windows), so the parent write and the child read share
  one origin. The prebuilt artifact is not rebuilt here, so an artifact that still exposes only the
  synchronous receipt has no asynchronous `launch` and reachable recovery is refused
  (`prepareOwnershipLaunch` requires `prepared.launch`). `portable-runtime.js` keeps the 8.1 claim as
  the last synchronous step before `Journal.open`, readiness publication and worker start, and
  `claimCommit: () => claim.claim('replacement')` as the last synchronous step before the bound
  replacement. Verified: `node scripts/build.mjs` -> 65 production modules parse. `openspec validate
  recover-unreachable-broker-ownership --strict` -> valid. `node --test
  tests/effect-claim-unit.test.mjs tests/native-launch-unit.test.mjs
  tests/launch-admission-unit.test.mjs tests/recovery-admission-unit.test.mjs
  tests/recovery-replacement-unit.test.mjs tests/authenticated-readiness-deadline.test.mjs
  tests/lifetime-lock-unit.test.mjs` -> 107/107 pass. The focused mocked case is
  `a slow exact-child launch cannot delay settlement and a late completion cannot relaunch or
  authorize effects` in `tests/recovery-admission-unit.test.mjs`: with `budgetMs: 150` the attempt
  times out while the launch promise is still pending, the claim is closed and released, exactly one
  candidate exists, and resolving the late promise afterward adds no launch, observation or exchange.
  The updated `PARENT-RELEASE` case also closes the cell before resolving the asynchronous completion
  and asserts the late result is refused. `node --experimental-test-module-mocks --test
  tests/windows-storage-node-unit.test.mjs` -> 111/111 pass. `node --experimental-test-module-mocks
  --test tests/startup-token-environment.test.mjs tests/cold-start-credential-diagnostic.test.mjs` ->
  70/70 pass. Adjacent `node --test tests/concurrent-owner-adapters-unit.test.mjs
  tests/portable-wait-unit.test.mjs tests/local-client-abort.test.mjs
  tests/ordinary-exchange-deadline.test.mjs tests/wait-exchange-deadline.test.mjs
  tests/participating-record-unit.test.mjs tests/enrollment-unit.test.mjs` -> 175/175 pass. Local Node
  v26.13.0, development feedback only; the pinned Node 24.22.2 runtime is not used or qualified. No
  native compile or load, no real shared memory, process launch, state, broker, bot, Telegram,
  credentials, PR, archive, merge or publish. Prettier is not run because this worktree has no
  installed dev dependencies and no install is authorized; row 12 covers the maintained format check.
  The ordinary absent-record launch keeps its existing detached spawn and private IPC admission; only
  the retained-record recovery path uses the shared claim, and the child refuses without a transferred
  cell. Real timing, native build/load and restart stay rows 13-16. Blocker: none.

### Retained section history (non-executable)

- `2ccb03e` withdrew the environment-only production recovery authority: `run serve` refuses an
  unbound recovery observation before it constructs a runtime.
- `47937b2` bound attempt admission to the submission boundaries through one private per-child IPC
  channel and answered each request synchronously from `ensureActive`.
- `b7b6ecc` withdrew the queued-grant recovery effect wiring after the mismatch was confirmed: a
  GRANT decided while the parent was active can be delivered after cancellation, and receipt is
  message delivery order, not proof that the OS replacement, journal open or poller start was
  submitted. `runServe` refuses retained-record recovery, availability fails closed with
  `BROKER_INSTANCE_CONFLICT`, and the bound replacement primitive and runtime recovery branch remain
  isolated unit primitives. That refusal is the starting point for 8.1-8.3.

## 9. Exclusion across operation, drain and release

- [x] 9.1 Hold exclusion through journal work, polling and the complete drain. **Done.
  Prerequisites: 7.1 and 8.3 (satisfied).** Owner: SE. Work: hold
  the lifetime handle across journal open, validation, replay, due expiry, readiness and polling with
  the committed cursor. Publish the successor's fresh channel key. Keep the existing authenticated
  `GET /v1/ready` exchange and final matching-instance check. Withdraw readiness, fence admission and
  workers, drain polling, presentation, prompts, expiry, accepted work, journal and listener. Remove
  only the proven record under exclusion, then close the handle last. Preserve the record and report
  incomplete release if exact release is not established. Never force-stop or take over an unrelated
  broker. Files: `src/broker/portable-runtime.js` (and the listener only if needed). Verify:
  affected `tests/windows-storage-node-unit.test.mjs` records and existing portable-runtime unit
  selections pass. Covers M1, R1 (truthful readiness) and R6. Evidence: the runtime `stop()` records
  every drain-step failure instead of swallowing it. A drain that cannot be established preserves
  the ownership record, runs the remaining close steps, keeps the stable lifetime lock held (it is
  never unlinked; process exit releases the OS handle) and reports a fixed secret-free diagnostic.
  Only a complete drain attempts the exact release, and only a `true` result proves the record this
  invocation published was removed; a changed, replaced or unobservable record is preserved and
  reported as an incomplete release. The already-held lifetime handle still spans journal open,
  validation, replay, due expiry, readiness and polling with the committed cursor, and the successor
  fresh channel key, authenticated `GET /v1/ready` exchange and matching-instance check are
  unchanged. The synchronous fence is unchanged: `server.beginDrain()` and all three worker stops run
  before the first await, `ready` is false immediately, and the listener stays available only to
  authenticated control until the final close. The lifetime handle closes
  last, after the complete drain and the release decision; after an incomplete drain it is
  deliberately not closed. `WIN-DRAIN` extends `tests/windows-storage-node-unit.test.mjs` with four
  synthetic portable cases: the synchronous fence and exact close order (`drain` < `telegram-stop` <
  `schedule-stop` < `broker-close` < `server-close` < `record-release` < `lifetime-close`), a
  same-bytes/new-identity record preserved with an incomplete-release report, an unlink failure
  preserved with that report and no private error text, and a poller-drain rejection that preserves
  the record and withholds `lifetime-close` while the remaining drain steps still run.
  `node --experimental-test-module-mocks --test tests/windows-storage-node-unit.test.mjs` -> 116/116
  pass (111 retained plus one suite with four new cases). `node scripts/build.mjs` -> 65 production
  modules parse. `openspec validate recover-unreachable-broker-ownership --strict` -> valid. Local
  Node v26.13.0, development feedback only; the pinned Node 24.22.2 runtime is not used or qualified.
  The unchanged non-CI scheduling spikes are not rerun. No native compile or load, no real shared
  memory, process launch, state, broker, bot, Telegram, credentials, PR, archive, merge or publish.
  Prettier is not run because this worktree has no installed dev dependencies and no install is
  authorized; row 12 covers the maintained format check. Real IPC timing, native build/load and
  restart stay rows 13-16. Blocker: none.

## 10. Entry-point restrictions and concurrent behavior

- [x] 10.1 Restrict retained-record replacement to normal MCP startup and keep live holders safe.
  Owner: SE. Work: `pair`, `status`, `stop`, ordinary `serve` and adapter close never initiate
  retained-record replacement. Every participating entry point that can act on enrolled state takes
  the same lifetime lock or refuses before journal or poller work. A manually started matching
  broker is reused and is not stopped when an adapter closes. Concurrent attempts adopt only the
  authenticated matching winner. A winning record is never replaced, drained or duplicated. Files:
  `src/cli/main.js`, `src/broker/portable-runtime.js`. Verify: extend
  `tests/concurrent-owner-adapters-unit.test.mjs` and `tests/recovery-admission-unit.test.mjs`.
  `node --test` passes. Covers R2 and M1. Prerequisites: 6.1 and 9.1. **Done.** Evidence:
  `runMcp` is the only production caller that passes `admitRetainedRecovery: true`; `pair` calls
  `awaitSecureAvailability` without it, and `status`, `retry`, `stop` and ordinary `serve` never
  launch or replace a retained record. `serve` opens the recovery child only through the
  exact-child `readBootstrapFrame` and the transferred shared cell, so an observation environment
  value alone cannot construct recovery. Both ordinary `serve` branches supply
  `loadEnrollmentAdapter`, so a participating entry point takes the lifetime gate and refuses before
  journal or poller work. `node --test tests/concurrent-owner-adapters-unit.test.mjs
  tests/recovery-admission-unit.test.mjs` -> 29/29 pass (5 added: four entry-point/admission cases
  plus the manual-broker reuse case; the non-opt-in path never calls either launch hook, never
  revalidates participation and leaves the record bytes untouched; concurrent callers adopt the same
  authenticated record with no probe or launch; a manually started broker keeps its pairing,
  committed requests and sibling adapter after one adapter closes and is never stopped). `node
  scripts/build.mjs` -> 65 production modules parse. `openspec validate
  recover-unreachable-broker-ownership --strict` -> valid. Local Node v26.13.0, development feedback
  only; the pinned Node 24.22.2 runtime is not used or qualified. No native build/load, real shared
  memory, process launch, real state, broker, bot, Telegram, credentials, PR, archive, merge or
  publish. Prettier is not run because this worktree has no installed dev dependencies and no
  install is authorized; row 12 covers the maintained format check. Covers R2 (entry-point
  restriction) and M1 (manual-broker reuse, authenticated-winner reuse, no replacement or
  duplication at this seam). The ordinary Windows-restart case, native load and CI stay rows 11-20
  and are never counted as passed here. Blocker: none.

## 11. Maintained CI unit coverage registration

- [x] 11.1 Record the maintained CI selection for the warranted new unit coverage. **Done -
  reconciled to the recorded workflow denial.** Owner: SE. Original planned work: add the new and
  affected unit files to the explicit file lists in `.github/workflows/ci.yml` so they run on Ubuntu
  24.04 with Node 24.22.2 while keeping the existing pins, permissions, check identity and
  scripts-disabled dependency install. Decision: the changed existing affected files are already
  selected by the unchanged workflow, and the warranted new files stay local-only reproducible
  evidence because registering them is the only route into this explicit-list workflow and that
  requires a `.github/workflows/ci.yml` change. A prior workflow-file push was denied under the same
  credential (#29). No changed authority evidence exists, so no workflow write or push was attempted.
  No other credential or path was used, and no workaround was created just to force a green status.
  No binding contract requires new CI registration: the delta spec has no CI, workflow or
  `pull_request` requirement, the design and proposal evidence plan reuse existing tests, and the
  change's required `ci` check is that the maintained workflow succeeds on the PR head, which the
  unchanged explicit lists satisfy. Split recorded. CI-selected changed files:
  `windows-storage-node-unit` (line 44, `--experimental-test-module-mocks`),
  `authenticated-readiness-deadline` (line 60), `concurrent-owner-adapters-unit` (line 32) and
  `startup-token-environment` (line 36). Local-only reproducible new files: `enrollment-unit`,
  `lifetime-lock-unit`, `participating-record-unit`, `recovery-admission-unit`,
  `recovery-replacement-unit`, `effect-claim-unit`, `native-launch-unit` and `launch-admission-unit`.
  Each new file uses only Node built-ins and injected adapters, has no PowerShell, Windows API,
  native helper or compiler dependency, and was run on this host with local Node v26.13.0 in rows
  2-10 (counts recorded there). Row 12 reruns them on the final candidate. Verify:
  `git diff 30843c396c3db866c63e8c9ee5bc4e610738b91a..HEAD -- .github/workflows/ci.yml` is empty,
  so the file is byte-identical to the target-merged content and no new YAML or formatting surface is
  introduced. A grep confirms the four changed existing files are selected and the eight new files
  are absent. No CI run is claimed in this row. The PR-triggered run is proof only in row 20.
  Limitation: the new units will not run in PR CI until a separately authorized workflow-file push
  is possible. That is recorded here, not counted as a CI pass and not a waiver of a binding check.
  Prerequisites: the unit files from rows 2-10 exist (confirmed). No pinned-runtime installation is
  needed locally. Blocker: none for ordinary source rows. The workflow-push permission remains a
  separate recorded constraint for any future workflow change.

## 12. Final local validation evidence

- [x] 12.1 Run the maintained local checks once on the final pre-archive candidate. **Done.** Owner:
  SE. Work:
  run `node node_modules/prettier/bin/prettier.cjs --check .` (restore the pinned dev dependencies
  only if needed), `node scripts/build.mjs`, the affected and new unit files with `node --test`, and
  `openspec validate recover-unreachable-broker-ownership --strict`. Do not repeat a command whose
  relevant inputs are unchanged. Reuse earlier evidence where the relevant inputs are unchanged. Do
  not run the native build, package or load checks here. Those are rows 13-15. Local unit execution
  uses the available Node runtime and records its version. This is development feedback, not
  pinned-runtime proof. The pinned Node 24.22.2 proof is row 20 CI for the changed files already in
  the workflow lists. The new units get local-runtime evidence only, as recorded in 11.1.
  Verify: every command exits 0. Record each command, count, exit status and the Node version used.
  No new harness, PowerShell, Windows API or compiler dependency enters the unit set. Covers the
  unchanged baseline checks and the unit-only restriction. Prerequisites: rows 2-11. Blocker: none.
  This row does not need the pinned runtime. Evidence on the final pre-archive candidate HEAD
  `fe6c47b221fe000ff98d0b200401d4922aaca9de` (clean worktree; only `tasks.md` changed since the 10.1
  source commit `d104ec7`), local Node `v26.13.0`: `node scripts/build.mjs` ->
  `build: 65 production modules parse; bin target(s) bin/proceed-mcp.js ready`, exit 0. `openspec
  validate recover-unreachable-broker-ownership --strict` -> `Change
  'recover-unreachable-broker-ownership' is valid`, exit 0. One grouped `node --test` over the
  affected and new non-mock files (`enrollment-unit`, `lifetime-lock-unit`,
  `participating-record-unit`, `recovery-admission-unit`, `recovery-replacement-unit`,
  `effect-claim-unit`, `native-launch-unit`, `launch-admission-unit`,
  `authenticated-readiness-deadline`, `concurrent-owner-adapters-unit`,
  `ordinary-exchange-deadline`, `wait-exchange-deadline`, `local-client-abort`, `portable-wait-unit`)
  -> tests 287, pass 287, fail 0, exit 0. One grouped `node --experimental-test-module-mocks --test`
  over `windows-storage-node-unit`, `startup-token-environment` and
  `cold-start-credential-diagnostic` -> tests 186, pass 186, fail 0, exit 0. Combined 473 passing unit
  cases, 0 failures, all exit 0. The two documented pre-existing non-CI scheduling spikes
  (`portable-runtime-scheduling`, `portable-scheduling-callbacks`) are not in the maintained selection
  and are not rerun. Formatter check `node node_modules/prettier/bin/prettier.cjs --check .` is
  **unrun**: this worktree has no `node_modules` and no pinned dev dependencies are installed, and no
  install is authorized in this task. Actual CI formatter scope is `.github/workflows/ci.yml` only
  (ci.yml line 25 runs prettier on that file), and `ci.yml` is byte-identical to the target-merged
  content (empty diff over the base), so a full-repo format check is not a CI gate here; it stays
  unrun and is not counted as passed. The row 20 PR-triggered `ci` check remains the authoritative
  workflow gate. No native build, compiler, pinned runtime, real state, broker, bot, Telegram,
  credentials, PR, archive, merge or publish. Covers the unchanged baseline checks and the unit-only
  restriction; this is development feedback, not pinned-runtime proof.

## 13. Windows x64 prebuilt build

- [x] 13.1 Build the Windows x64 prebuilt artifact from the pinned toolchain. **Done - the ordered
  rebuild for the final `16.3` native source ran once in this checkpoint.** The native source contains
  the exact-record observation export (`observeOwnershipRecord`) and the `expectedTargetIdentity`
  commit comparison, so the previously built artifact was stale. The rebuild below used the retained
  pinned portable input. This row is complete; the artifact bytes changed, so row `14.1` re-admission
  and row `15.1` clean load became necessary, and `14.1` was then completed on these exact bytes and
  `15.1` is now Done on them. The earlier build evidence at the end of
  this row covers the superseded source and is retained as history only. Owner: SE.
  Work given at pickup: build `prebuilds/win32-x64/proceed-ownership.node` with `NAPI_VERSION=8`
  before packing. Ship no `binding.gyp`, install hook, download or compiler fallback. Keep other
  platforms inert. Prerequisites: 3.1 and MSVC build tools (present: VS Build Tools 2026, MSVC
  14.51.36231), plus the exact Node 24.22.2 runtime, headers and import library (now staged as the
  verified portable input described below). Evidence: no first-party build recipe existed, so this
  row adds the narrow recipe `scripts/build-native-win32-x64.mjs`. It invokes `cl.exe` from an
  already-open MSVC x64 developer shell with an explicit header directory and import library, refuses
  when `cl.exe`, the header or the import library is missing, and has no download, install, hook,
  harness or compiler-fallback path. Object, import-library and disassembly files stay in the ignored
  `.scratch/native-ownership-build/`. Inputs: the official portable Node v24.22.2 win-x64 runtime and
  headers under `.scratch/node-v24.22.2-win-x64-inputs/` (`node-v24.22.2-win-x64/node.exe`,
  `node-v24.22.2/include/node/`, `win-x64/node.lib`). The official `SHASUMS256.txt` entries match the
  staged archives: zip `ca1bff5d8ead13c9f2ea404a176db46bd430704d5b5113734049fa365e7799e2`, headers
  `c5cc7d27906f5b22405a24726a05b9a20c728360225aebed284836c4ae315af5`. The runtime reports
  `v24.22.2 x64` (`process.versions.napi` 10, `modules` 137). Nothing was installed and no global
  environment changed. Command run inside `vcvars64.bat` (VS Build Tools 2026, MSVC 14.51.36231) with
  that pinned `node.exe`:
  `cl /nologo /LD /MD /O2 /W3 /EHsc /std:c++17 /utf-8 /DNAPI_VERSION=8 /I<node include> /Fo<scratch obj dir>\ /Fd<scratch>\proceed-ownership.pdb native/ownership/proceed-ownership.cc /link /DLL /OUT:prebuilds/win32-x64/proceed-ownership.node /IMPLIB:<scratch>\proceed-ownership.lib <node.lib> ntdll.lib`
  This is the flag set the maintained recipe prints and runs, unchanged from the earlier build; only
  the source content differs. No flag or input changed in this checkpoint.
  **Rebuild receipt - Done (this checkpoint).** Source actually compiled:
  `native/ownership/proceed-ownership.cc` as checked out at checkpoint HEAD `0eacf54` (last source
  change `a798d7f`), 92,868 bytes, SHA-256
  `d1ecdc875feb11892d67cb2499c5da34b5f58f798261567f416958555062b473` (git blob
  `661ee389f7b5483cbd4d9d195290a2f30d7c9ca9`). The
  superseded build compiled the `ccb24fa` content, 86,732 bytes, git blob
  `3476ce834ea36c02e2a55857d4a395dc191927ac`, so the source identity changed. Input identity rechecked, not assumed: `node-v24.22.2-win-x64.zip` SHA-256
  `ca1bff5d8ead13c9f2ea404a176db46bd430704d5b5113734049fa365e7799e2` and
  `node-v24.22.2-headers.tar.gz` SHA-256
  `c5cc7d27906f5b22405a24726a05b9a20c728360225aebed284836c4ae315af5`, both equal to their official
  `SHASUMS256.txt` entries. Toolchain actually used:
  `C:\Program Files (x86)\Microsoft Visual Studio\18\BuildTools\VC\Auxiliary\Build\vcvars64.bat`,
  where `cl` resolves first to
  `...\VC\Tools\MSVC\14.51.36231\bin\Hostx64\x64\cl.exe` and reports
  `19.51.36248 for x64`. One `cl.exe` with the identical arguments as printed above, one run, exit 0,
  no warnings and no errors, so no source change was needed. The build ran process-local inside that
  one developer shell with the portable `node.exe`; nothing was installed and no global environment
  changed. Artifact: `prebuilds/win32-x64/proceed-ownership.node`, 81,920 bytes, SHA-256
  `35f76a1b6d1a8706f4ea4211d0943782c38e55ff1d0e89503f42e9d90b5f054d`, written 2026-12-13 09:10 local.
  The bytes changed from the superseded 78,336 bytes /
  `f9af71a53be4223edaa95628d9f8728765fff9b85b112148ed694584e90f2a8d`, which is the `14.1`
  re-admission input. `dumpbin` on the exact new file: File Type DLL, `8664 machine (x64)`,
  DLL characteristics `0x160` (NX compatible, dynamic base, high entropy VA), exactly two exports,
  `napi_register_module_v1` and `node_api_module_get_api_version_v1`. Direct PE read of that file:
  PE32+ (`0x20b`), and the code at the second export's RVA `0xAAD0` is `B8 08 00 00 00`
  (`mov eax,8`), so the module reports Node-API 8, the declared floor. Imports are `node.exe`,
  `ntdll.dll` (`NtSetInformationFile`, `NtCreateFile`), `KERNEL32.dll`, `MSVCP140.dll`,
  `VCRUNTIME140.dll`/`VCRUNTIME140_1.dll` and the `api-ms-win-crt-*` DLLs, the same dynamic-CRT set
  as the superseded artifact, with no static CRT. Source-bound static check: the ASCII strings
  `observeOwnershipRecord`, `expectedTargetIdentity` and
  `OWNERSHIP_REPLACE_TARGET_IDENTITY_MISMATCH` are present in this new artifact and absent from the
  superseded 78,336-byte artifact, while `replaceOwnershipRecord` and `launchOwnershipChild` are in
  both, so the `16.3` observation and identity refusal are compiled into this build. Binding them at
  load stays row `15.1`. Covers the build half of R4 and R5 only. Not claimed
  here: package admission (14.1), a clean prebuilt load (15.1), real state, broker, bot, Telegram, an
  install, publish, PR, archive or merge. The retained `.scratch` input is needed through rows 15-16;
  SE is the sole custodian and removes it after the last native row or with the worktree.
  Blocker: none.
  **First build (superseded source; retained as history).** -> exit 0, no warnings and no source
  errors. Artifact then: 78,336 bytes, SHA-256
  `f9af71a53be4223edaa95628d9f8728765fff9b85b112148ed694584e90f2a8d`; `dumpbin` reported File Type
  DLL, `8664 machine (x64)`, DLL characteristics `0x160`, exactly two exports, and the API-version
  function at RVA `0x9E90` was `B8 08 00 00 00`, so that build also declared Node-API 8.

## 14. Package admission

- [x] 14.1 Admit the prebuilt in the package and digest. **Done - re-admitted this checkpoint on the
  rebuilt `13.1` bytes with no manifest change.** **Reopened by `16.3`; the re-run was required because
  the `13.1` rebuild changed the artifact bytes.** The previous admission evidence below covers the
  superseded artifact and is retained as history only. The input is the rebuilt
  `prebuilds/win32-x64/proceed-ownership.node`, 81,920 bytes, SHA-256
  `35f76a1b6d1a8706f4ea4211d0943782c38e55ff1d0e89503f42e9d90b5f054d`. Owner: SE. Work: add
  `prebuilds/win32-x64/proceed-ownership.node` to the exact `package.json` `files` allowlist.
  Confirm the installed-byte package digest includes it. Keep the existing portable `bin`, exports
  and Node engine requirement. Do not set root `os` or `cpu` restrictions. `npm pack --dry-run`
  must list the prebuilt without publishing. Verify: package and files unit checks pass, the
  installed-byte digest unit checks pass, and the dry-run listing includes the prebuilt. No publish.
  Covers R4 and the admitted-package boundary. Prerequisite: 13.1 (built artifact). This row is
  independent of the verified load in row 15.
  **Re-admission receipt - Done (this checkpoint, new bytes).** The admitted artifact on disk is
  `prebuilds/win32-x64/proceed-ownership.node`, 81,920 bytes, SHA-256
  `35f76a1b6d1a8706f4ea4211d0943782c38e55ff1d0e89503f42e9d90b5f054d` (git blob
  `0642ea6688f3701de8a80b7b542785559e76958c`), re-hashed before the checks and unchanged by them. No
  file was edited: `package.json` is byte-identical to `39e721f`, so its `files` allowlist is still
  exactly `["bin","src","README.md","prebuilds/win32-x64/proceed-ownership.node"]`, `bin`, `exports`
  and `engines.node` are unchanged, root `os`/`cpu` and install hooks remain absent, and the version
  stays `0.1.0-preview.12`. No churn was needed to admit the new bytes, so none was made. `prebuilds/`
  in the worktree holds exactly one file, that artifact.
  Checks run, affected by the new bytes only. `node --test tests/proceed-setup-package-unit.test.mjs
  tests/release-metadata.test.mjs` -> 11/11 pass, exit 0, including `PACKAGE-LIFETIME` and
  `PACKAGE-ADMISSION`, which recompute the expected digest entry from the copied bytes rather than
  from a fixed constant. `node --test tests/release-artifact.test.mjs` -> 1/1 pass, exit 0. Maintained
  `computePackedInputs` re-run over the declared installed-byte shape -> the only `prebuilds/` entry is
  `{path: prebuilds/win32-x64/proceed-ownership.node, sha256:
  35f76a1b6d1a8706f4ea4211d0943782c38e55ff1d0e89503f42e9d90b5f054d, bytes: 81920}`, it equals the
  file on disk, there are 70 digest files and no unexpected path, so the digest binds these exact
  bytes and admits no second prebuilt. `node scripts/build.mjs` -> 66 production modules parse, exit 0.
  Offline isolated `npm pack --dry-run --json --offline --ignore-scripts --no-audit --no-fund` with
  owned `NPM_CONFIG_USERCONFIG`, `NPM_CONFIG_GLOBALCONFIG`, cache, logs and `update-notifier=false`
  under ignored `.scratch/package-admission-14.1/` -> exit 0, empty stderr; 70 entries, exactly
  `prebuilds/win32-x64/proceed-ownership.node` at 81,920 bytes is listed, no other `prebuilds/` entry,
  and `meshimize-proceed-mcp-0.1.0-preview.12.tgz` was not written. The count is 70 rather than the
  superseded 69 because `16.3` added one shipped `src` module. No touched test file changed, so no
  `node --check` was needed. `openspec validate recover-unreachable-broker-ownership` -> valid, exit 0,
  with the recorded warning; `--strict` exits 1 on that same pre-existing owner-authored
  requirement-length warning in the byte-identical `9a6c182` delta, which is not edited or charged to
  this row. Local Node v26.13.0 and npm 11.20.0, development feedback only, not pinned-runtime proof.
  `tests/release-preview-ci.test.mjs` and `tests/release-ci.test.mjs` stay unrun because
  `tests/support/workflow-model.mjs` imports the uninstalled `prettier` dev dependency, the same
  recorded constraint as row 12. Not claimed here: a native load (15.1), real state, a broker, bot,
  Telegram, credentials, the installed package, a tarball, publish, install, version change, platform
  restriction, PR, archive or merge. Blocker: none.
  **Previous admission evidence (superseded artifact; retained as history).** `package.json` `files` is exactly
  `["bin","src","README.md","prebuilds/win32-x64/proceed-ownership.node"]`. `bin`, `exports` and
  `engines.node` are unchanged; root `os`/`cpu` and install hooks remain absent.
  `tests/proceed-setup-package-unit.test.mjs` asserts that exact allowlist, copies the declared
  installed-byte package shape into `.scratch/package-admission/`, and proves the maintained
  `computePackedInputs` digest includes exactly one `prebuilds/` entry with the prebuilt's path,
  SHA-256 and byte length. `node --test tests/proceed-setup-package-unit.test.mjs
  tests/release-metadata.test.mjs` -> 11/11 pass, exit 0. `node --test
  tests/release-artifact.test.mjs` -> 1/1 pass, exit 0. `node scripts/build.mjs` -> 65 production
  modules parse, exit 0. `openspec validate recover-unreachable-broker-ownership --strict` ->
  valid, exit 0. Offline isolated `npm pack --dry-run --json --offline --ignore-scripts
  --no-audit --no-fund` with owned `NPM_CONFIG_USERCONFIG`, `NPM_CONFIG_GLOBALCONFIG`, cache and
  logs under `.scratch/package-admission-14.1/` -> exit 0; 69 shipped files; exactly
  `prebuilds/win32-x64/proceed-ownership.node` (78,336 bytes) is listed, with no other `prebuilds/`
  entry and no tarball written. Artifact SHA-256
  `f9af71a53be4223edaa95628d9f8728765fff9b85b112148ed694584e90f2a8d`. `node --check` on the
  touched test files -> exit 0. Local Node v26.13.0 and npm 11.20.0; development feedback only,
  not pinned-runtime proof. `tests/release-preview-ci.test.mjs` and `tests/release-ci.test.mjs`
  remain unrun because `tests/support/workflow-model.mjs` imports the uninstalled `prettier` dev
  dependency, the same recorded constraint as row 12; their package/digest path expectations were
  updated narrowly for the exact binary. No publish, tarball upload, install, version bump,
  platform restriction, real state, broker, bot, Telegram, credentials, PR, archive or merge.
  Covers R4 and the admitted-package boundary; a clean prebuilt load and restart stay rows 15-16.

## 15. Verified prebuilt load

- [x] 15.1 Verify a clean prebuilt load under the qualified runtime. **Done on the re-admitted
  rebuilt artifact under the pinned runtime; receipt below.** Reopened by `16.3`. `13.1` and the
  `14.1` re-admission of the rebuilt artifact are Done, and this row ran after them. The previous
  clean-load evidence below covers the
  superseded artifact and is retained as history only. Owner: SE. Work: load
  the artifact only by the fixed installed-package path at guarded broker startup. Refuse enrolled
  startup before journal or poller work when the binary is missing, incompatible, unloadable, or the
  runtime, platform or state binding is unverified. Never retry through unguarded startup. Verify: a
  clean load under Windows 11 x64 with Node 24.22.2, plus refusal cases for missing, incompatible and
  unloadable artifacts. Record the result. Covers R5 and the load half of R4. Prerequisites: 13.1
  and 14.1, and the Node 24.22.2 runtime installed under separate scoped authorization. Anticipated
  actual blocker was the missing Node 24.22.2 runtime. Record an unrun check as unverified, never
  passed.

  **Re-admission clean-load receipt - Done (this checkpoint, rebuilt artifact).** Load only, with no
  second harness and no runtime recovery. The tracked artifact
  `prebuilds/win32-x64/proceed-ownership.node` is 81,920 bytes, SHA-256
  `35f76a1b6d1a8706f4ea4211d0943782c38e55ff1d0e89503f42e9d90b5f054d` (git blob `0642ea6688`). The
  hash was rechecked before the load with `certutil -hashfile <artifact> SHA256` and recomputed inside
  the load from the same fixed-path bytes. Environment: Windows 11 Pro x64 build `10.0.26300`,
  staged official portable Node `v24.22.2 win32 x64`
  (`.scratch/node-v24.22.2-win-x64-inputs/node-v24.22.2-win-x64/node.exe`, `node --version` ->
  `v24.22.2`, `platform win32`, `arch x64`, `napi 10`, `modules 137`). It is a staged input, not an
  install. The load used only the maintained fixed-path loader `loadNativeOwnershipAdapter()` from
  `src/state/native-ownership.js` with its default injections. That path is the fixed
  installed-package artifact `prebuilds/win32-x64/proceed-ownership.node`, with no path search, user
  binary, download or compiler fallback. The child process ran under an explicitly constructed
  process-local environment that held exactly `SystemRoot`, `WINDIR`, `SystemDrive`, a
  `System32`-only `PATH`, `TEMP`/`TMP` under ignored `.scratch/load-15.1/tmp/`, and
  `NUMBER_OF_PROCESSORS`. The child reported exactly those seven keys and no credential or user
  state. Exact command from the clean worktree root:
  `.scratch\node-v24.22.2-win-x64-inputs\node-v24.22.2-win-x64\node.exe .scratch\load-15.1\load-check.mjs`.
  The only script was the bounded under-scratch load check. It imports the maintained loader, asserts
  every required export and prints one JSON line. Output: exit 0, empty stderr,
  `{"node":"v24.22.2","platform":"win32","arch":"x64","napi":"10","modules":"137",
  "binaryPathTail":"prebuilds/win32-x64/proceed-ownership.node","bytes":81920,
  "sha256":"35f76a1b6d1a8706f4ea4211d0943782c38e55ff1d0e89503f42e9d90b5f054d","open":"function",
  "close":"function","replace":"function","observe":"function","launch":"function",
  "openChild":"function","frozen":true,"envKeys":["NUMBER_OF_PROCESSORS","PATH","SystemDrive",
  "SystemRoot","TEMP","TMP","WINDIR"]}`. Result: the re-admitted 81,920-byte prebuilt loads from the
  fixed installed-package path, its Node-API module resolves under the pinned `napi 10` /
  `modules 137` runtime, and the frozen adapter exposes all five required operations, including the
  new `observe` (`observeOwnershipRecord`) that the `16.3` identity binding needs, plus the optional
  `openChild`. The loader code is unchanged. It still refuses a binary that lacks any required export
  with `LIFETIME_LOCK_UNAVAILABLE`, so this positive load is the matching half of that same contract.
  The refusal cases were not re-executed for the rebuilt bytes in this checkpoint. They are out of
  the authorized load-only scope, and their loader-level unit evidence from `16.3` remains the
  retained record. Not claimed here: native lock open/contend/replace/launch behavior, a same-byte
  swap at runtime, real shared memory or `CreateProcessW` execution, recovery, restart persistence,
  a real broker, state, an API call, a bot or Telegram, the installed package, a package rehearsal,
  a tarball, publish, install, PR, archive or merge. The scratch load check and its temp directory
  were removed after the run. The staged portable runtime is retained for row `16.4`. Blocker: none.

  **Previous clean-load evidence (superseded artifact; retained as history).** The exact
  tracked artifact `prebuilds/win32-x64/proceed-ownership.node` was 78,336 bytes, SHA-256
  `f9af71a53be4223edaa95628d9f8728765fff9b85b112148ed694584e90f2a8d`. The clean load used only the
  staged official portable runtime
  `.scratch/node-v24.22.2-win-x64-inputs/node-v24.22.2-win-x64/node.exe` (`process.version`
  `v24.22.2`, `platform` `win32`, `arch` `x64`, `napi` `10`, `modules` `137`), not an install, and
  the real fixed-path loader `loadNativeOwnershipAdapter()` from `src/state/native-ownership.js`
  with its default injections. It ran with an allowlisted clean environment (only `SystemRoot`,
  `WINDIR`, `SystemDrive`, a `System32`-only `PATH`, `TEMP`/`TMP` under ignored `.scratch/`, and
  `NUMBER_OF_PROCESSORS`; no credentials or user state). Command: `<portable node.exe>
  --input-type=module --eval 'import {loadNativeOwnershipAdapter,nativeOwnershipPath} from
  "./src/state/native-ownership.js"; const a=loadNativeOwnershipAdapter(); console.log(JSON.stringify(
  {node:process.version,platform:process.platform,arch:process.arch,napi:process.versions.napi,
  modules:process.versions.modules,binaryPath:nativeOwnershipPath(),open:typeof a.open,
  close:typeof a.close,replace:typeof a.replace,launch:typeof a.launch,
  openChild:a.openChild===null?null:typeof a.openChild,frozen:Object.isFrozen(a)}))'`. Output: exit
  0; the loader returned the frozen adapter with `binaryPath` equal to the fixed path and `open`,
  `close`, `replace` and `launch` all `function`, plus the optional `openChild` `function`. This
  proves the tracked prebuilt loads from the fixed installed-package path and its Node-API 8 module
  registers all four required exports under the NAPI 10 pinned runtime. Refusal cases: `node --test
  tests/lifetime-lock-unit.test.mjs` under the same portable runtime -> 15/15 pass, exit 0,
  including the `NATIVE-LOADER` refusals for other platforms with no binary import, an injected load
  failure, and missing replacement and launch exports, all `LIFETIME_LOCK_UNAVAILABLE` with
  `exitCode` 3. Those refusals use an injected `requireModule`, so this row opens no lifetime lock,
  replaces no record, launches no child, touches no state and starts no broker. Covers R5 and the
  load half of R4 at the addon export/ABI boundary. Not claimed here: native lock
  open/contend/replace/launch behavior, real shared-memory or `CreateProcessW` execution, restart
  persistence, a real broker, state, bot or Telegram, the installed package, archive, merge or
  publish. The staged portable inputs are retained for row 16. Blocker: none.

## 16. One representative isolated interruption proof

- [x] 16.0 Correct the stale adopted-availability cache so a later normal call recovers on the same
  adapter. **Done - corrected in the portable normal-MCP gate.** Owner: SE. Prerequisites: rows 6.1
  and 10.1 (normal-MCP recovery admission and entry-point restriction) and 15.1 (clean native load).
  The native prebuilt is unaffected and needs no rebuild. Why this was next and why it blocked 16.1:
  the proof drives one connected adapter that launches and adopts the broker, kills it, then issues a
  single `get_approval` on that same adapter (`tests/automatic-startup-checkpoint.mjs:361` starts the
  adapter, `:518` kills the exact broker, `:533` issues the post-loss call, `:559` requires exactly
  one successor start). Per-request dispatch already does a fresh pre-dispatch check:
  `createSecureLocalClient` re-reads the ownership record and runs a fresh secure handshake with a
  stable-record comparison on every request (`src/http/local-client.js`, readiness re-check, the
  per-request note). So a potentially sent call is never replayed after a failed check. The defect was
  the adoption cache: `runMcp` returned the cached adopted record unconditionally once set, set it
  once and never cleared it, and the gate caught only `availability.acquire()` failures, not a failed
  pre-dispatch `client.request`. After the adopted broker was gone, the post-loss call
  short-circuited to the stale record, the fresh per-request check failed closed with
  `BROKER_UNAVAILABLE`, no discovery or recovery launch ran, and the proof's single call returned
  failure. Design `design.md` -> Normal MCP startup and recovery step 2 requires "allow a new attempt
  on later normal use when the previous instance is no longer available" and "A failed pre-dispatch
  check can lead to discovery for that call", while forbidding replay of a call that may have reached
  a broker. Implemented scope: the adoption cache and its gate moved to the portable
  `src/broker/adoption-gate.js` (`createAdoptionGate`) and `runMcp` now builds it from its bounded
  attempt starter and explicit-file selection. The gate is identity-bound: on a definite pre-send
  refusal from the call's own dispatch it discards only the reused record, runs exactly one bounded
  discovery for that call, and dispatches once more. The trusted classification is
  `isDefinitePreSendRefusal` in `src/http/local-client.js`: only a connection that never reached TCP
  (`ECONNREFUSED`/`EHOSTUNREACH`/`ENETUNREACH`, or the handshake timeout with no TCP) is pre-send.
  Cancellation, expiry, post-connection timeouts, request errors, absent-record refusals and
  `BROKER_INSTANCE_CONFLICT` are never replayed, and a second pre-send refusal or a failed discovery
  ends the call with the existing fixed tool classification. No native source change, no prebuilt
  change, no design/spec change, no new retry loop. Files: `src/broker/adoption-gate.js` (new),
  `src/cli/main.js`, `src/http/local-client.js`,
  `tests/recovery-admission-unit.test.mjs`. Evidence on source commit `4b17a98`
  (`4b17a98f4a4bcf15647702fd17689283a3e178f4`, parent `65215bc`): `node --test
  tests/recovery-admission-unit.test.mjs` -> 30/30 pass, exit 0 (7 added live gate/classification
  cases: stale adoption discarded on a definite pre-send refusal with the same call returning the
  successor outcome and exactly one recovery attempt; a successful exchange starting no second
  attempt; an uncertain post-send failure and a conflict never replayed and the adoption kept; a
  second pre-send refusal ending the call without a loop; a failed bounded attempt mapped and retried
  only by a later call; the classification limited to no-TCP connection failures; the wiring
  assertion that `runMcp` builds the gate and no sticky `adoptedAvailability` remains). Affected
  adjacent: `node --experimental-test-module-mocks --test tests/startup-token-environment.test.mjs
  tests/cold-start-credential-diagnostic.test.mjs` -> 70/70 pass, exit 0; `node --test
  tests/authenticated-readiness-deadline.test.mjs tests/concurrent-owner-adapters-unit.test.mjs
  tests/local-client-abort.test.mjs tests/ordinary-exchange-deadline.test.mjs` -> 37/37 pass, exit 0;
  `node --experimental-test-module-mocks --test tests/windows-storage-node-unit.test.mjs` -> 116/116
  pass, exit 0. `node scripts/build.mjs` -> 66 production modules parse, exit 0. `openspec validate
  recover-unreachable-broker-ownership --strict` -> valid, exit 0. Local Node v26.13.0, development
  feedback only; the pinned Node 24.22.2 runtime is not used or qualified. No native build, load,
  crash, kill, broker, real state, bot, Telegram, credential, PR, archive, merge or publish. Prettier
  is not run because this worktree has no installed dev dependencies and no install is authorized;
  row 12 covers the maintained format check. Candidate scope of the correction is exactly those four
  files; `prebuilds/win32-x64/proceed-ownership.node` and every other native or product byte are
  unchanged. This is portable source and unit evidence only: the native crash proof (16.1) remains
  unrun, and the ordinary Windows restart, real OpenCode client and installed package stay deferred.
  Blocker: none.

- 16.1 [Superseded - withdrawn; historical receipt] Run the single authorized retained-result
  interruption proof. **Not executable and never passed.** The retained-result acceptance is replaced
  by the new-approval outcome, so this row is withdrawn. The observer correction `3104ffb` let the
  run reach and execute the abrupt loss and the post-loss call, but recovery failed: one successor
  started, exited before journal-open, and the call returned `BROKER_UNAVAILABLE`. No after-state
  equality, recovered decision, or single-successor readiness/poller evidence exists. No rerun. The
  existing crash and diagnostic evidence is retained below as history and is not counted toward
  readiness. Owner: SE on the
  disposable host. Prerequisites: rows 2-10 implemented, 16.0 complete (satisfied), and
  15.1 complete (which requires 13.1, 14.1 and the pinned runtime). Work: create fresh disposable
  state under `.scratch/restart-proof/`
  with the candidate (never `~/.proceed-mcp`). Pair with synthetic authority. Precommit one terminal
  decision and one not-yet-due pending request. Start the candidate broker. Abruptly terminate that
  broker without a clean stop. Invoke `proceed_get_approval` through the maintained stdio MCP path
  with the original principal and retained capability. Verify: exactly one authenticated broker, one
  journal writer and one synthetic update poller. The call returns the same precommitted terminal
  representation with no Telegram exchange and no receipt or duplicate decision. Paired user and
  chat, credentials, committed history and the pending request are intact. No absent-record interval
  is observed. The candidate does not take over uncertain ownership. Map the run to the named risk
  (a stale retained record blocks startup while blind replacement can admit two writers or pollers)
  and to the exact candidate artifact. Limits: one run, plus only a correction after a real failure.
  Disposable host and state only, never live. Honest coverage: this single run covers abrupt broker
  interruption only. It does not cover the separate ordinary Windows-restart scenario, a real
  OpenCode client or the user's installed package. The pinned design requires the restart case as a
  separate scenario. That case remains an owner post-deploy obligation and is never counted as
  passed. Covers R1 (abrupt-exit scenario), R6 and R7 in the real boundary.
  **Prior result: the first corrected authorized attempt ran on `c53e1ba` and failed at `before-state`
  before any abrupt loss; the crash check did not execute in that attempt. The observer correction and
  the one later authorized crash run are recorded below.**
  Source and command: clean worktree HEAD `c53e1ba236cb06bee4b3f02450829616f422a805` (source
  correction `4b17a98f4a4bcf15647702fd17689283a3e178f4`; setup correction `65215bc`), target
  `30843c396c3db866c63e8c9ee5bc4e610738b91a`, staged official portable Node `v24.22.2 win32 x64`,
  admitted prebuilt 78,336 bytes SHA-256
  `f9af71a53be4223edaa95628d9f8728765fff9b85b112148ed694584e90f2a8d` (hash rechecked before the
  run). Exact command from the clean worktree root:
  `.scratch\node-v24.22.2-win-x64-inputs\node-v24.22.2-win-x64\node.exe tests\run-automatic-startup.mjs windows-interruption`.
  Result: exit 1 in 3,337 ms; runner summary `assertions FAIL`, `cleanup PASS`,
  `checkpointExitCode 1`, `stderrBytes 0`, `worktreeCleanAfter true`; case
  `AUTO-WINDOWS-ABRUPT-LOSS-CONNECTED-ADAPTER` `FAIL` with `detail.schema
  windows-interruption-proof-v1`, `detail.phase before-state`, `detail.firstSchema 3`.
  Structured phase/result: `setup`, `connected-adapter`, `pair`, `committed-decision` and
  `pending-request` completed; `before-state` failed; `exact-identity`, `abrupt-loss`,
  `next-connected-adapter-call`, `post-loss-observe`, `after-state` and proof `cleanup` were not
  reached. Observed before the failure: exactly one `serve` child (the launch witness names the
  connected adapter as parent and that broker as child), a schema-3 participating record, one
  `journal-open` pid and one `getUpdates` poller pid, both the same broker; pairing completed through
  the synthetic Telegram fixture; one terminal decision was approved and the pre-loss read returned
  the same `decision_id`; one later request stayed pending with more than ten minutes of expiry
  remaining. The retained journal contains exactly one distinct `dec_` identifier (count only),
  consistent with the approved terminal decision. The expected before/after identity equality and
  single-successor evidence are **not observed**: no before snapshot was captured and no abrupt loss
  or recovery happened.
  **Exact failure and classification (test-only snapshot defect).** `before-state` snapshots
  `lifetime.lock` with `readFile` while the broker is still alive. The broker holds that object
  through `NtCreateFile` with `kShareNone` (share mode 0,
  `native/ownership/proceed-ownership.cc` lines 382-388), so Windows denies every concurrent open with
  a sharing violation. That is the first preserved read that cannot succeed. `enrollment.json`,
  `config.json`, the two credential files and `journal.log` (opened append with share-all) were
  present, and the retained journal shows the later decision check would have succeeded. The
  checkpoint records only the failing phase, so the precise file-read error text is not retained.
  This is not a product failure: the stable lock is intentionally unreadable while held. The smallest
  correction is test-only: take the `lifetime.lock` byte snapshot after the exact broker is confirmed
  terminated (when the OS closes the no-share handle), or omit that file from the pre-loss byte set
  and compare the persisted generation and identity through `participation` after recovery. It is
  recorded then, not applied or rerun in that attempt. The observer defect was later corrected in
  `3104ffb` under the authorized dispatch, and the single authorized crash run is recorded below; the
  `c53e1ba` attempt itself was not replayed.
  Cleanup (separate from proof): `cleanup PASS`. The authenticated public `stop` exited 0,
  `broker.lock` is absent, every process observed in `owned-processes.jsonl` has an `exit` event and
  none is alive, the outer runner removed its synthetic credential directory (no
  `proceed-restart-proof-*` remains under the approved temp path), and `worktreeCleanAfter` is true.
  Evidence is retained under `.scratch/restart-proof/evidence-run-BzKmXV/` with the run directory
  `.scratch/restart-proof/run-BzKmXV/run-tb15yg/`. No live installation, real state, real credential,
  bot, Telegram account, provider egress, reboot or external configuration was used.
  **Authorized observer-correction run at `3104ffb` (actual crash executed; recovery failed;
  retained).** The dispatch-authorized observer correction committed as
  `3104ffb3e4812ad99af7afa966eb1e5d5bc33e92` (parent `ee4e8e6`) changes only
  `tests/automatic-startup-checkpoint.mjs`. It removes the pre-loss read of the intentionally no-share
  `lifetime.lock`; the lock file stores only the persisted generation, so the proof now asserts the
  byte-identical `enrollment.json` generation equals the authenticated participating-record generation
  and compares that authenticated participation (generation, release, state identity, lock identity)
  before and after recovery. The enrollment/config/credential byte checks and the journal prefix check
  are unchanged. The delta scenario's required one committed terminal decision and one pending request
  remain; the pending request is binding in the scenario GIVEN and was not removed. `node --check`
  under the pinned runtime exited 0. Exact command from the clean worktree root:
  `.scratch\node-v24.22.2-win-x64-inputs\node-v24.22.2-win-x64\node.exe tests\run-automatic-startup.mjs windows-interruption`.
  Environment: Windows 11 Pro x64 10.0.26300, local non-redirected NTFS `C:`, staged official portable
  Node `v24.22.2 win32 x64`, admitted prebuilt `prebuilds/win32-x64/proceed-ownership.node` 78,336
  bytes SHA-256 `f9af71a53be4223edaa95628d9f8728765fff9b85b112148ed694584e90f2a8d` (hash rechecked
  before the run). Result: exit 1 in 8,223 ms; runner summary `assertions FAIL`, `cleanup UNVERIFIED`,
  `checkpointExitCode 1`, `stderrBytes 0`, `worktreeCleanAfter true`; case
  `AUTO-WINDOWS-ABRUPT-LOSS-CONNECTED-ADAPTER` `FAIL` with `detail.phase post-loss-observe`,
  `detail.firstSchema 3`, `detail.postKind response`, `detail.postError BROKER_UNAVAILABLE`,
  `detail.recoveryStarts 1`, `detail.liveOwnedProcesses 1`, `detail.samples 2`,
  `detail.absentSamples 0`. Structured phase/result: `setup`, `connected-adapter`, `pair`,
  `committed-decision`, `pending-request`, `before-state`, `exact-identity`, `abrupt-loss`,
  `next-connected-adapter-call` and `post-loss-observe` completed; `after-state` and proof `cleanup`
  were not reached. Observed before the failure: one schema-3 participating record; pairing completed;
  one terminal decision approved and read back with the same `decision_id`; one later request pending
  with more than ten minutes remaining; the authenticated before-state participation matched the
  enrolled generation; exactly one `serve` child (`pid 38688`) was launched by the connected adapter
  (`pid 36364`), opened the journal and one `getUpdates` poller; the proof killed exactly that broker
  with `SIGKILL`; the participating record and its bytes were retained at loss and no clean `exit`
  event appeared for it. After the loss: exactly one successor `serve` child (`pid 38484`, parent the
  same adapter) started and recorded `credential-access`, then exited without `journal-open`,
  `ready-publication` or a `telegram` poller. The same connected adapter's `get_approval` call returned
  a tool error `BROKER_UNAVAILABLE`; it did not return the committed decision.
  `liveOwnedProcesses 1` was the adapter, not a broker. The successor did not replace the retained
  record; `broker.lock` still names the killed broker. The observable result is an actual abrupt-loss
  execution with a failed recovery, not a pre-crash observer defect. The internal reason the successor
  exited before journal-open is not proven by the retained evidence: the exact child writes no output
  to the retained evidence, and no raw launch or startup error is preserved. No production change,
  alternate runner, extra attempt or new test was made. This single result is retained for CoS
  disposition.
  Cleanup (separate from proof): all observed pids from `owned-processes.jsonl` (`36364`, `38484`,
  `38688`, `30816`, `37796`) are absent; port `29972` has no listener; the outer runner removed the
  synthetic credential directory (no `proceed-restart-proof-*` remains under the approved temp path);
  `worktreeCleanAfter` is true. The runner reports `cleanup UNVERIFIED` because the authenticated
  `stop` exited 0 but correctly did not remove the retained record of the dead broker, so the proof's
  `closed` condition did not complete; the retained synthetic state is preserved as evidence under
  ignored scratch and is not an orphan process. No live installation, real state, real credential,
  bot, Telegram account, provider egress, reboot or external configuration was used. Evidence:
  `.scratch/restart-proof/evidence-run-XrUMwY/summary.json` and
  `.scratch/restart-proof/run-XrUMwY/run-D7CNg0/` (including `owned-processes.jsonl`,
  `progress.json` and `result.json`). The earlier `c53e1ba` evidence remains retained separately.
  **Prior attempt at `2f0d125` (setup failure, retained):** the crash check did not execute.
  The maintained extension is committed at `2f0d125a814dd72ddcac6c82da03df229fd2f8b3` (four
  test-only files; parent `3660bd0`; product bytes `src`, `bin`, `prebuilds` and `package.json`
  unchanged over `3660bd0..2f0d125`). Environment: Windows 11 Pro x64 10.0.26300, local
  non-redirected NTFS `C:`, staged portable Node `v24.22.2 win32 x64`, admitted prebuilt
  `prebuilds/win32-x64/proceed-ownership.node` 78,336 bytes SHA-256
  `f9af71a53be4223edaa95628d9f8728765fff9b85b112148ed694584e90f2a8d` (hash rechecked before the
  run). Exact command from the clean worktree root:
  `.scratch\node-v24.22.2-win-x64-inputs\node-v24.22.2-win-x64\node.exe tests\run-automatic-startup.mjs windows-interruption`.
  Result: exit 1 in 359 ms; `assertions FAIL`, `cleanup PASS`, `checkpointExitCode 1`,
  `stderrBytes 0`, `worktreeCleanAfter true`; case `AUTO-WINDOWS-ABRUPT-LOSS-CONNECTED-ADAPTER`
  `FAIL` with `detail.phase: "setup"`.
  **Observed setup blocker (harness, not product).** The new preload owned-root guard accepted
  `/.scratch/<one-component>/run-<id>` only. The runner root plus the maintained `context()`
  helper produces the nested
  `.scratch/restart-proof/run-<id>/run-<id>` path, so the first instrumented `init` child threw
  `isolated fixture root required` at `tests/fixtures/automatic-startup-preload.mjs:23` and exited
  1. `setupState` then failed its `init` exit-code assertion. No broker was launched
  (`owned-processes.jsonl` is empty), no state record was created, no abrupt termination was
  performed, and no product code path ran. A bounded diagnostic reproduced the same preload throw
  and confirmed `init`, `owner add`, `freePort` and the candidate prebuilt are otherwise usable;
  that diagnostic scratch was removed. **Resolved in the earlier checkpoint:** the smallest
  correction (test-only) now validates the resolved root by path segments against the declared
  trusted runner root `<repo>/.scratch/restart-proof`, requiring every segment below it to be an
  owned `run-` directory. This accepts the legitimate nested
  `.scratch/restart-proof/run-<id>/run-<id>` root while keeping strict ancestry and the owned-run
  bound; it is not a broad pattern and bypasses no native permission. The guard was syntax-checked
  and its predicate was statically exercised on the nested, sibling, escape and `/fixtures` cases.
  The corrected candidate then executed the crash case once and failed at the pre-loss snapshot (see
  above). See 16.0 for the deeper blocker.
  Evidence retained: `.scratch/restart-proof/evidence-run-NSe2fj/summary.json` and
  `.scratch/restart-proof/run-NSe2fj/run-XSadYb/{owned-processes.jsonl,progress.json,result.json}`.
  The runner removed its synthetic credential directory in its `finally` block. No live installation,
  real state, real credential, bot, Telegram account or provider egress was used. `cleanup` is
  `PASS` (all observed processes absent); `cleanup-ready` is not claimed for the branch.
  **Historical status at withdrawal: 16.1 was Current - blocked after the single authorized crash
  run at `3104ffb`, then superseded by the new-approval outcome.** The
  earlier setup guard, the deeper source defect `16.0` and the test-only `lifetime.lock` observer
  defect remain corrected and verified. The crash check executed: the exact broker was terminated
  abruptly and exactly one successor started, but the successor exited before journal-open and the
  post-loss call returned `BROKER_UNAVAILABLE`. No recovered decision, after-state equality, or
  single-successor readiness/poller evidence exists. No rerun was made. Rows 17.1-21.1 are not
  advanced.
  **Authorized diagnostic repetition (one run, no rerun; `16.1` stays blocked).** The dispatch
  authorized exactly one diagnostic crash repetition to observe only fixed successor error and exit
  codes plus the adapter end-of-call reason, with no runtime behavior change. The test-only
  instrumentation commit is `0816e032f6d4ce23c964aa86d52f06537d9cb9cc` (parent `7078437b`). It
  changes only `tests/fixtures/automatic-startup-preload.mjs` and
  `tests/automatic-startup-checkpoint.mjs`: the preload records the fixed numeric process exit code
  and a fixed allowlisted uncaught code (or `UNKNOWN`), and the checkpoint records the successor exit
  and uncaught codes and filters the adapter tool code through a fixed allowlist. No message, stack,
  stderr content, path, identifier or credential is captured. Product bytes (`src`, `bin`,
  `prebuilds`, `package.json`) are unchanged over `7078437b`, and the admitted prebuilt is still
  78,336 bytes SHA-256
  `f9af71a53be4223edaa95628d9f8728765fff9b85b112148ed694584e90f2a8d`. Both files pass `node --check`
  under the pinned runtime. The worktree was clean at run start.
  Environment: Windows 11 Pro x64, local non-redirected NTFS `C:`, staged official portable Node
  `v24.22.2 win32 x64`. Exact command from the clean worktree root:
  `.scratch\node-v24.22.2-win-x64-inputs\node-v24.22.2-win-x64\node.exe tests\run-automatic-startup.mjs windows-interruption`.
  Result: exit 1 in 8,329 ms. Runner summary `assertions FAIL`, `cleanup UNVERIFIED`,
  `checkpointExitCode 1`, `stderrBytes 0`, `worktreeCleanAfter true`. Case
  `AUTO-WINDOWS-ABRUPT-LOSS-CONNECTED-ADAPTER` `FAIL` with `detail.schema
  windows-interruption-proof-v1`, `detail.phase post-loss-observe`, `detail.firstSchema 3`,
  `detail.postKind response`, `detail.postError BROKER_UNAVAILABLE`, `detail.recoveryStarts 1`,
  `detail.successorExitCodes [3]`, `detail.successorUncaughtCodes []`, `detail.samples 2`,
  `detail.absentSamples 0`, `detail.liveOwnedProcesses 1`. The exact broker was killed abruptly. The
  participating record was retained. Exactly one successor started, recorded `credential-access`,
  and exited with fixed exit code 3 (`EXIT_CODE.BLOCKED`). It recorded no `journal-open`,
  `ready-publication` or `getUpdates` poller, and no fixed uncaught code was observed. The same
  connected adapter's `get_approval` returned the fixed tool reason `BROKER_UNAVAILABLE` rather than
  the committed decision. No after-state equality, recovered decision or readiness/poller evidence
  exists.
  **What this distinguishes.** The run reproduces the prior result and adds the successor's fixed
  outcome class. Exit code 3 is the CLI `BLOCKED` class. With no uncaught code, the failure is a
  handled `blockedPrerequisite` outcome, not an unexpected crash or a storage-class exit. Source
  order places the failure inside the guarded runtime admission after the credential load and before
  journal open. The evidence does **not** uniquely identify which blocked prerequisite fired. The
  successor handles the failure as a `CliError`, so no uncaught code exists to observe, and the
  permitted observation set does not include the handled error's code. No product stderr, message or
  identifier was read. No production change, extra attempt or rerun was made.
  **Next smallest step (not authorized or performed here).** A test-only fixed stage observation of
  the successor's fixed state-file boundaries (`enrollment.json`, `lifetime.lock`, `broker.lock`,
  `journal.log`) would show which boundary it reached without retaining a path or product text.
  Alternatively, an authorized fixed-code-only report from the native recovery child would give the
  exact blocked classification. Either needs a separate CoS authorization before a new run. This
  receipt does not claim a specific product cause.
  Cleanup (separate from proof): every observed pid from `owned-processes.jsonl` (`33984`, `38368`,
  `7508`, `37752`, `30420`, `32096`, `30548`, `28132`, `40512`) is absent. Port `5527` has no
  listener. No `proceed-restart-proof-*` directory remains under the approved temp path. The
  disposable run directory `.scratch/restart-proof/run-6naevz/` was removed. Only the sanitized
  runner summary `.scratch/restart-proof/evidence-run-6naevz/summary.json` is retained, plus the
  earlier evidence artifacts. The runner reports `cleanup UNVERIFIED` because the authenticated
  `stop` exited 3 and the retained record of the dead broker was not removed. No live installation,
  real state, real credential, bot, Telegram account, provider egress, reboot, PR, archive, merge or
  publish was used.
  **Authorized last-startup-phase observation (one run, no rerun; `16.1` stays blocked).** The
  dispatch authorized one diagnostic crash run and only a test-only fixed allowlisted last startup
  phase field on the existing test exit event, with no runtime behavior change. The test-only
  instrumentation commit is `5a0148b189d1de14af9ef4d297118499a6a08312` (parent
  `34d8e452975070ef999fb320db801956689574bf`). It changes only
  `tests/fixtures/automatic-startup-preload.mjs` and `tests/automatic-startup-checkpoint.mjs`: the
  exit event records the last observed phase from the closed set `initial`, `credential-access`,
  `enrollment-access`, `ownership-record-access`, `journal-access`, `ready-publication`; the
  checkpoint maps any other value to `UNKNOWN` and exposes the same field as
  `detail.successorStartupPhases`. Phase assignment happens at the entry of an already wrapped test
  boundary. Every wrapper return, timing and onward behavior is unchanged. No path, contents,
  message, identifier or credential is collected, and no native-only boundary is observed or
  inferred. Product bytes (`src`, `bin`, `prebuilds`, `package.json`) are unchanged over `34d8e452`,
  and the admitted prebuilt is still 78,336 bytes SHA-256
  `f9af71a53be4223edaa95628d9f8728765fff9b85b112148ed694584e90f2a8d`. Both files pass `node --check`
  under the pinned runtime. The worktree was clean at run start.
  Environment: Windows 11 Pro x64, local non-redirected NTFS `C:`, staged official portable Node
  `v24.22.2 win32 x64`. Exact command from the clean worktree root:
  `.scratch\node-v24.22.2-win-x64-inputs\node-v24.22.2-win-x64\node.exe tests\run-automatic-startup.mjs windows-interruption`.
  Result: exit 1 in 9,096 ms. Runner summary `assertions FAIL`, `cleanup UNVERIFIED`,
  `checkpointExitCode 1`, `stderrBytes 0`, `worktreeCleanAfter true`. Case
  `AUTO-WINDOWS-ABRUPT-LOSS-CONNECTED-ADAPTER` `FAIL` with `detail.schema
  windows-interruption-proof-v1`, `detail.phase post-loss-observe`, `detail.firstSchema 3`,
  `detail.postKind response`, `detail.postError BROKER_UNAVAILABLE`, `detail.recoveryStarts 1`,
  `detail.successorExitCodes [3]`, `detail.successorUncaughtCodes []`,
  `detail.successorStartupPhases ["enrollment-access"]`, `detail.samples 2`,
  `detail.absentSamples 0`, `detail.liveOwnedProcesses 1`. The exact owned broker was killed
  abruptly and the participating record was retained. Exactly one successor started, recorded
  `credential-access`, reached the `enrollment.json` open boundary, and exited with fixed exit code 3
  (`EXIT_CODE.BLOCKED`) before the JS `broker.lock` open boundary. It recorded no `journal-open`,
  `ready-publication` or `getUpdates` poller and no fixed uncaught code. The same adapter's post-loss
  call returned `BROKER_UNAVAILABLE`.
  **What this narrows.** After the selected credential source opened and before journal open, the
  successor's last JS-observed boundary was the `enrollment.json` open attempt. The failure is
  therefore after that attempt and before the JS `broker.lock` open attempt, or at the handling of
  either boundary. This excludes a failure before the credential source opened and a failure after a
  JS ownership-record read. An attempted open is not success proof, so this does not show the
  enrollment read completed. It also does not identify the native stable-lock open, which JS cannot
  observe: the block may be in enrollment evidence handling, the native lifetime-lock open or its
  validation, or a later refusal before the JS record read. The absence of a JS `lifetime-lock` token
  does not establish a native failure and is not reported as one.
  **Remaining unknown (unchanged recovery proof).** No after-state identity equality, recovered
  decision, single-successor readiness/poller evidence or ownership replacement exists. `16.1` stays
  blocked and no row advances. No product change, extra attempt, rerun or new harness was made.
  Cleanup (separate from proof): every observed pid from `owned-processes.jsonl` (`28776`, `37344`,
  `25296`, `13176`, `30616`, `21572`, `11888`, `36892`) is absent. Port `7172` has no listener. No
  `proceed-restart-proof-*` directory remains under the approved temp path. The disposable run
  directory `.scratch/restart-proof/run-U3zxP7/` was removed. Only the sanitized runner summary
  `.scratch/restart-proof/evidence-run-U3zxP7/summary.json` is retained, plus the earlier evidence
  artifacts. The runner reports `cleanup UNVERIFIED` because the authenticated `stop` exited 3 and
  the retained record of the dead broker was not removed. The worktree is clean after the run. No
  live installation, real state, real credential, bot, Telegram account, provider egress, reboot, PR,
  archive, merge or publish was used.

- [x] 16.3 Prove native replacement matches the exact observed record identity and bytes. **Done at
  the local source and focused-unit boundary after the attempt-bound identity correction.** The
  first-pass source observed the record object natively inside the replacement path after admission
  and bound that observation, but the launching attempt conveyed only the SHA-256 record digest. A
  same-byte swap of the record object between the launching attempt's admission observation and the
  child's post-admission observation was therefore accepted. Pinned `design.md` -> Normal MCP
  startup and recovery steps 1 and 3 and the narrow source work require the candidate to be launched
  "for that exact observation" and to recheck "the exact prior record bytes and object"; the observed
  object identity and bytes must be traced through the native commit. Correction applied: the
  attempt obtains its native record identity from its own bound observation, conveys it with the same
  observed bytes through the existing private recovery context, requires the child's post-admission
  observation to match that identity and those bytes, and binds the conveyed identity rather than
  the re-observed one at the native commit, so a swap in either window refuses. The held lifetime
  lock, verified-directory confinement, the original 150-second deadline, the exact-child claim and
  the no-late-effect rule are preserved. The prior commit-side observation and its focused unit
  result remain valid and were extended, not discarded.
  **First-pass work and evidence (retained; extended by this correction).** Owner: SE. Prerequisites:
  16.0, 7.1 and 8.1-8.3 (all
  Done). Row `16.2` is **not** a prerequisite:
  bounded source reading for this checkpoint shows this safeguard is independent of the blocked
  successor runtime diagnosis. Evidence of that independence: before this row the native commit
  already observed the target object identity but refused only on changed bytes - it read the target
  identity and size and compared the target bytes with the retained bytes - while the JS caller
  supplied only the retained bytes and the state directory identity. The
  attempt already observes the record object locally before the commit, so the missing identity
  comparison needs no recovery run, successor admission or `16.2` diagnosis for its inputs or its
  evidence. Work: pass the exact observed target object identity (volume serial and file id in the
  native identity form) from the pre-commit record observation, and refuse at the commit boundary when
  the opened target identity differs from it even though the bytes are equal, with a distinct
  fail-closed code, so refusal of a same-byte replacement of the observed object is preserved and
  exact replacement and no gap hold. The observed record identity is not yet surfaced:
  `readSecureOwnership` returns the record fields, bytes and path, but not the object identity, so
  deriving it from the local observation the attempt already makes, or observing the target natively
  before staging, is part of this row and needs no broker run. Keep the asynchronous exact-child
  launch and closeable effect claim for retained-record recovery unless a smaller supported path
  preserves the original 150-second budget and prevents late effects after cancellation or expiry
  wins; record that decision.
  A native source change must be rebuilt, re-admitted and clean-loaded under rows 13.1-15.1 before
  row 16.4 can use it; that rebuild and load need no runtime recovery. Observable: a focused unit
  shows the replacement request carries the observed target identity and that an injected same-byte
  identity mismatch is refused as a conflict, and a source trace shows the native commit compares
  that identity and the exact bytes. The exact-child claim is retained with the no-late-effect rule
  intact.
  **Evidence (first pass; retained and extended by the reopened correction).** The addon adds
  `observeOwnershipRecord`. It re-opens the verified state
  directory, requires its retained enrollment identity, opens the target by one name relative to that
  handle, refuses a redirected, multi-link or non-regular object, and returns the native
  volume-serial/128-bit-file-ID identity plus the exact bytes it read. `ReplaceOwnershipRecord` now
  requires `expectedTargetIdentity` in the same native form and, at the commit boundary after the
  exact-bytes comparison, refuses `OWNERSHIP_REPLACE_TARGET_IDENTITY_MISMATCH` when the opened target
  identity differs from the observed one. The bytes comparison remains, so a same-byte swap of the
  observed object is refused with the distinct code while a changed record still reports
  `OWNERSHIP_REPLACE_CHANGED`. `src/state/native-ownership.js` requires and exposes the observation
  export; a binary without it is refused `LIFETIME_LOCK_UNAVAILABLE`. `replaceExactOwnershipRecord`
  requires `replacement.observe`, calls it under the verified directory and held exclusion after the
  staging admission and before staging, requires the observed bytes to equal the retained bytes, and
  binds `expectedTargetIdentity` into the `replace` request; the JS seam maps the distinct native
  identity code to `BROKER_INSTANCE_CONFLICT` and leaves the prior record untouched.
  `portable-runtime.js` refuses before reading the retained record when the observation and
  replacement boundary is absent. The asynchronous exact-child launch and the closeable effect claim
  are unchanged, so the original deadline and the no-late-effect rule are preserved.
  `node --test tests/recovery-replacement-unit.test.mjs` -> 14/14 pass (the new REPLACE-IDENTITY case
  plus the updated exact-replacement and source-trace assertions); `node --test
  tests/lifetime-lock-unit.test.mjs` -> 15/15 pass (loader requires the observation export and the
  source trace covers `expectedTargetIdentity`, the identity comparison and the distinct code).
  Focused affected: `node --test tests/recovery-replacement-unit.test.mjs
  tests/participating-record-unit.test.mjs tests/lifetime-lock-unit.test.mjs
  tests/enrollment-unit.test.mjs tests/recovery-admission-unit.test.mjs
  tests/effect-claim-unit.test.mjs tests/native-launch-unit.test.mjs
  tests/launch-admission-unit.test.mjs tests/authenticated-readiness-deadline.test.mjs
  tests/concurrent-owner-adapters-unit.test.mjs tests/ordinary-exchange-deadline.test.mjs
  tests/wait-exchange-deadline.test.mjs tests/local-client-abort.test.mjs
  tests/portable-wait-unit.test.mjs` -> 295/295 pass. `node --experimental-test-module-mocks --test
  tests/windows-storage-node-unit.test.mjs` -> 116/116 pass (the runtime case asserts one observation,
  its bound request shape and the identity carried into the commit; the refusal cases remain
  `changed`, `legacy` and `unbound`). `node --experimental-test-module-mocks --test
  tests/startup-token-environment.test.mjs tests/cold-start-credential-diagnostic.test.mjs` -> 70/70
  pass. `node scripts/build.mjs` -> 66 production modules parse, exit 0. Local Node v26.13.0,
  development feedback only; the pinned Node 24.22.2 runtime is not used or qualified. No native
  compile, load, real shared memory, process launch, state, broker, bot, Telegram, credentials, PR,
  archive, merge or publish. Prettier is not run because this worktree has no installed dev
  dependencies and no install is authorized; row 12 covers the maintained format check. **Native
  source changed, prebuilt not rebuilt here.** The admitted artifact
  `prebuilds/win32-x64/proceed-ownership.node` (78,336 bytes, SHA-256
  `f9af71a53be4223edaa95628d9f8728765fff9b85b112148ed694584e90f2a8d`) is now stale against this
  source and no longer exports the required observation. One ordered rebuild (13.1), re-admission if
  the bytes change (14.1) and a clean load (15.1) had to run with the retained pinned portable input
  before row `16.4` could use the artifact; that path needs no runtime recovery. Rows 13.1-15.1 were
  reopened for that reason, `13.1` and `14.1` are now Done on the rebuilt bytes, and `15.1` is now
  Done on them as well.
  This row proves the exact source boundary and focused unit behavior; it
  does not prove native compile, load, a same-byte swap at runtime, recovery or restart. Blocker: none
  for this source row.
  **Correction evidence - Done (attempt-bound identity; JS-only).** The launching MCP attempt now
  obtains the retained record's native object identity through the same admitted observation
  (`observeExactOwnershipRecord`), requires the observed bytes to equal the retained bytes, and sends
  the digest plus that identity in the existing private recovery context. The child validates the
  identity shape, re-reads the exact bytes, and passes the conveyed identity as
  `observedTargetIdentity`; `replaceExactOwnershipRecord` requires it, compares the child's own
  native observation to it, and binds the conveyed identity (not the re-observation) at the native
  commit. A same-byte swap between the attempt observation and the child observation now refuses
  before staging; a swap between the child observation and the commit still refuses in the native
  identity comparison. The parent observation runs after the definite refusal and is awaited before
  the active-attempt gate, so the original 150-second budget is charged and no late effect is
  admitted. The held lifetime lock, verified-directory confinement, exact-child claim and
  no-late-effect rule are unchanged, and this correction changes no native source byte, so the
  prebuilt remains stale only for the first-pass native source and rows 13.1-15.1 keep that rebuild
  requirement. `node --test tests/recovery-replacement-unit.test.mjs
  tests/recovery-admission-unit.test.mjs` -> 48/48 pass (the new REPLACE-IDENTITY-ATTEMPT case proves
  a same-byte swap before the child observation is refused, and the recovery-launch assertion covers
  the conveyed identity and the attempt observation request). `node
  --experimental-test-module-mocks --test tests/windows-storage-node-unit.test.mjs` -> 116/116 pass.
  `node --experimental-test-module-mocks --test tests/startup-token-environment.test.mjs
  tests/cold-start-credential-diagnostic.test.mjs` -> 70/70 pass. Affected grouped: `node --test
  tests/recovery-replacement-unit.test.mjs tests/participating-record-unit.test.mjs
  tests/lifetime-lock-unit.test.mjs tests/enrollment-unit.test.mjs
  tests/recovery-admission-unit.test.mjs tests/effect-claim-unit.test.mjs
  tests/native-launch-unit.test.mjs tests/launch-admission-unit.test.mjs
  tests/authenticated-readiness-deadline.test.mjs tests/concurrent-owner-adapters-unit.test.mjs
  tests/ordinary-exchange-deadline.test.mjs tests/wait-exchange-deadline.test.mjs
  tests/local-client-abort.test.mjs tests/portable-wait-unit.test.mjs` -> 296/296 pass. `node
  scripts/build.mjs` -> 66 production modules parse, exit 0. `openspec validate
  recover-unreachable-broker-ownership` -> valid, exit 0, with one warning. `openspec validate
  recover-unreachable-broker-ownership --strict` exits 1 on that same warning: the unchanged
  owner-authored ADDED requirement text is longer than 500 characters. The delta is byte-identical
  to governing revision `9a6c182`, so this is a pre-existing owner-delta condition, not a regression
  from this row, and it is not edited here. Local Node v26.13.0, development feedback only; no
  native compile or load, real shared memory, process launch, state, broker, bot, Telegram,
  credentials, PR, archive, merge or publish. Prettier remains unrun because this worktree has no
  installed dev dependencies and no install is authorized. Source commit
  `bfc40d8169e98ad94aa494368a1ab33f1357e82e`; this row does not prove native compile, load, a
  same-byte swap at runtime, recovery or restart. Blocker: none for this source row.

- [x] 16.5 [Done at `9e768edc4be32c1b0f1d1086550d31eaada1f95a`; was the sole actionable row ahead of
  blocked 16.2] Correct the revised delta requirement length without changing accepted semantics.
  Owner: the declared Product author (`@product-manager`) via CoS; SE records only this checklist row
  and did not edit the delta. Prerequisite: none material; this row is independent of the blocked
  `16.2` successor
  diagnosis and does not wait for `16.2` runtime evidence. It binds the exact governing revision
  `9a6c182a0f57175be14b98d80a44dda42f6a2f36` and was the sole Current row because it was then the
  only actionable required step and a real blocker for `18.1` and the `19.1` archive gate. Why this
  order: `16.2` cannot advance without the separate fixed-code-only native authorization, while this
  length correction was already authorized; the checklist kept one actionable Current row and returns
  to `16.2` as the remaining technical hold now that this row is Done.
  Work: in `openspec/changes/recover-unreachable-broker-ownership/specs/opencode-session-continuation/spec.md`,
  shorten or split the ADDED requirement `Normal MCP use recovers enrolled ownership after
  interruption` body so it is at or under 500 characters. Preserve accepted semantics exactly: keep
  every MUST/SHALL obligation, every scenario GIVEN/WHEN/THEN outcome, identifiers, thresholds,
  conditions and exceptions unchanged; move example or edge-case detail into the existing scenarios
  or split into a separate requirement only when behavior is unchanged. Only the declared Product
  author may edit the delta. No source, test, native, runtime, launch, install, PR, archive, merge or
  publish.
  Link - exact artifact: `openspec/changes/recover-unreachable-broker-ownership/specs/opencode-session-continuation/spec.md`,
  requirement body at line 5, git blob `405f67bdecc10618230d247ec33ee38881c311a2` (identical to the
  `9a6c182` governing revision), body length 659 characters. Existing validation result: `openspec
  validate recover-unreachable-broker-ownership --strict` (OpenSpec CLI 1.15.0) exits 1 with
  `[WARNING] opencode-session-continuation/spec.md: ADDED "Normal MCP use recovers enrolled ownership
  after interruption": Requirement text is very long (>500 characters)`, as also recorded in rows
  14.1 and 16.3 and the delivery blocker recorded for 18.1/19.1.
  Done condition: `openspec validate recover-unreachable-broker-ownership --strict` exits 0 with no
  >500-character warning for that requirement, and the accepted semantics are unchanged (same
  obligations and scenario outcomes). Record the delta commit SHA and the validation result. This is
  the complete finish line; no separate review, approval or design-readiness gate is added. On Done,
  `16.2` returns as the sole Current row (blocked) and the remaining technical hold.
  **Receipt (Done).** CoS relayed the declared Product author's no-semantic-change confirmation and
  delivered the exact owner edit; SE committed it byte-for-byte unchanged as
  `9e768edc4be32c1b0f1d1086550d31eaada1f95a` (one file, one changed line: the requirement body at
  line 5, now 500 ASCII characters with none above U+007F, blob
  `e474e673be0ab3a7d5e245b6b940611d292f4552`; every scenario and all other requirements are
  byte-identical). Checks on that committed state: `openspec validate
  recover-unreachable-broker-ownership --strict` (OpenSpec CLI 1.15.0) exits 0 with no
  >500-character warning, and `git diff --check` exits 0. The structural delivery blocker for `18.1`
  and the `19.1` archive gate is cleared with no semantic change. No source, test, native, runtime,
  launch, install, broker, Telegram, credential, PR, archive, merge or publish action was taken.

- [ ] 16.2 [Current - blocked; sole Current row, step 21 of 28; remaining technical hold] Trace and
  correct the enrolled successor admission before readiness. Owner: SE. Prerequisite: 16.0. Sequence:
  `15.1` is Done on the re-admitted
  rebuilt artifact, and row `16.3` completed the independent source
  safeguard and is Done. This blocked row is the remaining technical hold and stays unfinished because its
  source trace found no supported portable fix and the exact handled class needs separate
  authorization. The single authorized crash run showed the successor started once and
  its last JS-observed boundary was `enrollment-access` with exit 3, before the JS ownership-record
  open, journal open, readiness publication or polling. Do not rerun the diagnostic. Trace normal
  `pair` and retained-record MCP startup to the same broker enrollment path. Compare fresh and resumed
  enrollment inputs at the bound directory and `lifetime.lock` open. Simplify duplicate checks only
  where the surviving check governs the same object and effect, keep the broker as the only authority
  for exclusion, and remove the successor's pre-readiness block without taking over uncertain
  ownership. Observable: a retained-record successor reaches journal access and authenticated
  readiness on the same journal and pairing under focused unit evidence, or the exact unsupported
  prerequisite is reported with its owner. Scope is limited to the successor admission path; rows
  16.3 and 16.4 stay separate.
  **Source trace (fresh vs resumed at the native and JS state/lock boundary) - bounded hold, no
  supported portable fix.** Compared the fresh `pair` enrollment inputs to the already-enrolled
  recovery inputs against the retained enrolled state from the actual abrupt-loss run, with no new
  run, native load or state. The persisted `enrollment.json` binds the real objects: its
  `directory_identity.fileId` first 8 bytes decode to `0x000800000058f660` and its
  `lock_identity.fileId` to `0x000800000058f671`, matching `fs.stat().ino` for the state directory and
  `lifetime.lock`; both `fileId`s and the recorded `volumeSerial` (low 32 bits equal `fs.stat().dev`)
  are consistent, and the persisted generation equals the `lifetime.lock` bytes. Therefore the resumed
  `openLifetimeLock`/`buildSession` identity and generation checks pass on this state and are not the
  successor failure. The recovery-branch pre-record guards (shared claim, verified enrollment,
  replacement binding, observation digest) and the JS pre-open `readSecureOwnership` checks also pass.
  The local `assertNotExpired` gate is clear (the child received roughly the original budget, not a
  stale deadline). After the JS-observed `enrollment-access` boundary and before the JS ownership
  record open, the only remaining `blockedPrerequisite` (exit 3) source is the native
  `openLifetimeLock` refusal (`LIFETIME_LOCK_CONTENDED`/`LIFETIME_LOCK_MISSING`/
  `LIFETIME_LOCK_UNSUPPORTED`). On the retained state the lock exists, its generation matches, the
  host is fixed NTFS, and the sampled evidence shows no competing holder after the exact broker
  terminated, so no portable source fix follows from this boundary. Simplifying the duplicate JS
  identity/generation re-check would make fresh and resumed symmetric but would neither change a
  passing check nor keep the bound-identity guarantee (the native open ignores the expected
  directory/lock identity, so the JS check is the only identity check); it is not applied. Source and
  binary are aligned: the committed prebuilt is 78,336 bytes SHA-256
  `f9af71a53be4223edaa95628d9f8728765fff9b85b112148ed694584e90f2a8d`, and its build commit
  `a15ed76` descends from the final native-source change `ccb24fa`. Smallest real resolution: the
  fixed-code-only report from the native recovery child identified at 16.1, which needs separate
  explicit authorization, would give the exact handled class the retained evidence cannot preserve.
  Current verification limitation: this row stays blocked and unfinished. A later observation of
  matching decision identifiers, after-state equality or a later successful start is not proof that
  the native acquisition passed at run time for the failed attempt, and no blocked-run evidence is
  upgraded by such an observation. Row `16.2` stays blocked and is not advanced.
  **Current status at the 15.1 load checkpoint - blocked.** `15.1` is Done for the re-admitted
  81,920-byte artifact at SHA-256
  `35f76a1b6d1a8706f4ea4211d0943782c38e55ff1d0e89503f42e9d90b5f054d`, so the artifact path that the
  downstream proof `16.4` needs is complete. This row still does not advance. The successor's exact
  handled refusal code remains unverified, and the only named resolution is the fixed-code-only native
  recovery-child report that needs separate explicit authorization. No diagnostic run, product
  change, test change or rerun was made here. `16.4` stays Not started and depends on this row.
  Resume trigger: the separately authorized fixed-code-only report. Blocker: exact refusal code
  unverified, separate authorization required.

- [ ] 16.4 [Not started] Run the revised single authorized isolated new-approval proof. Owner: SE on
  the disposable host, under a separate explicit authorization. Prerequisite: 16.2, 16.3 and the
  rebuilt/re-admitted/clean-loaded artifact from reopened 13.1-15.1 for the 16.3 native source. Use
  disposable enrolled Windows state and synthetic authority only. Establish the journal and private
  pairing, then abruptly terminate the exact broker without a clean stop. Through normal configured
  OpenCode use, prepare and submit one new approval request and have the authorized human explicitly
  approve it while the call remains active. Observable: exactly one ready broker uses the same journal
  and pairing; the originating waiting call returns the matching explicit approval; one journal
  writer and one synthetic poller run; no repair, re-pairing, saved-decision lookup or replay is used.
  Record the exact candidate artifact. This single run covers abrupt broker interruption only. The
  ordinary Windows-restart case stays a deferred post-deploy owner obligation and is never counted as
  passed here. Precondition found at row `14.1` and not changed there: the existing proof harness
  `tests/run-automatic-startup.mjs` still pins the superseded prebuilt SHA-256
  `f9af71a53be4223edaa95628d9f8728765fff9b85b112148ed694584e90f2a8d` in its `pinnedPrebuilt` guard, so
  it refuses the admitted 81,920-byte artifact. Its one-line update to
  `35f76a1b6d1a8706f4ea4211d0943782c38e55ff1d0e89503f42e9d90b5f054d` belongs to this row and must land
  before the authorized proof runs; row `14.1` is package admission only and no harness was edited. A
  separate authorization is still required for the run.

## 17. Independent candidate review

- [ ] 17.1 Independent review of the exact candidate. Owner: independent reviewer dispatched by CoS.
  Prerequisites: rows 12-16.4. Work: review the exact head for requirement-to-evidence coverage,
  fail-closed boundaries, exclusion and replacement correctness, cancellation and deadline
  settlement, and absence of live-state exposure. Findings inside the agreed scope are corrected in
  the owning row (2-16). Only affected checks are rerun. That is corrective work in the same
  sequence, not an extra review gate. Verify: a recorded review result tied to the exact head.
  Unresolved findings keep the relevant row blocked and are never reported as passed. If a later
  archive commit changes only docs and leaves code and test bytes unchanged, this review still
  applies. Any code or test change needs a fresh review.

## 18. Declared spec-author delta review

- [ ] 18.1 Delta review by the declared author. Owner: `@product-manager` via CoS. Prerequisite:
  17.1. Work: confirm the delta and implemented behavior still match the accepted scenarios, with no
  scope expansion and no edited acceptance criteria. Verify: recorded acceptance, or one precise
  correction routed to its owner before archive.

## 19. Archive, baseline reconciliation and one PR

- [ ] 19.1 Archive, reconcile the baseline and commit the docs-only finalization. Owner: SE.
  Prerequisites: 17.1 and 18.1. Work: run
  `openspec archive recover-unreachable-broker-ownership --yes` once on the implementation branch
  with CLI 1.15.0. Verify the delta specs merged into `openspec/specs/` and the change folder moved
  to the archive with its content unchanged. Repair links only in live referring documents outside
  the archive. Update the status log current summary. Commit the docs-only finalization. Do not push
  or open the PR in this row. Verify: canonical post-archive validation and link checks pass, the
  archived folder is unchanged, and code and test bytes are unchanged. Record the finalization commit
  SHA. After this row the change folder is archived and read-only, so later receipts belong on the PR
  or status log.

- [ ] 19.2 Open the one implementation PR from the verified candidate. Owner: SE. Prerequisite:
  19.1. Work: push the branch and open one PR to `main` from the branch, with the internal-commit and
  file map, evidence, and open gaps in the description. Opening the PR is separately authorized and
  independently fallible: a successful archive does not imply the PR, and a successful push does not
  imply the archive. Recorded constraint: a prior workflow push was denied. Do not bypass it. If the
  push or PR creation is denied, stop and report the exact error. Never edit archived content after
  the move. Verify: PR URL, title, target and exact head recorded. The PR contains the verified
  implementation, baseline specs, moved change folder and link repairs.

## 20. PR-triggered CI gate on the exact head

- [ ] 20.1 Prove the required CI check on the exact pushed PR head. Owner: SE (trigger) with CI.
  Prerequisite: 19.2. Work: confirm the `ci` workflow, which triggers only on `pull_request`,
  completes on the exact head of the one opened PR. Do not expect or wait for a push-triggered run.
  Do not use workflow dispatch to bypass the missing push trigger. Verify: the check result and its
  head SHA match the PR head. A failure is corrected inside this sequence and only affected checks
  are rerun. If a code or test change follows, return to row 17. A skipped, absent or still-running
  check is not passed.

## 21. Closeout handback without merge

- [ ] 21.1 Hand back the exact state and keep the PR open. Owner: SE. Prerequisite: 20.1. Work:
  report the PR URL, title, target, exact head, check and review results, unresolved conditions, the
  bounded continuation CoS would resume, and the worktree cleanup state (`cleanup-ready` or the
  exact blocker). Record terminal evidence on the PR or status log, never in the archive. Do not
  merge, publish or bump the version. Verify: the report matches the live PR head and check state.

## Required checks

Pre-merge (this change's review and readiness):

- `ci` workflow succeeds on the exact pushed PR head (Ubuntu 24.04, Node 24.22.2). It runs after the
  one PR opens.
- Independent candidate review and declared spec-author delta review are complete on the reviewed
  implementation head. The archive commit must leave code and test bytes unchanged.
- The PR contains the authorized CLI archive, merged baseline specs and the moved unchanged change
  folder. Archived content is untouched. Link repairs are outside the archive.
- Checklist static, build and unit evidence passes. No version or release change is included.

Pre-exposure: none is gated by this PR. Package admission, publication and any release-version
decision remain in their separate process.

Post-deploy (owner, after an authorized deployment, not claimed here): actual ordinary Windows
restart with a real OpenCode client and the installed package. Record the result as verified or
failed. Until then it stays unverified.

Deferred / unrun (never counted as passed):

- The separate Windows-restart acceptance case. Row 16 covers only abrupt broker interruption.
- The revised single isolated abrupt-broker-interruption new-approval proof (16.4) is Not started and
  runs only under a separate explicit authorization after 16.2 and 16.3. The obsolete retained-result
  row 16.1 is withdrawn, not passed. Its one authorized crash run, plus the `2f0d125` setup attempt
  and the `c53e1ba` pre-loss attempt, executed or failed as recorded in row 16.1: the actual abrupt
  loss occurred, one successor started, and the successor failed at `enrollment-access` before
  journal-open with the post-loss call returning `BROKER_UNAVAILABLE`. The recovery result is never
  counted as passed. No crash substitute, waiver, skip or permission bypass is recorded, and the
  failed run was not replayed. The `0816e03` fixed-code-3 and `5a0148b` `enrollment-access`
  repetitions remain diagnostic evidence only, not acceptance or release proof.
- A real OpenCode client and the user's installed package.
- Recovery on other Windows or Node versions, emulation, redirected storage, or other platforms.
- Reproducing the native prebuilt on a second host or toolchain, and npm publish or package
  admission.

## Requirement traceability

| Governing requirement | Executable rows | Primary evidence |
|---|---|---|
| R1 Normal MCP use recovers enrolled ownership after interruption | 6, 8, 9, 16.0, 16.2-16.4 | Admission and deadline units, drain units, stale-adoption correction, successor admission, revised new-approval proof |
| R2 Recovery limited to normal MCP startup | 10 | Entry-point unit cases |
| R3 Enrollment limited to fresh Windows state | 2, 4 | Provenance and enrollment units |
| R4 Enrollment persists and limits use to the admitted package | 5, 14, 15 | Record, package and load units |
| R5 Refuse without a usable admitted package | 4, 5, 15 | Enrollment, record and load-refusal units |
| R6 Verified lifetime exclusion and prior participation | 3, 6, 7, 8, 9, 16.2-16.4 | Lock, admission, replacement, cancellation, drain units and revised proof |
| R7 Replace only the verified record without an ownership gap | 6, 7, 16.3-16.4 | Adoption and replacement units, identity/bytes trace, revised proof |
| M1 Shared startup preserves exclusive ownership and client independence | 6, 9, 10 | Concurrency and live-holder units |
| M2 Windows ordinary-access policy unchanged | 3, 9 | No new permission gate in lock and runtime units |

Baseline requirements that must not regress: automatic startup credential and readiness boundaries
(6, 12, 20), automatic startup preserves existing durable work (9, 16.2-16.4), legacy upgrade refusal (4),
concurrent adapters share an owner without registration conflict (10), and Windows state and
credential admission (3, 9). Explicit authorized retrieval and acknowledgement of older outcomes stay
unchanged baseline behavior; they are not the recovery acceptance interaction.

## Proof environment evidence (established, not inferred)

| Input | State on the desktop host |
|---|---|
| Windows 11 Pro x64 (10.0.26300) | Present |
| Local non-redirected NTFS (`C:`) | Present, healthy NTFS |
| Visual Studio Build Tools 2026, MSVC 14.51.36231 | Present, used by 13.1 |
| OpenSpec CLI 1.15.0 | Present |
| Ignored disposable scratch (`.scratch/`) | Present in the worktree |
| Node.js 24.22.2 x64 (runtime, headers, import library) | **Present as a portable scratch input only.** The official `node-v24.22.2-win-x64.zip` and `node-v24.22.2-headers.tar.gz` are unpacked under the ignored `.scratch/node-v24.22.2-win-x64-inputs/`, and the runtime reports `v24.22.2 x64`. Both archives match the official `SHASUMS256.txt`. Nothing is installed, nvm is unchanged, and no global environment changed. Retained for row 16.4; SE is the sole custodian and disposes it after the last native row or with the worktree. |
| Real installation, bot, Telegram, credentials | Out of scope and not accessed |

## Actual and anticipated blockers

- Resolved in the 16.0 checkpoint: the normal-MCP availability wiring no longer caches the adopted
  record permanently. A call whose own pre-dispatch check fails with a definite pre-send refusal
  discards only the stale adopted record, runs one bounded discovery for that call, and dispatches
  once; uncertain post-send outcomes and conflicts are never replayed (see row 16.0 for the files,
  classification and unit evidence on source commit `4b17a98`). The native prebuilt and all other
  product bytes are unchanged.
- Resolved in this checkpoint (16.1 setup): the single authorized attempt at `2f0d125` failed at
  setup because the preload owned-root guard rejected the maintained runner's nested
  `.scratch/restart-proof/run-<id>/run-<id>` path (`isolated fixture root required`). No broker
  launched and no crash check executed. The guard now validates normalized resolved path segments
  against the declared trusted runner root and accepts the nested run directory without loosening
  ancestry; it was syntax-checked and its predicate was statically exercised. The test-only observer
  defect was then corrected in `3104ffb`, and the one authorized crash run executed the actual loss
  but recovery failed (see the current blocker below). See row 16.1 for the exact commands, results
  and evidence paths. The staged Node 24.22.2 runtime and the exact prebuilt remain present.
  Row 13.1 first built the Windows x64 prebuilt from the
  verified portable Node 24.22.2 input with MSVC 14.51.36231, and row 14.1 admitted exactly that
  artifact in the package `files` allowlist and the installed-byte digest, with the dry-run listing
  verified. Row 15.1 clean-loaded that artifact. Those three rows were reopened because the
  `16.3` native source change made that artifact stale. The reopened `13.1` rebuild is now Done once
  on the final `16.3` source and the artifact changed to 81,920 bytes / SHA-256
  `35f76a1b6d1a8706f4ea4211d0943782c38e55ff1d0e89503f42e9d90b5f054d`. The `14.1` re-admission of
  those exact bytes is Done with no manifest change, and the `15.1` clean load is Done on them, so
  the artifact path to `16.4` is complete. `16.3` is Done at the source and
  focused-unit boundary; `16.2` (enrolled successor admission) is again the sole Current row and the
  remaining blocked technical hold; `16.5` is Done as the delta-length correction; `16.1`
  is withdrawn and `16.0` is Done. Earlier evidence retained: row 12.1 on
  the final pre-archive candidate (`fe6c47b`) passed 473 grouped unit cases, build parse and strict
  validation, all exit 0. The full-repo formatter check is unrun because no dev dependencies are
  installed and no
  install is authorized; it is not a CI gate (CI checks only `ci.yml`), so it is recorded as unrun,
  not a failure. The eight new unit files stay local-only under the recorded workflow-push denial. No
  binding contract requires new CI registration, so this is recorded, not a failed check.
- Blocker (16.2 successor admission) - blocked and not advanced: the test-only `lifetime.lock`
  observer was corrected in
  `3104ffb`, and the one authorized crash run then executed the actual abrupt loss. Exactly one
  successor started, but it exited before `journal-open`, readiness publication or polling, and the
  same connected adapter's post-loss call returned `BROKER_UNAVAILABLE`. The retained record was not
  replaced. One separately authorized diagnostic repetition on test-only instrumentation commit
  `0816e03` recorded successor exit code 3 (`BLOCKED`) with no fixed uncaught code. A further
  authorized repetition on `5a0148b` recorded the fixed last startup phase `enrollment-access` before
  the same exit 3, which narrows the block to after the enrollment open attempt and before the JS
  ownership-record open. The exact blocked prerequisite is still not proven. Row `16.2` traces and
  corrects this enrolled-successor admission, but it stays blocked and unfinished as the remaining
  technical hold after `16.5`. It is a source trace and runtime diagnosis, not a diagnostic rerun. The obsolete
  retained-result row `16.1` is withdrawn, not passed. Resolution owner: SE for the blocked 16.2
  diagnosis, CoS for
  disposition. Resume trigger: a separately authorized fixed-code-only native recovery-child report.
  Evidence:
  `.scratch/restart-proof/evidence-run-6naevz/summary.json` (first diagnostic repetition),
  `.scratch/restart-proof/evidence-run-U3zxP7/summary.json` (phase observation),
  `.scratch/restart-proof/evidence-run-XrUMwY/summary.json` and
  `.scratch/restart-proof/run-XrUMwY/run-D7CNg0/`. The earlier `c53e1ba` pre-loss evidence remains
  retained at `.scratch/restart-proof/evidence-run-BzKmXV/` and
  `.scratch/restart-proof/run-BzKmXV/run-tb15yg/`.
- 16.2 source-trace result (bounded hold, no supported portable fix): the fresh and resumed inputs at
  the native and JS state/lock boundary were compared against the retained enrolled state with no new
  run, native load or state. The persisted `enrollment.json` `directory_identity.fileId` and
  `lock_identity.fileId` decode to `0x000800000058f660` and `0x000800000058f671`, matching
  `fs.stat().ino` for the state directory and `lifetime.lock`; both share the recorded `volumeSerial`
  (low 32 bits equal `fs.stat().dev`); and the persisted generation equals the `lifetime.lock` bytes.
  The resumed `openLifetimeLock`/`buildSession` identity and generation checks therefore pass, so they
  are not the failure; the recovery-branch guards, the JS record pre-open checks and the local
  `assertNotExpired` gate also pass. After the `enrollment-access` boundary and before the JS
  ownership-record open, the only remaining exit-3 source is the native `openLifetimeLock` refusal
  (`LIFETIME_LOCK_CONTENDED`/`LIFETIME_LOCK_MISSING`/`LIFETIME_LOCK_UNSUPPORTED`), and the retained
  evidence cannot preserve its exact handled code. No portable fix is supported; simplifying the
  duplicate JS identity/generation check would drop the only bound-identity check (the native open
  ignores the expected directory/lock identity), so it is not applied. Source and binary were aligned
  at that checkpoint on the superseded native source: prebuilt 78,336 bytes SHA-256
  `f9af71a53be4223edaa95628d9f8728765fff9b85b112148ed694584e90f2a8d`, build commit `a15ed76`
  descends from `ccb24fa`. That artifact is now superseded by the `13.1` rebuild on the `16.3`
  source (81,920 bytes /
  `35f76a1b6d1a8706f4ea4211d0943782c38e55ff1d0e89503f42e9d90b5f054d`). Row `16.2` stays
  blocked and unfinished as the remaining technical hold after `16.5`. The smallest real resolution is still the 16.1
  fixed-code-only native report under separate explicit authorization.
- Resolved (16.3 independence and order): bounded source reading showed the native replacement
  identity safeguard does not need a successful successor recovery, so row `16.3` was independently
  actionable ahead of blocked `16.2`. It is now Done at the source and focused-unit boundary (see row
  16.3). The native source change also made the admitted prebuilt stale, so the ordered rebuild,
  re-admission (if the bytes change) and clean load under reopened rows 13.1-15.1 followed: `13.1` is
  Done once on that source, `14.1` admits those exact bytes, and `15.1` is Done on them. That path
  needed no runtime recovery.
  `16.4` keeps its dependency on both `16.2` and `16.3`. No blocked-run evidence is upgraded.
- Recorded prerequisite correction (closed): row 8.3 was reopened after its first Done mark because
  `availability.js` called `launchOwnershipChild` synchronously and the addon ran `CreateProcessW`
  inline in the exported N-API call. The correction prepares the closeable claim first and runs the
  blocking launch as Node-API async work; `main.js` now passes the exact installed Node executable and
  entrypoint; the shared clock origin is `process.hrtime.bigint()` on both sides. The focused mocked
  slow-launch test and the updated close-before-completion case pass. The 8.1 and 8.2 evidence is
  retained. The prebuilt artifact is now rebuilt by 13.1 from this source, so it contains the
  asynchronous launch; a clean load under the pinned runtime was row 15.1 and is now Done.
- Recorded prerequisite correction (closed): row 7.1 was reopened after its Done mark because it
  used path-based rename and had no bound publication. Its correction is verified above: the commit
  now runs only through the bound native replacement, and a missing binding refuses. Rows 2-6
  supplied valid provenance, enrollment, lock, participating record and admission evidence; that
  evidence is retained.
- Row 16 runtime and load prerequisites: the verified portable Node 24.22.2 input is staged. The
  previous clean prebuilt load in 15.1 covered the superseded artifact and is retained as history
  only. The `16.3` native source change reopened rows 13.1-15.1; the `13.1` rebuild is Done once on
  that source, `14.1` is Done on those exact bytes, and `15.1` clean load is Done on them. The
  stale-adopted-availability source defect
  (`16.0`) is corrected and verified with portable units. The maintained native interruption path was
  corrected in `3104ffb` and executed once; the actual abrupt loss occurred and one successor
  started, but recovery failed before journal-open and the post-loss call returned
  `BROKER_UNAVAILABLE`. A later authorized phase-observation repetition on `5a0148b` recorded the
  last JS-observed boundary `enrollment-access` before the same exit 3 and changed no recovery
  result. `16.1` is withdrawn; row `16.3` is Done at the source boundary, the `13.1` prebuilt rebuild is
  Done once on that source, `14.1` is Done on those exact bytes with no manifest change, and the `15.1`
  clean load is Done, while row `16.2` is
  again the sole Current row and the remaining blocked technical hold, and `16.5` is Done. See rows
  16.0-16.5. Locally present
  toolchain:
  Visual Studio Build Tools 2026 / MSVC 14.51.36231. Unverified and never passed here: the revised
  isolated new-approval proof (16.4), a real broker and restart, and the native lock, launch and
  restart behavior of the artifact. The retained `.scratch` input and
  `.scratch/native-ownership-build/` outputs are ignored and are disposed by SE, the sole custodian,
  after the last native row or with the worktree.
- Resolved structural delivery blocker for rows 18.1 and 19.1 (row `16.5`, Done at
  `9e768edc4be32c1b0f1d1086550d31eaada1f95a`): `openspec validate
  recover-unreachable-broker-ownership --strict` previously exited 1 because the revised `Normal MCP
  use recovers enrolled ownership after interruption` requirement text exceeded 500 characters (659
  characters, blob `405f67bdecc10618230d247ec33ee38881c311a2`). The declared spec author supplied the
  length-only body text with no semantic change, and SE committed it verbatim (500 ASCII characters,
  blob `e474e673be0ab3a7d5e245b6b940611d292f4552`). Strict validation now exits 0 and that structural
  gate is cleared. The remaining open item for `18.1`/`19.1` is the blocked `16.2` technical hold,
  which gates `16.4` and the runtime evidence, not the archive structure.
- Anticipated blocker for rows 19.2-20: a workflow-file push may be denied, as a prior one was. This
  branch does not change `.github/workflows/ci.yml`, so the row 19.2 push carries no workflow-file
  change and the recorded workflow-push denial should not trigger. If any push or PR creation is
  still denied, do not bypass. Resolution owner: CoS. Resume trigger: the relevant permission is
  confirmed. A future change that registers the new units in CI needs its own authorized workflow
  push.
- Deferred, never passed here: the ordinary Windows-restart case, a real OpenCode client, the
  installed package, other platforms, a second-host native build, and npm publish or package
  admission.

## Workflow follow-up (outside tracked progress)

- Merge only under explicit user approval or a scoped authorization covering that PR, after verifying
  the live head and pinning the merge to it.
- After a verified merge, the assigned custodian performs ordinary cleanup of this worktree and
  branch and records the register tombstone and branch disposition.
- Post-deploy owner verification of the Windows-restart case and the real OpenCode client stays open
  until separately performed. It is never reported as passed here.
