# Implementation tasks - recover-unreachable-broker-ownership

**Finish line:** On supported Windows and Linux, the operator runs the exact flag-free
`proceed-mcp start` command, cleanly stops the broker, runs the same command again on the same
configured state, credentials and private pairing, and a configured client completes one fresh,
explicitly authorized approval on the original waiting call without re-pairing. A ready listener, a
saved-decision lookup or a replay is not the outcome. Physical-reboot startup and the unresolved
abrupt-loss native refusal remain separately unverified and are never claimed here.

**Status: Step 13 of 15 - Current (`13`). Total 15 executable rows. Last row `15`. Rows 1-12 are Done.**

This branch is `implement/wt-12-cli-first`, based on target `30843c396c3db866c63e8c9ee5bc4e610738b91a`.
It carries the committed governing corrected pin (owner `design.md` and
`specs/opencode-session-continuation/spec.md`, committed byte-exact at `31a36de8`) plus this
checklist. Row 2 adds the flag-free `start` command and the reused stop outcome. Row 3 adds the
attach-only MCP client. Row 4 makes `pair` attach-only and removes the client launch seam. Row 5
aligns the README setup and lifecycle text with that behavior. Row 6 aligns the installed `proceed`
skill with the same lifecycle and truthful blocked-result guidance. Row 8 independent review failed on
two findings; row 9 corrects the state-mutation enrollment guard, row 10 corrects the stopped
status/retry guidance, and row 11 records the affected-only independent recheck as PASS. Row 12 records
the declared spec-author corrected PASS and pins the corrected owner files byte-exact at `bb377fb`.
Row 13 is the separately authorized CLI archive and baseline reconciliation. No install, live host,
broker, credential, Telegram, PR, merge or publish work is in scope yet.

## Working rules

- Unit-only project scope: reuse existing maintained unit and static checks. Add no harness, ad hoc
  script, or live/host proof.
- `proceed-mcp start` is exact and flag-free. `mcp` and `pair` attach and never launch a broker. There
  is no spawn, fallback source selection, or Telegram-token read in the clients.
- Preserve one broker and one poller per state, fail-closed enrolled and uncertain ownership
  boundaries, the same journal and pairing, and no takeover, repair or migration.
- This CORE change adds no ownership enrollment and no native prebuilt. Treat `enrollment.json`,
  `lifetime.lock` and participating or uncertain ownership as refusal evidence only.
- Source references name files present on clean `main@30843c3`. Do not assume
  `src/broker/adoption-gate.js`; that file belongs to the deferred native branch and does not exist
  here. Implement the attach-only pre-dispatch refusal in the client path using
  `src/broker/availability.js` and the readiness adoption in `src/http/local-client.js`.
- Existing graceful stop and drain in `src/broker/portable-runtime.js` is reused unchanged. Do not add
  a separate drain change or repeat its proof.
- Archive runs once, only under a separate authorization. No merge and no npm publication.

## Executable sequence

- [x] **1. Contract validation and delta reconciliation - Done**
  - Owner: SE, recording owner-authored text only. Prerequisite: none.
  - Action: verify the approved product and architecture corrected delta against the merged baseline
    scenarios and authority, run `openspec validate recover-unreachable-broker-ownership --strict` and
    the diff check, then commit the byte-exact owner `design.md` and
    `specs/opencode-session-continuation/spec.md` as the governing corrected pin. Do not repair delta
    omissions again in the later spec-author delta review.
  - Finish: every MODIFIED requirement keeps all its baseline scenarios, the owner commit contains
    exactly the two owner files, and `openspec validate --strict` exits 0 on the pin plus this
    checklist.
  - Evidence: governing corrected pin `31a36de873ae2e400476952db8ad97d269b3dfc8` (two files, 85
    insertions, 45 deletions). Pre-commit validation reported zero delta errors, with only this SE
    checklist's checkbox format outstanding. Post-checklist `openspec validate --strict` is recorded
    at row 7 and row 13 rechecks it after archive.

