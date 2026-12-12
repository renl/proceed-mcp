## ADDED Requirements

### Requirement: Normal MCP use recovers enrolled ownership after interruption

After verified enrollment in a qualified npm launch cohort, the next normal broker-dependent call through configured OpenCode MUST automatically start or adopt one authenticated broker on the same state after an abrupt broker exit or ordinary host restart. A matching healthy broker MUST be reused under existing rules. Authenticated matching reuse and fail-closed results MUST precede credential reports.

#### Scenario: The next configured tool call works after abrupt broker exit

- **GIVEN** verified participating startup has enrolled the state, the configured credential source is available, and private pairing, a committed terminal decision and a pending request exist
- **AND** the participating broker exited abruptly, leaving a valid participating record but no holder of exclusion
- **WHEN** the original authorized caller invokes `proceed_get_approval` through the still-connected configured OpenCode adapter with the same principal and retained capability
- **THEN** the normal startup path starts or adopts exactly one authenticated broker for the same state within the startup deadline
- **AND** the call returns the same precommitted terminal representation without a Telegram exchange for the read
- **AND** the paired user and chat, credentials, committed history, and pending work retain their existing identity and authority, subject to ordinary expiry, without re-pairing or reconnecting the adapter.

#### Scenario: The next configured tool call works after an ordinary Windows restart

- **GIVEN** an enrolled, configured broker is running before an ordinary restart of the same Windows host, with private pairing, a committed terminal decision and a pending request
- **AND** after restart the configured credential source is available and either the state is safely stopped or a valid participating record remains with no holder of exclusion
- **WHEN** the original authorized caller reopens configured OpenCode and invokes `proceed_get_approval` with the same principal and retained capability
- **THEN** normal startup starts or adopts exactly one authenticated broker on that state within the original startup deadline
- **AND** the call returns the same precommitted terminal representation without a Telegram exchange for the read
- **AND** the paired user and chat, credentials, committed history, and pending work retain their existing identity and authority, subject to ordinary expiry
- **AND** the call needs no repair command, manual file action, reset, re-pairing, credential change, or journal rewrite.

#### Scenario: Recovery preserves authority and truthful readiness

- **GIVEN** authenticated local startup completes after recovery
- **WHEN** clients use the recovered broker
- **THEN** existing credential selection, authentication, principal and capability checks, journal validation and replay, expiry, and polling cursor rules still apply
- **AND** reading the terminal decision does not create a request, decide it again, write a receipt, or resume a lost call
- **AND** startup does not resend a call that may already have reached the prior broker
- **AND** recovery grants no owner, registration, request, or human decision authority
- **AND** local readiness does not claim Telegram availability, human receipt, approval, or confirmed delivery.

### Requirement: Retained-record recovery is limited to normal MCP startup

Automatic startup MUST treat a retained record as safely unowned only under `Recovery requires verified lifetime exclusion and prior participation`. Recovery MUST NOT require a repair command, reset, file deletion, re-pairing, credential change, or journal rewrite. `pair`, `status`, `stop`, ordinary `serve`, and adapter close MUST NOT initiate retained-record replacement.

#### Scenario: Other entry points do not replace an eligible retained record

- **GIVEN** enrolled state with an eligible retained record
- **WHEN** `pair`, `status`, `stop`, ordinary `serve`, or adapter close runs
- **THEN** that operation does not initiate retained-record replacement.

### Requirement: Enrollment requires verified deployment isolation

In-place enrollment through ordinary npm MUST be limited to an authorized controlled cohort with an accountable deployment owner and closed launch inventory for the exact state and bot. The deployment MUST exclude nonparticipating starts within the cohort's verified launch boundary while the broker runs or is stopped and throughout rollout, reinstall and rollback. This rule does not cover arbitrary executables under the same OS user.

#### Scenario: A verified clean cutover adopts existing state in place

- **GIVEN** a qualified cohort has verified authenticated shutdown completion and drain of the exact prior broker, retired all legacy launch routes, and can sustain that exclusion through rollback
- **WHEN** the operator installs the admitted package through ordinary npm and starts it through configured OpenCode
- **THEN** the guarded broker enrolls the same state before journal access or polling
- **AND** the existing configuration, keys, credential selection, pairing, journal and cursor are preserved under normal validation, replay and expiry
- **AND** the original authorized caller can retrieve the precommitted outcome with the same principal and capability, without re-pairing or manual stored-data edits.

