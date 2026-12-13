# proceed-mcp

**Answer your agent's approval questions from Telegram, not just the terminal.**

Useful agents sometimes need your judgment before taking the next step. Proceed sends their questions to your private Telegram chat, so you do not have to watch the terminal constantly.

Proceed is a Model Context Protocol (MCP) server for agent apps that can launch local stdio MCP servers, not an OpenCode-only plugin. You tell your agent when to ask. Proceed does not automatically intercept tools or enforce the app's native permissions. Setup for OpenCode V2, OpenAI Codex CLI and Anthropic Claude Code is in [Connect an MCP client](#connect-an-mcp-client).

## When it helps

- Before deploying, the agent asks you to approve the target and timing.
- When work needs to go beyond the agreed scope, the agent asks before making those changes.
- Before spending money or deleting data, the agent asks for explicit approval.

## How it works

The agent requests approval -> you answer in Telegram -> the decision returns to the same waiting MCP call while it remains active. Proceed records the outcome. The agent, not Proceed, performs any approved action under its normal permissions.

Only **Approve** authorizes the requested action. **Reject** does not authorize it. **Respond** supplies instructions, not approval, even if you type "yes".

**Preview limits:** a timeout can end the wait without cancelling the request. Recorded outcomes remain retrievable, but answering later cannot wake the agent. See [Limits](#limits).

This guide describes the current source candidate. The install example keeps the current source-version pin `0.1.0-preview.12`; check that this exact version is available from npm before installing. The explicit `proceed-mcp start` and attach-only client lifecycle in this guide is a candidate change that is not part of the `0.1.0-preview.12` source version.

Package: [@meshimize/proceed-mcp](https://www.npmjs.com/package/@meshimize/proceed-mcp)

## Install

```console
npm install --global @meshimize/proceed-mcp@0.1.0-preview.12
proceed-mcp --help
```

Install the exact version so you get the behavior described here. Installation is an ordinary npm global install. It does not ask for or store the Telegram token. State, keys and the token file stay outside the package, so an upgrade preserves them.

If `proceed-mcp` is not on `PATH`, run the entry point directly. `npm root --global` prints the global root, and the entry point is `<npm-global-root>/@meshimize/proceed-mcp/bin/proceed-mcp.js`.

## Requirements

- Node.js 24 or newer.
- One dedicated Telegram bot and one private chat with that bot. Do not configure a webhook or run another poller against the bot.
- The broker and the MCP client on the same machine. You can answer from a phone anywhere.
- A state directory outside repositories and the npm installation, on local storage. Proceed relies on ordinary file creation, atomic rename and flushing, which not every network or virtual filesystem supports.
- On POSIX, the state directory and its files need owner-only permissions. On Windows, ordinary OS file access is enough: Proceed applies no custom permission checks, inheritance requirements or repair, and the security of your account's files is your responsibility.

The Telegram token has separate, ordinary plaintext storage. It has no token-specific permission requirement on either platform.

## Telegram token

`telegram provision` reads one token through private terminal input and writes it once to a separate plaintext file. The default destination is `<home>/.proceed-mcp-credentials/<state-key>/telegram.token`, where `<state-key>` is derived from the state directory. Keep the file outside repositories, product state, package directories and harness configuration.

**The token file is ordinary plaintext.** It is not encrypted. Proceed does not restrict it to your account, creates it with ordinary OS defaults and performs no token-specific permission checks or repairs. Any principal whose OS access permits reading it can obtain the token, including administrators, other processes and backups.

Provisioning is create-only. It refuses an existing file instead of overwriting it. To use another location, pass an absolute local `--telegram-token-file` path to provisioning, then set `PROCEED_TELEGRAM_TOKEN_FILE` to that same path for every `proceed-mcp start`.

`proceed-mcp start` selects one source in this order: `PROCEED_TELEGRAM_TOKEN_FILE` (an absolute file path), then a nonempty `PROCEED_TELEGRAM_BOT_TOKEN` in the launch environment, then the default file. A selected source that fails does not fall back to another. To use the default file, remove any higher-priority token from the actual launch environment.

Only broker startup loads the token. The MCP adapter does not read it, and a matching running broker is reused without reading it. After provisioning, normal broker starts need no token in the harness environment or configuration. Never put the token in command arguments, an MCP `environment` block, a repository file, product state, a log or tool output.

To replace the token, stop the broker, provision a new file at a new path, and select that path with `PROCEED_TELEGRAM_TOKEN_FILE` on later starts. Changing a launch environment does not change a running broker.

## First-time setup

Do this once for a new installation. The management commands accept `--state-dir`. `proceed-mcp start` takes no flags: it reads `PROCEED_STATE_DIR`, then the default `<home>/.proceed-mcp`. When you use a custom state directory, set `PROCEED_STATE_DIR` to the same absolute path in the terminal that runs `start`. Keep state and keys outside the repository and npm installation.

These steps create the prerequisites for a request. They send no approval question and prove no Telegram delivery.

If a working setup already exists, skip these steps. `init`, `owner add` and `pair` create state and pairing, so rerunning them is not a repair. Existing state, keys and pairing remain usable after an upgrade on either platform, with no migration, reset or re-pairing.

### 1. Create state

```console
proceed-mcp init --state-dir <absolute-state-dir>
```

`init` writes `config.json`, a local control credential and an empty journal. On POSIX it makes the state directory and files owner-only. On Windows it uses ordinary OS defaults. It refuses to overwrite existing state and never prints a credential value.

### 2. Add one owner

```console
proceed-mcp owner add <owner-id> --label "<display-label>" --state-dir <absolute-state-dir>
```

`<owner-id>` must match `[a-z0-9_-]{1,64}`. The label is display-only and appears in Telegram. Owner records are immutable. The owner is the transport principal the MCP adapter uses.

### 3. Create a bot and provision the token

Create a bot with @BotFather and keep its token private. Use it only for this broker.

```console
proceed-mcp telegram provision --state-dir <absolute-state-dir>
```

The prompt does not echo input and the token is never printed. Provisioning success means only that the file was written locally. It does not prove Telegram validity, pairing or approval.

If private terminal input is unavailable, the existing `--token-stdin` route accepts bounded input from a trusted nonterminal source. Do not put the token in an argument.

### 4. Start the broker

Run the broker in a foreground terminal and leave it running:

```console
proceed-mcp start
```

`start` takes no flags. It reads `PROCEED_STATE_DIR`, then the default `<home>/.proceed-mcp`, and runs the secure broker in that terminal until you press Ctrl+C or run the supported stop command. If you used a custom `--state-dir` above, set `PROCEED_STATE_DIR` to the same absolute path before you run it. Startup prints the local broker URL and state directory. A ready listener is not a completed approval.

### 5. Pair the private chat

With the broker still running, open a second terminal:

```console
proceed-mcp pair --state-dir <absolute-state-dir>
```

`pair` attaches to that ready broker and prints a one-use code that expires after five minutes. It never starts a broker. If the broker is stopped, `pair` fails with `BROKER_UNAVAILABLE` and tells you to run `proceed-mcp start`. In the private chat with the bot, send `/start`, then exactly `/pair <code>` before expiry. Group chats and malformed commands do not pair. `/start` alone grants nothing. Only the first pairing succeeds and there is no in-chat re-pair.

## Connect an MCP client

Proceed is one local stdio server. Each client below launches the same executable against the same state directory, so installation, `init`, `telegram provision` and `pair` stay one-time steps. The configured adapter never starts the broker. Run `proceed-mcp start` in a foreground terminal first, and the adapter attaches to that matching ready broker. If no broker is running, a broker-dependent call fails with `BROKER_UNAVAILABLE` and tells you to run `proceed-mcp start`. If a broker is starting, the call can wait up to 150 seconds for readiness, and your client may time out sooner. A startup error is never a human decision.

If `proceed-mcp` is not on `PATH`, use `node` plus the absolute entry point from [Install](#install) in place of the single `proceed-mcp` command.

### One bot per broker

You can use one bot for several OpenCode sessions on the same computer. Point each session at the same `--state-dir`, so the sessions reuse one local broker, one bot and one private chat. That broker owns the bot.

Use a different BotFather bot and token for a broker on another computer, even when the same person pairs both bots from one Telegram account. Do not copy the token file to another computer. Do not point a broker on another computer at the same bot. Two brokers that poll one bot compete for its updates. They conflict, and an approval answer can reach the wrong broker.

Closing a client does not stop the broker. The broker keeps running in its foreground terminal until you press Ctrl+C there or run `proceed-mcp stop`, as described in [State and privacy](#state-and-privacy).

### One owner per client

An owner is the transport principal an MCP adapter authenticates as, not a person, a second bot or a second pairing. Your clients share one broker, one bot and one private chat. Give each client its own owner id so their adapter credentials stay separate:

- OpenCode V2: `opencode`.
- OpenAI Codex CLI: `codex`.
- Anthropic Claude Code: `claude`.

`owner add` refuses while a broker ownership record exists for this state directory. Run the supported stop command first, then add only the owners you need:

```console
proceed-mcp stop --state-dir <absolute-state-dir>
proceed-mcp owner add codex --label "Codex CLI" --state-dir <absolute-state-dir>
```

`stop` reports `No broker is running for this state directory.` when none is reachable. Only that report lets you skip the `stop` line and run `owner add` alone. A closed client or an absent process is not that report. Repeat `owner add` with the owner id for each client you use.

Each call creates one owner record and one owner credential and starts nothing. Do not put an owner credential, the bot token or a password in any client configuration. The broker alone loads the Telegram token.

In the JSON and TOML examples below, write a Windows state path with forward slashes, for example `C:/Users/you/proceed-mcp-state`.

### Non-default token file

The examples below assume the default token file, so they need no extra option. If you provisioned with `--telegram-token-file <absolute-token-file>`, that path is not the default. Set `PROCEED_TELEGRAM_TOKEN_FILE` to that same absolute path for every `proceed-mcp start`. It is a file path, never the token value.

Do not add a token option to the MCP client entry. Clients attach to the broker and never read the token. Only the broker start loads the token file.

A running broker that already loaded the path is reused without reading the file again. The next start after that broker stops must receive the same selection, or another selected source, because a selected source that fails does not fall back.

### OpenCode V2

Add one global local server to `~/.config/opencode/opencode.jsonc`, or to `$XDG_CONFIG_HOME/opencode/opencode.jsonc` when `XDG_CONFIG_HOME` is set:

```json
{
  "$schema": "https://opencode.ai/config.json",
  "mcp": {
    "servers": {
      "proceed": {
        "type": "local",
        "command": [
          "proceed-mcp",
          "mcp",
          "--owner",
          "opencode",
          "--state-dir",
          "<absolute-state-dir>"
        ],
        "codemode": false
      }
    }
  }
}
```

Keep every existing entry under `mcp.servers`. `codemode: false` exposes the five Proceed tools directly instead of through Code Mode. Global configuration applies to all projects, so do not add a second `proceed` entry to a project `opencode.jsonc`.

No API key, provider credential or password is needed in this entry. The adapter connects only to the local broker.

OpenCode reloads MCP configuration after a save, and `/reload` forces a full reload. Check the server with `opencode mcp list` or `/mcps`. Official reference: [OpenCode MCP servers](https://opencode.ai/docs/mcp-servers).

### OpenAI Codex CLI

Add one user-level server to `~/.codex/config.toml`, creating the file if it does not exist:

```toml
[mcp_servers.proceed]
command = "proceed-mcp"
args = ["mcp", "--owner", "codex", "--state-dir", "<absolute-state-dir>"]
```

Keep your other tables and settings. Codex CLI, the IDE extension and the desktop app on this host share this file, so the entry is needed once. Do not also add `proceed` to a project `.codex/config.toml`. Start a new Codex session so it loads the file and starts the server. Official reference: [OpenAI Codex MCP](https://developers.openai.com/codex/extend/mcp).

### Anthropic Claude Code

Add one user-scoped stdio server, which stays private and applies to all your projects:

```console
claude mcp add --scope user --transport stdio proceed -- proceed-mcp mcp --owner claude --state-dir <absolute-state-dir>
```

Everything after `--` is passed to Proceed unchanged. This writes to `~/.claude.json`; do not also add `proceed` to a project `.mcp.json`. Start a new Claude Code session, then check with `claude mcp list` or `/mcp`. Official reference: [Claude Code MCP](https://code.claude.com/docs/en/mcp).

### Load the Proceed skill

The npm package and the MCP entry above install the Proceed tools only. They do not install the agent skill, which is separate guidance that tells an agent when and how to use those tools.

Source: [skills/proceed/SKILL.md](https://github.com/renl/proceed-mcp/blob/main/skills/proceed/SKILL.md) on `main`.

Installation and loading are separate from MCP server installation and connection. Load the skill after [First-time setup](#first-time-setup) and a working client connection. Then follow [First harmless approval](#first-harmless-approval) for one test request.

If your client already lists a suitable `proceed` skill, use it and skip this step. Otherwise install one copy in the scope that fits your setup: user or global for every project on the machine, or project-local for one repository.

| Client | User or global | Project-local | Official reference |
|---|---|---|---|
| OpenCode V2 | `~/.config/opencode/skills/proceed/SKILL.md` | `.opencode/skills/proceed/SKILL.md` | [OpenCode skills](https://opencode.ai/docs/skills) |
| OpenAI Codex CLI | `~/.agents/skills/proceed/SKILL.md` | `.agents/skills/proceed/SKILL.md` | [Codex skills](https://developers.openai.com/codex/skills) |
| Anthropic Claude Code | `~/.claude/skills/proceed/SKILL.md` | `.claude/skills/proceed/SKILL.md` | [Claude Code skills](https://code.claude.com/docs/en/skills) |

Keep the folder name `proceed`, the file name `SKILL.md` and the `name` and `description` frontmatter, so the client discovers the skill as `proceed`. Copying the repository file as-is is a reasonable starting point, but you can adapt the guidance to your setup or keep a reviewed copy you already have. Install one copy per client unless you intend an override.

Clients discover a skill in two ways. A client can advertise it from its `description` text, so the model can propose it, and you can also load it explicitly. Advertising is a model suggestion only. It guarantees neither automatic invocation nor that the model follows the guidance.

OpenCode V2 also reads the Claude Code and Codex paths in both scopes, so one copy under `.agents/skills` or `.claude/skills` can serve more than one client.

Precedence is client-specific. OpenCode V2 loads a project `.opencode/skills` copy over a global `~/.config/opencode/skills` copy with the same ID, while Claude Code prefers a personal copy over a project copy with the same name. Codex CLI loads user and repository copies together and does not merge same-name skills. Confirm the copy a client lists instead of assuming it prefers the global one.

Each client reads its own locations, so install the skill where that client looks, then load it once explicitly to confirm the selected copy is found:

- OpenCode V2: ask the agent to load the `proceed` skill, or mention `@proceed` in your prompt.
- OpenAI Codex CLI: mention `$proceed`, or run `/skills` to list available skills.
- Anthropic Claude Code: run `/proceed`.

The skill is guidance, not enforcement. It restates the approval flow and safety rules for the agent, while the five tools still come from the MCP server. Neither the skill nor Proceed enforces your client's permission rules, and installing the skill is not a guarantee that the model follows it. Approval remains cooperative.

### First harmless approval

Complete [First-time setup](#first-time-setup), connect your client and load the skill first. Those steps create the prerequisites: initialized state, an owner for your client, the provisioned token file, completed private pairing, a broker started with `proceed-mcp start` and a connected MCP client that attaches to it. Installation, skill loading, token provisioning, pairing, broker readiness and a local connection are separate steps. None of them alone proves a working approval or confirms that a decision reached you.

Send the test question only when you authorize it, separately from setup. Setup and skill loading never send a question.

1. Ask the agent to call `prepare_approval` with a short `session_label`. It reserves one request identity and returns `request_handle`, `request_id` and a private `request_capability`. It sends no Telegram question. Keep all three values in permitted private state before the next call.
2. Ask the agent to call `request_approval` with that handle and capability, a `client_request_id`, the action `Connection test - no action will be taken` and a distinguishing `context`. This call sends one question and waits.
3. In Telegram, select Approve for that labeled test request while the original call and the transport stay active.
4. Expect the original call to return the matching request and the `approved` resolution. Ask the agent to call `acknowledge_approval` with the `request_id`, the kept capability and the matching `decision_id`. After the confirmation, ask for a receipt with the request ID and the outcome. The receipt must not include the capability.
5. If acknowledgement fails, do not claim confirmation.

The test needs no shell command and changes no file. The steps above are expected results. You have observed proof only when the call returns them. If the five tools are absent, check the MCP entry and the client's server list first.

A timed-out wait is not an approval.

### Persisted first use after a fresh launch

Follow this order to check persisted startup and one approval for an installed version:

1. Start from [Install](#install) with no earlier state.
2. Complete [First-time setup](#first-time-setup) to create state, an owner, the token file and private pairing.
3. Stop the broker through the supported path: press Ctrl+C in its foreground terminal, or run `proceed-mcp stop --state-dir <absolute-state-dir>`. Only a clean stop prepares this check.
4. Run `proceed-mcp start` again in a foreground terminal with the same state and credential selection. Use the default token file or the same explicit `PROCEED_TELEGRAM_TOKEN_FILE` path from setup, and leave `PROCEED_TELEGRAM_BOT_TOKEN` absent when you use the file. Restart keeps the same journal and pairing, so you do not pair again.
5. Start a fresh client session with no Telegram token in its launch environment or configuration. Keep the configured state unchanged. Expect the client to attach to the ready broker without token re-entry. Confirm the connection before you continue.
6. Load the installed skill, as described in [Load the Proceed skill](#load-the-proceed-skill). Then run [First harmless approval](#first-harmless-approval) and expect the original call to return `approved`.

A cold launch with configuration that already exists can show persisted startup. It does not prove installation or supported setup from empty state. A warm reuse does not prove a cold start. A normal stop and restart do not prove recovery after a physical reboot. A timeout or a later retrieval does not prove that the original call received the decision.

### If the wait is lost

A client or transport timeout does not cancel the request. A timeout alone does not expire it either. The request stays open, and the recorded outcome remains retrievable.

In a later authorized turn, read the same request with `get_approval` using the kept `request_id` and `request_capability` under the same owner. The read applies expiry first and reports an expired request as expired. It does not wake, resume or continue the agent.

Do not prepare a replacement or ask a duplicate question only because the call was lost. If the capability is lost or the owner differs, retrieval is blocked. Report the missing prerequisite and stop. Do not use ID-only recovery, read a credential store or switch sessions.

When a read returns a terminal result with a `decision_id`, acknowledge that exact decision with `acknowledge_approval`. The retrieved outcome is known, but the receipt is unconfirmed until the matching acknowledgement succeeds. After confirmation, report a receipt with the request ID and the recovered outcome. If acknowledgement fails, report the known outcome as unconfirmed and do not claim confirmation. Do not claim that the original call completed. A read or a repeated acknowledgement is not another decision and authorizes no repeated action.

### Manual Reject and Respond checks

These checks use their own requests. They are not part of the one-approval first-use test.

- **Reject:** prepare and send one labeled test request, then select Reject in Telegram. Expect the matching request and the `rejected` resolution. Rejection does not authorize the action. Acknowledge the matching `decision_id` and give a capability-free receipt.
- **Exact Respond:** prepare and send one labeled test request, then select Respond, or send exactly `/respond <request_id> <text>`. Expect the matching request and the `responded` resolution with the exact submitted text. Text such as "yes" stays instructions only. Acknowledge the matching `decision_id` and give a capability-free receipt.

An action that still needs approval needs a new explicit approval. Respond text cannot supply it.

## Approval tools

- `prepare_approval` (optional `session_label`): reserve a request identity and a private capability. Sends no Telegram question.
- `request_approval` (`request_handle`, `request_capability`, `client_request_id`, `action`, `context`, optional `expires_in_seconds`): create or replay the request, then wait for the human outcome.
- `get_approval` (`request_id`, `request_capability`): read that request after a lost wait. It does not wake the agent.
- `cancel_approval` (`request_id`, `request_capability`): cancel that pending request.
- `acknowledge_approval` (`request_id`, `request_capability`, `decision_id`): record receipt of the matching decision. It is idempotent and creates no second decision.

Normal flow: call `prepare_approval`, call `request_approval` with the returned handle and capability, then use the returned `resolution`. If the result contains a `decision_id`, acknowledge that exact decision. Act only on `approved`, and only within your own permission rules.

- `approved`: an authorized human explicitly approved this request.
- `rejected`: an authorized human rejected it. This does not authorize the action.
- `responded`: an authorized human supplied instructions. This is not approval.
- `expired`: the deadline passed without a decision. This is not approval.
- `cancelled`: the request was cancelled. This is not approval.

In Telegram, Approve grants approval, Reject records rejection, and Respond opens a text prompt for instructions, or send exactly `/respond <request_id> <text>`. Approval-like words in Respond text stay instructions.

An optional trusted local operator can also decide that request. When a supported harness offers its genuine request-bound local operator interaction and that operator is enrolled, an explicit Approve, Reject or Respond from that operator resolves the request under the same rules. The path is optional and is not a prerequisite for Telegram first use. An ordinary client response, agent text, setup, enrollment or a reported channel or route eligibility is not a decision, proof of delivery or evidence of client qualification.

Keep `request_capability` private. Under the same owner, it authorizes later `get_approval`, `cancel_approval` and `acknowledge_approval` calls for that one request. Never put it in Telegram, assistant messages, logs, `session_label`, `action` or `context`, because those text fields are shown in the Telegram question.

A client or transport timeout does not cancel the request. `delivery_state` describes reporting, not the decision. `proceed-mcp status` shows the current state. Follow [If the wait is lost](#if-the-wait-is-lost) to read the same outcome later.

## State and privacy

State, keys and the token file live outside the package and the repository. The platform rules for file privacy differ.

- On POSIX, the state directory, `config.json`, `credentials/control.token`, `credentials/owner.<owner-id>.token`, channel keys, operator keys and `journal.log` must stay owner-only. If Proceed cannot confirm that, it refuses the operation. Do not weaken it.
- On Windows, Proceed uses ordinary OS file access for the state directory, journals, broker ownership records, control and owner credentials, channel keys and operator keys. It does not check, require or repair ACLs, ownership, inheritance, modes or volume type. What remains is ordinary I/O safety: file or directory type, path identity and storage separation. Anyone your OS lets read those files can obtain their authority, and anyone it lets write approval records can tamper with them. Authentication and TLS do not prevent that.
- On both platforms, Proceed refuses create collisions, flushes writes before reporting success and refuses the operation when these checks fail.
- `journal.log` records request text, decisions and timestamps. Treat the state directory as sensitive local data.
- The token file is separate and ordinary plaintext, as described above. It has no token-specific protection on either platform.
- The broker listens only on `127.0.0.1`. The adapter and the `pair`, `status` and `stop` commands require its TLS-secured local channel and local credentials. Closing a client does not stop the shared broker. Use `proceed-mcp stop --state-dir <dir>` when you want it stopped.
- Back up only while the broker is cleanly stopped. Copy the whole state directory after `stop` confirms. Do not delete a lock or journal to get past a failure. Proceed does not remove a stale lock automatically.
- Other processes running as the same account, administrators and backups can read POSIX-protected state too. Owner-only modes are not isolation between processes of one account.

## Optional: launch environment

If you cannot provision a token file, supply `PROCEED_TELEGRAM_BOT_TOKEN` privately in the environment that starts the broker. This mode is for advanced or one-off use. The token is not persisted and must be supplied again for each fresh broker start. `proceed-mcp start` uses that token when `PROCEED_TELEGRAM_TOKEN_FILE` is absent. Supply it through the trusted process environment, never through harness JSON, a repository file, product state or a log. A provisioned file avoids recurring entry. Clients attach and never receive the token.

```console
proceed-mcp start
```

The explicit-flag secure foreground route remains available. Start it with the environment token already set:

```console
proceed-mcp serve --secure-local --state-dir <absolute-state-dir>
```

`--secure-local` gives the MCP adapter the secure local channel it requires. A foreground `serve` reads only the environment token and does not load the default token file. To start it from a provisioned file, name that file and the same state directory explicitly:

```console
proceed-mcp serve --secure-local --telegram-token-file <absolute-token-file> --state-dir <absolute-state-dir>
```

`serve` refuses `--telegram-token-file` together with a nonempty `PROCEED_TELEGRAM_BOT_TOKEN`, so choose one source. That rejection applies to `serve` only. `start` has no token flag: it selects `PROCEED_TELEGRAM_TOKEN_FILE`, then `PROCEED_TELEGRAM_BOT_TOKEN`, then the default file, and does not fall back after a failed selection.

## Common errors

- `TELEGRAM_CREDENTIAL_UNAVAILABLE`: the selected token source is missing, empty or unusable. For `proceed-mcp start`, `PROCEED_TELEGRAM_TOKEN_FILE` takes precedence over `PROCEED_TELEGRAM_BOT_TOKEN`, which takes precedence over the default file. Proceed does not fall back to another source.
  - To provision a file, use the normal private prompt in `proceed-mcp telegram provision` in a trusted, unrecorded terminal.
  - If the selected file is missing, provision it at the selected destination. For an explicit path, pass that same path to provisioning with `--telegram-token-file`.
  - If the selected file exists but is empty or invalid, leave it untouched. Provisioning creates files and never overwrites them. Provision to a new absolute path outside repositories, product state, package directories and harness configuration. Use `--telegram-token-file` for provisioning and set `PROCEED_TELEGRAM_TOKEN_FILE` to the same path for the next `proceed-mcp start`.
  - If no explicit file was selected, you can use [launch environment mode](#optional-launch-environment) instead. Supply `PROCEED_TELEGRAM_BOT_TOKEN` privately through the trusted launch environment on the next attempt.
- `TELEGRAM_CREDENTIAL_EXISTS`: provisioning never overwrites. Choose another destination.
- `BROKER_UNAVAILABLE`: check initialized state, owner setup and a matching state directory, then run `proceed-mcp start` in a foreground terminal. A client never starts the broker.
- `STATE_NOT_INITIALIZED`: run `init` first.
- `PROTECTION_UNVERIFIED` or `PROTECTION_UNAVAILABLE`: a required storage path, file type, file identity or write condition cannot be confirmed. Use a local directory you control, and on POSIX keep state and keys owner-only. Do not bypass the check.
- `NOT_PAIRED`: complete `/pair` before creating a request.
- `NOT_FOUND`: wrong owner, state directory or capability, or an unused handle.
- `DECISION_MISMATCH`: the request is not terminal, or the `decision_id` does not match.
- `INVALID_ARGUMENT` or `PREREQUISITE_UNAVAILABLE` during provisioning: input was cancelled, ended early, passed the 60-second deadline, was invalid, or private input was unavailable. Retry in a trusted terminal or use `--token-stdin`.
- Telegram processing stopped: check the token privately, confirm no webhook or second poller owns the bot, then stop the broker and restart it.

Exit codes are `0` for completion, `2` for invalid arguments or configuration, `3` for an unavailable prerequisite and `4` for a storage or integrity failure.

## Limits

- An earlier Windows OpenCode run exercised a Telegram Approve returning to the waiting call before this version changed Windows storage to ordinary OS access and moved broker start to the explicit `proceed-mcp start` command. That run does not verify this version's foreground start, attach-only clients, Windows storage path or restart flow, which have portable unit-test coverage only. Native Windows first use, physical reboot, real Telegram delivery for this version, other platforms and other clients remain unverified. Optional TUI operation remains unverified.
- Expected results in this guide are not observed proof. Installation, provisioning, pairing, a ready broker or a local connection alone does not prove a completed approval. A normal stop and restart do not prove recovery after a physical reboot. A later retrieval with the retained capability can recover an outcome, but it does not prove that the original call received it. The hands-on first-use demonstration for this guide is scheduled after deployment of the complete program preview.
- Automated coverage is unit-level. Native filesystem behavior, POSIX enforcement, terminal privacy and general platform compatibility remain unqualified. Other decision paths and failure cases are not covered by these checks.
- One paired Telegram human and one bot token per broker, and one broker per state directory. A separate owner is a separate transport principal, not another human or bot.
- The product does not execute actions and does not enforce your client's permission rules. Approval is cooperative.
- A client timeout does not cancel the request. There is no automatic continuation after a timeout, no session reattachment and no agent wake-up from retrieval.
- Token provisioning is create-only. There is no overwrite, rotation or deletion command, so replacing a token means choosing a new destination and selecting it for every `proceed-mcp start`.
- Client setup follows each vendor's documented local stdio configuration for OpenCode V2, OpenAI Codex CLI and Anthropic Claude Code. The Codex CLI and Claude Code entries are documented, not runtime verified, and no broader compatibility is claimed.

## License

MIT, copyright 2026 Ng Cheng Leong.