- [x] **2. Foreground flag-free start with reused graceful stop - Done**
  - Owner: SE. Prerequisite: 1.
  - Action: add the exact flag-free `proceed-mcp start` that runs the secure foreground broker in the
    same process on configured Windows and Linux. Share the secure `serve` branch in
    `src/cli/main.js` and `src/broker/portable-runtime.js`, and never alias bare legacy `serve`. Use
    `PROCEED_STATE_DIR` or the existing home default without creating substitute state. Select one
    Telegram source deterministically in this order: explicit absolute file via
    `PROCEED_TELEGRAM_TOKEN_FILE`, then a nonempty `PROCEED_TELEGRAM_BOT_TOKEN`, then the per-state
    default in `src/state/credential-file.js`. Fail an invalid explicit selection without fallback.
    Acquire exclusive ownership in `src/state/ownership.js` before journal access or polling. Reuse
    the existing graceful stop and drain already in `src/broker/portable-runtime.js` for foreground
    Ctrl+C and authenticated `proceed-mcp stop`: withdraw readiness, fence new work, drain polling,
    presentation, prompts, expiry, admitted commits, journal and listener, then release only the exact
    owned record. If drain or release is uncertain, keep ownership and report an incomplete stop. Do
    not add a second drain path and do not report a clean stop merely because the runtime stop promise
    settled.
  - Finish: flag-free start boots the configured broker, and the reused stop path drains and releases
    only its own ownership without a separate drain change.
  - Evidence: code commit `30620f4940040ef8272f065f9a092e06f008bfff` (6 source files, +236/-38, plus
    3 focused test files). Code: `src/cli/main.js` adds the argument-free `start`, shares one secure
    foreground assembly with `serve --secure-local` and removes its signal listeners on exit;
    `src/broker/portable-runtime.js` keeps the same drain sequence and resolves the stop with
    `{ complete, uncertainty }` after the exact-record release; `src/state/ownership.js` observes
    enrollment evidence and the existing record read-only before credential advice, refuses retained
    `enrollment.json` or `lifetime.lock` before creating a record, and acquisition re-checks it;
    `src/broker/startup-failure.js`, `src/state/credential-file.js` and
    `src/config/portable-config.js` carry the start wording, the labeled path setting and the new
    `PROCEED_TELEGRAM_TOKEN_FILE` launch setting. Units: new
    `tests/foreground-start-unit.test.mjs` (9), `tests/broker-stop-outcome-unit.test.mjs` (5) and
    `tests/broker-enrollment-evidence-unit.test.mjs` (3) all pass with
    `node --experimental-test-module-mocks --test`; affected maintained units also pass:
    `startup-token-environment` 44, `cold-start-credential-diagnostic` 25,
    `automatic-startup-cli` 7, `windows-storage-node-unit` 83,
    `proceed-setup-cli-unit` plus the credential POSIX/Windows units 191,
    `proceed-setup-package-unit` 1 and a runtime/ownership-adjacent CI unit group 106. Static:
    `node scripts/build.mjs` reports 59 production modules parsing and the bin target ready; a
    `prettier --check` run over the six changed sources passed as an advisory proxy because the
    pinned `npm run format:check` needs an install this unit-only scope does not perform. Structural
    results: a clean stop prints only when every drain step and the release are confirmed, an
    uncertain drain or release exits 4 and preserves ownership, an explicit invalid or failed
    selection never falls back, and `start` starts nothing outside its own process.
  - Unrun and unverified: real foreground start, restart, drain under live pollers, Telegram delivery,
    the installed package, Windows native runtime, physical reboot and the prior abrupt-loss defect.
    Spawn-based guard and lifecycle suites were not run under this unit-only scope.

- [x] **3. Attach-only MCP client - Done**
  - Owner: SE. Prerequisite: 2.
  - Action: make `mcp` in `src/mcp/server.js` attach-only. MCP initialization and tool listing do not
    wait for a broker. A broker-dependent call gets one original 150-second budget covering
    discovery, secure readiness and authenticated `GET /v1/ready` (200 with the supported lifecycle
    envelope plus the final record-stability check). Reuse the read-only and authenticated parts of
    `src/broker/availability.js` and the readiness adoption in `src/http/local-client.js`, together
    with `src/broker/lifecycle-envelope.js` and `src/broker/startup-failure.js`. Verify the ownership
    record and confidential channel before sending local authority, and use the configured owner
    credential. Implement the safe pre-dispatch refusal in this client path. Do not assume
    `adoption-gate.js`. `503 BROKER_NOT_READY` may wait only inside the budget, and an authenticated
    storage failure stays a storage failure. Refuse legacy, unrelated, mismatched or uncertain
    ownership without sending authority, and return `BROKER_UNAVAILABLE` with `proceed-mcp start`
    guidance on safe-stop absence. Never spawn, select a token source, or read a token.
  - Finish: MCP reuses a matching ready broker or returns bounded actionable failure without starting
    one.
  - Evidence: implementation commit `5fd1fa3cad44abf3ec6efd377f088fe9ebf1215a` (10 files, +400/-156)
    and test-only follow-up `83871532c9de45a32c009903b489868dbe5dd4e0` (+36/-9).
    `src/cli/main.js` wires `mcp` to `awaitAttachableBroker`, removes its token-file option and launch
    path, and leaves `pair` on its existing launch path for row 4. `src/mcp/execution.js` runs one
    attach-only discovery per valid broker-dependent call before registration or business dispatch;
    catalog, invalid arguments and cancelled calls never reach it. `src/broker/availability.js` adds
    attach-only discovery: retained evidence, legacy, occupied, wrong-channel and uncertain results
    refuse before local authority, a definite refusal returns `proceed-mcp start` guidance, and a
    matching record is adopted only after the reused authenticated readiness envelope and final
    record-stability check. `src/state/ownership.js` shares the read-only enrollment-evidence
    observation, and `src/broker/startup-failure.js` maps the fixed start guidance. Units:
    `node --experimental-test-module-mocks --test` over the 12 affected maintained files
    (`authenticated-readiness-deadline`, `broker-enrollment-evidence-unit`,
    `startup-token-environment`, `cold-start-credential-diagnostic`, `portable-wait-unit`,
    `portable-execution-cancel`, `portable-registration-binding`, `harness-preparation-unit`,
    `harness-channel-unit`, `concurrent-owner-adapters-unit`, `foreground-start-unit`,
    `broker-stop-outcome-unit`) reported 250 pass, 0 fail. `node scripts/build.mjs` reported 59
    production modules parsing and the bin target ready; `git diff --check` is clean. The pinned
    `prettier --check` was not run because this unit-only scope performs no install; no Prettier
    binary is present.
  - Unrun and unverified: the real OpenCode adapter connection and TLS handshake, live broker
    discovery and readiness, the installed package and Windows native behavior. A separate managed
    `portable-mcp-catalog` run stopped at its Windows fixture ACL inspection before the adapter
    started, so that check stays unverified on this host. `pair` still uses its existing launch path
    until row 4.