#### Scenario: Unverified cutover does not enroll existing state

- **GIVEN** authenticated shutdown completion, full drain, or sustained legacy retirement is not verified, including when a child can still start or a legacy rollback route remains enabled
- **WHEN** the operator upgrades or attempts in-place enrollment
- **THEN** Proceed does not enroll the state, replace any retained ownership record or start a recovery poller
- **AND** it leaves uncertain ownership and durable state intact and does not bypass existing startup and refusal rules.

#### Scenario: Ordinary npm install or upgrade does not enroll state

- **GIVEN** a new installation with no product state, pairing or durable work, or an existing installation outside a qualified cutover
- **WHEN** the operator installs or upgrades through ordinary npm
- **THEN** package replacement does not enroll state or change existing private setup or authority.

#### Scenario: Ordinary first use still works without enrollment

- **GIVEN** an ordinary npm installation with no product state, pairing or durable work
- **WHEN** the operator follows supported setup and invokes the configured OpenCode approval workflow
- **THEN** the operator can complete the first authorized approval interaction without enrollment.

#### Scenario: Rollback cannot expose enrolled state to a nonparticipating version

- **GIVEN** a deployment has enrolled state, including after a confirmed clean stop
- **WHEN** startup, reinstall, or rollback would use a package other than the exact admitted artifact
- **THEN** the cohort's verified launch controls keep that package from starting against the enrolled state or polling for its bot, including while stopped or during ownership replacement and drain
- **AND** rollback uses only the same admitted artifact or leaves the enrolled state isolated, intact, and stopped.

### Requirement: Cutover verifies exact prior shutdown and legacy launch retirement

The deployment MUST quiesce legacy starts and verify retirement of all legacy launch routes, including configured launchers, old adapters, detached children and rollback targets. While legacy starts are quiesced, it MUST verify authenticated shutdown completion and full drain of the exact prior broker. Shutdown acceptance, operator assertion, ownership record absence, port refusal, package replacement and apparent process exit do not establish cutover.

#### Scenario: Indirect evidence cannot establish cutover

- **GIVEN** the deployment lacks verified authenticated shutdown completion and full drain of the exact prior broker
- **WHEN** it has only shutdown acceptance, an operator assertion, an absent ownership record, a refused port, package replacement, or apparent process exit
- **THEN** that evidence does not establish cutover.

### Requirement: Configured startup verifies state-bound enrollment

The first normal configured MCP startup after cutover MUST verify evidence bound to the exact state and enroll it before journal access or polling. It MUST NOT convert a retained legacy record to enroll. Enrollment MUST preserve configuration, keys, credential selection, pairing, journal and cursor under normal validation, replay and expiry. Incomplete or uncertain enrollment MUST NOT permit unguarded startup on that state. Recovery MUST remain unavailable until enrollment is verified.

#### Scenario: Startup cannot convert a retained legacy record

- **GIVEN** startup encounters a retained legacy ownership record on the state to be enrolled
- **WHEN** a normal configured MCP call attempts in-place enrollment
- **THEN** startup does not convert the record to enroll, fall back to unguarded startup, or enable recovery.

### Requirement: Enrollment persists and limits use to the admitted package

Qualification is limited to native Windows 11 x64, Node.js 24 x64, and nonredirected local NTFS on that host. Enrollment MUST persist through clean stop and package replacement. An absent ownership record alone MUST NOT admit enrolled startup. Only the exact qualified participating package and its admitted entry points may use enrolled state. There is no same-state legacy downgrade or handback.

#### Scenario: Record absence does not end the enrolled restrictions

- **GIVEN** enrolled state is cleanly stopped and its ownership record is absent
- **WHEN** a replacement package or entry point is not admitted for that state
- **THEN** the state remains enrolled and the startup is refused.

### Requirement: Enrolled startup refuses without a usable admitted package

If the required package is unavailable, incompatible, or cannot start under the verified boundary, enrolled startup MUST refuse before journal access or polling. It MUST NOT fall back to unguarded startup. Ordinary non-enrolled setup and startup retain existing behavior.

#### Scenario: An enrolled start has no usable admitted package

- **GIVEN** the required package is unavailable, incompatible, or cannot start under the verified boundary
- **WHEN** startup attempts to use enrolled state
- **THEN** it refuses before journal access or polling without unguarded fallback.

### Requirement: Recovery requires verified lifetime exclusion and prior participation

