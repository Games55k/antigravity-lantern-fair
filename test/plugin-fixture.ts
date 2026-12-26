import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { TestContext } from 'node:test';
import { PLUGIN_NAME } from '../src/cdp/port.ts';

// All child processes use a fresh home, data directory and explicit CDP port file.
export function pluginFixture(t: TestContext) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'lantern bundle '));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const target = path.join(root, PLUGIN_NAME);
  const daemon = path.join(target, 'sidecars', 'daemon');
  const env = {
    ...process.env,
    HOME: root,
    USERPROFILE: root,
    AG_HOST_CONFIG_PATH: path.join(root, 'host.json'),
    AG_DEVTOOLS_PORT_FILE: path.join(root, 'DevToolsActivePort'),
    AG_CDP_PORT: '',
    AG_LANTERN_DATA_DIR: path.join(root, 'data'),
    ANTIGRAVITY_DATA_DIR: path.join(root, 'app'),
    ANTIGRAVITY_SIDECAR_WEB_PORT: '',
    AG_LANTERN_UI_PORT: '',
    NODE_PATH: '',
  };
  return { root, target, daemon, env };
}