- [x] **4. Attach-only pair client - Done**
  - Owner: SE. Prerequisite: 2.
  - Action: `proceed-mcp pair` reuses the same attach-only discovery in `src/cli/main.js`, uses the
    control credential, and spends the remaining call budget on the existing `POST /v1/pairing`
    exchange. It never starts a broker, never reads a Telegram token, and returns `proceed-mcp start`
    guidance when the configured broker is safely stopped. Separable from row 3 because it uses the
    control credential and the pairing exchange.
  - Finish: pair completes the existing exchange against a ready broker and never launches one.
  - Evidence: implementation commit `5a6e3e3de80a79e9ad6296402368717a4109a981` (5 files, +154/-294,
    including the three updated unit files). `src/cli/main.js` runs `pair` through
    `awaitAttachableBroker` with the control credential, then spends the remaining original attempt
    budget on the unchanged `POST /v1/pairing` exchange and the unchanged challenge validation and
    output. `pair` no longer accepts `--telegram-token-file`, selects no token source and reads no
    token file; the client launch seam (`launchAutomaticBroker`, its package entry point, the detached
    spawn import) and the now-unused `tokenFileFrom` conflict parameter are removed, and `serve`
    remains the only token-file selector. The shared `awaitSecureAvailability` and
    `spawnDetachedBroker` helpers and the serve child deadline/report path are retained unchanged; no
    private runtime or serve interface was deleted. `src/broker/startup-failure.js` is a comment-only
    accuracy fix. Units: `node --experimental-test-module-mocks --test` over the 13 affected
    maintained files (`authenticated-readiness-deadline`, `broker-enrollment-evidence-unit`,
    `startup-token-environment`, `cold-start-credential-diagnostic`, `portable-wait-unit`,
    `portable-execution-cancel`, `portable-registration-binding`, `harness-preparation-unit`,
    `harness-channel-unit`, `concurrent-owner-adapters-unit`, `foreground-start-unit`,
    `broker-stop-outcome-unit`, `automatic-startup-cli`) reported 241 pass, 0 fail. Pair units now
    cover one attach-only success as two control-credential exchanges (`GET /v1/ready`, then
    `POST /v1/pairing`) under one bounded budget, safe-stop `BROKER_UNAVAILABLE` with
    `proceed-mcp start` guidance and no pairing code, no token selection or read for valid and
    malformed environment values, rejection of the removed token-file option, an attach refusal
    keeping its classification, and the missing-state prerequisite. Static: `node scripts/build.mjs`
    reported 59 production modules parsing and the bin target ready; `git diff --check` is clean. The
    pinned `prettier --check` was not run because this unit-only scope performs no install; no
    Prettier binary is present. Structural results: a pairing code is issued only from a matching
    ready broker's committed 201; a legacy, occupied, mismatched or enrolled/uncertain state refuses
    through the shared discovery before local authority, and no client path can spawn a broker.
  - Unrun and unverified: live broker discovery, TLS readiness and the real pairing exchange, Telegram
    pairing, the installed package and Windows native behavior. The separate managed
    `portable-mcp-catalog` check stays unrun and unverified on this host; that prior attempt stopped
    before the adapter produced evidence and remains outside this unit-only scope. The
    `automatic-startup-*.mjs` integration checkpoints are not run.

