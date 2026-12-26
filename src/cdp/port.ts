// Cross-platform Antigravity CDP port discovery, plugin state & verified PID lock (zero dependencies).
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { ROOT_DIR, samePath } from '../node-runtime.ts';
import { DEFAULT_CONFIG, normalizeConfig, isRecord, type Config } from '../shared/config.ts';

export { DEFAULT_CONFIG, normalizeConfig, ROOT_DIR };

type HostOptions = { hostConfigPath?: string; rootDir?: string; pluginKeys?: string[] | null };
export type LockInfo = {
  pid: number;
  token: string;
  startedAt: number;
  cdpPort: number | null;
  webUiPort: number | null;
  managedByHost: boolean;
  rootDir: string;
  legacy: boolean;
};

export const PLUGIN_NAME = 'antigravity-lantern-fair';
export const PLUGIN_DIR = path.join(os.homedir(), '.gemini', 'config', 'plugins', PLUGIN_NAME);

const STATE_ROOT = path.join(os.homedir(), '.gemini', 'antigravity');
const HOST_DATA_DIR = path.join(STATE_ROOT, 'plugin_data', PLUGIN_NAME);
const OLD_DATA_DIR = path.join(STATE_ROOT, 'sidecar_data', PLUGIN_NAME);

export function resolveDataDir(env = process.env, rootDir = ROOT_DIR) {
  if (env.AG_LANTERN_DATA_DIR) return path.resolve(env.AG_LANTERN_DATA_DIR);
  if (env.PLUGIN_DATA) {
    const resolved = path.resolve(env.PLUGIN_DATA);
    if (
      (env.PLUGIN_ROOT && samePath(env.PLUGIN_ROOT, rootDir)) ||
      path.basename(resolved) === PLUGIN_NAME
    ) {
      // Older installers exported the standalone path as PLUGIN_DATA.
      return samePath(resolved, OLD_DATA_DIR) ? HOST_DATA_DIR : resolved;
    }
  }
  return HOST_DATA_DIR;
}

export const DATA_DIR = resolveDataDir();
// A custom development/test directory must never probe a different installation.
const useLegacyData = samePath(DATA_DIR, HOST_DATA_DIR) && !process.env.AG_LANTERN_DATA_DIR;
export const DATA_DIRS = useLegacyData ? [DATA_DIR, OLD_DATA_DIR] : [DATA_DIR];
export const PID_FILE = path.join(DATA_DIR, 'daemon.lock.json');
export const LEGACY_PID_FILE = path.join(ROOT_DIR, '.daemon.pid');
export const LOCK_PATHS = [
  ...DATA_DIRS.map(dir => path.join(dir, 'daemon.lock.json')),
  ...(useLegacyData ? [LEGACY_PID_FILE] : []),
  ...(useLegacyData && !samePath(ROOT_DIR, PLUGIN_DIR) ? [path.join(PLUGIN_DIR, '.daemon.pid')] : []),
];
export const LOG_FILE = path.join(DATA_DIR, 'daemon.log');
export const HOST_CONFIG_PATH = path.resolve(
  process.env.AG_HOST_CONFIG_PATH || path.join(os.homedir(), '.gemini', 'config', 'config.json')
);

const DEFAULT_CONFIG_PATH = path.join(ROOT_DIR, 'config.example.json');
export const USER_CONFIG_PATH = path.join(DATA_DIR, 'config.json');
const OLD_CONFIG_PATH = path.join(OLD_DATA_DIR, 'config.json');
const LOCAL_CONFIG_PATH = path.join(ROOT_DIR, 'config.json');

export function resolvePortFile(env = process.env) {
  if (env.AG_DEVTOOLS_PORT_FILE) return path.resolve(env.AG_DEVTOOLS_PORT_FILE);
  const home = os.homedir();
  const appData =
    process.platform === 'darwin'
      ? path.join(home, 'Library', 'Application Support')
      : process.platform === 'win32'
        ? env.APPDATA || path.join(home, 'AppData', 'Roaming')
        : env.XDG_CONFIG_HOME || path.join(home, '.config');
  return path.join(appData, 'Antigravity', 'DevToolsActivePort');
}

