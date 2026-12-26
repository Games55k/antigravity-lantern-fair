# Agent Installation Guide · 上元灯市 (`antigravity-lantern-fair`)

> This document is written for external AI coding agents (Claude Code, Codex, Cursor, etc.). Follow the steps in order, use the structured checks below, and report the final status concisely to the user.
>
> **Note for agents running inside Antigravity itself**: Antigravity's built-in safety policy normally prohibits an agent from attaching to or injecting into its own host process via CDP. Do not attempt to bypass that boundary—instead, you may audit the code or run `npm test`, and give the user the one-line terminal command below to run in their own system shell.

## Overview & Safety Invariants

- **Architecture**: Standard Antigravity **Plugin + Sidecar** (`plugin.json` + `sidecars/daemon/sidecar.json` + `assets/logo.svg`), **zero** MCP servers, **zero** `hooks.json`, **zero** `rules/`, **zero** runtime npm dependencies. Node runs the TypeScript entry points directly. Browser JavaScript bundles are included in the repository. Skip dependency installation for normal plugin use and `npm test`.
- **Install & Data Paths**:
  - Plugin bundle (read-only after install): `~/.gemini/config/plugins/antigravity-lantern-fair/`
  - Writable state (lock, logs, optional `config.json`): `~/.gemini/antigravity/plugin_data/antigravity-lantern-fair/`
- **No host file mutation**: Never modify Antigravity's application bundle, `.asar`, host `config.json`, or conversation SQLite databases. Telemetry is strictly read-only (`readOnly: true` + `PRAGMA query_only = ON`).
- **No unsolicited restarts**: Never kill or restart Antigravity itself unless the user explicitly asks you to.
- **Dual clean uninstall**: Disabling/uninstalling in Antigravity's Plugins UI triggers daemon teardown + page-side heartbeat lease auto-cleanup (~30s fallback even on abrupt kill). CLI uninstall (`sh ./install.sh --uninstall`) stops the verified daemon, cleans all windows, and removes the plugin directory.

---

## Step 1: Locate the Repository

- If you are already inside the repository (confirm `package.json` has `"name": "antigravity-lantern-fair"`), work in the current directory.
- Otherwise, clone the repository to a temporary or local path and `cd` into it before running the commands below. (After `install.sh` copies the lean bundle into `~/.gemini/config/plugins/antigravity-lantern-fair/`, the source clone is no longer required at runtime.)

---

## Step 2: Pre-Flight Environment Check

Run these read-only checks first:

```sh
npm test
sh ./install.sh --status
```

Evaluate the results:

1. **Node.js version** must be at least 24.12.0. `install.sh` checks system Node first and then Antigravity's bundled `agy-node` against the same minimum. If neither qualifies, upgrade Node.js or the host before installing.
2. **`npm test`**: Must exit with code `0` (core tests, distribution checks, telemetry binding and lifecycle tests). If it fails, stop and report the failure.
3. **`sh ./install.sh --status`**: Outputs structured JSON:

```json
{
  "plugin": "antigravity-lantern-fair",
  "pluginDir": ".../.gemini/config/plugins/antigravity-lantern-fair",
  "pluginInstalled": false,
  "pluginEnabledInHost": true,
  "dataDir": ".../.gemini/antigravity/plugin_data/antigravity-lantern-fair",
  "cdpPort": 9222,
  "eligibleWindows": 1,
  "daemonPid": null,
  "daemonRunning": false,
  "managedByHost": false,
  "webUiPort": null,
  "sqliteReadOnlyAvailable": true,
  "latestTelemetry": { ... }
}
```

Use this decision table:

| Condition | Action |
| --- | --- |
| `pluginEnabledInHost === false` | Proceed to sync files if upgrading, then tell the user to re-enable **上元灯市 · Antigravity Lantern Fair** in Antigravity's Plugins UI (never hand-edit `~/.gemini/config/config.json`). |
| `cdpPort === null` | You may still sync the plugin files, or stop and tell the user Antigravity is not running with a CDP debugging port (`--remote-debugging-port=9222` or `AG_CDP_PORT=<port>`). Offer `npm run preview` (`http://127.0.0.1:4277/`) if they only want a browser preview. |
| `cdpPort !== null` and `eligibleWindows === 0` | Ask the user to open an Antigravity workspace window, then re-run status. |
| `cdpPort !== null` and `eligibleWindows >= 1` | Proceed to Step 3. |

> If the user specified a custom CDP port, prefix commands with `AG_CDP_PORT=<port>`.

---

