# Implementation tasks - recover-unreachable-broker-ownership

**Finish line:** On a disposable Windows 11 x64 host with the pinned Node.js 24.22.2 x64 runtime and
local non-redirected NTFS, fresh state created and enrolled by the candidate supports guarded
recovery. The implementation covers an abrupt broker exit and, separately, an ordinary Windows
restart: the next normal `proceed_get_approval` call starts exactly one broker on the same state and
returns the same precommitted terminal representation with pairing, credentials and committed
authority intact. Authorized evidence in this change is unit and static evidence plus one isolated
abrupt-interruption proof. The ordinary Windows-restart case, a real OpenCode client and the
installed package remain separate post-deploy owner obligations and are never counted as passed
here. Delivery is one reviewed implementation PR containing the CLI archive, with no merge in this
task.

**Status: Step 8 of 22 - Current (`8.1`).** Rows 1-7 Done. Row 8.1 is reopened as the sole
Current. The prior call-bound admission is not effect-bound: a grant decided before cancellation
can still be delivered to the child after cancellation, and receipt of that queued grant does not
prove that the OS replacement, journal open or poller start was submitted before cancellation.
The guarded recovery effect wiring is withdrawn and fails closed. Rows 9-22 Not started.

After `19.1` archives this change, this file moves into the archive and becomes read-only. Receipts
for `19.2`, `20.1` and `21.1` are recorded on the PR or status log, never by editing archived
content.

## Verified baseline at pickup

- Worktree: `.worktree/implement-recover-unreachable-broker-ownership`
- Branch: `implement/recover-unreachable-broker-ownership`
- HEAD: `b9d06507ecaaf29025770e0de2ea671b6a985858` (this checklist commit). The accepted
  plan-only revision is `f788e9a74e836eed32c3d9b832ab96d2a9b7d070`.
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
- The pinned Node 24.22.2 x64 runtime and headers are absent on this host. They are required only by
  rows 13-15 and 16. Installing them needs separate scoped authorization. This task does not request
  or perform that installation. Rows 2-12 do not depend on it.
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
  **Reopened as the sole Current - prerequisite defect in the first pass.** The first pass completed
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