- [x] **5. README setup and lifecycle guidance - Done**
  - Owner: SE. Prerequisite: 2, 3, 4.
  - Action: update `README.md` to match the shipped behavior: exact flag-free `proceed-mcp start`
    before `proceed-mcp pair`, clients attach and never launch, restart after a supported normal stop
    with the same state and credential without re-pairing, and distinguish setup, start, pairing,
    readiness, receipt and delivery. Keep deferred and unverified limits explicit. Teach no manual
    stored-data edit. This is a distinct artifact from the proceed skill in row 6.
  - Finish: the README matches the shipped foreground start and attach-only behavior.
  - Evidence: README commit `d1b7358662ef0d58cc8c8fd31c253ac3955404d6` (1 file, +43/-29).
    First-time setup now starts the broker before pairing: `proceed-mcp start` is shown as the
    flag-free foreground command, and `pair` is shown attaching from a second terminal. `start` reads
    `PROCEED_STATE_DIR`, then `<home>/.proceed-mcp`; management commands keep `--state-dir`. Clients
    are documented as attach-only, with a definite safe-stop failure returning `BROKER_UNAVAILABLE`
    and `proceed-mcp start` guidance. Token selection names `PROCEED_TELEGRAM_TOKEN_FILE`, then a
    nonempty `PROCEED_TELEGRAM_BOT_TOKEN`, then the default file; the removed client token option is
    not documented. The explicit-flag `serve --secure-local` route and its `--telegram-token-file`
    compatibility remain. Restart guidance reuses the same journal, state and pairing without
    re-pairing. Limits state that foreground start, attach-only clients, installed first use, Windows
    native runtime, Telegram delivery, physical reboot and the restart flow are unverified, and that
    a normal stop and restart do not prove reboot recovery.
  - Verification: CLI facts checked against `src/cli/main.js` (argument-free `start`, attach-only
    `pair` and `mcp`, `serve` flags) and `src/broker/availability.js` (definite safe-stop
    `BROKER_UNAVAILABLE`, readiness wait only while a record is starting). Static: `git diff --check`
    is clean; a README anchor check reports 30 headings and 13 internal links, all resolving. Unrun
    and unverified: unit suite, package, integration, renderer, preflight and broker checks; live
    start/stop/restart, installed package, Windows native runtime, Telegram delivery and physical
    reboot. No runtime or installed claim is made.

- [x] **6. Proceed skill setup and failure guidance - Done**
  - Owner: SE. Prerequisite: 2, 3, 4.
  - Action: update the repository-owned installed skill `skills/proceed/SKILL.md` to match the same
    lifecycle and safe next steps: operator foreground start, authenticated client reuse, distinct
    readiness, pairing, receipt and delivery milestones, and truthful blocked or uncertain results
    without unsupported promises. It remains a separate artifact from the README and needs no runtime
    proof here.
  - Finish: the skill matches the shipped behavior and the actionable-failure contract.
  - Evidence: skill commit `a667d72a7557aae2bf3b5a16fa26d999bf6c10d1` (1 file, +48/-12).
    `skills/proceed/SKILL.md` now states that the operator runs the exact flag-free
    `proceed-mcp start` on configured Windows or Linux in the foreground, and that MCP clients and
    `proceed-mcp pair` authenticate to a matching ready broker and reuse it without launching a
    broker, selecting a token source or reading a token file. First use starts the broker before
    `pair`, which also attaches. A safely stopped broker returns `BROKER_UNAVAILABLE` with
    `proceed-mcp start` guidance, with no pairing code or Telegram question. Restart guidance reuses
    the same journal, keys and pairing without re-pairing, covers the default file, an explicit
    `PROCEED_TELEGRAM_TOKEN_FILE` path and a custom `PROCEED_STATE_DIR`, and limits reboot restart to
    a broker left safely stopped. Readiness, pairing, receipt and confirmed delivery stay distinct.
    Refusal guidance keeps stored data, ownership records and credential files untouched, refuses
    takeover, a second poller and a legacy or mismatched listener, and keeps token values and request
    capabilities out of arguments, client configuration, logs and output. The private-authority,
    lost-call, retrieval and acknowledgement text is unchanged. The guide states that the candidate
    lifecycle is not part of `0.1.0-preview.12` and that installed first use, live host startup,
    Telegram delivery, real client approval and physical reboot remain unverified.
  - Verification: static refs checked against `src/cli/main.js` (argument-free `start`, attach-only
    `pair` and `mcp`), `src/broker/availability.js` and `src/broker/startup-failure.js` (definite
    safe-stop `BROKER_UNAVAILABLE` with `proceed-mcp start` guidance), and
    `src/config/portable-config.js` plus `src/state/credential-file.js` (token-source environment
    names and default file), with the package bin `proceed-mcp`. `git diff --check` is clean. The
    skill link check reports 10 headings, 0 markdown links, 0 unresolved and valid `name` and
    `description` frontmatter. Unrun and unverified: unit suite, package, integration, renderer,
    preflight and broker checks; live start, stop and restart, installed package, Windows native
    runtime, Telegram delivery, real client approval and physical reboot. No runtime or installed
    claim is made.