export function readCdpPort(
  portFile = resolvePortFile(),
  env = process.env,
  fallbackPort: number | null = null
) {
  if (env.AG_CDP_PORT) {
    const p = Number.parseInt(env.AG_CDP_PORT, 10);
    if (Number.isInteger(p) && p > 0 && p <= 65535) return p;
  }
  try {
    const raw = fs.readFileSync(portFile, 'utf8');
    const firstLine = raw.split(/\r?\n/)[0]?.trim() || '';
    const p = Number.parseInt(firstLine, 10);
    if (Number.isInteger(p) && p > 0 && p <= 65535) return p;
  } catch {}
  const fb = Number(fallbackPort);
  return Number.isInteger(fb) && fb > 0 && fb <= 65535 ? fb : null;
}

const configCache = new Map<string, { key: string; value: Config }>();

function statKey(filePath: string) {
  try {
    const s = fs.statSync(filePath);
    return `${s.mtimeMs}:${s.size}`;
  } catch {
    return 'missing';
  }
}

export function readConfig(configPath: string | null = null): Config {
  // Prefer the host config as a whole. Never mix in stale standalone overrides.
  const userConfig = useLegacyData && !fs.existsSync(USER_CONFIG_PATH) ? OLD_CONFIG_PATH : USER_CONFIG_PATH;
  const candidates = configPath
    ? [DEFAULT_CONFIG_PATH, configPath]
    : [DEFAULT_CONFIG_PATH, LOCAL_CONFIG_PATH, userConfig];
  const cacheId = candidates.join('|');
  const key = candidates.map(statKey).join('|');
  const hit = configCache.get(cacheId);
  if (hit && hit.key === key) return { ...hit.value };

  let base = { ...DEFAULT_CONFIG };
  for (const candidate of candidates) {
    try {
      if (!fs.existsSync(candidate)) continue;
      const parsed: unknown = JSON.parse(fs.readFileSync(candidate, 'utf8'));
      if (isRecord(parsed)) {
        base = normalizeConfig(parsed, base);
      }
    } catch {
      // Ignore malformed optional override and fall back cleanly
    }
  }
  base = normalizeConfig(base, DEFAULT_CONFIG);
  if (configCache.size > 16) configCache.clear();
  configCache.set(cacheId, { key, value: base });
  return { ...base };
}

export function writeConfig(patch: unknown = {}, configPath = USER_CONFIG_PATH) {
  const current = readConfig(configPath === USER_CONFIG_PATH ? null : configPath);
  const next = normalizeConfig(patch, current);
  writeFileAtomicSync(configPath, JSON.stringify(next, null, 2) + '\n', 0o600);
  configCache.clear();
  return next;
}

export function resetConfig(configPath = USER_CONFIG_PATH) {
  const next = { ...DEFAULT_CONFIG };
  writeFileAtomicSync(configPath, JSON.stringify(next, null, 2) + '\n', 0o600);
  configCache.clear();
  return next;
}

export function isInstalledUnderPluginsDir(rootDir = ROOT_DIR) {
  const pluginsRoot = path.resolve(path.join(os.homedir(), '.gemini', 'config', 'plugins'));
  const resolved = path.resolve(rootDir);
  const cmpRoot = process.platform === 'win32' ? pluginsRoot.toLowerCase() : pluginsRoot;
  const cmpDir = process.platform === 'win32' ? resolved.toLowerCase() : resolved;
  return cmpDir.startsWith(cmpRoot + path.sep);
}

/**
 * Strictly read-only check of Antigravity's host config.json to detect when the
 * user disables or uninstalls this plugin from the Plugins UI.
 */
export function isPluginEnabledInHostConfig({
  hostConfigPath = HOST_CONFIG_PATH,
  rootDir = ROOT_DIR,
  pluginKeys = null,
}: HostOptions = {}) {
  // If running from an installed plugin directory that has been removed on disk, treat as uninstalled.
  if (isInstalledUnderPluginsDir(rootDir) && !fs.existsSync(path.join(rootDir, 'plugin.json'))) {
    return false;
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(fs.readFileSync(hostConfigPath, 'utf8'));
  } catch {
    return true;
  }
  if (!isRecord(parsed) || !isRecord(parsed.plugins)) return true;
  const plugins = parsed.plugins;
  const dirKey = path.basename(path.resolve(rootDir));
  const keys = pluginKeys || [...new Set([PLUGIN_NAME, dirKey])];
  for (const key of keys) {
    const entry = plugins[key];
    if (!isRecord(entry)) continue;
    if (entry.enabled === false || entry.disabled === true) return false;
  }
  return true;
}

