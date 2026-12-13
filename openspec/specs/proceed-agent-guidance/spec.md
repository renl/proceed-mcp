# proceed-agent-guidance Specification

## Purpose
Give humans reusable, installable agent instructions for safe use of Proceed's existing Telegram workflow without repeating the workflow for each task. Parent: the `add-proceed-agent-skill` change's `proposal.md`, including scope and authoritative behavioral dependencies.

## Requirements

### Requirement: Installable and explicitly loadable guidance

The product MUST supply a reusable Proceed skill and README instructions for project-local installation in OpenCode V2 at `.opencode/skills/proceed/SKILL.md`. The skill MUST have a description identifying its Telegram human-approval and instruction use cases. The documented path MUST work without a new catalog, installer, global configuration change, or unpublished companion file.

#### Scenario: Install and load in a consuming project

- **GIVEN** a consuming project without the skill and an OpenCode V2 agent permitted to load it
- **WHEN** the operator follows the README to obtain the supplied artifact, install it at the documented path, and explicitly request loading through the agent's `skill` tool with `id: proceed` or through `@proceed`
- **THEN** the skill is registered as `proceed` and its instructions can be loaded
- **AND** real host discovery and returned installed instructions are observed through the chosen loading route. Either route satisfies this scenario without requiring a separate demonstration of the other route
- **AND** the README identifies the artifact source and distinguishes skill installation from MCP server installation and connection.

#### Scenario: Explain discovery limits

- **GIVEN** an operator reading installation guidance
- **WHEN** discovery and loading are described
- **THEN** the guidance distinguishes description-based advertising from explicit loading
- **AND** it makes no guarantee of automatic invocation, universal model compliance, or permission enforcement and does not invent an `opencode skill add` command.

### Requirement: Supported first use from empty state

The README MUST connect skill installation and loading to the supported empty-state Proceed setup. The README and skill MUST guide the same harmless first-use procedure and require separate operator authorization to send its test question. The README MUST identify required broker, owner, credential, private pairing, and MCP prerequisites without embedding secrets or requiring manual edits to stored product data. Expected results MUST remain distinct from observed proof. The README MUST retain separate manual Reject and exact Respond procedures under `Complete first useful action from empty state` in `openspec/specs/npm-distribution/spec.md`.

#### Scenario: Complete the first useful interaction

- **GIVEN** no installed skill, Proceed configuration, credentials, owner, pairing, requests, or decisions, and operator access to the external prerequisites
- **WHEN** the operator follows the linked supported setup, installs and loads the skill, and separately authorizes the harmless test question
- **THEN** the procedure directs `prepare_approval` to reserve one request identity without sending a question
- **AND** it directs private retention of the returned `request_handle`, `request_id`, and `request_capability` before `request_approval` sends the question and starts waiting
- **AND** it asks the paired human to select Approve in Telegram for that one clearly labeled test while the original waiting call and transport remain active
- **AND** it checks that the original call returns the matching request and `approved` outcome, directs `acknowledge_approval` with the matching `decision_id`, and reports the request ID and outcome in a capability-free receipt after acknowledgement is confirmed
- **AND** it does not claim confirmation if acknowledgement fails
- **AND** the proposed action requires no shell command or file modification, and the procedure performs no consequential action.

#### Scenario: Keep separate manual decision checks

- **GIVEN** an operator reading the README's verification guidance
- **WHEN** the operator looks for decision checks beyond the first Approve
- **THEN** the README gives separate manual procedures for Reject and Respond on their own requests
- **AND** the Reject procedure checks the matching `rejected` outcome and no authorization
- **AND** the Respond procedure checks the matching `responded` outcome and exact submitted text, and treats even approval-like text as instructions only
- **AND** the procedures direct matching acknowledgement and capability-free receipts without making those checks part of the one-approval first-use proof.

#### Scenario: Setup does not authorize a test question

- **GIVEN** the operator has installed, configured, or connected Proceed but has not authorized a test question
- **WHEN** the agent follows the first-use guidance
- **THEN** the guidance does not direct the agent to send an approval question as a side effect of setup, connection or skill loading.

### Requirement: First-use acceptance order

Schedule the operator demonstration after deployment of the complete program preview, not before development of subsequent outcomes. The required first-use result and independent boundary-proof obligations do not change. The original guidance proposal's Acceptance and Delivery Order section governs any unmet landing or exposure check. Guidance MUST preserve this order and distinguish cold persisted first use from warm reuse.

#### Scenario: Schedule the operator demonstration