Before ownership replacement, journal access or polling, a participating broker MUST hold OS-enforced lifetime exclusion for the exact trusted state regardless of equivalent supported paths or ports. It MUST hold exclusion through startup, operation and complete drain, or until process termination prevents further work under that ownership. Recovery MUST verify that the exact retained record belongs to a prior broker that used the same exclusion and supported participating release.

#### Scenario: Missing or uncertain proof refuses without takeover

- **GIVEN** the record is legacy, from another release, malformed, changed, or of unknown provenance, or the exact state identity, participation, or exclusion cannot be verified
- **WHEN** a normal configured MCP call needs the broker, even with a refused port, missing PID, no other adapters, a timeout, an old record, or an operator assertion
- **THEN** Proceed fails closed with an actionable secret-free diagnostic and leaves uncertain ownership untouched
- **AND** the diagnostic points to the existing supported clean-stop path only if that same broker is authentically reachable and shutdown completion can be confirmed, and otherwise tells the operator to leave the record and state untouched
- **AND** Proceed neither performs fresh setup as a fallback nor recommends starting another poller for the same bot while the old poller is uncertain
- **AND** no ownership, pairing, credential, or journal mutation or new poller occurs on that recovery attempt.

#### Scenario: Interruption during replacement does not create an ownership gap

- **GIVEN** a successor holds exclusion for the exact verified state and record
- **WHEN** the successor exits abruptly before authenticated readiness, including during record replacement
- **THEN** the prior record or a complete successor record remains authoritative without exposing an absent-record gap to a competing start
- **AND** a later attempt verifies identity, participation and exclusion again or refuses on uncertainty
- **AND** the transition does not reset or rewrite committed journal history or report false readiness.

#### Scenario: Startup ends at its original deadline

- **GIVEN** an attempt has not initiated replacement and is waiting for a prerequisite
- **WHEN** the original startup deadline expires, the call is cancelled, or a required startup check fails
- **THEN** the attempt returns non-success within the original 150-second startup budget without resetting that budget at handoff
- **AND** late completion cannot authorize a transition, journal access, polling, or background relaunch.

#### Scenario: A transition does not prove readiness or rollback

- **GIVEN** a transition may already have committed but readiness, credentials, or journal integrity cannot be verified, or the attempt ends before it can confirm the result
- **WHEN** the attempt returns within the original finite startup budget
- **THEN** Proceed reports failure or uncertainty without claiming readiness, rollback, approval, or delivery
- **AND** cleanup affects only resources demonstrably owned by that attempt and not adopted by another client
- **AND** exclusion remains held while work under that ownership can continue.

### Requirement: Recovery replaces only the verified record without an ownership gap

The successor MUST atomically replace the exact verified record under continuous exclusion, with no interval in which another start sees it absent. It MUST pass applicable normal startup checks before admitting work or polling. A verified healthy matching broker may be adopted without a transition. No process may be forced to stop or any uncertain record removed.

#### Scenario: A verified healthy matching broker needs no replacement

- **GIVEN** a verified healthy matching broker is ready for the same state
- **WHEN** a normal configured MCP call needs the broker
- **THEN** startup can adopt it without replacing its record or forcing a process to stop.

## MODIFIED Requirements

### Requirement: Shared startup preserves exclusive ownership and client independence

Automatic startup MUST preserve at most one broker and one Telegram update poller per configured state,
including concurrent adapter starts and races with manual startup. Closing one adapter MUST NOT stop a
broker needed by another adapter or stop a manually started broker. The product MUST document the
automatic broker's lifetime and supported clean-stop path. It MUST NOT kill an unrelated process or
replace, delete or take over uncertain ownership to make startup succeed.

This exclusivity applies to broker and poller ownership, not adapter occupancy for a configured owner.
Multiple authenticated adapters for that owner MUST be able to share the matching ready broker with
independent registration lifetimes.

#### Scenario: Concurrent clients start against stopped state

- **GIVEN** safely unowned configured state and multiple authorized MCP adapters
- **WHEN** the adapters start concurrently, including a concurrent manual broker start
- **THEN** at most one broker acquires ownership and at most one Telegram update poller runs for that
  state
- **AND** successful adapters use the same matching ready broker
- **AND** adapters that cannot establish readiness within the startup deadline report failure without
  bypassing ownership or corrupting state.

#### Scenario: Concurrent starts contend for eligible retained ownership