## Step 3: Install & Activate

### Mode A: Antigravity Plugin + Sidecar (Recommended / Default)

- **macOS / Linux (remote one-liner, no manual clone required)**:
  ```sh
  curl -fsSL https://raw.githubusercontent.com/Games55k/antigravity-lantern-fair/main/install.sh | sh
  ```
- **macOS / Linux (from local checkout)**:
  ```sh
  sh ./install.sh
  ```
- **Windows (PowerShell)**:
  ```powershell
  npm run install:plugin
  ```
  (Equivalent to `node src/install-plugin.ts --install`; uninstall via `npm run uninstall:plugin`.)

This syncs the lean plugin bundle to `~/.gemini/config/plugins/antigravity-lantern-fair/`, leaves the Antigravity-managed process in charge, and retires legacy standalone daemons. If the host has not started the plugin yet, the installer starts a temporary daemon. The host takes over when it launches the sidecar.

### Mode B: One-Shot Inject (No Plugin Install / No Background Process)

Use only when the user explicitly asks to try once without installing a plugin:

```sh
npm run inject
```

### Mode C: Local Browser Preview Only

Use when the user only wants to preview without connecting to Antigravity:

```sh
npm run preview
```

Then report `http://127.0.0.1:4277/` to the user.

---

## Step 4: Optional Configuration

Users can toggle all options directly from the built-in **上元灯市** settings panel inside Antigravity's side pane (`+` menu → **上元灯市**), which writes to `config.json` and hot-syncs open windows immediately without restarting animations.

The panel and CLI share `~/.gemini/antigravity/plugin_data/antigravity-lantern-fair/config.json`. If this file is missing, the plugin reads the previous `~/.gemini/antigravity/sidecar_data/antigravity-lantern-fair/config.json`. Saving in the panel writes the current settings to `plugin_data` and leaves the legacy file untouched. Use `config.example.json` as a reference for new installations.

The keys `marketScene`, `marketHour` and `marketWeather` default to `"auto"` and can be set independently. Use `"classic"` for the original street or `"spring"`, `"summer"`, `"autumn"` or `"winter"` for a fixed season. The weather choices are `"clear"`, `"mist"`, `"rain"` and `"snow"`. The `seasonEffects` switch controls seasonal animations.

Other settings include `enabled`, `lightWarmBackground`, `sparksEnabled`, `fireworksEnabled`, `contextMeterEnabled`, `cacheGlowEnabled`, `targetFps` (`15`–`120`) and `pollIntervalMs` (`800`–`15000`). The daemon picks up changes on the next poll.

---

## Step 5: Verify Installation

- **For Plugin + Sidecar (Mode A)**:
  ```sh
  sh ./install.sh --status
  ```
  Success criteria:
  - `pluginInstalled` is `true` and `pluginEnabledInHost` is `true`.
  - `daemonRunning` is `true` and `daemonPid` is a positive integer.
  - `eligibleWindows >= 1`. For a hosted sidecar, `managedByHost` is `true` and `webUiPort` reports the settings panel port.
  - For diagnostics, check `~/.gemini/antigravity/sidecar_data/antigravity-lantern-fair/daemon/logs/sidecar.log` for the hosted sidecar or `daemon.log` under `dataDir` for the installer fallback.

- **For One-Shot Inject (Mode B)**:
  - Command exited `0` and stdout includes `"ok":true` with `"mounted":true` or `"reused":true`.

Report to the user:
1. Plugin install path (`~/.gemini/config/plugins/antigravity-lantern-fair/`) and active window count.
2. How to customize settings: open **上元灯市** from Antigravity's side pane (`+` menu) to toggle the light-mode warm background and all visual effects live.
3. How to disable/uninstall anytime: toggle/uninstall **上元灯市** in Antigravity's Plugins UI, or run `sh ~/.gemini/config/plugins/antigravity-lantern-fair/install.sh --uninstall` (add `--purge-data` to also clear logs/config).

---

## Uninstall / Troubleshooting

- **Complete CLI uninstall** (stops verified daemon, cleans all windows, removes plugin directory):
  ```sh
  sh ~/.gemini/config/plugins/antigravity-lantern-fair/install.sh --uninstall
  ```
- **Also purge saved config and logs**:
  ```sh
  sh ~/.gemini/config/plugins/antigravity-lantern-fair/install.sh --uninstall --purge-data
  ```
- **Custom port file path**: Set `AG_DEVTOOLS_PORT_FILE=/path/to/DevToolsActivePort` or `AG_CDP_PORT=<port>`.