- **GIVEN** the complete program preview has not yet been deployed
- **WHEN** the operator's hands-on demonstration is scheduled
- **THEN** it is scheduled after deployment of the complete program preview, not as a prerequisite to developing subsequent program outcomes
- **AND** the required first-use result and independent boundary-proof obligations remain unchanged
- **AND** the proposal's delivery and acceptance order governs any still-unmet landing or exposure check.

#### Scenario: Distinguish existing-config cold startup from full persisted first use

- **GIVEN** an operator assessing persisted first-use evidence against `Complete installed persisted setup and fresh-launch approval` in `openspec/specs/npm-distribution/spec.md`
- **WHEN** the operator follows the README's persisted first-use procedure
- **THEN** it directs a normal npm installation from the baseline empty state, followed by supported setup to initialize state, add a transport principal and privately provision the separate credential
- **AND** it directs the operator to run `proceed-mcp start` before authorizing private-chat pairing against that same ready broker
- **AND** it directs a clean stop through the supported path, then another `proceed-mcp start` with unchanged state and the default credential file or the same configured explicit file path, without token re-entry or re-pairing
- **AND** it directs a fresh supported harness with no Telegram token in its actual launch environment or configuration to authenticate to the ready broker without starting it
- **AND** it directs loading the installed skill and expects the original active call to return the matching `approved` result for the first separately authorized, harmless Telegram Approve, followed by confirmed matching acknowledgement and a capability-free receipt
- **AND** it states that a cold launch with pre-existing configuration can show persisted startup but does not prove installation and supported setup from empty state
- **AND** it does not count warm reuse as proof of cold startup, provisioning, pairing or local readiness alone as proof of a completed approval, or late retrieval as proof of original-call receipt.

#### Scenario: Report deferred first-use evidence

- **GIVEN** the project unit-only hold prevents live first-use checks on the candidate
- **WHEN** guidance or readiness evidence is reviewed
- **THEN** the expected first-use procedure is documented, and unrun real-host, cold-start and approval checks remain deferred and unverified
- **AND** source review, unit coverage and historical observations are not reported as proof of those checks on the candidate
- **AND** a normal stop and explicit start do not prove actual-host reboot behavior or abrupt-loss recovery
- **AND** independent review and any applicable candidate-specific landing or exposure decision remain separate.

### Requirement: Current workflow instruction coverage

The skill MUST teach when to use Proceed for a human approval or request-specific instructions under the user's task and existing permission rules. It MUST describe the current prepare, request-and-wait, and terminal acknowledgement workflow using exposed tool definitions, without redefining the existing approval or delivery contracts.

#### Scenario: Review the normal interaction

- **GIVEN** the supplied skill and the current configured Proceed tools
- **WHEN** its workflow instructions are inspected
- **THEN** they cover `prepare_approval`, private retention of the returned identity and authority, and `request_approval` with an exact proposed action and distinguishing context
- **AND** they distinguish preparation from sending a question and waiting for an outcome from a creation receipt
- **AND** they require use of the actual exposed tool names and definitions rather than assuming every harness uses one prefix or tool-access mode
- **AND** they cover acknowledgement of a returned `decision_id`, separation of delivery state from decision outcome, and prevention of repeated action from retrieval or replay.

### Requirement: Human decisions do not widen permissions

The skill MUST state that only an explicit Approve from the paired Telegram human or a trusted enrolled local operator through the authorized interaction for that request can produce `approved`. That outcome authorizes only the identified action within existing permissions. The skill MUST distinguish every non-approval outcome and preserve Respond text as instructions, never authorization. It MUST NOT claim Proceed executes actions or replaces native permission controls.

#### Scenario: Respond contains approval-like wording

- **GIVEN** a recorded `responded` outcome containing text such as "yes" or "approved"
- **WHEN** the skill's handling instructions are inspected
- **THEN** they require preserving the response text and treating it as instructions only
- **AND** an action that still requires approval requires a separate explicit approval, not reinterpretation of Respond or automatic resubmission.

#### Scenario: Non-approval and native restrictions

- **GIVEN** rejection, expiry, cancellation, silence, an error, or a native permission restriction
- **WHEN** the skill's decision rules and examples are inspected
- **THEN** none treats those conditions as authorization
- **AND** the guidance does not direct an agent to approve its own request, manufacture a human outcome, bypass a permission, or automate answering a native permission prompt
- **AND** even an `approved` result does not widen the agent's existing permissions.

#### Scenario: Explain the optional trusted decision source

- **GIVEN** an operator or agent reading the first-use guidance
- **WHEN** the additional local decision path is described
- **THEN** the README and skill distinguish the optional trusted, enrolled operator's request-bound choice from ordinary client responses and agent text
- **AND** neither makes the optional path a prerequisite for baseline Telegram first use
- **AND** neither treats setup, enrollment or routing eligibility as a decision, proof of delivery, or evidence of client qualification.

