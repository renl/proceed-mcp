# opencode-session-continuation Specification

## Purpose
Deliver remote decisions through a portable waiting MCP tool call in an installable preview. Automatic post-timeout resumption is deferred and Events are unsupported. The existing capability path is retained, not an OpenCode restriction. Parent: [proposal](../../changes/archive/2026-11-05-add-telegram-approval-opencode-v2/proposal.md). Live first-host and assistant acknowledgement proof follow the proposal's [scoped evidence limits](../../changes/archive/2026-11-05-add-telegram-approval-opencode-v2/proposal.md#approved-preview-boundary-and-scoped-risk-acceptance). Supplied manual first-use results are not independent full-release verification or general compatibility proof.

## Requirements

### Requirement: Exact originating-session delivery
The product MUST bind each prepared request to independent private bearer request authority (a request key or capability) and its protected transport principal. Creation, retrieval, cancellation, and receipt acknowledgement MUST require the matching capability and principal without proprietary host metadata or a harness API/password.

#### Scenario: Enforce the approved bearer authority boundary
- **GIVEN** a prepared request bound to a capability and transport principal
- **WHEN** request access or agent identity is assessed
- **THEN** display labels, model-supplied session identifiers, or knowledge of a request identifier alone MUST NOT grant access.
- **AND** a valid capability shared with another context under the same principal MUST authorize that context for the bound request. It MUST NOT authorize access under a different principal.
- **AND** the product MUST NOT claim authenticated nontransferable agent-session identity.

