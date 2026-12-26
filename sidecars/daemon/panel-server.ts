// Zero-dependency settings web server for the Antigravity Sidecar Aux Pane.
// Uses official sidecar_sdk when launched by Antigravity, with a strict loopback
// node:http fallback for standalone preview and isolated unit tests.

import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import {
  DEFAULT_CONFIG,
  ROOT_DIR,
  USER_CONFIG_PATH,
  readConfig,
  resetConfig,
  writeConfig,
} from '../../src/cdp/port.ts';

import { isRecord, type Config } from '../../src/shared/config.ts';
import type { FireworkResult, LiveStatus, PanelState, SavedConfig } from '../../src/shared/types.ts';

interface ApiOptions {
  configPath?: string;
  getLiveStatus?: () => LiveStatus;
  onConfigChanged?: (saved: Config) => void;
  onTriggerFirework?: () => Promise<FireworkResult>;
}

// The host provides this module at runtime. Standalone installs use node:http.
interface SidecarSdk {
  SidecarApp: new () => {
    page(path: string, handler: () => string): void;
    api(path: string, handler: (data: unknown) => unknown, method: 'GET' | 'POST'): void;
    run(): void;
  };
  Response: new (body: string, options: {
    contentType: string; headers: Record<string, string>; status?: number;
  }) => unknown;
}

interface PanelOptions extends ApiOptions {
  port?: number;
  useSdk?: boolean;
  loadSdk?: () => Promise<SidecarSdk | null>;
}

export interface PanelServer {
  mode: 'http' | 'sidecar_sdk';
  port: number;
  close(): Promise<void> | void;
}

type ConfigResult = { status: 200; body: SavedConfig }
  | { status: 400; body: { ok: false; error: string } };

const HERE = import.meta.dirname;
const LOGO_PATH = path.join(ROOT_DIR, 'assets', 'logo.svg');
const MAX_BODY_BYTES = 8192;
const LOOPBACK_HOST_RE = /^(?:127\.0\.0\.1|localhost|\[::1\])(?::\d+)?$/i;
const ALLOWED_ORIGIN_RE = /^(?:https?:\/\/(?:127\.0\.0\.1|localhost|\[::1\])(?::\d+)?|plugin:\/\/[a-z0-9._-]+)$/i;
const CSP_HEADER = "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; frame-ancestors plugin: http://127.0.0.1:* http://localhost:*";

const STATIC_ROUTES = {
  '/': { file: path.join(HERE, 'panel.html'), type: 'text/html; charset=utf-8' },
  '/panel.css': { file: path.join(HERE, 'panel.css'), type: 'text/css; charset=utf-8' },
  '/panel.js': { file: path.join(HERE, 'panel.js'), type: 'application/javascript; charset=utf-8' },
  '/logo.svg': { file: LOGO_PATH, type: 'image/svg+xml; charset=utf-8' },
};

async function importSdk(specifier: string): Promise<SidecarSdk | null> {
  const sdk = await import(specifier);
  return typeof sdk.SidecarApp === 'function' && typeof sdk.Response === 'function' ? sdk : null;
}

export async function loadSidecarSdk(): Promise<SidecarSdk | null> {
  try {
    return await importSdk('sidecar_sdk');
  } catch (err) {
    if (!isRecord(err) || (err.code !== 'ERR_MODULE_NOT_FOUND' && err.code !== 'MODULE_NOT_FOUND')) throw err;
    try {
      const resolved = createRequire(import.meta.url).resolve('sidecar_sdk');
      return await importSdk(pathToFileURL(resolved).href);
    } catch {
      return null;
    }
  }
}

export function isValidPort(value: unknown) {
  const n = Number(value);
  return Number.isInteger(n) && n > 0 && n <= 65535;
}

function readStatic(route: keyof typeof STATIC_ROUTES) {
  const entry = STATIC_ROUTES[route];
  return { body: fs.readFileSync(entry.file, 'utf8'), type: entry.type };
}

function createApiHandlers({
  configPath = USER_CONFIG_PATH,
  getLiveStatus = () => ({ running: true, attachedWindows: 0, cdpPort: null }),
  onConfigChanged = () => {},
  onTriggerFirework = async () => ({ ok: false, windows: 0 }),
}: ApiOptions = {}) {
  const readCurrentConfig = () => readConfig(configPath === USER_CONFIG_PATH ? null : configPath);

  return {
    getState(): PanelState {
      return {
        ok: true,
        config: readCurrentConfig(),
        defaults: { ...DEFAULT_CONFIG },
        status: getLiveStatus(),
        configPath,
      };
    },
    postConfig(patch: unknown): ConfigResult {
      if (!patch || typeof patch !== 'object' || Array.isArray(patch)) {
        return { status: 400, body: { ok: false, error: 'invalid_config_payload' } };
      }
      const saved = writeConfig(patch, configPath);
      try { onConfigChanged(saved); } catch {}
      return {
        status: 200,
        body: {
          ok: true,
          config: saved,
          status: getLiveStatus(),
        },
      };
    },
    postReset(): { status: 200; body: SavedConfig } {
      const saved = resetConfig(configPath);
      try { onConfigChanged(saved); } catch {}
      return {
        status: 200,
        body: {
          ok: true,
          config: saved,
          status: getLiveStatus(),
        },
      };
    },
    async postFirework() {
      const res = await onTriggerFirework();
      return {
        status: 200,
        body: {
          ok: Boolean(res?.ok),
          windows: Number(res?.windows) || 0,
        },
      };
    },
  };
}

