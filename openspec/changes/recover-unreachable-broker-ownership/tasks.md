# Implementation tasks - recover-unreachable-broker-ownership

**Finish line:** On supported Windows and Linux, the operator runs the exact flag-free
`proceed-mcp start` command, cleanly stops the broker, runs the same command again on the same
configured state, credentials and private pairing, and a configured client completes one fresh,
explicitly authorized approval on the original waiting call without re-pairing. A ready listener, a
saved-decision lookup or a replay is not the outcome. Physical-reboot startup and the unresolved
abrupt-loss native refusal remain separately unverified and are never claimed here.

**Status: Step 1 of 10 - Current (`1`). Total 10 executable rows; last row `10`.**

This plan is SE preparation and is stopped for the first checklist sizing handback. No code, tests,
install, live host, broker, credentials, Telegram, PR, merge, archive or publish is in scope yet. The
approved CLI-first owner artifacts are imported byte-exact from handback checkpoint `7199c2e` on
`implement/recover-unreachable-broker-ownership`; this branch adds only those files plus this
checklist.

## Working rules

- Unit-only project scope: reuse existing maintained unit and static checks. Add no harness, ad hoc
  script, or live/host proof.
- `proceed-mcp start` is exact and flag-free. `mcp` and `pair` attach and never launch a broker; no
  spawn, fallback source selection, or Telegram-token read in the clients.
- Preserve one broker and one poller per state, fail-closed enrolled/uncertain ownership boundaries,
  the same journal and pairing, and no takeover, repair or migration.
- This change adds no ownership enrollment and no native prebuilt. Treat `enrollment.json`,
  `lifetime.lock` and participating/uncertain ownership as refusal evidence only.
- Archive runs once, only under a separate authorization. No merge and no npm publication.

## Executable sequence

### 1. Foreground flag-free start - Current
Owner: SE. Prerequisite: none.
Action: implement the exact flag-free `proceed-mcp start` that runs the secure foreground broker in
the same process on configured Windows and Linux. Use `PROCEED_STATE_DIR` or the existing home
default and load that configuration without creating substitute state; share the secure `serve`
branch and portable runtime, never bare legacy `serve`. Select one Telegram source deterministically
(explicit absolute file via `PROCEED_TELEGRAM_TOKEN_FILE`, then a nonempty
`PROCEED_TELEGRAM_BOT_TOKEN`, then the per-state default) with no fallback on an invalid explicit
selection. Acquire exclusive ownership before journal access or polling. On supported normal stop
(foreground Ctrl+C or authenticated `proceed-mcp stop`), withdraw readiness, fence new work, drain
polling, presentation, prompts, expiry, admitted commits, journal and listener, then release only the
exact owned record; if drain or release is uncertain, keep ownership and report an incomplete stop.
Finish: flag-free start boots the configured broker, and a supported normal stop drains and releases
only its own ownership.
Evidence: existing unit/static tests for the changed boundaries.

### 2. Attach-only MCP client - Not started
Owner: SE. Prerequisite: 1.
Action: MCP initialization and tool listing do not wait for a broker. A broker-dependent call gets
one original 150-second budget that covers discovery, secure readiness and authenticated
`GET /v1/ready` (200 with the supported lifecycle envelope plus the final record-stability check).
Reuse the read-only and authenticated boundary in `availability.js` and the pre-dispatch boundary in
`adoption-gate.js`; verify the ownership record and confidential channel before sending local
authority; use the configured owner credential. `503 BROKER_NOT_READY` may wait only inside the
budget; an authenticated storage failure stays a storage failure. Refuse legacy, unrelated,
mismatched or uncertain ownership without sending authority, and return `BROKER_UNAVAILABLE` with
`proceed-mcp start` guidance on safe-stop absence. Rediscover at most once after a definite pre-send
refusal, never resend after an outcome may have reached the broker, and never spawn or read a token.
Finish: MCP reuses a matching ready broker or returns bounded actionable failure without starting one.
Evidence: existing unit tests.