- [ ] 8.1 Bind cancellation and the original deadline to a call-bound admission boundary.
  **Current (sole). Reopened; the prior Done mark is withdrawn.** Owner: SE. The first
  pass (`47937b2`) marked this row Done on an environment-only recovery context
  (`PROCEED_RECOVERY_OBSERVATION`, a lowercase SHA-256 digest) plus the propagated absolute
  deadline. That is not call-bound authority. A detached child accepts the environment as its
  entire admission proof, and the deadline and diagnostic report are explicitly not a revocation
  protocol in the pinned design. The child never observes caller cancellation, so a caller that
  settles or is cancelled can still authorize a later replacement, journal access or poller
  start. The first pass's own evidence says "a detached child deliberately has no cross-process
  cancellation channel" and treats the deadline as sufficient; that contradicts `design.md` ->
  Normal MCP startup and recovery, final deadline paragraph, which requires the active attempt,
  its deadline and the exact observation to be bound to the child without a fire-and-forget
  launch or delayed cancellation notice, with cancellation and submission coordinated at the
  broker admission boundary and a cancelled caller unable to authorize continuation. Work:
  first withdraw the production retained-record replacement wiring that accepts the
  environment-only context and keep it failing closed. Then bind each automatic attempt to a
  private per-child admission boundary that the parent decides synchronously while that attempt
  is still active and not expired. The replacement commit, journal access, and readiness plus
  worker start must each obtain one one-shot grant as their last await, with only a synchronous
  local expiry check and the effect after the grant. A missing channel, malformed attempt,
  unauthenticated request or environment-only context must refuse with no fallback. If the exact
  native/private launch integration needs a genuine unsettled contract choice, stop after the
  safe correction and record the precise blocker and credible options for the owner; do not
  present a deadline or report as sufficient. Files: `src/broker/launch-admission.js` (new),
  `src/broker/availability.js`, `src/broker/portable-runtime.js`, `src/cli/main.js`,
  `src/state/ownership.js`. Verify: extend `tests/recovery-admission-unit.test.mjs`,
  `tests/authenticated-readiness-deadline.test.mjs`,
  `tests/windows-storage-node-unit.test.mjs` and `tests/recovery-replacement-unit.test.mjs`, and
  add `tests/launch-admission-unit.test.mjs`. Prove the parent grants only while the attempt is
  active, denies after cancellation or expiry, and binds the request to the attempt and exact
  child; prove the child refuses without the channel; prove a denied or withdrawn grant
  suppresses each named effect and leaves the prior record untouched. `node --test` on the
  affected files passes. Covers R6 and the `Startup ends at its original deadline` and `A
  transition does not prove readiness or rollback` scenarios. Prerequisites: 6.1 and 7.1.
  Portable synthetic units prove the decision and ordering semantics only, not real IPC timing,
  native replacement or reboot persistence; rows 13-16 keep that qualification.
  **Prior correction evidence - insufficient, retained for history.** The earlier correction
  `2ccb03e` withdrew the environment-only production authority: `run serve` refuses an unbound
  recovery observation before it constructs a runtime, and the spawn evidence was extended. The
  reconciliation added
  `src/broker/launch-admission.js`. `awaitSecureAvailability` generates one random 16-byte attempt
  per candidate, passes it through `launchAutomaticBroker` and `spawnDetachedBroker`, strips
  inherited attempt values, and answers that exact child's requests synchronously from
  `ensureActive`: a request observed after cancellation or expiry is denied, and a request whose
  attempt does not match this child is never answered. `runServe` requires `process.connected` and
  `process.send`, refuses a missing or malformed attempt, deadline or channel, and constructs the
  child admission from the exact attempt and original deadline. `startPortableRuntime` refuses
  retained-record recovery without the admission channel, requests one one-shot grant for the
  replacement commit, journal open, and readiness plus worker start, and keeps only the synchronous
  local expiry check between the grant and the effect. `replaceExactOwnershipRecord` awaits
  `submissionAdmission` after the final prior-record verification and before the synchronous commit
  decision and the one bound native rename. An environment digest alone, a deadline, a diagnostic
  report or a missing channel admits nothing.
  `node --test tests/launch-admission-unit.test.mjs tests/recovery-admission-unit.test.mjs
  tests/authenticated-readiness-deadline.test.mjs tests/recovery-replacement-unit.test.mjs
  tests/participating-record-unit.test.mjs tests/lifetime-lock-unit.test.mjs
  tests/enrollment-unit.test.mjs` -> 117/117 pass.
  `node --experimental-test-module-mocks --test tests/windows-storage-node-unit.test.mjs
  tests/startup-token-environment.test.mjs tests/cold-start-credential-diagnostic.test.mjs` ->
  178/178 pass, including denied replacement, journal and readiness grants with no journal, no
  poller, the prior record intact, and the per-attempt spawn binding. Adjacent `node --test
  tests/concurrent-owner-adapters-unit.test.mjs tests/portable-wait-unit.test.mjs
  tests/portable-execution-cancel.test.mjs tests/ordinary-exchange-deadline.test.mjs
  tests/wait-exchange-deadline.test.mjs tests/local-client-abort.test.mjs` -> 141/141 pass.
  `node scripts/build.mjs` -> 63 production modules parse. `openspec validate
  recover-unreachable-broker-ownership --strict` -> valid. Local Node v26.13.0, development
  feedback only; the pinned Node 24.22.2 runtime is not used or qualified. Prettier is not run
  because this worktree has no installed dev dependencies and no install is authorized; row 12
  covers the maintained format check. No native build/load, live state, broker, bot, Telegram,
  credentials, spawned candidate, PR, archive, merge or publish. Limits: the synthetic units prove
  the parent decision order and the child's no-await effect ordering; they do not prove real
  cross-process IPC timing, the native replacement or reboot persistence, which remain rows 13-16.
  The private channel is one per attempt. No cross-process revocation protocol is introduced: a
  grant is issued only while the attempt is active, and a later boundary needs a fresh grant.
  **Confirmed mismatch - a queued grant is not effect submission. Reopened.** The earlier
  "resolved, no reopen" conclusion is withdrawn. The queued-transport unit only showed that a
  GRANT decided while the parent was active can be delivered to the child after the caller
  cancels, and that the child then resolves the boundary. It did not show that the OS replacement,
  journal open or poller start was *submitted* before cancellation. Receipt of a queued grant is
  message delivery order, not an effect-bound decision. The delta scenario `Startup ends at its
  original deadline` applies when the attempt "has not initiated replacement": late completion
  cannot authorize a transition, journal access or polling. The `design.md` Normal MCP startup and
  recovery final deadline paragraph requires cancellation and *submission* to be coordinated at
  the broker admission boundary, not via delayed IPC, and a cancelled caller cannot authorize
  continuation. The prior unit is renamed to "a queued grant resolves after cancellation and is
  not proof of effect submission" and now records the observation without claiming the risk is
  resolved. Availability also treated a spawned recovery child as a submitted replacement
  (`recoverySubmitted` at launch and `startupUncertain()` on settlement). Spawn is not replacement
  submission either, so that classification is withdrawn.
  **Mitigation - fail closed until a shared effect claim exists. Current.** The smallest safe
  correction withdraws the guarded recovery effect wiring. `runServe` refuses any retained-record
  recovery observation before it constructs a runtime and no longer forwards a recovery context.
  `awaitSecureAvailability` no longer launches a recovery candidate: after the exact retained
  record is revalidated and a definite transport refusal is observed, it fails closed with a
  secret-free `BROKER_INSTANCE_CONFLICT` that leaves the record untouched. The 6.1 eligibility and
  fail-closed checks remain, but the recovery launch itself is withheld. The ordinary
  absent-record launch, its journal/ready grants and all legacy/refusal behavior are unchanged.
  The bound replacement primitive and the runtime recovery branch remain as isolated unit
  primitives, but they are not reachable from the normal-MCP path until a shared effect claim can
  decide cancellation and effect submission synchronously across the parent and child. That shared
  effect claim (an existing Architecture review candidate, not a new feature here) is the smallest
  remaining interface requirement for row 8.1; no deadline, report, queued grant or launch may
  stand in for it. Evidence: `node --test tests/launch-admission-unit.test.mjs
  tests/recovery-admission-unit.test.mjs tests/authenticated-readiness-deadline.test.mjs
  tests/recovery-replacement-unit.test.mjs tests/participating-record-unit.test.mjs
  tests/lifetime-lock-unit.test.mjs tests/enrollment-unit.test.mjs` -> 115/115 pass.
  `node --experimental-test-module-mocks --test tests/windows-storage-node-unit.test.mjs
  tests/startup-token-environment.test.mjs tests/cold-start-credential-diagnostic.test.mjs` ->
  178/178 pass. Adjacent `node --test tests/concurrent-owner-adapters-unit.test.mjs
  tests/portable-wait-unit.test.mjs tests/portable-execution-cancel.test.mjs
  tests/ordinary-exchange-deadline.test.mjs tests/wait-exchange-deadline.test.mjs
  tests/local-client-abort.test.mjs` -> 141/141 pass. `node scripts/build.mjs` -> 63 production
  modules parse. `openspec validate recover-unreachable-broker-ownership --strict` -> valid. Local
  Node v26.13.0, development feedback only; the pinned Node 24.22.2 runtime is not used or
  qualified. Prettier is not run because this worktree has no installed dev dependencies and no
  install is authorized; row 12 covers the maintained format check. No native build/load, live
  state, broker, bot, Telegram, credentials, spawned candidate, PR, archive, merge or publish.
  Row 8.1 stays Current; row 9.1 stays Not started. Covers R6 and the two named scenarios. Drain
  and release under exclusion stay in 9.1 and entry-point restrictions in 10.1.