### Requirement: Retained request recovery without duplicate questions

The README and skill MUST explain that timeout or loss of a waiting call alone does not close the request. They MUST direct later explicit `get_approval` retrieval of that same request using retained private authority under the same transport principal, not a duplicate question. They MUST state that retrieval does not wake or automatically resume an agent.

#### Scenario: Waiting call is lost

- **GIVEN** a waiting call ends before its result is received and the caller retains the request identity and private capability
- **WHEN** recovery guidance is followed in a later authorized turn
- **THEN** it directs retrieval of the same request without preparing a replacement merely because of the lost call
- **AND** pending status is not approval and neither timeout nor retrieval is described as automatic cancellation, expiry, resumption, or successful delivery.

#### Scenario: Retained authority is unavailable

- **GIVEN** the request capability is lost or the matching principal is unavailable
- **WHEN** recovery instructions are inspected
- **THEN** they require reporting blocked retrieval and the missing prerequisite without claiming ID-only recovery, reading credential stores, or substituting another session
- **AND** they do not direct automatic duplicate submission or claim that a replacement would recover the earlier request.

#### Scenario: Retrieve and acknowledge a recorded decision

- **GIVEN** the waiting call was lost and an authorized read returns a terminal result with a `decision_id` for that same request
- **WHEN** the caller follows the recovery guidance
- **THEN** it directs acknowledgement with the retained request ID and capability and that exact decision ID
- **AND** it directs a capability-free receipt identifying the request and recovered outcome after confirmation, without claiming the original wait completed
- **AND** it does not treat retrieval or repeated acknowledgement as another decision or authorization to repeat the action.

### Requirement: Private authority stays out of public context

The skill and examples MUST require keeping request capabilities and credentials out of human-facing replies, Telegram-visible fields, logs, files used as public evidence, and published artifacts. Private capability use MUST be limited to authorized tool arguments and permitted private retention. The skill MUST NOT direct credential-store inspection or ask humans to paste secrets into the conversation.

#### Scenario: Inspect examples and receipt guidance

- **GIVEN** installation examples, request text, recovery examples, and assistant receipt instructions
- **WHEN** the supplied artifacts are reviewed
- **THEN** no real token or capability is embedded and no instruction echoes private authority into a displayed field or human-facing receipt
- **AND** receipt guidance identifies the request and outcome without the capability and does not treat a display label as authenticated identity.

### Requirement: Actionable failures without unsupported promises

The skill and README MUST give safe next steps for missing skill access or tools, incomplete setup and tool errors. Distinguish operator foreground start, authenticated client reuse, local readiness, pairing, receipt and delivery. Report blocked or uncertain results truthfully. Describe the Telegram waiting-call baseline without promising native permission answers, Events, post-timeout continuation, completed `doctor` or delivery `retry`.

#### Scenario: Missing skill or tools

- **GIVEN** the skill cannot be discovered or loaded, or the Proceed tools are absent
- **WHEN** troubleshooting guidance is consulted
- **THEN** it directs checking the skill path, ID, description, permissions, or conflicting definition as applicable, and checking the MCP connection and existing setup for absent tools
- **AND** it does not weaken permissions or claim connection or successful skill loading before confirmation.

#### Scenario: Setup or tool failure

- **GIVEN** incomplete broker or pairing setup, denied access, or a failed tool call
- **WHEN** failure guidance is inspected
- **THEN** it directs reporting the safe diagnostic and applicable supported setup or operator action without disclosing secrets or claiming approval or delivery
- **AND** uncertain request creation is handled through retained identity and authorized retrieval rather than blind duplicate submission.

#### Scenario: Explain startup, reuse and readiness

- **GIVEN** an operator or agent consulting the README or skill before the first request
- **WHEN** normal MCP use and readiness are explained
- **THEN** both guides say that the operator runs the exact flag-free `proceed-mcp start` command on configured Windows or Linux and that normal clients authenticate and reuse the matching ready foreground broker without launching it
- **AND** first use starts the broker before `proceed-mcp pair`, which also does not launch it
- **AND** after normal exit or a reboot that leaves the broker safely stopped, the operator starts it again without re-pairing
- **AND** the guides direct supported setup when a prerequisite is missing, without manual stored-data edits or uncertain ownership takeover
- **AND** they explain that installation, skill loading, token provisioning, pairing and a local connection are distinct milestones, none of which alone proves a working approval or confirms receipt of a decision
- **AND** startup failure is not a human decision.
