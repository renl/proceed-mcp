## MODIFIED Requirements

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
