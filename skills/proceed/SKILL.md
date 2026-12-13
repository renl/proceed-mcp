---
name: proceed
description: Request Telegram human approval or request-specific instructions for one concrete action with Proceed, then acknowledge and report the recorded outcome.
---

# Proceed approval guidance

Proceed asks the paired Telegram human to approve, reject, or respond to one stated
action, and returns the recorded outcome to the waiting tool call. This skill covers
the baseline Telegram path. A supported harness may also offer an optional trusted,
enrolled local operator choice that is bound to that exact request. That path is
optional and is not a prerequisite for Telegram first use. Proceed records decisions.
It does not execute the proposed action, add approval authority, answer native
permission prompts, replace native permission controls, or bypass permissions.

## When to use Proceed

- Before an action that needs the paired human's explicit approval under the user's
  task and existing permission rules.
- When the user asks for request-specific instructions rather than a plain approval.
- Do not use it as a substitute for native permission prompts, for actions the user
  already authorized without approval, or as a way to execute the action itself.

## Check the exposed contract first

- Inspect the tools actually exposed to you and their definitions or schema,
  including namespace, prefix, or access mode. Hosts differ.
- The logical names below are the contract. Argument constraints, required fields,
  defaults, and returned structures come from the exposed schema, not from this text.
- If any of the five tools is absent, stop and report the missing tool. Do not
  simulate approval, guess a result, or invent an answer.

## Normal flow

1. `prepare_approval` (optional `session_label`) reserves durable request identity
   and returns `request_handle`, `request_id`, and a private `request_capability`.
   It sends no Telegram question.
2. Retain `request_handle`, `request_id`, and `request_capability` together in
   permitted private state. Keep the capability private.
3. Call `request_approval` with `request_handle`, `request_capability`,
   `client_request_id`, an exact `action`, and distinguishing `context`. The
   optional `expires_in_seconds` is 60 to 86400 and defaults to 3600.
4. That single call creates or reuses one request and keeps waiting. Its returned
   representation is the recorded outcome, not a creation receipt. Client or
   transport timeouts limit the wait, but a timeout does not cancel the request.
5. Read `resolution` separately from `delivery_state`. Delivery state records
   delivery bookkeeping for the request. It is not the human decision.
6. After a terminal decision, call `acknowledge_approval` with `request_id`,
   `request_capability`, and the matching `decision_id`. Then give the human a
   receipt with the matching `request_id` and outcome.
7. Acknowledging the same `decision_id` again returns the same confirmed
   representation. A pending request or a different `decision_id` is
   `DECISION_MISMATCH`. If acknowledgement fails, do not claim confirmation.

## Outcome handling

- Only an explicit Approve from the paired Telegram human, or from a trusted enrolled
  local operator through the genuine request-bound interaction for that request,
  produces `approved`. Proceed never approves its own request or manufactures a human
  decision.
- The local operator path is optional and is not a prerequisite for Telegram first
  use. Setup, enrollment or a reported eligible channel is not a decision, proof of
  delivery or evidence of client qualification. An ordinary client response or agent
  text is not a decision either.
- `approved`: the identified action is permitted only within existing permissions.
  Approval never widens them.
- `responded`: request-specific instructions only. Preserve the text exactly.
  Approval-like words such as yes or approved in Respond remain instructions and
  authorize nothing. If the action still needs approval, make a separate explicit
  request.
- `rejected`: forbids the requested action.
- `expired`, `cancelled`, `pending`: grant nothing. Silence or no response is not
  approval.
- Any error, timeout, or missing decision is not approval.
- Deduplicate by `request_id` and `decision_id` before acting. Retrieval or replay
  never authorizes a repeated action or a second effect.
- Acknowledgement records receipt of the decision. It does not prove execution of
  the action or universal delivery success.

## Private authority

- Only authorized tool arguments and permitted private retention may hold
  `request_capability`. Never paste, print, or echo the capability, or a bot token,
  into assistant messages, Telegram fields, logs, public evidence files, or receipts.
- Display labels such as `session_label` are caller-supplied context, not
  authenticated identity.
- Do not inspect a credential store or ask the human to paste secrets into the
  conversation.

## Lost waiting call or uncertain creation

- A lost wait or timeout does not close the request. Do not ask a duplicate
  question or prepare a replacement merely because the call was lost.
- In a later authorized turn, retrieve the same request with `get_approval` using
  the retained `request_id` and `request_capability` under the same transport
  principal. It applies expiry before the read and reports an expired request as
  expired. Retrieval is observation only. It does not wake, resume, or continue an
  agent.
- When a read returns a terminal result with a `decision_id`, call
  `acknowledge_approval` with the retained request identity and capability and that
  exact decision. The retrieved outcome is known, but the receipt is unconfirmed until
  the matching acknowledgement succeeds. After confirmation, give a capability-free
  receipt with the request and the recovered outcome. If acknowledgement fails, report
  the known outcome as unconfirmed and do not claim confirmation. Do not claim the
  original wait completed. A read or a repeated acknowledgement is not another decision
  and authorizes no repeated action.
- Missing capability or a different principal blocks retrieval. Report the blocked
  prerequisite and stop. Do not try ID-only recovery, switch sessions, inspect
  protected state, or claim the earlier request was recovered.