## 9. Exclusion across operation, drain and release

- [ ] 9.1 Hold exclusion through journal work, polling and the complete drain. **Not started.
  Prerequisites: 7.1 and 8.1.** Owner: SE. Work: hold
  the lifetime handle across journal open, validation, replay, due expiry, readiness and polling with
  the committed cursor. Publish the successor's fresh channel key. Keep the existing authenticated
  `GET /v1/ready` exchange and final matching-instance check. Withdraw readiness, fence admission and
  workers, drain polling, presentation, prompts, expiry, accepted work, journal and listener. Remove
  only the proven record under exclusion, then close the handle last. Preserve the record and report
  incomplete release if exact release is not established. Never force-stop or take over an unrelated
  broker. Files: `src/broker/portable-runtime.js` (and the listener only if needed). Verify:
  affected `tests/windows-storage-node-unit.test.mjs` records and existing portable-runtime unit
  selections pass. Covers M1, R1 (truthful readiness) and R6.

## 10. Entry-point restrictions and concurrent behavior

- [ ] 10.1 Restrict retained-record replacement to normal MCP startup and keep live holders safe.
  Owner: SE. Work: `pair`, `status`, `stop`, ordinary `serve` and adapter close never initiate
  retained-record replacement. Every participating entry point that can act on enrolled state takes
  the same lifetime lock or refuses before journal or poller work. A manually started matching
  broker is reused and is not stopped when an adapter closes. Concurrent attempts adopt only the
  authenticated matching winner. A winning record is never replaced, drained or duplicated. Files:
  `src/cli/main.js`, `src/broker/portable-runtime.js`. Verify: extend
  `tests/concurrent-owner-adapters-unit.test.mjs` and `tests/recovery-admission-unit.test.mjs`.
  `node --test` passes. Covers R2 and M1. Prerequisites: 6.1 and 9.1.