### 3. Attach-only pair client - Not started
Owner: SE. Prerequisite: 1.
Action: `proceed-mcp pair` uses the same attach-only discovery, the control credential, and the
remaining call budget for the existing `POST /v1/pairing` exchange. It never starts a broker, never
reads a Telegram token, and returns `proceed-mcp start` guidance when the configured broker is safely
stopped. Separable from row 2 because it uses the control credential and the pairing exchange.
Finish: pair completes the existing exchange against a ready broker and never launches one.
Evidence: existing unit tests.

### 4. Live install and setup guidance - Not started
Owner: SE. Prerequisite: 1, 2, 3.
Action: update the live README and installed skill guidance to match the shipped behavior: exact
flag-free `proceed-mcp start` before `proceed-mcp pair`; clients attach and never launch; restart
after a supported normal stop with the same state and credential without re-pairing; distinguish
setup, start, pairing, readiness and receipt milestones; keep deferred and unverified limits
explicit. No manual stored-data edit is required or taught.
Finish: the guides match the shipped foreground start and attach-only behavior.
Evidence: guidance diff and link checks.

### 5. Focused maintained evidence - Not started
Owner: SE. Prerequisite: 1, 2, 3, 4.
Action: run the existing maintained checks for the changed boundaries: unit tests, source parse or
build, and the declared format check where available. Use Linux-runnable JavaScript/TypeScript units
only; no PowerShell, Windows API, native helper, new harness or live/host proof. Record any unrun
check as unverified, not passed.
Finish: the applicable existing checks pass on the candidate, and any unrun check is recorded
unverified.
Evidence: command and result summary on the candidate head.

### 6. Independent review - Not started
Owner: independent reviewer. Prerequisite: 5.
Action: review the integrated candidate against the governing delta. Trace each requirement group to
its row and evidence; confirm flag-free start, attach-only reuse, no spawn or takeover, fail-closed
uncertain ownership, and honest evidence limits. Route any code or test defect to its owner in the
same change.
Finish: independent review recorded on the exact candidate head.

### 7. Delta owner review and delta repair - Not started
Owner: @product-manager (declared spec author) via CoS; SE records only. Prerequisite: 6 (order).
Action: resolve the blocking `openspec validate --strict` errors. Five MODIFIED requirement blocks in
`specs/opencode-session-continuation/spec.md` omit baseline scenarios the current spec still has, so
archive would drop them: `Automatic broker availability for normal MCP use`,
`Shared startup preserves exclusive ownership and client independence`,
`Automatic startup preserves credential and readiness boundaries`,
`Credential provisioning and loading fail closed`, and
`Automatic startup preserves existing durable work`. Re-add every omitted scenario and confirm the
`Guarded enrollment and uncertain ownership fail closed` requirement matches the approved
no-new-enrollment boundary. Address the long-requirement and RFC 2119 warnings only if the owner
chooses. Preserve all obligations, scenario outcomes, identifiers and thresholds.
Finish: `openspec validate recover-unreachable-broker-ownership --strict` exits 0 with no dropped
baseline scenario, and the revised delta commit is recorded.

### 8. Separately authorized archive and baseline reconciliation - Not started
Owner: SE, only under a separate explicit authorization. Prerequisite: 6, 7.
Action: run `openspec archive recover-unreachable-broker-ownership --yes` once, commit the merged
baseline specs and the moved change folder with archived content unchanged, repair links only in live
referring documents outside the archive, and update the final status/index in this PR. Do not
hand-merge the delta or edit the archive after the move.
Finish: archive applied and baseline reconciled, with `openspec validate` clean.

### 9. One implementation PR - Not started
Owner: SE. Prerequisite: 5, 6, 7, 8.
Action: open one implementation PR from `implement/wt-12-cli-first` to `main` carrying the verified
implementation, the baseline reconciliation, the CLI archive and live link repairs. Keep it draft
until ready and open no second PR.
Finish: one PR open with the exact reviewed head and evidence; no merge.