- **GIVEN** qualified enrolled state has an eligible retained record
- **WHEN** normal MCP starts contend with one another or an ordinary broker start for the same state, including through equivalent supported paths or different ports
- **THEN** at most one successor replaces that record, at most one broker opens the journal, and at most one update poller runs
- **AND** other attempts adopt only the authenticated matching ready broker or fail within the startup deadline
- **AND** they do not replace the winner's record, drain the winner, or start another recovery attempt.

#### Scenario: One client closes while another remains

- **GIVEN** two active adapters share the broker and one has a pending approval interaction
- **WHEN** the other adapter closes
- **THEN** the remaining adapter's broker access and pending interaction are not interrupted by that
  closure
- **AND** the closed adapter's requests and decisions retain the existing lost-call and durable-state
  semantics.

#### Scenario: A client closes after reusing a manual broker

- **GIVEN** an adapter reused a manually started broker
- **WHEN** the adapter closes, including when no other adapters remain
- **THEN** the adapter does not stop the manual broker or remove its ownership record.

#### Scenario: Occupied port or uncertain ownership

- **GIVEN** an unrelated listener, a mismatched broker, or an ownership record whose safe reuse or eligibility for recovery cannot be established
- **WHEN** the adapter attempts automatic startup or reuse
- **THEN** it reports the applicable conflict or uncertain ownership with a safe next action
- **AND** it does not treat an open port as proof of a matching healthy instance
- **AND** it does not kill the listener, remove or replace the ownership record, recover stale
  ownership, or modify the protected journal to bypass the conflict.

#### Scenario: A live holder is not displaced

- **GIVEN** a matching broker holds exclusion while starting, serving, unresponsive, or draining
- **WHEN** a normal configured MCP call needs that broker
- **THEN** it uses that broker only after authenticated matching readiness within the original deadline, or returns bounded non-success if readiness cannot be verified
- **AND** no attempt takes over its record, stops it, opens the journal under a second owner, or starts another poller.

### Requirement: Windows state and credential admission verifies required protection

Windows initialization and all subsequent operations involving state, journals, broker ownership records, control/owner credentials, confidential-channel keys and operator keys MUST use ordinary OS file access. Proceed MUST NOT query, verify, require or repair ACLs, ownership, modes, inheritance, owner-only ancestry or local-fixed-NTFS protection as an admission prerequisite. Unavailable protection queries or access by additional OS principals MUST NOT cause refusal. No permission gate under a different name, bypass flag, native helper, service, compiler or new protection framework is required or authorized for ordinary storage admission or private setup.

File type, path identity, required storage separation, no-overwrite and exclusive creation, atomicity, flush and journal integrity MUST remain correctness requirements. They MUST NOT become secret-permission gates. Ordinary OS access denials and I/O errors MUST still fail with actionable secret-free diagnostics. Broker locking, exclusive ownership and liveness MUST remain unchanged outside qualified automatic same-host recovery. No automatic lock deletion or uncertain ownership takeover is permitted. Authentication, capability/principal checks, TLS, network scope and pairing authority MUST remain unchanged.

References to protected state, protected local credentials or safe storage elsewhere in this capability MUST mean this ordinary-access and correctness policy on Windows, not owner-only filesystem admission. POSIX state/key protections and the separate ordinary Telegram-token file policy MUST remain unchanged. Windows file security is the operator's responsibility. Proceed MUST NOT claim verified owner-only protection, encryption or resistance to local key theft or record tampering.

#### Scenario: Safe Windows storage is admitted

- **GIVEN** ordinary Windows OS file access is sufficient and storage satisfies the existing correctness and authority prerequisites
- **WHEN** supported initialization, startup or normal state/journal/ownership-record/control/owner/operator/channel-key operations use that storage
- **THEN** operations can proceed without custom ACL, owner, mode, inheritance, protection-query or local-fixed-NTFS admission or permission repair
- **AND** authenticated local access remains required
- **AND** local readiness alone does not claim Telegram availability, pairing, human receipt or confirmed delivery.

#### Scenario: Unsafe or unverifiable Windows storage is refused

- **GIVEN** Windows permissions allow additional principals or protection cannot be queried, while ordinary OS access, storage correctness and authority prerequisites remain usable
- **WHEN** setup, startup or trusted TUI access attempts to use that storage
- **THEN** those permission conditions alone do not cause refusal, permission repair or a protection query
- **AND** an actual OS access denial, file identity/type failure, integrity failure or other retained correctness or authority failure still refuses without bypass or false success
- **AND** diagnostics do not claim owner-only protection was verified.
