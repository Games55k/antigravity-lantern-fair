// Minimal zero-dependency Chrome DevTools Protocol (CDP) WebSocket transport.
// Only touches loopback 127.0.0.1 and strictly whitelisted Antigravity window pages.

import { isRecord } from '../shared/config.ts';
import type { RuntimeReply } from '../shared/types.ts';

export interface PageTarget {
  id: string;
  type: 'page';
  title?: string;
  url: string;
  webSocketDebuggerUrl: string;
}

interface EvaluateResult {
  result?: { value?: unknown };
  exceptionDetails?: { exception?: { description?: string }; text?: string };
}

interface Protocol {
  'Page.addScriptToEvaluateOnNewDocument': [{ source: string }, { identifier: string }];
  'Page.removeScriptToEvaluateOnNewDocument': [{ identifier: string }, void];
  'Runtime.evaluate': [{ expression: string; returnByValue: true; awaitPromise: false }, EvaluateResult];
}

type Pending = {
  resolve: (value: unknown) => void;
  reject: (error: Error) => void;
  timer: NodeJS.Timeout;
};

const BLOCKED_SCHEMES = [
  'devtools://',
  'data:',
  'about:',
  'chrome:',
  'chrome-extension:',
  'edge:',
  'blob:',
  'plugin:',
];

const LOOPBACK_HOSTS = new Set(['127.0.0.1', 'localhost', '[::1]', '::1']);

export function isLoopbackDebuggerUrl(wsUrl: unknown, expectedPort: number | null = null) {
  try {
    const parsed = new URL(String(wsUrl || ''));
    if (parsed.protocol !== 'ws:' && parsed.protocol !== 'wss:') return false;
    if (!LOOPBACK_HOSTS.has(parsed.hostname.toLowerCase())) return false;
    if (expectedPort != null && parsed.port !== String(expectedPort)) return false;
    return true;
  } catch {
    return false;
  }
}

export function isEligibleAntigravityPage(target: unknown, expectedPort: number | null = null) {
  if (!isRecord(target) || target.type !== 'page' || !isLoopbackDebuggerUrl(target.webSocketDebuggerUrl, expectedPort)) return false;
  const url = String(target.url || '').trim();
  const title = String(target.title || '').trim();
  if (!url) return false;
  const lowUrl = url.toLowerCase();
  if (BLOCKED_SCHEMES.some((prefix) => lowUrl.startsWith(prefix))) return false;
  if (/^(?:untitled|launchpad)$/i.test(title) || /\/launchpad(?:\.html)?(?:[?#]|$)/i.test(lowUrl)) {
    return false;
  }
  if (lowUrl.startsWith('vscode-file://') || lowUrl.startsWith('app://')) return true;
  if (lowUrl.startsWith('file://')) {
    return /workbench|antigravity/i.test(lowUrl) || /\bantigravity\b/i.test(title);
  }
  const m = /^(https?):\/\/(127\.0\.0\.1|localhost|\[::1\])(?::\d+)?(\/[^?#]*)?(?:[?#]|$)/i.exec(url);
  if (!m) return false;
  const pathname = (m[3] || '/').toLowerCase();
  if (/^\/(?:viewer(?:\/|$)|sandbox(?:\/|$)|stream(?:\/|$)|api(?:\/|$))/.test(pathname)) {
    return false;
  }
  if (/\bantigravity\b/i.test(title)) return true;
  if (m[1].toLowerCase() === 'https' && (!title || /^127\.0\.0\.1(?::\d+)?/.test(title))) {
    return true;
  }
  return false;
}

export async function listEligiblePages(port: number): Promise<PageTarget[]> {
  const res = await fetch(`http://127.0.0.1:${port}/json/list`, {
    signal: AbortSignal.timeout(2000),
  });
  if (!res.ok) throw new Error(`CDP /json/list HTTP ${res.status}`);
  const targets = await res.json();
  if (!Array.isArray(targets)) return [];
  return targets.filter((t: unknown): t is PageTarget =>
    isRecord(t) && typeof t.id === 'string' && typeof t.url === 'string' &&
    typeof t.webSocketDebuggerUrl === 'string' && (t.title == null || typeof t.title === 'string') &&
    isEligibleAntigravityPage(t, port));
}

export class CdpSession {
  private readonly ws: WebSocket;
  private nextId = 1;
  private readonly pending = new Map<number, Pending>();
  closed = false;
  onClose: (() => void) | null = null;

  constructor(ws: WebSocket) {
    this.ws = ws;

    ws.addEventListener('message', (evt) => {
      let msg: unknown;
      try {
        msg = JSON.parse(String(evt.data));
      } catch {
        return;
      }
      if (!isRecord(msg) || typeof msg.id !== 'number') return;
      const entry = this.pending.get(msg.id);
      if (!entry) return;
      this.pending.delete(msg.id);
      clearTimeout(entry.timer);
      if (msg.error) {
        const message = isRecord(msg.error) && msg.error.message;
        entry.reject(new Error(message ? String(message) : JSON.stringify(msg.error)));
      } else entry.resolve(msg.result);
    });

    const handleClose = (reason: string) => {
      if (this.closed) return;
      this.closed = true;
      for (const entry of this.pending.values()) {
        clearTimeout(entry.timer);
        entry.reject(new Error(reason || 'CDP session closed'));
      }
      this.pending.clear();
      if (typeof this.onClose === 'function') {
        try {
          this.onClose();
        } catch {}
      }
    };
    ws.addEventListener('close', () => handleClose('CDP socket closed'));
    ws.addEventListener('error', () => handleClose('CDP socket error'));
  }

  static connect(wsUrl: string, timeoutMs = 3000): Promise<CdpSession> {
    return new Promise((resolve, reject) => {
      const ws = new WebSocket(wsUrl);
      const timer = setTimeout(() => {
        try { ws.close(); } catch {}
        reject(new Error('CDP connect timeout'));
      }, timeoutMs);
      timer.unref?.();
      ws.addEventListener('open', () => {
        clearTimeout(timer);
        resolve(new CdpSession(ws));
      }, { once: true });
      ws.addEventListener('error', () => {
        clearTimeout(timer);
        reject(new Error('CDP connect failed'));
      }, { once: true });
    });
  }

  send<M extends keyof Protocol>(
    method: M, params: Protocol[M][0], timeoutMs = 6000,
  ): Promise<Protocol[M][1]> {
    if (this.closed) return Promise.reject(new Error('CDP session closed'));
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(id);
        reject(new Error(`CDP ${method} timeout`));
      }, timeoutMs);
      timer.unref?.();
      // Match the response to the method via the request id.
      this.pending.set(id, { resolve: value => resolve(value as Protocol[M][1]), reject, timer });
      try {
        this.ws.send(JSON.stringify({ id, method, params }));
      } catch (err) {
        clearTimeout(timer);
        this.pending.delete(id);
        reject(err);
      }
    });
  }

  async evaluate<T = RuntimeReply>(expression: string, timeoutMs = 6000): Promise<T> {
    const res = await this.send('Runtime.evaluate', {
      expression,
      returnByValue: true,
      awaitPromise: false,
    }, timeoutMs);
    if (res?.exceptionDetails) {
      const desc = res.exceptionDetails.exception?.description || res.exceptionDetails.text || 'Evaluation error';
      throw new Error(String(desc).slice(0, 300));
    }
    return res?.result?.value as T;
  }

  close() {
    this.closed = true;
    try { this.ws.close(); } catch {}
  }
}