## 11. Maintained CI unit coverage registration

- [ ] 11.1 Register the warranted new unit coverage in maintained CI. Owner: SE. Work: add the new
  and affected unit files to the explicit file lists in `.github/workflows/ci.yml` so they run on
  Ubuntu 24.04 with Node 24.22.2. Keep the existing pins, permissions, check identity and
  scripts-disabled dependency install. Add no new harness, PowerShell, Windows API or compiler
  dependency. Confirm the trigger: `ci.yml` has only `on: pull_request` and no `push` trigger, so it
  runs after the one PR opens in row 19.2 and cannot gate opening it. Recorded constraint: a prior
  workflow push was denied. Do not bypass it. If the push that includes this workflow change is
  denied, stop and report the exact error. Do not use another credential or path, and do not open
  the PR with an unregistered CI file. Verify: local YAML and formatting validation passes, and the
  planned lists include every warranted new unit file plus the extended affected files. A
  PR-triggered run is proof only in row 20. No CI run is claimed here. Prerequisites: the unit files
  from rows 2-10 exist. No pinned-runtime installation is needed locally.

## 12. Final local validation evidence

- [ ] 12.1 Run the maintained local checks once on the final pre-archive candidate. Owner: SE. Work:
  run `node node_modules/prettier/bin/prettier.cjs --check .` (restore the pinned dev dependencies
  only if needed), `node scripts/build.mjs`, the affected and new unit files with `node --test`, and
  `openspec validate recover-unreachable-broker-ownership --strict`. Do not repeat a command whose
  relevant inputs are unchanged. Reuse earlier evidence where the relevant inputs are unchanged. Do
  not run the native build, package or load checks here. Those are rows 13-15. Local unit execution
  uses the available Node runtime and records its version. This is development feedback, not
  pinned-runtime proof. The pinned Node 24.22.2 proof is row 20 CI.
  Verify: every command exits 0. Record each command, count, exit status and the Node version used.
  No new harness, PowerShell, Windows API or compiler dependency enters the unit set. Covers the
  unchanged baseline checks and the unit-only restriction. Prerequisites: rows 2-11. Blocker: none.
  This row does not need the pinned runtime.

## 13. Windows x64 prebuilt build

- [ ] 13.1 Build the Windows x64 prebuilt artifact from the pinned toolchain. Owner: SE. Work: build
  `prebuilds/win32-x64/proceed-ownership.node` with `NAPI_VERSION=8` before packing. Ship no
  `binding.gyp`, install hook, download or compiler fallback. Keep other platforms inert. Verify:
  the build command exits 0, the artifact exists, and its hash is recorded. Covers the build half of
  R4 and R5. Prerequisites: 3.1, MSVC build tools (present: VS Build Tools 2026, MSVC 14.51.36231)
  and the exact Node 24.22.2 runtime and headers (absent on this host). Installing them needs
  separate scoped authorization. Anticipated actual blocker: the missing Node 24.22.2 runtime and
  headers.

## 14. Package admission

- [ ] 14.1 Admit the prebuilt in the package and digest. Owner: SE. Work: add
  `prebuilds/win32-x64/proceed-ownership.node` to the exact `package.json` `files` allowlist.
  Confirm the installed-byte package digest includes it. Keep the existing portable `bin`, exports
  and Node engine requirement. Do not set root `os` or `cpu` restrictions. `npm pack --dry-run`
  must list the prebuilt without publishing. Verify: package and files unit checks pass, the
  installed-byte digest unit checks pass, and the dry-run listing includes the prebuilt. No publish.
  Covers R4 and the admitted-package boundary. Prerequisite: 13.1 (built artifact). This row is
  independent of the verified load in row 15.

## 15. Verified prebuilt load

- [ ] 15.1 Verify a clean prebuilt load under the qualified runtime. Owner: SE. Work: load the
  artifact only by the fixed installed-package path at guarded broker startup. Refuse enrolled
  startup before journal or poller work when the binary is missing, incompatible, unloadable, or the
  runtime, platform or state binding is unverified. Never retry through unguarded startup. Verify: a
  clean load under Windows 11 x64 with Node 24.22.2, plus refusal cases for missing, incompatible and
  unloadable artifacts. Record the result. Covers R5 and the load half of R4. Prerequisites: 13.1
  and 14.1, and the Node 24.22.2 runtime installed under separate scoped authorization. Anticipated
  actual blocker: the missing Node 24.22.2 runtime. Record an unrun check as unverified, never
  passed.