export function isPidAlive(pid: number) {
  const n = Number(pid);
  if (!Number.isInteger(n) || n <= 0) return false;
  try {
    process.kill(n, 0);
    return true;
  } catch (err) {
    return err instanceof Error && 'code' in err && err.code === 'EPERM';
  }
}

export function writeFileAtomicSync(filePath: string, content: string, mode = 0o600) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  const tmp = `${filePath}.${process.pid}.${crypto.randomBytes(4).toString('hex')}.tmp`;
  fs.writeFileSync(tmp, content, { encoding: 'utf8', mode });
  try {
    fs.renameSync(tmp, filePath);
  } catch (err) {
    try {
      fs.unlinkSync(tmp);
    } catch {}
    throw err;
  }
}

export function readLockInfo(lockPath = PID_FILE): LockInfo | null {
  try {
    const st = fs.lstatSync(lockPath);
    if (st.isSymbolicLink() || !st.isFile()) return null;
    const raw = fs.readFileSync(lockPath, 'utf8').trim();
    if (!raw) return null;
    if (raw.startsWith('{')) {
      const parsed: unknown = JSON.parse(raw);
      if (!isRecord(parsed)) return null;
      const pid = Number(parsed?.pid);
      if (!Number.isInteger(pid) || pid <= 0) return null;
      return {
        pid,
        token: typeof parsed.token === 'string' ? parsed.token : '',
        startedAt: Number(parsed.startedAt) || 0,
        cdpPort:
          Number.isInteger(Number(parsed.cdpPort)) && Number(parsed.cdpPort) > 0
            ? Number(parsed.cdpPort)
            : null,
        webUiPort:
          Number.isInteger(Number(parsed.webUiPort)) && Number(parsed.webUiPort) > 0
            ? Number(parsed.webUiPort)
            : null,
        // Older host locks recorded the panel port but no explicit owner kind.
        managedByHost: typeof parsed.managedByHost === 'boolean' ? parsed.managedByHost : Number(parsed.webUiPort) > 0,
        rootDir: typeof parsed.rootDir === 'string' ? parsed.rootDir : '',
        legacy: false,
      };
    }
    const pid = Number.parseInt(raw, 10);
    if (!Number.isInteger(pid) || pid <= 0) return null;
    return { pid, token: '', startedAt: 0, cdpPort: null, webUiPort: null, managedByHost: false, rootDir: '', legacy: true };
  } catch {
    return null;
  }
}

export function readPidFile(pidFile = PID_FILE) {
  return readLockInfo(pidFile)?.pid ?? null;
}

export type LockRecord = Omit<LockInfo, 'legacy'>;
export function writeLockInfo(lockPath: string, info: LockRecord) {
  writeFileAtomicSync(lockPath, JSON.stringify(info), 0o600);
}

export function removeLockIfOwner(lockPath: string, ownerToken: string) {
  try {
    const cur = readLockInfo(lockPath);
    if (!cur) return;
    if (ownerToken && cur.token === ownerToken) {
      fs.unlinkSync(lockPath);
    }
  } catch {}
}

