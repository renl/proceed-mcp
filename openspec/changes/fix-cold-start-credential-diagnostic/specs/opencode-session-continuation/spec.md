## MODIFIED Requirements

### Requirement: Automatic broker availability for normal MCP use

After supported setup, starting the normal MCP adapter MUST make the configured local broker available without a separate operator-maintained `serve` terminal. Environment mode additionally requires private token supply by the trusted launch environment on each fresh launch. The product MUST reuse a matching healthy secure instance or start one when the configured state is safely unowned. Broker-dependent approval calls MUST wait for verified broker readiness within a documented finite startup deadline or fail with an actionable diagnostic. Startup failure MUST NOT be represented as a human decision.

For a selected-file failure on automatic cold start, only a valid report from the broker child launched for that attempt, accepted before the original deadline while the attempt is active, can supply the existing credential-repair diagnostic. The report MUST NOT interrupt authenticated readiness checks. The diagnostic can be returned only while the attempt is active, after discovery finds no listener and rechecks that no ownership record exists. Authenticated matching reuse and fail-closed identity, configuration, conflict or cancellation results MUST take precedence over the report. A silent child or a late, invalid or unrelated report MUST NOT change existing discovery or genuine readiness-timeout behavior.

#### Scenario: Start from a safely stopped configured broker

- **GIVEN** protected initialized state, a configured transport principal, completed private pairing, an available supported Telegram credential source and no broker ownership record or conflicting listener
- **WHEN** the operator starts the normal MCP adapter and invokes the existing approval interaction
- **THEN** the broker starts without a manual `serve` command or separate terminal
- **AND** broker-dependent calls proceed only after readiness is verified within the documented startup deadline
- **AND** the paired human can resolve the request through the existing waiting-call interaction.

#### Scenario: Reuse an existing healthy broker

- **GIVEN** a matching healthy secure broker already serves the configured state, whether started manually or automatically
- **WHEN** another configured MCP adapter starts
- **THEN** it reuses that broker without starting another broker or Telegram update poller
- **AND** existing requests, waiting clients and paired-human authority remain unchanged.

#### Scenario: Readiness never arrives

- **GIVEN** automatic broker startup is requested but the broker does not become ready
- **WHEN** the documented finite startup deadline is reached
- **THEN** the waiting startup-dependent operation ends with an actionable failure rather than waiting indefinitely
- **AND** no success, human approval or confirmed delivery is claimed
- **AND** any cleanup is limited to resources proven to belong to that startup attempt and not adopted by another client.

#### Scenario: First broker-dependent MCP call reports a missing or malformed cold-start token file

- **GIVEN** the configured state is safely stopped and all other startup prerequisites for the normal MCP adapter are met
- **AND** startup selects an explicit token file, even if the launch environment supplies a usable token, or selects the default file because no explicit file is selected and the environment value is absent or exactly empty
- **WHEN** the operator invokes `proceed_prepare_approval` as the first broker-dependent MCP call
- **AND** before the original deadline, startup accepts a valid report from that attempt's child that the selected file is missing, empty or malformed
- **AND** no result takes precedence over the report
- **THEN** `proceed_prepare_approval` returns `BROKER_UNAVAILABLE` with the existing credential-repair guidance, not generic readiness-timeout guidance
- **AND** MCP initialization and tool listing remain available
- **AND** the guidance tells the operator to provision or select a usable file through supported setup, without revealing token values, local filesystem paths or raw child output
- **AND** the failure does not prompt for a secret, try another source, send a Telegram request, create an approval request or return a human decision.

#### Scenario: Pair reports a missing or malformed cold-start token file

- **GIVEN** the configured state is safely stopped and all other startup prerequisites for `proceed-mcp pair` are met, including before initial pairing
- **AND** startup selects an explicit token file, even if the launch environment supplies a usable token, or selects the default file because no explicit file is selected and the environment value is absent or exactly empty
- **WHEN** the operator runs `proceed-mcp pair`
- **AND** before the original deadline, startup accepts a valid report from that attempt's child that the selected file is missing, empty or malformed
- **AND** no result takes precedence over the report
- **THEN** `proceed-mcp pair` reports `TELEGRAM_CREDENTIAL_UNAVAILABLE` with the existing credential-repair guidance, not generic readiness-timeout guidance, and issues no pairing code
- **AND** the guidance tells the operator to provision or select a usable file through supported setup, without revealing token values, local filesystem paths or raw child output
- **AND** the failure does not prompt for a secret, try another source, send a Telegram request, create an approval request or return a human decision.

#### Scenario: Authenticated matching reuse takes precedence over a credential report

- **GIVEN** an active cold-start attempt has accepted a valid credential report from its child
- **WHEN** existing discovery verifies a matching healthy broker through authenticated readiness before the original deadline
- **THEN** the waiting operation uses that broker instead of returning a credential-repair diagnostic.

#### Scenario: A fail-closed result takes precedence over a credential report

- **GIVEN** a cold-start attempt has accepted a valid credential report from its child
- **WHEN** startup encounters an identity, configuration or conflict failure, or the attempt is cancelled before it returns a result
- **THEN** the waiting operation returns the existing fail-closed result, not the credential-repair diagnostic.

#### Scenario: No valid credential report arrives in time

- **GIVEN** the child is silent or the only report is late, invalid or unrelated to the current cold-start attempt
- **WHEN** the broker does not become ready before the original deadline and no more specific failure applies
- **THEN** discovery follows the existing rules until the original deadline, and the waiting operation returns the existing readiness timeout and guidance.