**Approval traceability:** This requirement retains its original name but replaces the prior unresolved nontransferable-session criterion with the [explicitly approved request-key boundary](../../changes/archive/2026-11-05-add-telegram-approval-opencode-v2/proposal.md#shared-connection-security-decision--approved-request-key-ownership). Same-principal capability transfer is authorized behavior; response correlation and denial without valid authority remain separate acceptance obligations.

#### Scenario: Preserve original-call routing independently of key transfer
- **GIVEN** active waiting calls, including parallel invocations on a shared connection
- **WHEN** a waiting result is delivered or its original call becomes unreachable
- **THEN** each active waiting result MUST return only on its original MCP invocation with the matching JSON-RPC request ID, including parallel invocations on a shared connection.
- **AND** the trusted harness MUST route that result only to its invoking context and keep its capability private.
- **AND** capability transfer MUST NOT redirect an existing call's response.
- **AND** if the original call is unreachable, the product MUST retain the outcome for authorized retrieval and report delivery uncertainty, not substitute the foreground, most recent, or another available session.
- **AND** a retained capability permits explicit request access, not automatic session reattachment or agent activity. Events are unsupported in this preview.
- **AND** the product MUST NOT present either the principal or key as establishing an automatic event route.

#### Scenario: Decisions arrive out of order
- **GIVEN** two running sessions with separate pending requests multiplexed over one standard MCP connection, even with equal display labels or caller-chosen request identifiers
- **WHEN** the human resolves them in reverse order
- **THEN** each result retains its original JSON-RPC request ID, the trusted harness routes it only to its invoking context, and neither outcome is mixed with the other request.

#### Scenario: Origin cannot be identified safely
- **GIVEN** an accepted decision whose original waiting call is unreachable and no verified exact-session event route is available
- **WHEN** delivery is attempted
- **THEN** no replacement session is selected, delivery is reported as unconfirmed or unavailable, and the unchanged outcome remains available only through capability-and-principal-authorized retrieval without claiming agent resumption.

#### Scenario: Another session attempts access
- **GIVEN** a request bound to one capability and principal and another session that knows its request identifier but lacks its valid request capability, including when both share a transport principal
- **WHEN** the other session attempts creation against the prepared authority, retrieval, cancellation, or receipt acknowledgement
- **THEN** access is denied without disclosing request details or changing the request, even if their display labels or host-local session identifiers match.

#### Scenario: Capability does not cross transport principals
- **GIVEN** a request capability bound to one transport principal
- **WHEN** a different transport principal presents it to retrieve, cancel, or acknowledge that request
- **THEN** access is denied without request disclosure or mutation.

#### Scenario: Capability shared within its transport principal
- **GIVEN** another context holds a valid request capability shared under its bound transport principal
- **WHEN** that context explicitly retrieves the request or cancels it while pending
- **THEN** access is authorized for that request under the same single-resolution rules, any active waiting result still returns only on its original call, and no automatic agent resumption or authenticated agent-session identity is claimed.

#### Scenario: Request capability is lost
- **GIVEN** the original waiting call is lost and its request capability is no longer available to the caller
- **WHEN** the caller attempts retrieval using only the request identity, label, or model-supplied session identifier
- **THEN** access is denied without request disclosure or mutation; no capability-recovery or alternate-session fallback is granted.

### Requirement: Portable waiting-call outcome delivery

The standard MCP request tool call MUST remain waiting for the human outcome while the call and transport remain active and the request is actionable. A product-internal exchange, attempt, poll or command duration ceiling MUST NOT end that waiting call while the caller's call and transport remain active and the request is actionable.

#### Scenario: Return actual outcomes within documented waiting limits
- **GIVEN** a standard MCP request tool call
- **WHEN** it waits for or returns an outcome
- **THEN** an accepted Approve, Reject, or Respond MUST return as that call's actual result, including the request identity, outcome type, and unchanged response text where applicable. An immediate creation receipt alone MUST NOT satisfy this behavior.
- **AND** waiting-call operation MUST NOT require MCP Events, proprietary session metadata, a harness API/password, or an OpenCode API support allowlist.
- **AND** the caller's client execution and transport timeouts, together with the request's disclosed expiry, are the bounds on how long the call can wait. The product MUST document these caller-side limits and the request's disclosed expiry without promising indefinite waiting.
- **AND** expiry and explicit cancellation MUST return their non-approval closure when the call remains active. Failures MUST NOT be represented as human decisions.

#### Scenario: Waiting call outlives internal durations
- **GIVEN** a standard MCP request tool call for an actionable request whose caller's call and transport remain active, where the protected read plus handshake cost inside one waiting exchange exceeds what the old internal waiting-exchange duration left available for that work and does not exceed the ordinary exchange budget, so the request is created and the wait begins
- **WHEN** the time the product spends inside that waiting exchange exceeds that old internal waiting duration
- **THEN** the exchange and the call MUST keep waiting for the human outcome or return that outcome, and that internal waiting duration MUST NOT end the call, close the request, or be reported as an expiry, cancellation or failure.
- **AND** the caller's client execution and transport timeouts and the request's disclosed expiry MUST remain the only bounds on how long the call waits.
- **AND** a client or transport timeout MUST NOT expire or cancel the durable request, and a pending or timed-out request MUST NOT grant approval.
- **AND** a stopped or unresponsive broker MUST be surfaced when the caller's own limit is reached, without an internal capability timer closing the wait as though the request had closed, and without claiming a human decision, successful delivery, automatic resumption or late delivery.
- **AND** the request-create exchange and the registration exchanges made inside the same invocation MUST keep their existing ordinary exchange budget. This scenario's obligation is the waiting exchange's own internal duration only. Where protected read plus handshake cost also exceeds that ordinary budget, the create or registration exchange can end the call before the wait begins, and that host MUST be reported as bounded by the ordinary exchange budget rather than as receiving a working end-to-end approval from this change.

#### Scenario: Prepare private authority before the waiting interaction
- **GIVEN** a caller using the supported baseline interaction
- **WHEN** it prepares authority and makes the question's create-and-wait call
- **THEN** the supported interaction MUST prepare request-specific private authority through an ordinary MCP tool call before the question's create-and-wait call.
- **AND** preparation MUST NOT send a Telegram question, create an actionable approval, or count as delivery of a human outcome.
- **AND** the caller MUST receive the prepared request identity and authority before waiting so it can retain them if that call is lost.
- **AND** creation, retrieval, explicit cancellation, and receipt acknowledgement MUST require both the matching request capability and its bound transport principal. A model-supplied label or request ID MUST NOT substitute for either.
- **AND** baseline use MUST support shared connections without a proprietary wrapper or dedicated per-agent connection. Exact tool contracts belong to design decision 3 in the archived baseline design, `openspec/changes/archive/2026-11-05-add-telegram-approval-opencode-v2/design.md`.

#### Scenario: Prepare then ask and wait
- **GIVEN** a configured caller on a standard shared MCP connection
- **WHEN** it calls `prepare_approval` and then uses its returned authority to call `request_approval`
- **THEN** preparation returns private authority without an actionable Telegram request, and the question call creates the request and remains waiting for its actual outcome rather than returning a creation receipt.

#### Scenario: Decision before tool completion
- **GIVEN** a configured MCP caller that prepared request authority, with no MCP Events capability, no proprietary session metadata, and no harness API/password, whose request call and transport remain active
- **WHEN** the paired human resolves the request with Approve, Reject, or Respond
- **THEN** the same waiting call returns the matching actual human outcome, with unchanged response text for Respond, without another request or a manual terminal message.

#### Scenario: Request closes while the call is waiting
- **GIVEN** an unresolved request whose call remains active
- **WHEN** its deadline is reached or its owner explicitly cancels it
- **THEN** the waiting call returns the matching non-approval closure and no approval is recorded.

#### Scenario: Waiting result is lost but request authority is retained
- **GIVEN** a created request whose caller retained its prepared identity and capability under the same transport principal
- **WHEN** the waiting call is lost and the paired human later resolves the still-actionable request
- **THEN** explicit authorized retrieval returns the matching unchanged outcome without creating another request or claiming automatic agent resumption; an ID or label without the capability cannot recover access.

### Requirement: Outcomes preserve human intent
The receiving session MUST be given the request identity and its accepted approval, rejection, or response text without changing the outcome type. Respond MUST continue the session with instructions, not approval. Rejection MUST NOT be represented as authorization to perform the rejected action.

#### Scenario: Receive each decision type
- **GIVEN** an accepted Approve, Reject, or Respond outcome
- **WHEN** the originating session receives it
- **THEN** it receives the matching request and outcome type, including unchanged response text for Respond.

### Requirement: Continuation after tool timeout
The preview MUST identify automatic post-timeout continuation and MCP Events as unsupported. They are deferred features, not incomplete preview acceptance outcomes.

#### Scenario: Preserve request access without automatic resumption
- **GIVEN** the preview's waiting-call operation with Events unsupported
- **WHEN** a tool timeout occurs or retained request access is described
- **THEN** tool timeout alone MUST NOT expire or cancel the request.
- **AND** retained decisions MUST remain available through explicit capability-and-principal-authorized retrieval.
- **AND** retrieval, acknowledgement, ordinary notifications and stored history MUST NOT be described as waking an agent or automatically resuming a session.
- **AND** lack of Events MUST NOT gate waiting-call operation.

#### Scenario: Decision after tool timeout
- **GIVEN** the original tool call timed out and the request is still pending and unexpired
- **WHEN** the human resolves the request in Telegram
- **THEN** the unchanged outcome is retained for authorized retrieval, automatic resumption is reported as unavailable, and no event-driven agent turn or late delivery is claimed.

#### Scenario: Harness lacks the enhanced capability
- **GIVEN** a harness supports the standard waiting MCP tool call but not the required event-triggered resumption capability
- **WHEN** its call times out before a decision
- **THEN** the product retains the request and later accepted decision under the durable-state rules, reports automatic resumption as unavailable, and does not claim late delivery; absence of this capability does not disable waiting-call operation.

### Requirement: Safe pending delivery and replay
The product MUST retain durable accepted outcomes and distinguish recorded, returned and acknowledged delivery.

#### Scenario: Report uncertain delivery and preserve replay safety
- **GIVEN** an accepted outcome
- **WHEN** delivery is unavailable or unconfirmed, or authorized retrieval or acknowledgement occurs
- **THEN** temporary unavailability or a lost waiting call MUST NOT be reported as successful continuation.
- **AND** explicit authorized retrieval and acknowledgement MUST preserve the same request, decision identity and human outcome without creating another decision or decision effect.
- **AND** the product MUST expose truthful status and an applicable next action when delivery is unconfirmed.

#### Scenario: Keep deferred commands separate from supported recovery
- **GIVEN** the preview's supported delivery and recovery behavior
- **WHEN** diagnostics, delivery retry or recovery capabilities are assessed
- **THEN** completed `doctor` diagnostics and delivery `retry` are deferred.
- **AND** exposed incomplete commands MUST report their actual unavailable or incomplete state without claiming checks, scheduling or delivery.
- **AND** this deferral MUST NOT weaken active-wait reconnect, authority checks, transport recovery, durability or duplicate-effect protection.

#### Scenario: Host cannot accept continuation yet
- **GIVEN** an accepted outcome and a running originating session that cannot currently accept it
- **WHEN** the product attempts delivery
- **THEN** the outcome stays recorded with pending or failed delivery, and no successful continuation is claimed.

#### Scenario: Retrieve without duplicate effects
- **GIVEN** a retained accepted outcome after a lost call or product restart
- **WHEN** a capability-and-principal-authorized caller retrieves or acknowledges it repeatedly
- **THEN** the same decision and unchanged outcome remain available without a new decision, automatic agent turn or additional decision effect.

#### Scenario: Waiting result precedes repeated retrieval
- **GIVEN** the waiting call has already returned the accepted outcome
- **WHEN** the outcome is retrieved or acknowledged again
- **THEN** the recorded decision remains unchanged and there is no second decision effect or automatic continuation.

#### Scenario: Deferred diagnostics or delivery retry is requested
- **GIVEN** the preview does not implement completed doctor diagnostics or delivery retry
- **WHEN** an operator consults the README or invokes an exposed incomplete command
- **THEN** the limitation is explicit and no completed diagnostic, scheduled delivery or successful continuation is claimed.

### Requirement: Honest compatibility and enforcement boundary

The product MUST document the portable waiting-call baseline separately from trusted harness interaction and unsupported automatic continuation, including the protocol/runtime target, configuration, timeout constraints and actual verification scope. Resolving Proceed requests MUST NOT be described as bridging or bypassing native harness permissions.

#### Scenario: Disclose compatibility and enforcement limits

- **GIVEN** the preview's setup instructions and compatibility claims
- **WHEN** supported hosts, authorization or enforcement are described
- **THEN** OpenCode V2 MUST be identified as the first manual validation target, not a mandatory core dependency. Supplied successful live first-use results MUST be distinguished from independent reproduction, complete integration verification and broader compatibility claims.
- **AND** trusted harness interaction support MUST be claimed only for actually qualified versions and configurations, including concurrent-session routing and genuine human-response authority. OpenCode v2.2.5 requires that qualification before a support claim. Additional harness implementations and validation remain deferred. Portability MUST NOT be presented as tested multi-harness compatibility.
- **AND** setup MUST document required MCP and Telegram authorization without embedding credentials or requiring an OpenCode API/password for the baseline.
- **AND** the product MUST NOT claim that MCP alone prevents execution or that it recovers an exited harness process.
- **AND** missing authorization MUST fail closed. No unauthenticated replacement API or cross-session fallback is authorized.

#### Scenario: Explain authority without claiming authenticated agent identity

- **GIVEN** documentation of request ownership and delivery
- **WHEN** transport, invocation and agent-context boundaries are explained
- **THEN** documentation MUST distinguish a protected transport principal, original-call response correlation, and the logical agent context routed by the trusted harness.
- **AND** it MUST explain the two-tool preparation/wait interaction and private capability retention, including that sharing a valid capability with another context under the same principal grants request authority in the approved bearer model but does not wake an agent.
- **AND** it MUST NOT present that model as authenticated nontransferable session identity or treat equal labels as authentication.
- **AND** capabilities MUST NOT be sent to Telegram, logs, assistant acknowledgements, or published evidence.
- **AND** these disclosures describe the approved boundary under `Exact originating-session delivery`, not proof of implementation or enhanced event routing.

#### Scenario: Exited process or unsupported host

- **GIVEN** the originating harness process has exited or lacks the capability needed for the requested delivery path
- **WHEN** continuation is requested
- **THEN** the product does not claim successful recovery or redirect the decision to a new session, and reports the unsupported or unavailable condition.

#### Scenario: Required authorization is missing

- **GIVEN** required MCP or Telegram authorization or the matching request capability and transport-principal binding is missing or invalid
- **WHEN** connection or continuation is attempted
- **THEN** the operator receives an actionable authorization failure, no unauthorized fallback is used, and no successful delivery is claimed.

### Requirement: Automatic broker availability for normal MCP use

On supported Windows and Linux, the exact flag-free command `proceed-mcp start` MUST run the configured secure broker in the foreground. Normal MCP clients and `proceed-mcp pair` MUST authenticate and reuse the matching ready broker within the original 150-second startup deadline or return actionable failure. They MUST NOT launch a broker, select a Telegram token source or read a Telegram token file. Startup failure MUST NOT count as a human decision or confirmed delivery.

#### Scenario: Start from a safely stopped configured broker

- **GIVEN** protected initialized state, a configured transport principal, completed private pairing, an available supported credential source and no ownership record or conflicting listener
- **WHEN** the operator runs `proceed-mcp start` on supported Windows or Linux and a configured adapter invokes the existing approval interaction
- **THEN** `proceed-mcp start` runs the secure broker in the foreground on that configuration without creating substitute state, changing authority or selecting a fallback credential
- **AND** broker-dependent calls proceed only after authenticated matching readiness within the original startup deadline
- **AND** the paired human can resolve the request through the existing waiting-call interaction.

#### Scenario: Clients require operator start when safely stopped

- **GIVEN** the configured broker is safely stopped and discovery finds no matching ready broker, ownership conflict or evidence requiring enrolled admission
- **WHEN** a normal MCP call needs the broker or the operator runs `proceed-mcp pair`
- **THEN** the operation fails with guidance to run `proceed-mcp start`, without starting a broker, issuing a pairing code, sending a Telegram question or returning a human decision
- **AND** MCP initialization and tool listing remain available.

#### Scenario: Reuse an existing healthy broker

- **GIVEN** a matching healthy secure broker already serves the configured state
- **WHEN** a configured MCP adapter or `proceed-mcp pair` needs the broker
- **THEN** it uses the verified matching broker without launching another broker or Telegram poller
- **AND** existing requests, waiting clients and paired-human authority remain unchanged.

#### Scenario: Readiness never arrives

- **GIVEN** a broker-dependent operation cannot verify matching authenticated readiness
- **WHEN** the documented finite startup deadline is reached
- **THEN** the operation ends with an actionable failure and no success, human approval or confirmed delivery
- **AND** the original budget is not reset, is not used as the human decision deadline, and an ended wait cannot admit late work for that call
- **AND** it neither launches a broker nor stops or changes an existing instance
- **AND** any cleanup is limited to resources proven to belong to that attempt and not adopted by another client.

#### Scenario: First broker-dependent MCP call reports a missing or malformed cold-start token file

- **GIVEN** the configured broker is safely stopped, with no conflict or evidence requiring enrolled admission
- **AND** the caller meets the other client prerequisites
- **AND** the file that foreground start would select is missing, empty or malformed
- **WHEN** the operator invokes `proceed_prepare_approval` as the first broker-dependent MCP call
- **THEN** it returns `BROKER_UNAVAILABLE` with guidance to run `proceed-mcp start`, without diagnosing the token file or launching a broker
- **AND** MCP initialization and tool listing remain available
- **AND** the call does not prompt for a secret, disclose token values, local paths or raw output, send a Telegram question, create a request or return a human decision.

#### Scenario: Pair reports a missing or malformed cold-start token file

- **GIVEN** the configured broker is safely stopped, with no conflict or evidence requiring enrolled admission, including before initial pairing
- **AND** the operator meets the other pairing-client prerequisites
- **AND** the file that foreground start would select is missing, empty or malformed
- **WHEN** the operator invokes `proceed-mcp pair`
- **THEN** it fails with `BROKER_UNAVAILABLE` and guidance to run `proceed-mcp start`, without diagnosing the token file, launching a broker or issuing a pairing code
- **AND** the command does not prompt for a secret, disclose token values, local paths or raw output, send a Telegram question, create an approval request or return a human decision.

#### Scenario: Foreground start reports a missing or malformed selected token file

- **GIVEN** ordinary source selection for `proceed-mcp start` selects a missing, empty or malformed token file and no higher-priority refusal applies
- **WHEN** the operator runs `proceed-mcp start`
- **THEN** startup fails and directs the operator to use the private prompt in `proceed-mcp telegram provision` in a trusted, unrecorded terminal, with `--token-stdin` only for trusted nonterminal input
- **AND** for a missing file it directs provisioning at the selected destination, with `--telegram-token-file` if the selection was explicit
- **AND** it explains that provisioning only creates new files. For an existing empty or malformed file it directs the operator to leave it untouched, provision a new safe path with `--telegram-token-file`, and explicitly select that path for the next start
- **AND** it suggests privately supplying `PROCEED_TELEGRAM_BOT_TOKEN` through the trusted broker launch environment for the next start only if no explicit file was selected
- **AND** it does not reveal token values, local paths or raw output
- **AND** it does not prompt for a secret, switch sources, expose private data, issue a pairing code, send a Telegram question, create a request or return a human decision.

#### Scenario: Authenticated matching reuse takes precedence over a credential report

- **GIVEN** a potential credential issue for a fresh foreground start
- **WHEN** a normal client verifies matching authenticated readiness before the original deadline
- **THEN** it reuses that broker without checking the token source or returning a credential-repair diagnostic.

#### Scenario: A fail-closed result takes precedence over a credential report

- **GIVEN** a potential credential issue for a fresh foreground start
- **WHEN** a client must refuse because of identity, configuration or conflict, or cancellation wins before a result
- **THEN** the client returns that result without masking it with a credential diagnostic
- **AND** foreground start reports an applicable state, configuration or ownership refusal ahead of credential-repair guidance.

#### Scenario: No valid credential report arrives in time

- **GIVEN** attach-only discovery is waiting for matching authenticated readiness, with no more specific failure
- **WHEN** matching readiness does not arrive before the original deadline
- **THEN** the operation returns `BROKER_STARTUP_TIMEOUT` with the existing readiness-timeout guidance
- **AND** no credential report, including a late or unrelated diagnostic, interrupts discovery, resets the deadline or admits work after the wait ends.

### Requirement: Shared startup preserves exclusive ownership and client independence

Startup MUST allow at most one broker and one Telegram update poller per configured state, even during concurrent starts. Closing an adapter MUST NOT stop the broker. Proceed MUST document foreground lifetime and clean stop. It MUST NOT kill unrelated processes or replace, delete or take over uncertain ownership.

Multiple authenticated adapters for the same configured owner MUST be able to share the matching ready broker with independent registration lifetimes.

#### Scenario: Normal stop releases only the broker's own ownership

- **GIVEN** the configured foreground broker holds ownership
- **WHEN** the operator requests stop through the foreground interface or the supported authenticated stop command
- **THEN** the broker withdraws readiness, fences new work and drains admitted work before releasing only its own ownership
- **AND** neither adapter closure nor acceptance of a shutdown request proves completion.

#### Scenario: Incomplete stop does not permit takeover

- **GIVEN** the broker received a supported stop request
- **WHEN** drain or release cannot be confirmed
- **THEN** Proceed reports an incomplete stop and does not remove or replace uncertain ownership.

#### Scenario: Concurrent clients start against stopped state

- **GIVEN** safely stopped configured state and multiple authorized MCP adapters
- **WHEN** adapters attempt to connect concurrently, including while explicit starts contend for the same state through equivalent supported paths or different ports
- **THEN** at most one broker acquires ownership and opens the journal, and at most one Telegram update poller runs
- **AND** successful clients authenticate the same matching ready broker, and clients that cannot establish readiness within the startup deadline fail without launching a broker, bypassing ownership, displacing the broker or corrupting state.

#### Scenario: One client closes while another remains

- **GIVEN** two active adapters share the broker and one has a pending approval interaction
- **WHEN** the other adapter closes
- **THEN** the remaining adapter's broker access and pending interaction are not interrupted
- **AND** the closed adapter's requests and decisions keep their existing lost-call and durable-state semantics.

#### Scenario: A client closes after reusing a manual broker

- **GIVEN** an adapter reused a manually started broker
- **WHEN** the adapter closes, including when no other adapters remain
- **THEN** the adapter does not stop the broker or remove its ownership record.

#### Scenario: Occupied port or uncertain ownership

- **GIVEN** an unrelated listener, mismatched broker or ownership record whose safe reuse cannot be established
- **WHEN** the operator starts the broker or an adapter attempts reuse
- **THEN** Proceed reports the conflict or uncertain ownership with a safe next action
- **AND** it does not equate an open port with authenticated readiness, kill the listener, remove or replace the ownership record, recover stale ownership or modify the journal to bypass the conflict.

#### Scenario: A live holder is not displaced

- **GIVEN** a broker holds exclusion while starting, serving, unresponsive or draining
- **WHEN** a client needs that broker
- **THEN** it uses the broker only after authenticated matching readiness within the original deadline, or returns bounded non-success
- **AND** no attempt takes over its record, stops it, opens the journal under a second owner or starts another poller.

### Requirement: Automatic startup preserves credential and readiness boundaries

Foreground startup MUST support a privately supplied environment token or a separate ordinary plaintext file on Windows and POSIX. It MUST validate only the selected source, without fallback. The operator MUST provision the file explicitly through installed Proceed. Only broker startup may load the persisted token. Reusing a matching healthy secure broker MUST NOT require a token source or credential-file read.

#### Scenario: Explicitly provision the automatic-startup token

- **GIVEN** a clean installation and an operator choosing file mode for foreground startup
- **WHEN** the operator explicitly invokes installed Proceed and supplies the token through the private prompt or the explicitly selected nonterminal stdin route
- **THEN** it is saved only in a separate plaintext file outside repositories, product state, package installation or prefix directories and harness configuration
- **AND** provisioning does not echo it or expose it through arguments, outputs or logs
- **AND** only foreground broker startup, not the MCP adapter, loads the file contents
- **AND** there is no token-specific owner-only protection requirement, and instructions disclose that any OS principal able to read the file can obtain the token, without promising account-only access, encryption or an OS credential store.

#### Scenario: Private interactive input belongs to Proceed

- **GIVEN** initialized protected state, an absent admissible credential destination and a trusted, unrecorded interactive terminal
- **WHEN** the operator explicitly invokes installed Proceed's interactive provisioning path
- **THEN** Proceed establishes private input before consuming secret characters and accepts submission without displaying the token, masking characters or token length
- **AND** it restores the original terminal mode and releases its input listeners on success or any failure
- **AND** setup reports only the credential path and storage and trust guidance, not Telegram validity, pairing or approval
- **AND** installation, MCP connection, pairing and foreground startup never automatically prompt for a token.

#### Scenario: Preserve explicit nonterminal input

- **GIVEN** an operator explicitly chooses the existing nonterminal stdin provisioning route
- **WHEN** provisioning runs
- **THEN** its terminal refusal, bounded validated input and EOF requirement remain effective
- **AND** Proceed does not silently switch between interactive and stdin modes.

#### Scenario: Cold startup uses a private environment token without a token file

- **GIVEN** otherwise complete supported setup, safely stopped state and no token file or explicit file selection
- **WHEN** the operator privately supplies a valid token to the trusted broker launch environment and runs `proceed-mcp start`
- **THEN** the broker uses that token without requiring file provisioning
- **AND** the product does not persist the token.

#### Scenario: Select one cold-start source deterministically

- **GIVEN** more than one token source is available for cold startup
- **WHEN** startup selects its source
- **THEN** an explicit token file wins over the environment and default file
- **AND** otherwise a nonempty value in the configured Telegram token environment variable (`PROCEED_TELEGRAM_BOT_TOKEN` by default) wins over the default file, and an absent or exactly empty value leaves the default-file route available
- **AND** an unavailable, invalid or storage-separation-violating selected source fails without trying a lower-priority source.

#### Scenario: Fresh harness launch uses the configured credential

- **GIVEN** completed setup and an unchanged usable plaintext credential on Windows or POSIX, with the broker safely stopped
- **WHEN** the operator runs `proceed-mcp start` using the default credential or the same configured explicit path, and connects a fresh supported harness without a token in its environment or configuration
- **THEN** the broker uses that credential without token re-entry or harness-specific secret handling
- **AND** the adapter, TUI, readiness probes and metadata helpers do not load persisted token contents
- **AND** another supported harness can reuse the broker with the same configured state and credential selection without provisioning the token again.

#### Scenario: Healthy reuse needs no credential access

- **GIVEN** a matching healthy secure broker already serves the configured state
- **WHEN** another configured adapter starts without a token source
- **THEN** it reuses the broker without a credential-file read, another broker or another Telegram poller
- **AND** it preserves authenticated confidential admission, existing work and human authority.

### Requirement: Provisioning and startup prevent token disclosure

Provisioning and startup MUST NOT disclose or persist the token outside its selected supported route. Proceed MUST NOT read `.env` files for this path, automatically capture an environment token for provisioning, or expose an agent-facing provisioning tool. These duties govern Proceed, not unrelated parent processes.

#### Scenario: Startup does not disclose private authority

- **GIVEN** either supported credential source and subsequent foreground startup and client connection
- **WHEN** MCP client configuration, tool results, environment outputs and startup diagnostics are inspected
- **THEN** none discloses Telegram, local control or owner credential values
- **AND** Proceed does not echo the token or expose it in CLI arguments, JSON environment entries, logs, package contents or published evidence
- **AND** request capabilities remain confined to authorized tool results and do not enter diagnostics or environment outputs
- **AND** file-sourced Telegram token contents do not enter the adapter environment
- **AND** the token does not enter repositories, product state, the journal or request history, and persistent request capabilities remain stored only as verifiers.

#### Scenario: Helpers do not inherit unnecessary token authority

- **GIVEN** the trusted launch environment supplied the Telegram token for foreground startup
- **WHEN** Proceed launches a helper that does not need that token
- **THEN** that helper's environment excludes it without changing unrelated parent-process environments.

#### Scenario: Reject secret-bearing arguments without reproducing them

- **GIVEN** unsupported provisioning arguments, positional token data or invalid private input
- **WHEN** Proceed rejects the invocation or input
- **THEN** diagnostics do not repeat supplied values, token fragments, raw terminal events or secret-bearing parser errors
- **AND** an environment token or `.env` file does not become a substitute provisioning input.

### Requirement: Credential provisioning and loading fail closed

Provisioning and loading MUST use ordinary OS file access without token-specific protection admission, checks or repair. Proceed MUST enforce storage separation, exclusive creation and valid selected-source loading. Failures MUST give actionable, secret-free guidance without bypassing OS denial, prompting at startup, taking secrets from agent arguments or switching sources. Failures MUST preserve preexisting or uncertain objects. Cleanup MUST affect only objects proven to belong to the attempt.

#### Scenario: Automatic-startup credential is missing or unsafe

- **GIVEN** the selected credential file is missing, empty, invalid, unreadable or violates required storage separation
- **WHEN** provisioning or foreground credential loading is attempted
- **THEN** the operation refuses or fails for that prerequisite with a supported operator next step and no token disclosure
- **AND** it neither bypasses ordinary OS access denial nor loads a separation-violating token, claims working Telegram approval or returns a human decision.

#### Scenario: No usable cold-start source is available

- **GIVEN** the environment token is absent or empty with no usable selected file, or a nonempty selected environment token is invalid
- **WHEN** the operator runs `proceed-mcp start`
- **THEN** startup fails with a supported next step to supply the token privately at launch or correct the selected-file prerequisite
- **AND** it does not prompt for a secret, obtain one from agent arguments, disclose token values, fall back after failure or return a human decision
- **AND** existing pairing, keys, durable work and uncertain ownership remain unchanged.

#### Scenario: Supported Windows credentials can be provisioned and loaded

- **GIVEN** the documented Windows runtime, an absent separated token destination and sufficient ordinary OS access
- **WHEN** the operator provisions a credential and a later cold broker start selects it
- **THEN** both operations can succeed without token-specific ACL, owner, inheritance, exact-mode or local-fixed-NTFS protection admission, permission queries or repairs
- **AND** refusing every Windows persisted-credential operation does not satisfy this requirement
- **AND** no token-specific chmod repair or specially protected parent is required, and ordinary OS permissions, I/O errors and native permission prompts still apply
- **AND** POSIX state, journal and local-key protection and both platforms' authentication and request-authority checks remain effective.

#### Scenario: Windows file protection is unsupported or unverifiable

- **GIVEN** ordinary access and storage separation are usable, but token protection queries are unavailable or storage is outside the former local-fixed-NTFS envelope
- **WHEN** provisioning or selected-file loading is attempted
- **THEN** those conditions do not block the operation
- **AND** actual selected-file failure does not fall back to the environment
- **AND** environment-mode startup without explicit file selection requires no token-file provisioning or loading.

#### Scenario: Windows parent inheritance is unsafe

- **GIVEN** an otherwise usable separated default or explicit token destination whose parent permits access by additional OS principals, including ordinary inherited Windows permissions or POSIX modes other than 0700/0600
- **WHEN** provisioning validates the destination or cold startup loads the selected file
- **THEN** those permissions and differing ownership do not cause refusal or permission repair
- **AND** no account-only inheritance or exact-mode prerequisite is imposed.

#### Scenario: Existing destination or create race prevents replacement

- **GIVEN** a credential destination exists or appears before exclusive creation
- **WHEN** the operator attempts provisioning
- **THEN** Proceed refuses without opening the contents for comparison, overwriting or adopting the file, rotating credentials or claiming successful provisioning
- **AND** an existing destination found during initial validation is refused before token input
- **AND** preexisting and uncertain artifacts are preserved.

#### Scenario: Private input is cancelled or unavailable

- **GIVEN** the operator invokes interactive provisioning
- **WHEN** private terminal input cannot be established, or input is cancelled, invalid, times out or reaches EOF before submission
- **THEN** no credential is written and no echoed-input fallback is used
- **AND** private-input unavailability refuses before consuming secret characters
- **AND** acquired terminal mode and input listeners are restored or released with secret-free guidance.

#### Scenario: Protection changes during credential access

- **GIVEN** initial ordinary path and I/O checks succeeded
- **WHEN** the operation observes destination replacement, loss of required separation or incomplete file access
- **THEN** it fails without releasing a loaded token to broker startup
- **AND** cleanup preserves objects whose ownership by the attempt cannot still be proven
- **AND** a permission change alone does not cause refusal when ordinary access and required separation remain usable.

#### Scenario: Separation and file correctness cannot be bypassed

- **GIVEN** a supported provisioning or loading operation
- **WHEN** Proceed checks the destination and file access
- **THEN** provisioning checks prerequisites, destination separation and absence, and usable private input before consuming token input
- **AND** separation covers the eventual destination even if its parent is missing, and path resolution or redirection cannot bypass separation
- **AND** file type, identity and write-completion checks prevent success for the wrong destination or an incomplete write
- **AND** loading checks separation and selected-file validity without permission-protection snapshots, native handle pinning or a new hostile-local-mutation protection framework
- **AND** the token-file policy does not weaken POSIX protection for approval state, journals, control and owner credentials, confidential-channel keys, operator keys or private request authority
- **AND** Windows state and local keys still follow `Windows state and credential admission verifies required protection`. Both platforms retain authentication and request-authority checks.

### Requirement: Credential limitations and foreground compatibility remain explicit

Document plaintext and local-access risks, the different platform storage policies, and the two credential routes. Persisted setup MUST remain usable for explicit foreground startup after login or reboot. Environment mode requires fresh private supply. Legacy HTTP serving and secure foreground environment mode remain supported. Rotation requires supported stop and replacement, without ownership takeover.

#### Scenario: Foreground environment mode remains available

- **GIVEN** an operator supplies the token only to the foreground broker's process environment without provisioning a persistent token file
- **WHEN** the operator starts the broker through the supported secure foreground path
- **THEN** that mode remains supported without token persistence
- **AND** a configured adapter can reuse the matching healthy broker without receiving or loading the token.

#### Scenario: Restart and rotation require fresh supply and broker replacement

- **GIVEN** an operator uses environment mode or changes the selected credential
- **WHEN** the operator follows restart or rotation guidance
- **THEN** guidance explains that the trusted broker launch environment may hold the token and must supply it privately for every fresh environment-mode launch
- **AND** it requires neither global nor user-wide token persistence and makes no one-time persistent login or reboot promise for environment mode
- **AND** a changed token requires supported broker stop and replacement, not just a change to an adapter environment or credential selection
- **AND** changing configuration does not start a second poller or authorize takeover.

#### Scenario: Persisted setup survives a later login or reboot

- **GIVEN** supported persisted setup, an unchanged usable plaintext credential and safely stopped state that satisfies platform storage policy
- **WHEN** the operator runs `proceed-mcp start` after login or reboot and connects a supported harness without a token in its environment or configuration
- **THEN** the broker uses the persisted credential without token re-entry, re-pairing or harness-specific secret handling
- **AND** the instructions explain one-time private provisioning, separation, consistent explicit-path selection and removal of higher-priority tokens from the actual broker launch environment to use the default file
- **AND** no automatic login or reboot service, harness integration or native permission bridge is required or installed.

#### Scenario: Disclose verification and storage limits honestly

- **GIVEN** documentation or evidence for the persisted route
- **WHEN** Windows or POSIX storage and setup are described
- **THEN** instructions disclose plaintext exposure to any OS principal with access, including administrators, other processes and backups, and state the trusted runtime and package assumptions
- **AND** they do not promise verified owner-only token protection, encryption, an OS credential store, historical confidentiality or resistance to local file mutation
- **AND** they distinguish unchanged POSIX state and key protection from operator-managed Windows state, journals, ownership records and keys, including risks of key theft and record tampering
- **AND** they do not describe pairing, channel authentication or request and decision authority as protection against stolen keys or tampered records
- **AND** source review and unit results do not prove terminal privacy, fresh-launch behavior, installed first use or Telegram delivery, and unrun checks remain unverified rather than inheriting preview.3 acceptance.

### Requirement: Private local authority requires authenticated confidential admission

Upgraded local clients MUST authenticate the configured broker over a confidential channel before
sending any private authority on each connection, including reconnects and requests after readiness.
A listening port, ownership record or claimed identity alone MUST NOT authorize disclosure. Failed
or unsupported secure admission MUST fail closed without plaintext or unauthenticated fallback.

#### Scenario: An impostor listener cannot collect private authority

- **GIVEN** an impostor occupies the configured port or replaces a listener after successful readiness
- **WHEN** an upgraded client attempts readiness or any subsequent local request
- **THEN** no private application authority is disclosed to an endpoint that cannot authenticate
- **AND** failed secure admission returns an actionable non-approval failure without plaintext fallback
- **AND** uncertain ownership and durable state are preserved, not replaced to bypass the failure.

### Requirement: Legacy upgrade refusal has an explicit supported next step

Upgraded clients MUST refuse a legacy-only broker before sending private authority. Give instructions to stop that broker through its supported foreground interface and explicitly start the configured secure broker. No silent mode switch, forced stop, required token persistence for secure foreground use, or stored-data migration is allowed. Old clients MUST NOT gain access to a secure broker.

#### Scenario: Upgrade while a legacy foreground broker is running

- **GIVEN** a legacy HTTP foreground broker serves existing configured state
- **WHEN** upgraded `mcp`, `pair`, `status` or `stop` attempts access
- **THEN** access is refused without sending private authority or treating the listener as a matching healthy secure instance
- **AND** guidance says to stop the broker through its own foreground interface and run `proceed-mcp start` with the configured private credential route
- **AND** the client does not stop the legacy broker, delete the ownership record, alter durable work or launch a replacement.

#### Scenario: Legacy foreground serving remains available

- **GIVEN** an operator chooses legacy foreground HTTP serving with its environment-only token
- **WHEN** a legacy client uses that broker
- **THEN** legacy foreground HTTP mode remains available without persistent token provisioning
- **AND** that availability is not described as secure reuse by upgraded clients.

### Requirement: Startup preserves local authority and truthful readiness

Startup MUST preserve POSIX owner-only state protection, Windows ordinary-access policy, authenticated local access, transport-principal separation and private request authority. Readiness MUST be distinct from Telegram availability, pairing completion, human receipt, human decision and confirmed delivery.

#### Scenario: Local listener works but Telegram cannot operate

- **GIVEN** a reachable local broker with missing or rejected Telegram credentials, unavailable Telegram transport or a competing Telegram consumer
- **WHEN** startup or approval operation status is reported
- **THEN** Proceed identifies the failed prerequisite and an applicable operator action without exposing credentials
- **AND** local connectivity alone does not establish working Telegram approval, human receipt, approval or confirmed delivery
- **AND** pending requests and recorded decisions keep their existing durable-state and expiry semantics.

#### Scenario: Required local authority or state protection is unavailable

- **GIVEN** missing or invalid local credentials, an unknown principal, ordinary OS access failure, storage correctness failure or POSIX state without required owner-only protection
- **WHEN** startup or request access is attempted
- **THEN** the operation fails closed with actionable guidance
- **AND** it uses no unauthenticated fallback, cross-principal access, OS denial bypass or weaker POSIX state protection
- **AND** Windows permissions allowing additional OS principals are not themselves an admission failure.

### Requirement: First-use and restart preserve the approval workflow

An empty installation MUST be unpaired with no requests or decisions. Document initialization, transport-principal setup and the two credential routes. The operator MUST explicitly start the configured broker before using `proceed-mcp pair` to complete authorized private pairing. Setup MUST NOT require stored-data editing or create decision authority. Existing usable state, keys and pairing MUST remain usable across normal restart.

#### Scenario: Complete setup and first useful action from empty state

- **GIVEN** a clean installation with no product configuration, pairing, requests or decisions and access to the documented prerequisites
- **WHEN** the operator initializes state, configures the transport principal and a supported credential source, runs `proceed-mcp start` and completes authorized private pairing on that broker with `proceed-mcp pair`
- **AND** a configured adapter connects, calls `prepare_approval`, and calls `request_approval` with the returned authority for the separately authorized request, and the paired human selects Approve while the call remains active
- **THEN** the original waiting call returns the matching explicit approval
- **AND** environment mode needs no token file, and instructions distinguish private supply at every start from one-time file provisioning
- **AND** no proprietary host API, direct stored-data editing, `doctor` or delivery retry is required
- **AND** Windows imposes no custom filesystem protection admission or repair, and POSIX state and key protections remain required
- **AND** setup and startup alone never create a request, enable a disabled integration, grant approval or alter native harness permissions.

#### Scenario: Setup or pairing is incomplete

- **GIVEN** missing initialized state, owner setup, a required credential source or authorized private pairing
- **WHEN** the operator connects the adapter or attempts an operation that needs that prerequisite
- **THEN** Proceed identifies the incomplete prerequisite and supported next step without claiming successful setup or approval
- **AND** it does not invent pairing, create substitute authority or return a fake decision.

#### Scenario: First persisted approval follows a fresh token-free launch

- **GIVEN** an empty Windows or POSIX installation with documented prerequisites and ordinary OS access to a separated token destination
- **WHEN** the operator initializes state and principal, privately provisions the file, runs `proceed-mcp start` and completes private pairing
- **AND** the operator stops the broker safely, runs `proceed-mcp start` again and connects a fresh supported harness with no token in its environment or configuration
- **AND** the caller prepares and submits a new request, and the paired human explicitly approves it while the call remains active
- **THEN** the originating waiting call returns the matching approval without token re-entry, custom token permissions or a harness secret
- **AND** provisioning or readiness alone is not reported as receipt or confirmed outcome delivery.

#### Scenario: Existing setup retains its authority boundary

- **GIVEN** usable existing state with keys, pairing, pending requests and decisions
- **WHEN** the operator upgrades to ordinary-access Windows storage, configures a separate credential destination or later uses the persisted route
- **THEN** the same state is usable without reinitialization, migration, key rotation or re-pairing, and durable work retains its existing expiry and single-resolution semantics
- **AND** credential setup does not enable an integration, enroll a human decision-maker, bypass native permissions or take over uncertain ownership.

### Requirement: Automatic startup preserves existing durable work

Explicit restart MUST preserve the same journal and pairing, ordinary journal validation and replay, expiry, polling cursor rules, durable identities, accepted decisions and delivery status. Restart MUST NOT resend calls that may have reached the earlier broker, replay an old outcome as a new approval, or grant authority. Existing principal and capability checks still govern explicit retrieval and acknowledgement.

#### Scenario: Automatic startup recovers existing durable work

- **GIVEN** safely stopped configured state containing pending requests and accepted decisions with retained request authority
- **WHEN** the operator runs `proceed-mcp start` and an authorized caller explicitly retrieves or acknowledges existing work
- **THEN** request identities, accepted outcomes, response text and delivery status remain available under the existing expiry and single-resolution rules
- **AND** restart and retrieval cause no replacement request, duplicate decision, automatic resumption or confirmed delivery
- **AND** retrieval creates no new receipt, and acknowledgement keeps its existing effect only.

### Requirement: Trusted harness human decision authority

Harness decisions MUST require an operator-configured trusted harness interaction that establishes a genuine local human response bound to the specific Proceed request. The local operator is an additional authorized decision-maker, not necessarily the paired Telegram person. Capability advertisement, ordinary response correlation and session routing metadata MUST NOT alone establish human authority.

#### Scenario: Establish trusted operator access

- **GIVEN** an operator has explicitly configured a trusted harness interaction over the approved protected local and principal boundary
- **WHEN** that interaction establishes its local human's request-bound choice
- **THEN** the choice is eligible for validation and acceptance for that request only
- **AND** the same-account trust limitation is disclosed without claiming isolation from hostile same-account processes.

#### Scenario: Agent or untrusted client claims human authority

- **GIVEN** agent text, ordinary API reply records, tool arguments, a caller-supplied human flag or a client advertising an interaction capability without configured trust
- **WHEN** it claims to Approve, Reject or Respond as a human
- **THEN** no human decision authority is granted and no decision is recorded through that claim
- **AND** no agent-facing approval-submission tool or standing grant is provided.

### Requirement: Harness interaction preserves merged delivery safeguards

The existing delivery requirements in `openspec/specs/opencode-session-continuation/spec.md` for platform-specific storage policy, authenticated confidential admission on every connection, private capability and principal boundaries, truthful readiness and shared-broker lifecycle MUST remain effective. Windows storage uses ordinary OS file access under `Windows state and credential admission verifies required protection`. POSIX storage protection remains unchanged. This is a repository-relative path.

#### Scenario: Preserve safeguards with the harness channel enabled

- **GIVEN** the trusted harness channel is configured
- **WHEN** setup, connection, request handling, status reporting or shared-broker lifecycle operations occur
- **THEN** all merged delivery baseline safeguards remain effective under the Windows ordinary-access exception without weakening POSIX protection, authenticated confidential admission, authority boundaries, readiness reporting or lifecycle guarantees.

### Requirement: One request on two human surfaces

A mirrored request MUST remain one durable Proceed request with the same action, distinguishing context, expiry deadline and explicit Approve, Reject and Respond choices on both surfaces. Private request capabilities and credentials MUST NOT appear in human forms, messages, logs or published evidence. Session labels MUST remain routing context, not authentication.

#### Scenario: Present the same actionable request

- **GIVEN** a durably recorded actionable request and an available configured trusted interaction
- **WHEN** it is presented in Telegram and the harness
- **THEN** both identify the same request and show its action, distinguishing context, deadline and three choices without private authority
- **AND** a form submission is validated as a domain choice rather than automatically treated as Approve because the form was accepted.

### Requirement: First accepted valid decision resolves once

Both surfaces MUST compete for the same durable resolution. Only the first valid authorized choice accepted while the request is pending and unexpired MUST take effect. Duplicate, stale, losing or mismatched answers MUST NOT overwrite a resolution, add decision effects or authorize another request.

#### Scenario: Conflicting choices race across surfaces

- **GIVEN** the same pending request appears on both surfaces
- **WHEN** conflicting authorized choices arrive concurrently before expiry
- **THEN** exactly one is accepted and durably retained, with the same outcome available through existing authorized delivery and retrieval
- **AND** the losing answer cannot change that outcome or become a decision for subsequent work.

#### Scenario: Late host response targets a closed request

- **GIVEN** the host interaction belongs to a request already resolved, expired or explicitly cancelled
- **WHEN** its response arrives, including after a different request starts in that session
- **THEN** no decision is accepted for either request from that late response.

### Requirement: Host interaction failure preserves durable Telegram access

Declining or cancelling a host form, interaction failure, network loss or loss of the waiting call MUST NOT imply approval or silently close the durable request. Unless separately explicitly cancelled, resolved or expired, the Telegram request MUST remain actionable under existing authorization and retention rules.

#### Scenario: Host form does not produce a valid decision

- **GIVEN** an unresolved unexpired mirrored request
- **WHEN** the human declines or cancels the form, the response is invalid, interaction transport fails or the waiting call is lost
- **THEN** no decision is inferred and the durable request remains pending for Telegram
- **AND** no successful outcome delivery or automatic session resumption is claimed.

### Requirement: One unresolved request per trusted harness session

Each trusted harness session MUST have at most one unresolved Proceed request. Replaying the same pending request MUST be idempotent. A different new request in that occupied session MUST receive an explicit busy result without creating a second actionable request or silently discarding either request. Distinct sessions MUST be able to proceed concurrently without a global queue.

#### Scenario: Replay or second request in an occupied session

- **GIVEN** a session has an unresolved request, including after form dismissal or loss of its waiting call
- **WHEN** the same request is replayed or a different new request is attempted
- **THEN** replay retains the existing identity and deadline without duplicate decision effects
- **AND** a different new request receives an explicit busy result without another actionable Telegram or harness request.

#### Scenario: Distinct sessions resolve in reverse order

- **GIVEN** distinct trusted harness sessions each have a pending request
- **WHEN** humans resolve the requests in reverse order using either surface
- **THEN** both can proceed concurrently and each accepted result remains bound to its request and original invoking context
- **AND** unavailable safe host-session routing disables that host path rather than selecting the foreground or most recent session.

### Requirement: Resolved surfaces report honest nonactionable status

After resolution or closure, the product MUST make best-effort updates to close or mark the other surface nonactionable. Failure to update a surface MUST NOT reopen a request or weaken rejection of stale answers. Status MUST distinguish recorded decisions, surface updates and confirmed originating-call delivery.

#### Scenario: Other surface cannot be updated

- **GIVEN** a request is resolved or closed and the other surface is unreachable or cannot dismiss its interface
- **WHEN** the product reports the outcome
- **THEN** the durable resolution remains unchanged, subsequent answers have no effect and any claimed surface closure or delivery reflects actual confirmation only.

### Requirement: First dual-channel action through supported setup

A clean installation MUST have no requests, decisions, pairing or configured harness decision authority. Supported setup MUST establish protected state, the transport principal, operator-authorized Telegram pairing and explicit trusted-harness configuration without manual stored-data editing. Setup MUST NOT create an approval or waive native permission rules.

#### Scenario: Resolve the first request from an empty installation

- **GIVEN** a clean installation and operator access to the documented prerequisites
- **WHEN** the operator follows supported setup, explicitly starts the broker before pairing, connects a configured adapter to the ready broker, prepares private request authority and uses that authority in the existing waiting-call interaction
- **THEN** the first Proceed request is actionable in Telegram and the qualified trusted harness
- **AND** an explicit valid harness Approve returns the matching approval on the active originating call without native permission bypass.

#### Scenario: Host interaction is unsupported or not trusted

- **GIVEN** a client lacks the declared interaction capability, configured trust or qualified request or session routing
- **WHEN** it requests approval through the portable baseline
- **THEN** no unsupported host interaction is attempted and Telegram waiting-call operation remains available
- **AND** the missing host path and supported next step are reported without granting substitute authority.

### Requirement: Broker-owned harness eligibility status

Harness-channel status MUST reflect the broker-owned established request context and current eligibility, never the observing adapter's configuration. Authorized observers MUST receive identical status for an unchanged request context and eligibility, including after broker restart. Actual enrollment, revocation, enablement or closure MAY change status.

#### Scenario: Absent-route reasons remain consistent across adapters and restart

- **GIVEN** one pending request prepared without a configured host and another prepared with a configured host but without safe session routing
- **AND** authorized observers use adapters with different host configurations
- **WHEN** those observers retrieve both requests before and after broker restart with request context and eligibility unchanged
- **THEN** every observation of the first request reports `unavailable/HOST_NOT_CONFIGURED` and every observation of the second reports `unavailable/SESSION_ROUTE_UNAVAILABLE`
- **AND** neither observer configuration nor restart retargets either handle, grants human authority or changes the reported reason.

### Requirement: Harness eligibility priority and authority limits

Terminal requests MUST report `closed` with reason `null` first. Pending requests MUST follow the new-preparation priority below, subject to the bounded legacy exception. Observation MUST NOT retarget an unrouted handle or grant human authority. Eligibility MUST NOT imply display, human receipt or outcome delivery.

#### Scenario: Evaluate pending status in priority order

- **GIVEN** a pending request with known preparation-time host configuration
- **WHEN** harness-channel status is evaluated
- **THEN** pending requests MUST report, in priority order, `unavailable/HOST_NOT_CONFIGURED` when preparation had no configured host, `unavailable/SESSION_ROUTE_UNAVAILABLE` when a configured host lacks safe request routing or routing is not enabled, `unavailable/OPERATOR_NOT_ENROLLED` when an enabled route lacks active matching operator enrollment, otherwise `eligible` with reason `null`.

### Requirement: Legacy harness eligibility preserves known route evidence

Legacy status MUST preserve retained valid routes without inferring eligibility from missing metadata. For a legacy pending request without a retained safe route and with unknown preparation-time host configuration, status MUST report `unavailable/SESSION_ROUTE_UNAVAILABLE`. This is a bounded exception to the normal new-preparation priority. Terminal status MUST still take precedence as `closed` with reason `null`.

#### Scenario: Evaluate retained legacy route without newer metadata

- **GIVEN** a legacy request with a retained valid route
- **WHEN** harness-channel status is evaluated
- **THEN** the request MUST be evaluated using normal route enablement and active matching operator enrollment
- **AND** missing newer metadata alone MUST neither grant eligibility nor invalidate that retained route.

#### Scenario: Interpret the legacy absent-route fallback

- **GIVEN** a legacy pending request without a retained safe route and with unknown preparation-time host configuration
- **WHEN** status reports `unavailable/SESSION_ROUTE_UNAVAILABLE`
- **THEN** the reason means no safe route was established, not that a host was known to be configured at preparation.

### Requirement: Legacy observation preserves requests without route repair

Observation, broker restart, current adapter configuration and operator enrollment MUST NOT repair an unrouted legacy request or target it to a new route. Handling legacy requests MUST NOT require migration writes, guessed backfills, deletion or retargeting. Existing authorized retrieval, Telegram access, expiry and recorded outcomes MUST remain unchanged.

#### Scenario: Legacy unknown preparation context remains stable and retrievable

- **GIVEN** a legacy pending request has no retained safe route and its preparation-time host configuration is unknown
- **AND** authorized observers use adapters with different current host configurations and operator enrollment
- **WHEN** those observers retrieve the request before and after broker restart with request context and eligibility unchanged
- **THEN** every observation reports `unavailable/SESSION_ROUTE_UNAVAILABLE` without assuming a host was configured at preparation
- **AND** observation, restart, adapter configuration and enrollment do not establish or retarget a route, grant human authority, trigger migration writes or guessed backfills, or delete the request
- **AND** existing authorized retrieval, Telegram access, expiry and recorded outcomes remain unchanged, with any subsequent terminal status reported first as `closed` with reason `null`
- **AND** configuration guidance concerns future requests only, not retroactive repair of this request.

#### Scenario: Offer future configuration without retroactive repair

- **GIVEN** an existing unrouted legacy request
- **WHEN** configuration guidance is provided
- **THEN** guidance about future configuration MUST apply to future requests, not claim to repair an existing unrouted request retroactively.

### Requirement: Document the dual-channel operating boundary

The README MUST explain trusted-harness setup, the additional local operator's authority, one unresolved request per session, concurrent distinct sessions, first-accepted resolution, instruction-only Respond and Telegram fallback. It MUST distinguish Proceed requests from the separate native-permission bridge and document native permissions as independently effective.

#### Scenario: Operator reads setup before first use

- **GIVEN** an operator preparing to enable the harness decision path
- **WHEN** the operator follows the README
- **THEN** the supported setup and these operating limits are explicit without secret-bearing examples or claims that unsupported hosts or native permission bridging work.

### Requirement: Windows environment startup and trusted TUI setup work

With documented prerequisites and ordinary OS file access, Windows setup MUST establish state and the control, owner, confidential-channel and operator keys needed for trusted TUI enrollment. Foreground startup MUST support a privately supplied environment token without a token file. Existing credential precedence, channel confidentiality, non-persistence, helper filtering and trusted-human authority remain required. Windows local file confidentiality is operator-managed.

#### Scenario: Complete Windows environment setup and first approval

- **GIVEN** a clean Windows installation with documented prerequisites and no configuration, pairing, requests or decisions
- **WHEN** supported setup creates state and a transport principal without manual editing or custom protection preparation
- **AND** the operator runs `proceed-mcp start` with a valid token privately supplied to the broker environment and no explicit token-file selection or token file, then authorizes private pairing on that broker
- **AND** a configured adapter uses `prepare_approval` and `request_approval` with the returned authority, and the paired human explicitly approves while the call remains active
- **THEN** the waiting call returns the matching explicit approval
- **AND** refusing every Windows operation does not satisfy this requirement
- **AND** the product neither persists the token nor requires `doctor`, delivery retry, a proprietary host API or manual stored-data editing
- **AND** setup and startup alone create no request or approval.

#### Scenario: Protected operator setup supports trusted TUI use

- **GIVEN** ordinary Windows file access and an operator configuring the existing trusted TUI interaction
- **WHEN** supported enrollment creates the operator key and the configured TUI connects to the ready broker
- **THEN** key creation and access need no custom Windows protection admission or repair, and the local channel still satisfies authenticated confidential admission
- **AND** existing request-bound human decisions work without changing pairing, principal boundaries or decision authority.

### Requirement: Windows state and credential admission verifies required protection

Windows state, journals, ownership records and local keys MUST use ordinary OS file access. Keep file correctness, broker locking, exclusion, liveness, supported recovery, authentication, TLS, network scope, principal and capability checks, and pairing authority. Proceed MUST NOT add a recovery path, delete locks automatically or take over uncertain ownership. POSIX state and key protections and the separate ordinary Telegram-token file policy remain unchanged.

#### Scenario: Safe Windows storage is admitted

- **GIVEN** ordinary OS access and the existing correctness and authority prerequisites are sufficient
- **WHEN** supported initialization, startup or normal operations on state, journals, ownership records, control or owner credentials, confidential-channel keys or operator keys use that storage
- **THEN** Proceed MUST NOT query, verify, require or repair ACLs, ownership, modes, inheritance, owner-only ancestry or local-fixed-NTFS protection as an admission prerequisite
- **AND** no permission gate under another name, bypass flag, native helper, service, compiler or new protection framework is required or authorized for ordinary storage admission or private setup
- **AND** authenticated local access remains required and local readiness alone does not prove Telegram availability, pairing, receipt or confirmed delivery.

#### Scenario: Unsafe or unverifiable Windows storage is refused

- **GIVEN** Windows permissions allow additional principals or protection cannot be queried, and ordinary access, storage correctness and authority prerequisites remain usable
- **WHEN** setup, startup or trusted TUI access uses that storage
- **THEN** permissions or unavailable protection queries alone do not cause refusal, inspection or permission repair
- **AND** file type, path identity, separation, no-overwrite, exclusive creation, atomicity, flush and journal integrity remain correctness checks, not permission gates
- **AND** OS denial, I/O errors and other correctness or authority failures refuse without bypass or false success and with actionable secret-free diagnostics
- **AND** diagnostics do not claim that Proceed verified owner-only protection
- **AND** Windows references to protected state, credentials or safe storage mean ordinary access and correctness, not owner-only admission
- **AND** Windows file security remains the operator's responsibility. Proceed does not claim verified owner-only protection, encryption or resistance to local key theft or record tampering.

### Requirement: Windows protection correction preserves existing storage

The Windows ordinary-access policy MUST NOT automatically repair permissions, overwrite existing credential or key destinations, rewrite or migrate existing journal or pairing, rotate keys, require re-pairing or remove uncertain broker ownership records to succeed. Existing Windows state usable under ordinary OS access and retained correctness requirements MUST remain usable without reinitialization or manual stored-data migration. Existing durable work, create-only credential/key behavior and POSIX file/environment safeguards MUST remain effective.

#### Scenario: Existing state or credential destination is encountered

- **GIVEN** existing Windows state, keys, credentials or an uncertain ownership record
- **WHEN** setup or admission encounters them
- **THEN** create-only operations refuse existing destinations without overwrite or automatic permission repair
- **AND** existing state satisfying ordinary access and retained correctness requirements keeps its keys, pairing, pending work and recorded outcomes under existing expiry and single-resolution rules without reinitialization, migration, rotation or re-pairing
- **AND** additional-principal permissions or unverifiable protection alone do not cause refusal
- **AND** actual access, correctness or authority failures refuse without rewriting durable work, automatically deleting locks or taking over uncertain ownership.

### Requirement: Provisioning releases its input lifecycle without disrupting callers

Interactive credential provisioning MUST release input activity acquired by its attempt on success and every failure, including cancellation. Cleanup MUST preserve unrelated caller resources, listeners and preexisting input use.

#### Scenario: Standalone completion requires no further input

- **GIVEN** a standalone provisioning command with no unrelated outstanding work
- **WHEN** its result and cleanup are complete
- **THEN** it MUST return control to the shell without further input, interruption or waiting for an input timeout
- **AND** cleanup MUST NOT force termination of an embedding caller or close shared input to make the standalone command exit.

#### Scenario: Existing credential protections remain effective

- **GIVEN** interactive credential provisioning
- **WHEN** provisioning succeeds or fails, including cancellation
- **THEN** existing private-input, terminal-mode restoration, token nondisclosure, exclusive creation and preservation of preexisting or uncertain objects requirements remain unchanged.

#### Scenario: First provisioning completes from a clean installation

- **GIVEN** a clean installation whose operator has initialized protected state through supported setup, an absent admissible credential destination and a trusted unrecorded interactive terminal
- **WHEN** the operator submits a valid token through supported interactive provisioning and creation succeeds
- **THEN** provisioning reports success without disclosing the token
- **AND** its terminal and input cleanup completes
- **AND** the standalone command returns control to the shell without another keystroke, interruption or input-timeout wait.

#### Scenario: Failed provisioning does not retain input activity

- **GIVEN** standalone interactive provisioning with no unrelated outstanding work
- **WHEN** it fails before or after acquiring private input, including cancellation, invalid input, input timeout, premature EOF or credential creation failure
- **THEN** it reports the applicable secret-free failure and releases any input activity acquired by the attempt
- **AND** it returns control to the shell without additional input, interruption or another input-timeout wait
- **AND** existing no-write and ownership-limited cleanup rules remain effective.

#### Scenario: Cleanup preserves unrelated caller input use

- **GIVEN** provisioning is invoked by a caller that already uses the input resource or has unrelated listeners or outstanding work
- **WHEN** provisioning succeeds or fails
- **THEN** its own input activity is released without removing unrelated listeners, closing shared input, interrupting the caller's preexisting input use or terminating unrelated work.

### Requirement: Concurrent adapters share an owner without registration conflict

The product MUST permit multiple authenticated adapters using the same configured owner to register and use the matching broker concurrently. Existing occupancy by that owner alone MUST NOT produce `OWNER_IN_USE` or require another owner. Each adapter MUST receive distinct registration authority limited to its own registration under that owner.

#### Scenario: Registration preserves existing authority boundaries

- **GIVEN** an authenticated adapter
- **WHEN** it receives registration authority
- **THEN** registration authority MUST NOT grant authority broader than the existing owner or substitute for private request capabilities, their bound transport principal or human decision authority.

#### Scenario: Same-owner adapters complete independent approval interactions

- **GIVEN** two authenticated adapters in different OpenCode directories using the same configured owner and broker
- **WHEN** each registers, prepares its own request authority and makes a create-and-wait call
- **THEN** both interactions can proceed concurrently without an owner-occupancy conflict or global queue
- **AND** when the human resolves them in reverse order, each actual outcome returns only on its original invocation with its matching JSON-RPC request ID
- **AND** each authorized caller can acknowledge its matching decision independently under the existing idempotent acknowledgement contract.

#### Scenario: Registration authority does not grant sibling request access

- **GIVEN** concurrent same-owner adapters with distinct registration authority
- **WHEN** one presents only its registration authority or knows another request's identity or label
- **THEN** it cannot retrieve, cancel or acknowledge that request without the matching request capability and bound transport principal
- **AND** deliberate sharing of a valid request capability within its bound principal remains authorized under `Exact originating-session delivery`, without redirecting an existing waiting response.

#### Scenario: Admission and owner isolation remain effective

- **GIVEN** concurrent registration is available
- **WHEN** a client lacks valid owner authentication or tries to use registration authority across owners
- **THEN** access is denied without disclosing or changing another owner's registrations or requests
- **AND** every connection, including reconnects, retains the existing authenticated confidential admission requirements.

#### Scenario: Supported first use enables two adapters without extra owner setup

- **GIVEN** an empty installation with no configuration, pairing, requests or decisions
- **WHEN** the operator completes existing supported initialization, owner setup and credential supply, then runs `proceed-mcp start` in the foreground
- **AND** the operator completes authorized private pairing against that ready broker and connects two normal MCP adapters for that owner to the same ready broker
- **THEN** both can register and complete their first useful approval interaction through the existing prepare, wait and acknowledge path without an additional owner solely to avoid conflict
- **AND** no manual stored-data editing is required
- **AND** setup and registration alone create no request or approval, and registration does not establish pairing or human decision authority.

### Requirement: Registration renewal and retirement are independent

Each registration MUST have independently scoped renewal, release and expiry. A heartbeat or release authorized for one registration MUST NOT renew, release or otherwise change a sibling's registration. An unrenewed registration MUST become unusable at its expiry deadline.

#### Scenario: Expired or retired authority cannot be reused

- **GIVEN** expired or retired registration authority
- **WHEN** that authority is presented again
- **THEN** expired or retired registration authority MUST NOT reactivate that registration or renew, release or replace a current registration, including a later registration for the same adapter or owner
- **AND** an expired registration MUST require a new authenticated registration rather than renewal of expired authority.

#### Scenario: One registration renews while a sibling retires

- **GIVEN** two active registrations for the same owner
- **WHEN** one sends a heartbeat and the other is released
- **THEN** the heartbeat renews only its own registration and the release retires only its own registration
- **AND** the remaining adapter's broker access and active approval interaction continue.

#### Scenario: Unrenewed registration expires without affecting a sibling

- **GIVEN** two same-owner registrations and only one continues to renew
- **WHEN** the unrenewed registration reaches its expiry deadline
- **THEN** it is unusable even if no release succeeded
- **AND** the renewed sibling remains usable without interruption or deadline changes caused by that expiry.

#### Scenario: Stale authority cannot affect a current registration

- **GIVEN** a registration expired or was retired and a current registration exists for the same owner
- **WHEN** a delayed heartbeat or release presents the old registration authority
- **THEN** it cannot revive the old registration or renew, retire or replace the current registration
- **AND** this remains true when the current registration belongs to a reconnected adapter.

### Requirement: Adapter reconnect and closure preserve durable request recovery

Reconnect MUST establish usable authenticated registration without evicting siblings, automatically reattaching a lost waiting call or duplicating pending requests.

#### Scenario: Shutdown and uncertain cleanup preserve terminal closure

- **GIVEN** an adapter
- **WHEN** adapter shutdown is observed
- **THEN** the adapter MUST stop initiating ordinary activity and renewals, make only bounded best-effort release of its own known registration authority and prevent late asynchronous completions from restoring closed activity
- **AND** an unknown registration-creation or release result MUST NOT be reported as confirmed cleanup or justify guessed authority
- **AND** any registration left unrenewed MUST become unusable at its expiry deadline.

#### Scenario: Lifecycle changes preserve durable request authority

- **GIVEN** durable requests or accepted outcomes
- **WHEN** registration loss, release, expiry, reconnect or adapter closure occurs
- **THEN** registration loss, release, expiry, reconnect and adapter closure MUST NOT themselves cancel durable requests, erase accepted outcomes or transfer response routing
- **AND** retained request capabilities under the same transport principal MUST continue to permit explicit retrieval and idempotent acknowledgement under `Exact originating-session delivery` and `Safe pending delivery and replay`, without requiring the lost registration to remain active
- **AND** existing request expiry and explicit cancellation rules remain unchanged.

#### Scenario: Reconnect preserves siblings and existing pending work

- **GIVEN** one adapter loses its connection while a sibling remains active and a durable request remains pending
- **WHEN** the disconnected adapter reconnects
- **THEN** it can establish usable registration without evicting the sibling or interrupting the sibling's active wait
- **AND** reconnect alone neither creates a replacement request nor reattaches the lost waiting call, retargets its response or claims automatic resumption.

#### Scenario: Observed shutdown stops activity despite late completions

- **GIVEN** an adapter has outstanding registration or renewal work
- **WHEN** shutdown is observed before that work completes
- **THEN** no new ordinary operations or renewals are initiated after shutdown observation
- **AND** late completions cannot make the closed adapter active again or restart its renewal activity
- **AND** cleanup attempts are bounded and restricted to its own known registration authority, leaving sibling activity unchanged.

#### Scenario: Creation or release outcome is unknown

- **GIVEN** shutdown overlaps registration creation or release and its result is unknown
- **WHEN** bounded best-effort cleanup ends
- **THEN** the adapter does not claim confirmed release or complete cleanup, guess registration authority or release registrations by owner-wide inference
- **AND** any registration left without renewal becomes unusable at its deadline
- **AND** uncertainty does not justify stopping a shared broker, killing an unrelated process or taking over uncertain ownership.

#### Scenario: Registration loss leaves requests and accepted decisions recoverable

- **GIVEN** retained request identity and capability under the bound transport principal, and adapter registration that is lost, released or expired
- **WHEN** the original waiting call is unavailable and an authenticated caller explicitly retrieves the request through a usable connection
- **THEN** pending work and accepted outcomes remain available under existing durable-state, expiry and single-resolution rules
- **AND** repeated acknowledgement of the matching terminal decision preserves that decision without duplicate effects
- **AND** no successful original-call delivery, late delivery, automatic agent activity or human approval is inferred from retrieval or registration recovery.

### Requirement: Explicit restart permits a fresh approval on the same configured state

On supported Windows and Linux, `proceed-mcp start` MUST work after a supported normal stop with the same state, keys, credential selection and private pairing. It MUST NOT require reinitialization, repair, credential change or rotation, re-pairing or migration. After reboot, this path applies only if the broker is safely stopped and existing admission checks permit startup. It does not recover ownership left uncertain by abrupt loss.

#### Scenario: Complete a fresh approval after a normal stop

- **GIVEN** one-time setup and private pairing are complete, and the broker completed a supported normal stop
- **AND** the configured credential source is available
- **WHEN** the operator runs `proceed-mcp start` and an authorized client prepares and submits a new authorized request to that ready broker
- **AND** an authorized human explicitly approves that request while the call remains active
- **THEN** the originating waiting call returns the matching explicit approval for the new request using the same journal and private pairing
- **AND** no saved response, lookup or replay counts as the new approval.

### Requirement: Guarded enrollment and uncertain ownership fail closed

Ordinary startup MUST refuse enrolled state, participating ownership or unverifiable enrollment or ownership. An enrolled broker MUST verify enrollment and hold the OS lifetime lock for that exact state before journal access or polling and through complete drain or process termination. Proceed MUST preserve enrollment through clean stop and package replacement. It MUST preserve uncertain ownership evidence and MUST NOT use an unguarded fallback or same-state downgrade.

#### Scenario: Ordinary setup and startup do not enroll state

- **GIVEN** fresh supported state or existing never-enrolled state that meets ordinary admission requirements
- **WHEN** the operator runs `proceed-mcp start`
- **THEN** Proceed applies ordinary non-enrolled admission and refusal rules without creating Windows ownership enrollment or adding or requiring a native prebuilt
- **AND** this path neither creates a native lifetime lock nor replaces a retained ownership record to admit startup
- **AND** installation, upgrade, clean stop and record absence do not prove fresh-state provenance or authorize enrollment of existing or adopted state.

#### Scenario: Record absence does not bypass enrolled admission

- **GIVEN** the ordinary ownership record is absent, but enrollment or other participating ownership evidence is present or the required checks cannot determine whether that evidence exists
- **WHEN** admission for startup or a state-changing operation cannot verify the exact state, enrollment, qualified package and entry point, or required lifetime exclusion
- **THEN** Proceed refuses before journal access, polling or state mutation, without unguarded fallback
- **AND** a client that encounters this boundary does not direct the operator to ordinary startup.

#### Scenario: Unreachable retained ownership is not permission to take over

- **GIVEN** retained ownership cannot be safely reused, including a record left by abrupt loss or a legacy, incompatible, malformed, changed or unknown record
- **WHEN** the operator runs `proceed-mcp start` or a client needs the broker
- **THEN** Proceed refuses without removing or replacing the record, changing durable state or starting another poller
- **AND** a refused port, PID, adapter count, timeout, record age or operator assertion does not authorize takeover
- **AND** a secret-free diagnostic points to supported clean stop only if the same broker is authentically reachable and shutdown completion can be confirmed
- **AND** otherwise it directs the operator to leave the record and state untouched, without suggesting fresh setup or a second poller for the same bot.