- `NOT_FOUND` cannot distinguish an unused reservation, an unknown request, and
  denied authority. It is not proof that re-submitting a duplicate is safe, so do
  not blind-resubmit.
- `cancel_approval` is only for authorized explicit closure of that request. Do not
  cancel solely because a wait was lost. An already terminal outcome is returned
  unchanged.

## Failures and setup

- Skill not discovered or loaded: check the project path, the case-sensitive ID
  `proceed`, the description, selected-agent permission, and any duplicate-ID
  conflict. Do not weaken permissions.
- Tools absent or broker error: check the MCP connection and the supported setup for
  the local broker, owner, pairing, and MCP client. Report the safe diagnostic. Do
  not claim approval, delivery, or connection before confirmation.
- Incomplete pairing or denied access: direct the operator to supported setup. Never
  disclose secrets or manufacture a human answer.
- Broker lifecycle: the operator runs the exact flag-free `proceed-mcp start` command
  on configured Windows or Linux. The command runs the secure broker in the foreground
  and stays in that terminal. MCP clients and `proceed-mcp pair` authenticate to the
  matching ready broker and reuse it. They never launch a broker, select a Telegram
  token source, or read a token file.
- Start the broker before the first `proceed-mcp pair`. `pair` attaches to the ready
  broker and never launches one. If the broker is safely stopped, a broker-dependent
  call or `pair` returns `BROKER_UNAVAILABLE` with guidance to run
  `proceed-mcp start`. Run that command in a foreground terminal, then retry. Do not
  issue a pairing code, send a Telegram question, or dispatch a tool to a stopped
  broker.
- After a supported normal stop, run the same `proceed-mcp start` again with unchanged
  state and the same credential selection. The broker reuses the same journal, keys
  and private pairing, so do not pair again. To use the default token file, remove any
  higher-priority token from the actual launch environment. To use an explicit file,
  set `PROCEED_TELEGRAM_TOKEN_FILE` to that same absolute path again. If setup used a
  custom `--state-dir`, set `PROCEED_STATE_DIR` to the same absolute path before
  `start`.
- A reboot restart applies only when the reboot leaves the broker safely stopped. A
  normal stop and restart do not prove recovery after a physical reboot.
- Installation, skill loading, token provisioning, pairing, local readiness, human
  receipt and confirmed delivery are separate milestones. None alone proves a working
  approval. Readiness is not Telegram availability, pairing completion, human receipt,
  a human decision, or confirmed delivery.
- A cold launch with pre-existing configuration can show persisted startup. It does
  not prove installation and supported setup from empty state. A reused broker shows
  reuse only. Neither alone proves a completed approval.
- A startup failure is not a human decision. It creates no request and returns no
  human outcome.
- Do not edit stored product data, ownership records, or credential files by hand. Do
  not repair, delete, replace, or take over uncertain ownership. Do not start a second
  broker or poller for the same bot. If a legacy or mismatched broker is running, stop
  it through its own supported foreground interface, then run `proceed-mcp start`. If
  ownership is uncertain, leave the state and record untouched and report the blocker.
- Keep token values and request capabilities out of arguments, client configuration,
  repository files, product state, logs, and tool output. Do not inspect a credential
  store, and do not ask the human to paste a token or capability into the
  conversation. A changed credential needs a supported stop and a new start. Do not
  copy stored data or replay an old outcome to bypass a missing prerequisite.
- This candidate guidance describes the explicit `proceed-mcp start` and attach-only
  client lifecycle. That lifecycle is not part of the published `0.1.0-preview.12`
  source version. Installed first use, live host startup, Telegram delivery, real
  client approval and physical reboot remain unverified.
- Current limits: no native permission answers or automated native permission replies.
  The optional trusted enrolled operator choice is request-bound and is not support for
  native permission prompts. There is no Events delivery, no automatic post-timeout
  continuation, no completed `doctor` guarantee, and no delivery `retry`. Do not
  promise them.

## First harmless use

- The operator completes supported setup first: initialize state, add a transport
  principal, provision the token privately, run `proceed-mcp start` in a foreground
  terminal, and complete `proceed-mcp pair` against that ready broker. Setup, skill
  loading, token provisioning, pairing and a local connection never send an approval
  question.
- Propose a clearly labeled test that performs no consequential action, no shell
  command, and no file modification. Send the test question only after the operator
  authorizes it separately from setup.
- Prepare the request, retain `request_handle`, `request_id` and `request_capability`
  privately before `request_approval`, and keep that call and its transport active.
- Ask the paired human to select Approve in Telegram while the waiting call is
  active. Check that the original call returns the matching request and `approved`
  outcome, acknowledge the matching `decision_id`, and, after the confirmation, give
  a capability-free receipt with the request ID and outcome.
- If acknowledgement fails, do not claim confirmation. A timeout is not a successful
  active-wait demonstration. Follow the recovery guidance above instead of repeating
  the question.

## Truthful reporting

- Report what the tool actually returned. Never fabricate a human decision,
  self-approve a request, or automate an answer to a native permission prompt.
- State uncertainty as blocked or unverified, and name the missing prerequisite.