- [x] **7. Focused maintained evidence - Done**
  - Owner: SE. Prerequisite: 2, 3, 4, 5, 6.
  - Action: run the existing maintained checks for the changed boundaries: unit tests, source parse or
    build, and the declared format check where available. Use Linux-runnable JavaScript/TypeScript
    units only. Use no PowerShell, Windows API, native helper, new harness or live/host proof. Confirm
    `openspec validate recover-unreachable-broker-ownership --strict` exits 0 before archive. Record
    any unrun check as unverified, not passed.
  - Finish: the applicable existing checks pass on the candidate, strict validation exits 0, and any
    unrun check is recorded unverified.
  - Evidence: measured at `672bd23856cbb59088430a3d989498d88e8e068e`, which is the row-7 head after the
    test alignment below. `src/` and every code test file are byte-identical to the revision measured
    at row 4 (`git diff 5a6e3e3..HEAD -- src tests` was empty before this row's alignment), so the
    row-4 unit evidence applies unchanged and was not replayed: `node
    --experimental-test-module-mocks --test` over the 13 affected maintained files reported 241 pass,
    0 fail, including the new `foreground-start-unit` (9), `broker-stop-outcome-unit` (5) and
    `broker-enrollment-evidence-unit` (3) files. Rows 5 and 6 changed only `README.md` and
    `skills/proceed/SKILL.md`, so the maintained docs/package-static check that had not yet run was
    executed: `node --test tests/proceed-agent-guidance.test.mjs` reported 9 tests, 9 pass, 0 fail,
    exit 0. Static: `node scripts/build.mjs` reported 59 production modules parsing and the bin target
    ready, exit 0. `openspec validate recover-unreachable-broker-ownership --strict` reported the
    change valid, exit 0. `git diff --check` is clean.
  - Row-7 alignment: the same static check failed on its first run at `78a08d0` with 9 tests, 7 pass,
    2 fail. The failures were `README coverage missing: /revision|commit/i` and `link existing setup
    rather than duplicate it: #install-the-published-preview-manual-broker-only`. Both requirements
    read the removed two-track preview documentation, and further stale terms (`/id:\s*proceed/`,
    `/advertis/i`) surfaced after the first two were resolved. The same literals are absent from the
    target `main` README, so these assertions were already failing before this change, and no CI job
    runs this file. Commit `672bd23856cbb59088430a3d989498d88e8e068e` (2 files, +52/-36) retargets the
    README expectations to the shipped lifecycle: the source-version pin and candidate distinction,
    the setup step anchors with the flag-free `start` before `pair`, attach-only clients, first use
    that names a broker started with `proceed-mcp start`, and persisted first use that restarts the
    broker and does not re-pair. It also adds the description-based advertising distinction the
    discovery-limits scenario requires, which the README lacked. Anchor resolution across 30 headings,
    the explicit-load, install-copy and no-unsupported-promise assertions are kept. No assertion was
    dropped without a current-contract replacement, and none was weakened.
  - Format check unavailable: `npm run format:check` requires `prettier@3.9.10`, this unit-only scope
    has no `node_modules`, and no install was performed. No Prettier binary is present in the
    environment, so the declared format check is recorded unverified, not passed. `git diff --check`
    is clean as an advisory proxy only.
  - Unrun and unverified: installed first use, live start, stop and restart under running pollers,
    restart after a normal stop, Telegram delivery, real OpenCode client approval, physical reboot,
    Windows native runtime, the abrupt-loss successor refusal defect, spawn-based guard suites,
    integration, renderer, preflight and managed checks, `npm pack`/install, and every CI job. This row
    proves portable unit and static results only and makes no runtime or installed claim.

- [x] **8. Independent review - Done (FAIL recorded)**
  - Owner: independent reviewer. Prerequisite: 7.
  - Action: review the integrated candidate against the governing delta. Trace each requirement group
    to its row and evidence. Confirm flag-free start, attach-only reuse, no spawn or takeover,
    fail-closed enrolled and uncertain ownership, and honest evidence limits. Route any code or test
    defect to its owner in the same change.
  - Finish: independent review recorded on the exact candidate head with its outcome.
  - Evidence: FAIL on reviewed head `3c3a1ca578fe06e88ee78279298382ba23a7a08e`. Exact receipt:
    - **F1 (binding gap).** Delta `Guarded enrollment and uncertain ownership fail closed` /
      `Record absence does not bypass enrolled admission`: `src/state/store.js` `addOwner` via
      `assertBrokerOwnershipAbsent` and `addOrigin` via `assertBrokerStopped` only inspect
      `broker.lock`. Reuse the same guard before mutations; no credential or config write on
      retained/unreadable enrollment evidence even without a record. Portable synthetic tests for
      both; preserve ordinary never-enrolled POSIX/Windows behavior; only adjust other actual
      mutation entry points if the exact accepted condition proves the same defect.
    - **F2.** `src/cli/main.js` near L261: the shared status/retry error still instructs bare legacy
      `serve` or automatic startup. Correct actionable safe-start wording to `proceed-mcp start`,
      preserve the secure refusal, and add no duplicate unrelated prose.

- [x] **9. State mutation enrollment guard - Done**
  - Owner: SE. Prerequisite: 8.
  - Action: reuse the existing `assertNoEnrollmentEvidence` guard from `src/state/ownership.js` before
    the `addOwner` and `addOrigin` mutations in `src/state/store.js`, so record absence never bypasses
    retained or unobservable `enrollment.json`/`lifetime.lock`. No owner/origin credential or
    configuration is written on that evidence. `init` stays unchanged because it already refuses
    non-empty state before any write. Preserve ordinary never-enrolled POSIX and Windows behavior.
  - Finish: both actual state-mutation entry points refuse before any credential or configuration
    write on retained or unobservable enrollment evidence.
  - Evidence: code commit `ace55189deb44d93520f494dbbbef7c390456df6` (3 files, +69/-1).
    `src/state/ownership.js` exports the existing guard without changing its observation; `src/cli/
    main.js` is untouched in this slice. `src/state/store.js` calls the guard in `assertBrokerStopped`
    (origin) and `assertBrokerOwnershipAbsent` (owner). `tests/windows-storage-node-unit.test.mjs` adds
    three synthetic portable cases: retained `lifetime.lock` and unobservable `enrollment.json`
    (`EACCES`) block `addOwner`, and retained `enrollment.json` blocks `addOrigin`; each asserts
    `STATE_ENROLLMENT_REFUSED` with no credential written and unchanged configuration. The existing
    never-enrolled `WIN-ORDINARY` owner and `WIN-LEGACY` origin success cases still pass. `init`
    behavior is unchanged.
  - Unrun and unverified: live broker, real state directory beyond the maintained synthetic fixtures,
    real Windows runtime.

- [x] **10. Status and retry safe-start guidance - Done**
  - Owner: SE. Prerequisite: 9.
  - Action: correct the shared stopped-broker refusal in `src/cli/main.js` used by both `status` and
    `retry` from bare legacy `serve` and automatic startup to the supported flag-free
    `proceed-mcp start`. Keep the same `BROKER_UNAVAILABLE` secure refusal and one message.
  - Finish: a stopped-state `status` or `retry` names only `proceed-mcp start`.
  - Evidence: code commit `8c8bad13fb17d03903fdbc95d075875f6c8831cc` (2 files, +58/-1).
    `src/cli/main.js` changes only the shared message. New `tests/status-retry-guidance-unit.test.mjs`
    runs `status` and `retry` against real temporary stopped state and asserts exit 3, empty stdout,
    the `proceed-mcp start` wording, and absence of `serve` or `automatically started startup` wording
    for both commands. Affected units: `node --experimental-test-module-mocks --test
    tests/windows-storage-node-unit.test.mjs tests/broker-enrollment-evidence-unit.test.mjs
    tests/status-retry-guidance-unit.test.mjs` reported 92 pass, 0 fail;
    `tests/foreground-start-unit.test.mjs` reported 9 pass, 0 fail. Static: `node scripts/build.mjs`
    reported 59 production modules parsing and the bin target ready; `git diff --check` is clean;
    `openspec validate recover-unreachable-broker-ownership --strict` reported the change valid, exit 0.
    The pinned `prettier --check` remains unverified because this unit-only scope performs no install;
    no Prettier binary is present, so `git diff --check` is an advisory proxy only.
  - Unrun and unverified: live `status`/`retry` exchange against a real broker, installed package and
    Windows runtime.

- [x] **11. Affected-only independent recheck - Done (PASS recorded)**
  - Owner: independent reviewer. Prerequisite: 10.
  - Action: recheck the exact corrected candidate for F1 and F2 only. Confirm both mutations refuse on
    retained and unobservable enrollment evidence without a record, and that stopped-state
    `status`/`retry` name `proceed-mcp start` while keeping the secure refusal. Reuse the row-7
    unaffected evidence for unchanged files. Record PASS or FAIL on the exact pushed head.
  - Finish: independent recheck recorded on the exact corrected head.
  - Evidence: PASS on the exact pushed head `13b704cd89b5080d026c67af2928dc7f311e8b52`. The original
    row-8 FAIL remains preserved unchanged at `3c3a1ca578fe06e88ee78279298382ba23a7a08e`.
    - **F1 (both writes guarded, absence included).** `src/state/store.js` calls the reused
      `assertNoEnrollmentEvidence` guard in both mutation paths: `addOwner` via
      `assertBrokerOwnershipAbsent` and `addOrigin` via `assertBrokerStopped`. A retained
      `lifetime.lock` or `enrollment.json`, and an unobservable `enrollment.json` (`EACCES`), refuse
      with `STATE_ENROLLMENT_REFUSED` before any credential or configuration write even with no
      broker record; the ordinary never-enrolled POSIX and Windows success cases still pass.
    - **F2 (status and retry start wording).** The shared stopped-broker refusal in `src/cli/main.js`
      used by both `status` and `retry` names only the flag-free `proceed-mcp start`, keeps the same
      `BROKER_UNAVAILABLE` secure refusal and one message, and contains no legacy `serve` or
      automatic-startup wording.
  - Reused authorized evidence, not re-run: the row-9/row-10 corrected-candidate affected units
    reported 92 pass and 0 fail, `tests/foreground-start-unit.test.mjs` reported 9 pass and 0 fail,
    `node scripts/build.mjs` reported 59 production modules parsing and the bin target ready, and
    `openspec validate recover-unreachable-broker-ownership --strict` exited 0. Row-7 unchanged-file
    evidence still applies. No test execution was performed while recording this row; the row makes no
    runtime or installed claim.

- [x] **12. Declared spec author delta review - Done (PASS recorded)**
  - Owner: @product-manager (declared spec author) via CoS. SE records only. Prerequisite: 11.
  - Action: review, not repair, the committed governing delta against the approved CORE boundary. The
    delta repair is already complete in row 1, so confirm the archived delta preserves every baseline
    scenario and matches the fail-closed no-new-enrollment boundary. Record the review outcome.
  - Finish: the declared author's delta review is recorded on the exact candidate head.
  - Evidence: Product owner review supplied through CoS, recorded against candidate head
    `13b704cd89b5080d026c67af2928dc7f311e8b52` and pinned byte-exact at `bb377fb`.
    - **Corrected PASS.** The declared Product author approves the governing delta. The only change
      from row-1 pin `31a36de8` is the appended MODIFIED block `### Requirement: Concurrent adapters
      share an owner without registration conflict`. It keeps the exact baseline requirement text and
      all five baseline scenarios. Only `Scenario: Supported first use enables two adapters without
      extra owner setup` changes: the operator runs the exact flag-free `proceed-mcp start` in the
      foreground before private pairing, pairs against that ready broker and connects both adapters
      to it, and no separate manual broker terminal is required. The `no manual stored-data editing
      is required` clause is preserved. No other owner or manual edit is present.
    - **Initial exact FAIL preserved.** The owner's first submission failed the exact delta-review
      check (owner receipt via CoS). It stays recorded here as history and is superseded by the
      corrected submission above.
    - **All three delta scope.** The review covers the change's three capability deltas:
      `opencode-session-continuation`, `npm-distribution` and `proceed-agent-guidance`. Only the
      concurrent-adapters block changed. The change adds no enrollment, native prebuilt, takeover,
      repair or migration scope and loses no unaffected requirement, scenario or baseline behavior.
    - **Architecture correction.** `design.md` now links the safe pre-dispatch boundary to
      `src/mcp/execution.js`, which exists at the tested head and clean target; the absent
      `adoption-gate.js` reference is gone. Both owner files are committed byte-exact and
      `openspec validate recover-unreachable-broker-ownership --strict` exits 0.
    - **Reused independent evidence, not re-run.** Read-only whole-candidate and corrected-head PASS
      at `13b704cd`: row-7 maintained units 241 pass, row-9/row-10 affected units 92 pass plus
      `foreground-start-unit` 9 pass, `tests/proceed-agent-guidance.test.mjs` 9 pass,
      `node scripts/build.mjs` 59 production modules parsing, strict validation and
      `git diff --check`. `src/`, `tests/`, `scripts/`, `package.json` and the lockfile are
      byte-identical from `13b704cd` to this candidate, so that evidence applies unchanged and this
      row ran no test. The remaining drift is documentation-only.
    - **Honest scope.** Evidence is unit-only. Installed first use, live start/stop/restart, Telegram
      delivery, real-client approval, physical reboot and Windows native runtime remain unverified and
      deferred. The prior abrupt-loss native successor-refusal defect remains unresolved and outside
      this CORE change.

- [ ] **13. Separately authorized archive and baseline reconciliation - Current (`13`)**
  - Owner: SE, only under a separate explicit authorization. Prerequisite: 12.
  - Action: run `openspec archive recover-unreachable-broker-ownership --yes` once, commit the merged
    baseline specs and the moved change folder with archived content unchanged, repair links only in
    live referring documents outside the archive, and update the final status and index in this PR. Do
    not hand-merge the delta or edit the archive after the move. Recheck `openspec validate --strict`
    after archive.
  - Finish: archive applied and baseline reconciled, with `openspec validate --strict` clean.
  - Evidence: CoS authorizes exactly one CLI `openspec archive
    recover-unreachable-broker-ownership --yes` on this branch after row 12 and the preconditions
    below. Pre-move, recorded before this snapshot: destination
    `openspec/changes/archive/2026-12-13-recover-unreachable-broker-ownership` is absent; all 19
    relative links across this folder resolve in a read-only simulation of the planned archive move
    after the mechanical depth-only repair in `design.md` and `proposal.md`; a SHA-256 manifest of
    all seven in-folder files is captured; and active `openspec validate --strict` exits 0. The
    archive command and exit, baseline merge result, byte-identity check and post-archive validation
    are recorded on the PR or live status record after the move, never by editing the archive.

- [ ] **14. One implementation PR**
  - Owner: SE. Prerequisite: 7, 11, 12, 13.
  - Action: open one implementation PR from `implement/wt-12-cli-first` to `main` carrying the verified
    implementation, the baseline reconciliation, the CLI archive and live link repairs. Keep it draft
    until ready and open no second PR.
  - Finish: one PR open with the exact reviewed head and evidence, and no merge.

- [ ] **15. PR-triggered checks**
  - Owner: SE and CI. Prerequisite: 14.
  - Action: confirm the required PR checks on the exact pushed head and report their result. Do not
    merge without separate authorization and do not mark unrun checks passed.
  - Finish: required checks green on the exact head, or the exact blocker recorded.

## Preserved prior proof and defect (reference, not executable)

The prior native and recovery work and its evidence remain preserved unchanged on the old branch
`implement/recover-unreachable-broker-ownership`: pre-import baseline
`afcc4ded97a8bc21fe0e7cf82e30112017ee6932`, handback checkpoint
`7199c2e94c68a77fab9b63d192d64170acb1d6ea`, and that branch's `tasks.md` abrupt-loss proof with the
unresolved successor refusal defect. That work is not copied to this branch and is not counted toward
this change. Its diagnostic last observed `enrollment-access`, not a root cause. The defect stays
unresolved and outside this change.

## Checks

- Pre-merge for this change: row 7 maintained unit and static evidence on the integrated head for files
  it covers, row 9 and row 10 affected portable unit and static evidence on the corrected candidate,
  row 11 independent recheck (PASS at `13b704cd`), row 12 declared spec-author corrected PASS at
  `bb377fb`, row 13
  `openspec validate --strict` exits 0 after archive, row 14 one PR, row 15 PR checks green on the
  exact head.
- Reused evidence: the row-7 results remain valid for files rows 9-10 did not change. Rows 9-10 ran
  only the affected portable units and static checks.
- Required evidence is unit-only: Linux-runnable JavaScript/TypeScript units, source parse or build,
  and the declared format check. It does not prove installed first use, real Telegram delivery,
  real-client approval, physical reboot or Windows native runtime behavior.
- Pre-exposure: installed first use, Telegram delivery and real-client approval stay user and owner
  verification after deployment. Unit evidence does not prove them.
- Post-deploy (owner): run flag-free start on a supported host, restart after a normal stop, and
  complete a fresh approval. A physical reboot is checked only when a host is available and stays
  unverified otherwise.
- Deferred and unverified, never this change's proof: physical-reboot startup, the abrupt-loss Windows
  successor refusal defect, the real OpenCode client, the installed npm package, and Windows native
  behavior. These are never marked passed.

## Requirement traceability

- `opencode-session-continuation`:
  - `Explicit restart permits a fresh approval on the same configured state` -> rows 2, 7, 13.
  - `Guarded enrollment and uncertain ownership fail closed` -> rows 2, 3, 9. Refusal evidence only.
  - `Automatic broker availability for normal MCP use` -> rows 2, 3, 4, 10.
  - `Shared startup preserves exclusive ownership and client independence` -> rows 2, 3.
  - `Automatic startup preserves credential and readiness boundaries` -> rows 2, 3, 4, 5, 6.
  - `Provisioning and startup prevent token disclosure` -> rows 2, 3, 5.
  - `Credential provisioning and loading fail closed` -> rows 2, 3, 5.
  - `Credential limitations and foreground compatibility remain explicit` -> rows 5, 6.
  - `Legacy upgrade refusal has an explicit supported next step` -> row 3.
  - `Startup preserves local authority and truthful readiness` -> rows 2, 3.
  - `First-use and restart preserve the approval workflow` -> rows 2, 3, 4, 5, 6.
  - `Automatic startup preserves existing durable work` -> row 2.
  - `First dual-channel action through supported setup` -> rows 2, 3, 4, 5, 6.
  - `Windows environment startup and trusted TUI setup work` -> rows 2, 3, 5.
  - `Windows state and credential admission verifies required protection` -> rows 2, 5.
- `npm-distribution`: `Public package and explicit prerequisites` and
  `Complete first useful action from empty state` -> rows 2, 5.
- `proceed-agent-guidance`: `First-use acceptance order` and
  `Actionable failures without unsupported promises` -> rows 5, 6.
- Evidence for every group: rows 7, 9 and 10 unit and static on the candidate, row 11 independent
  recheck, and row 13 validated archive.

## Actual and anticipated blockers

- **Resolved at row 1.** The earlier strict-validation delta errors (five MODIFIED requirement blocks
  that omitted baseline scenarios) are repaired by the governing corrected pin `31a36de8`. No delta
  repair remains for the spec-author review.
- **Resolved at row 12 (design reference, mechanical owner work).** `design.md` line 21 now links the
  safe pre-dispatch boundary to `src/mcp/execution.js`, which exists at tested head `13b704cd` and
  clean target `main@30843c3`; the absent `adoption-gate.js` reference is removed. The checklist
  source references do not assume `adoption-gate.js`. The owner correction is pinned byte-exact at
  `bb377fb` and blocks no checklist row or delta validation.
- **Resolved at rows 9-10.** The row-8 F1 state-mutation enrollment guard and F2 status/retry
  guidance findings are corrected on this branch, and the affected portable units and static checks
  pass. Row 11 independently rechecks them.
- **Anticipated (later rows).** Archive (row 13) needs separate explicit authorization. Merge and npm
  publication are out of scope.
- No other blocker is known at preparation.