// Antigravity launches every sidecar as the same Helper + SDK loader. A matching
// command is only a candidate: relative entry points also need a verified cwd.
export function isLanternDaemonCommandLine(commandLine: string) {
  const cmd = commandLine.replace(/\\/g, '/').trim();
  if (!cmd || /--type=/.test(cmd)) return false;
  const node = /(?:^|[/\s"'])(?:node|nodejs|agy-node)(?:\.exe)?["']?\s/i.test(cmd);
  const helper = /(?:^|[/"])(?:Antigravity Helper|Antigravity)(?:\.exe)?["']?\s/i.test(cmd);
  if (!node && !helper) return false;
  // macOS agy-node execs Antigravity Helper directly for standalone scripts.
  if (/(?:^|[/\s"'])sidecars\/daemon\/main\.(?:ts|mjs)["']?$/i.test(cmd) ||
      /(?:^|[/\s"'])src\/inject\.(?:ts|mjs)["']?\s+--watch(?:\s|$)/i.test(cmd)) return true;
  const sdk = /--import[=\s].*\/sidecar_sdk\/register_loader\.js["']?\s/i.test(cmd);
  return (node || sdk) && /\s["']?(?:\.\/)?main\.(?:ts|mjs)["']?$/i.test(cmd);
}

function queryProcessCwd(pid: number) {
  try {
    if (process.platform === 'linux') return fs.readlinkSync('/proc/' + pid + '/cwd');
    if (process.platform !== 'darwin') return null;
    const result = execFileSync('/usr/sbin/lsof', ['-a', '-p', String(pid), '-d', 'cwd', '-Fn'], {
      encoding: 'utf8', timeout: 2000, stdio: ['ignore', 'pipe', 'ignore'],
    });
    return result.split('\n').find(line => line.startsWith('n/'))?.slice(1) ?? null;
  } catch {
    return null;
  }
}

function queryProcessCommandLineSync(pid: number, execFn = execFileSync) {
  const n = Number(pid);
  if (!Number.isInteger(n) || n <= 0) return null;
  try {
    if (process.platform === 'linux') {
      const raw = fs.readFileSync(`/proc/${n}/cmdline`);
      return raw?.length ? raw.toString('utf8').replace(/\0+/g, ' ').trim() : '';
    }
    if (process.platform === 'win32') {
      const out = execFn('tasklist', ['/FI', `PID eq ${n}`, '/FO', 'CSV', '/NH'], {
        encoding: 'utf8',
        windowsHide: true,
        timeout: 4000,
        stdio: ['ignore', 'pipe', 'ignore'],
      });
      return String(out || '').trim();
    }
    const out = execFn('ps', ['-ww', '-p', String(n), '-o', 'command='], {
      encoding: 'utf8',
      timeout: 4000,
      stdio: ['ignore', 'pipe', 'ignore'],
    });
    return String(out || '').trim();
  } catch {
    return null;
  }
}

export function isExpectedDaemonProcess(
  pid: number,
  lockPath = PID_FILE,
  { queryCmd = queryProcessCommandLineSync, queryCwd = queryProcessCwd } = {}
) {
  const lock = readLockInfo(lockPath);
  if (!lock || lock.pid !== pid || !isPidAlive(pid)) return false;
  const root = lock.rootDir || (lock.legacy ? path.dirname(lockPath) : '');
  if (!path.isAbsolute(root)) return false;
  if (!samePath(root, ROOT_DIR) && !samePath(root, PLUGIN_DIR)) {
    // A CLI watcher may be running from a separate checkout of this plugin.
    try {
      const manifest: unknown = JSON.parse(fs.readFileSync(path.join(root, 'plugin.json'), 'utf8'));
      if (!isRecord(manifest) || manifest.name !== PLUGIN_NAME) return false;
    } catch {
      return false;
    }
  }
  const cmd = queryCmd(pid);
  if (!cmd) return false;
  if (process.platform === 'win32') {
    return /"(?:node|nodejs|agy-node)\.exe"/i.test(cmd) && Boolean(lock.token || lock.legacy);
  }
  if (!isLanternDaemonCommandLine(cmd)) return false;
  const entry = cmd.match(/\s["']?((?:\/.*\/|\.\/)?(?:(?:sidecars\/daemon\/)?main|src\/inject)\.(?:ts|mjs))["']?(?:\s+--watch)?$/)?.[1];
  if (!entry) return false;
  const cwd = path.isAbsolute(entry) ? root : queryCwd(pid);
  if (!cwd) return false;
  const expected = path.join(root, path.basename(entry).startsWith('main.') ? 'sidecars/daemon' : 'src');
  try {
    // Node resolves symlinks in import.meta.dirname, while ps retains the
    // original argument (e.g. /var vs /private/var on macOS).
    const actual = path.dirname(path.resolve(cwd, entry));
    return samePath(fs.realpathSync(actual), fs.realpathSync(expected));
  } catch {
    return false;
  }
}

export async function waitForProcessExit(pid: number, timeoutMs = 4000, pollMs = 50) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (!isPidAlive(pid)) return true;
    await new Promise((r) => setTimeout(r, pollMs));
  }
  return !isPidAlive(pid);
}