### 10. PR-triggered checks - Not started
Owner: SE / CI. Prerequisite: 9.
Action: confirm the required PR checks on the exact pushed head and report their result. Do not merge
without separate authorization and do not mark unrun checks passed.
Finish: required checks green on the exact head, or the exact blocker recorded.

## Preserved prior proof and defect (reference, not executable)

The prior native/recovery work and its evidence remain preserved unchanged on branch
`implement/recover-unreachable-broker-ownership`: pre-import baseline
`afcc4ded97a8bc21fe0e7cf82e30112017ee6932`, handback checkpoint
`7199c2e94c68a77fab9b63d192d64170acb1d6ea`, and that branch's `tasks.md` section 16 abrupt-loss proof
with the unresolved successor refusal defect. That work is not copied to this branch and is not
counted toward this change. `design.md` still links
`tasks.md#16-one-representative-isolated-interruption-proof`; this branch's fresh `tasks.md` does not
carry that section, so the owner review reconciles that reference.

## Checks

- Pre-merge for this change: row 5 maintained unit/static evidence on the integrated head; row 6
  independent review; row 7 `openspec validate --strict` exits 0; row 9 one PR; row 10 PR checks
  green on the exact head.
- Pre-exposure: installed first use, Telegram delivery and real-client approval stay user/owner
  verification after deployment; unit evidence does not prove them.
- Post-deploy (owner): run flag-free start on a supported host, restart after a normal stop and
  complete a fresh approval; a physical reboot is checked only when a host is available and stays
  unverified otherwise.
- Deferred and unverified (not this change's proof): physical-reboot startup, the abrupt-loss
  successor refusal defect, the real OpenCode client, the installed npm package and Windows native
  behavior. These are never marked passed.

## Requirement traceability

- `opencode-session-continuation`:
  - `Explicit restart permits a fresh approval on the same configured state` -> rows 1, 5, 8.
  - `Guarded enrollment and uncertain ownership fail closed` -> rows 1, 2; refusal evidence only.
  - `Automatic broker availability for normal MCP use` -> rows 1, 2, 3.
  - `Shared startup preserves exclusive ownership and client independence` -> rows 1, 2.
  - `Automatic startup preserves credential and readiness boundaries` -> rows 1, 2, 3, 4.
  - `Provisioning and startup prevent token disclosure` -> rows 1, 2, 4.
  - `Credential provisioning and loading fail closed` -> rows 1, 2, 4.
  - `Credential limitations and foreground compatibility remain explicit` -> row 4.
  - `Legacy upgrade refusal has an explicit supported next step` -> row 2.
  - `Startup preserves local authority and truthful readiness` -> rows 1, 2.
  - `First-use and restart preserve the approval workflow` -> rows 1, 2, 3, 4.
  - `Automatic startup preserves existing durable work` -> row 1.
- `npm-distribution`: `Public package and explicit prerequisites` and
  `Complete first useful action from empty state` -> rows 1, 4.
- `proceed-agent-guidance`: `First-use acceptance order` and
  `Actionable failures without unsupported promises` -> row 4.
- Evidence for every group: row 5 unit/static on the candidate, row 6 independent review, and row 8
  validated archive.

## Actual and anticipated blockers

- **Actual (owner-delta; blocks row 7 completion and row 8).** `openspec validate --strict` exits 1:
  five MODIFIED requirement blocks in `specs/opencode-session-continuation/spec.md` omit baseline
  scenarios the current spec still has, so archive would drop them; three long-requirement/RFC 2119
  warnings remain. Owner: `@product-manager` (declared spec author) via CoS; row 7. Not edited by SE.
- **Anticipated (owner reference; does not block code).** `design.md` links
  `tasks.md#16-one-representative-isolated-interruption-proof`, which this branch's fresh `tasks.md`
  does not carry. The owner review reconciles it; the old evidence stays on the old branch checkpoint.
- **Anticipated (later rows).** Archive (row 8) needs separate explicit authorization; merge and npm
  publication are out of scope.
- No other blocker is known at preparation.