function readJsonBody(req: http.IncomingMessage): Promise<unknown> {
  return new Promise((resolve, reject) => {
    let raw = '';
    let tooLarge = false;
    req.setEncoding('utf8');
    req.on('data', (chunk: string) => {
      raw += chunk;
      if (raw.length > MAX_BODY_BYTES) {
        tooLarge = true;
        req.destroy();
      }
    });
    req.on('end', () => {
      if (tooLarge) return reject(Object.assign(new Error('payload_too_large'), { statusCode: 413 }));
      if (!raw.trim()) return resolve({});
      try {
        resolve(JSON.parse(raw));
      } catch {
        reject(Object.assign(new Error('invalid_json'), { statusCode: 400 }));
      }
    });
    req.on('error', (err) => reject(err));
  });
}

export function createFallbackHttpServer(options: ApiOptions = {}) {
  const api = createApiHandlers(options);
  const commonHeaders = {
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
  };

  return http.createServer(async (req, res) => {
    const host = String(req.headers.host || '');
    if (!LOOPBACK_HOST_RE.test(host)) {
      res.writeHead(403, { ...commonHeaders, 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ ok: false, error: 'forbidden_host' }));
      return;
    }

    const url = new URL(req.url || '/', `http://${host}`);
    const origin = req.headers.origin ? String(req.headers.origin) : '';
    if (origin && !ALLOWED_ORIGIN_RE.test(origin)) {
      res.writeHead(403, { ...commonHeaders, 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ ok: false, error: 'forbidden_origin' }));
      return;
    }

    const sendJson = (status: number, body: unknown) => {
      res.writeHead(status, { ...commonHeaders, 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify(body));
    };

    if (req.method === 'GET') {
      if (url.pathname === '/api/state') {
        sendJson(200, api.getState());
        return;
      }
      if (url.pathname === '/preload.js') {
        res.writeHead(200, { ...commonHeaders, 'Content-Type': 'application/javascript; charset=utf-8' });
        res.end('// Standalone preview: no host sidecar bridge.\n');
        return;
      }
      if (Object.hasOwn(STATIC_ROUTES, url.pathname)) {
        const asset = readStatic(url.pathname as keyof typeof STATIC_ROUTES);
        const headers: http.OutgoingHttpHeaders = { ...commonHeaders, 'Content-Type': asset.type };
        if (url.pathname === '/') headers['Content-Security-Policy'] = CSP_HEADER;
        res.writeHead(200, headers);
        res.end(asset.body);
        return;
      }
      sendJson(404, { ok: false, error: 'not_found' });
      return;
    }

    if (req.method === 'POST') {
      if (url.pathname === '/api/config') {
        try {
          const payload = await readJsonBody(req);
          const result = api.postConfig(payload);
          sendJson(result.status, result.body);
        } catch (err) {
          const code = isRecord(err) && typeof err.statusCode === 'number' ? err.statusCode : 400;
          sendJson(code, { ok: false, error: err instanceof Error ? err.message : 'bad_request' });
        }
        return;
      }
      if (url.pathname === '/api/reset') {
        const result = api.postReset();
        sendJson(result.status, result.body);
        return;
      }
      if (url.pathname === '/api/firework') {
        const result = await api.postFirework();
        sendJson(result.status, result.body);
        return;
      }
      sendJson(404, { ok: false, error: 'not_found' });
      return;
    }

    sendJson(405, { ok: false, error: 'method_not_allowed' });
  });
}

export async function startPanelServer({
  port = Number(process.env.ANTIGRAVITY_SIDECAR_WEB_PORT || process.env.AG_LANTERN_UI_PORT || 0),
  useSdk = Boolean(process.env.ANTIGRAVITY_SIDECAR_WEB_PORT),
  loadSdk = loadSidecarSdk,
  ...apiOptions
}: PanelOptions = {}): Promise<PanelServer> {
  if (!isValidPort(port)) {
    throw new Error(`Invalid panel port: ${port}`);
  }

  const api = createApiHandlers(apiOptions);

  if (useSdk) {
    const sdk = await loadSdk();
    if (sdk) {
      const { SidecarApp, Response } = sdk;
      const app = new SidecarApp();
      const noStore = { 'Cache-Control': 'no-store' };

      app.page('/', () => readStatic('/').body);
      for (const route of ['/panel.css', '/panel.js', '/logo.svg'] as const) {
        app.api(route, () => {
          const asset = readStatic(route);
          return new Response(asset.body, { contentType: asset.type, headers: noStore });
        }, 'GET');
      }

      app.api('/api/state', () => api.getState(), 'GET');
      app.api('/api/config', (data) => {
        const res = api.postConfig(data);
        if (res.status !== 200) {
          return new Response(JSON.stringify(res.body), {
            status: res.status,
            contentType: 'application/json',
            headers: noStore,
          });
        }
        return res.body;
      }, 'POST');
      app.api('/api/reset', () => api.postReset().body, 'POST');
      app.api('/api/firework', async () => (await api.postFirework()).body, 'POST');
      app.run();
      return {
        mode: 'sidecar_sdk',
        port,
        close() {},
      };
    }
  }

  const server = createFallbackHttpServer(apiOptions);
  await new Promise<void>((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, '127.0.0.1', () => {
      server.off('error', reject);
      resolve();
    });
  });
  const addr = server.address();
  const actualPort = addr && typeof addr === 'object' ? addr.port : port;
  return {
    mode: 'http',
    port: actualPort,
    close() {
      return new Promise<void>((resolve) => {
        try {
          server.close(() => resolve());
          server.closeAllConnections?.();
        } catch {
          resolve();
        }
      });
    },
  };
}
