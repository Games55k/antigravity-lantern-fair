#!/usr/bin/env node
// Antigravity Sidecar entry point for 上元灯市 (Antigravity Lantern Fair).
// Runs the CDP skin injector daemon and, when a web UI port is assigned by
// Antigravity (ANTIGRAVITY_SIDECAR_WEB_PORT) or local dev (AG_LANTERN_UI_PORT),
// serves the Aux Pane settings web UI in the same process.

import { startWatchDaemon } from '../../src/inject.ts';
import { isValidPort, startPanelServer, type PanelServer } from './panel-server.ts';

const rawPort = process.env.ANTIGRAVITY_SIDECAR_WEB_PORT || process.env.AG_LANTERN_UI_PORT || '';
const webUiPort = isValidPort(rawPort) ? Number(rawPort) : null;

let panel: PanelServer | null = null;
const daemon = startWatchDaemon({
  managedBySidecar: isValidPort(process.env.ANTIGRAVITY_SIDECAR_WEB_PORT) ||
    Boolean(process.env.ANTIGRAVITY_LS_ADDRESS && process.env.PLUGIN_ROOT),
  webUiPort,
  onShutdown: async () => {
    await panel?.close?.();
  },
});

if (webUiPort && await daemon.ready) {
  try {
    panel = await startPanelServer({
      port: webUiPort,
      useSdk: Boolean(process.env.ANTIGRAVITY_SIDECAR_WEB_PORT),
      getLiveStatus: () => daemon.getLiveStatus(),
      onConfigChanged: () => daemon.wake(),
      onTriggerFirework: () => daemon.triggerFirework(),
    });
    console.log(`[lantern-fair] Settings panel listening on 127.0.0.1:${panel.port} (${panel.mode})`);
  } catch (err) {
    console.error('[lantern-fair] Failed to start settings panel:', err instanceof Error ? err.message : err);
  }
}

await daemon.done;