## 16. One representative isolated interruption proof

- [ ] 16.1 Run the single authorized isolated interruption proof. Owner: SE on the disposable
  host. Prerequisites: rows 2-10 implemented and 15.1 complete (which requires 13.1,
  14.1 and the pinned runtime). Work: create fresh disposable state under `.scratch/restart-proof/`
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
  passed. Covers R1 (abrupt-exit scenario), R6 and R7 in the real boundary. Blocker: the missing
  Node 24.22.2 runtime until separately authorized.

## 17. Independent candidate review

- [ ] 17.1 Independent review of the exact candidate. Owner: independent reviewer dispatched by CoS.
  Prerequisites: rows 12-16. Work: review the exact head for requirement-to-evidence coverage,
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
- A real OpenCode client and the user's installed package.
- Recovery on other Windows or Node versions, emulation, redirected storage, or other platforms.
- Reproducing the native prebuilt on a second host or toolchain, and npm publish or package
  admission.

## Requirement traceability

| Governing requirement | Executable rows | Primary evidence |
|---|---|---|
| R1 Normal MCP use recovers enrolled ownership after interruption | 6, 8, 9, 16 | Admission and deadline units, drain units, isolated proof |
| R2 Recovery limited to normal MCP startup | 10 | Entry-point unit cases |
| R3 Enrollment limited to fresh Windows state | 2, 4 | Provenance and enrollment units |
| R4 Enrollment persists and limits use to the admitted package | 5, 14, 15 | Record, package and load units |
| R5 Refuse without a usable admitted package | 4, 5, 15 | Enrollment, record and load-refusal units |
| R6 Verified lifetime exclusion and prior participation | 3, 6, 7, 8, 9, 16 | Lock, admission, replacement, cancellation, drain units and proof |
| R7 Replace only the verified record without an ownership gap | 6, 7, 16 | Adoption and replacement units, proof |
| M1 Shared startup preserves exclusive ownership and client independence | 6, 9, 10 | Concurrency and live-holder units |
| M2 Windows ordinary-access policy unchanged | 3, 9 | No new permission gate in lock and runtime units |

Baseline requirements that must not regress: automatic startup credential and readiness boundaries
(6, 12, 20), automatic startup preserves existing durable work (9, 16), legacy upgrade refusal (4),
concurrent adapters share an owner without registration conflict (10), and Windows state and
credential admission (3, 9).

## Proof environment evidence (established, not inferred)

| Input | State on the desktop host |
|---|---|
| Windows 11 Pro x64 (10.0.26300) | Present |
| Local non-redirected NTFS (`C:`) | Present, healthy NTFS |
| Visual Studio Build Tools 2026, MSVC 14.51.36231 | Present, needed by row 13 |
| OpenSpec CLI 1.15.0 | Present |
| Ignored disposable scratch (`.scratch/`) | Present in the worktree |
| Node.js 24.22.2 x64 (qualified runtime and headers) | **Absent**. nvm holds 20.11.1, 22.23.1, 26.3.1 and 26.13.0. Needed only by rows 13-15 and 16. Installing it needs separate scoped authorization. This task does not request or perform the install. Rows 2-12 do not depend on it. |
| Real installation, bot, Telegram, credentials | Out of scope and not accessed |

## Actual and anticipated blockers

- Actual blocker for the current row: none. Row 9.1 is executable with the existing checkout and
  unit tooling. Its drain and release evidence needs no compiler or pinned runtime.
- Recorded prerequisite correction (closed): row 7.1 was reopened after its Done mark because it
  used path-based rename and had no bound publication. Its correction is verified above: the commit
  now runs only through the bound native replacement, and a missing binding refuses. Rows 2-6
  supplied valid provenance, enrollment, lock, participating record and admission evidence; that
  evidence is retained.
- Anticipated blocker for rows 13-16: the qualified Node 24.22.2 runtime and headers are absent.
  Resolution owner: CoS with user scoped authorization. Resume trigger: the pinned runtime and
  headers are installed under that authorization.
- Anticipated blocker for rows 19.2-20: a workflow push may be denied, as a prior workflow push was.
  Do not bypass. Resolution owner: CoS. Resume trigger: the push permission is confirmed.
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
