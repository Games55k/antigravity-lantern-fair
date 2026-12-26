// Each function crosses CDP as source after Node strips the types. Keep the
// functions self-contained: no closures over Node variables or runtime imports.
import type { MountRequest, PageCommand, RuntimeGlobals, RuntimeReply } from '../shared/types.ts';

// Only the DOM surface used before a renderer exists or after it has gone away.
// The Node compilation target intentionally has no ambient browser globals.
interface PageElement {
  closest(selector: string): { getAttribute(name: string): string | null } | null;
  getBoundingClientRect(): { width: number; height: number };
  remove(): void;
  removeAttribute(name: string): void;
  style?: { removeProperty(name: string): void };
}

interface Page extends RuntimeGlobals {
  document: {
    documentElement: { removeAttribute(name: string): void } | null;
    readyState: string;
    getElementById(id: string): { remove(): void } | null;
    querySelectorAll(selector: string): Iterable<PageElement>;
    addEventListener(name: string, listener: () => void, options: { once: boolean }): void;
    removeEventListener(name: string, listener: () => void): void;
  };
}

export function mountPage(root: Page, request: MountRequest, cssText: string, loadRuntime: () => void) {
  try {
    const { document } = root;
    const { config, initialContextPct, codeHash: hash, assetHash } = request;
    const existing = root.__agCny27Voxel;
    if (existing && existing.__cny27AssetHash === assetHash && typeof existing.syncConfig === 'function') {
      existing.__cny27Hash = hash;
      existing.syncConfig(config);
      return { ok: true, reused: true, hash, assetHash };
    }
    try { root.__agCny27PendingMount?.cancel?.(); } catch {}
    try { delete root.__agCny27PendingMount; } catch {}
    try { existing?.destroy?.(); } catch {}
    const epoch = (root.__agCny27Epoch = (root.__agCny27Epoch || 0) + 1);
    loadRuntime();
    const factory = root.__agCny27VoxelFactory;
    if (typeof factory !== 'function') return { ok: false, error: 'factory_missing' };
    const mount = () => {
      if (root.__agCny27Epoch !== epoch) return { ok: false, cancelled: true };
      try { root.__agCny27Voxel?.destroy?.(); } catch {}
      const ctl = factory({ config, cssText, initialContextPct });
      ctl.__cny27Hash = hash;
      ctl.__cny27AssetHash = assetHash;
      root.__agCny27Voxel = ctl;
      return { ok: Boolean(ctl && ctl.ok), mounted: true, hash, assetHash };
    };
    if (!document.documentElement || document.readyState === 'loading') {
      const onReady = () => {
        try { delete root.__agCny27PendingMount; } catch {}
        try { mount(); } catch {}
      };
      root.__agCny27PendingMount = {
        cancel() { document.removeEventListener('DOMContentLoaded', onReady); }
      };
      document.addEventListener('DOMContentLoaded', onReady, { once: true });
      return { ok: true, deferred: true, hash, assetHash };
    }
    return mount();
  } catch (err) {
    return { ok: false, error: String(err instanceof Error ? err.message : err).slice(0, 300) };
  }
}

export function runPageCommand(root: RuntimeGlobals, command: PageCommand): RuntimeReply {
  try {
    const api = root.__agCny27Voxel;
    if (!api || typeof api[command.action] !== 'function') return { ok: false, unmounted: true };
    switch (command.action) {
      case 'syncConfig':
        if (command.codeHash) api.__cny27Hash = command.codeHash;
        return api.syncConfig(command.config);
      case 'updateTelemetry':
        return api.updateTelemetry(command.telemetry);
      case 'heartbeat':
        return api.heartbeat(command.ownerToken, command.leaseMs);
      case 'launchFirework':
        api.launchFirework();
        return { ok: true };
    }
  } catch (err) {
    return { ok: false, error: String(err instanceof Error ? err.message : err).slice(0, 200) };
  }
}

export function readActiveConversation(root: Page) {
  try {
    const active = root.__agCny27Voxel?.getActiveConversationId?.();
    if (active) return active;
    for (const el of root.document.querySelectorAll('.surface-composer-card, [data-testid="agent-input-box"]')) {
      const holder = el.closest('[data-cascade-id]');
      if (!holder) continue;
      const r = el.getBoundingClientRect();
      if (r.width >= 220 && r.height >= 40) return holder.getAttribute('data-cascade-id') || '';
    }
    return '';
  } catch { return ''; }
}

export function teardownPage(root: Page): RuntimeReply {
  const { document } = root;
  try { root.__agCny27Epoch = (root.__agCny27Epoch || 0) + 1; } catch {}
  try { root.__agCny27PendingMount?.cancel?.(); } catch {}
  try { delete root.__agCny27PendingMount; } catch {}
  try { root.__agCny27Voxel?.destroy?.(); } catch {}
  try { document.getElementById('ag-cny27-voxel-css')?.remove(); } catch {}
  try {
    for (const node of document.querySelectorAll('.ag-cny27-stage, [data-ag-cny27-owned="1"]')) node.remove();
  } catch {}
  try {
    for (const attr of ['data-ag-cny27-card', 'data-ag-cny27-shell', 'data-ag-cny27-warm-surface', 'data-ag-cny27-warm-grad']) {
      for (const el of document.querySelectorAll('[' + attr + ']')) {
        el.removeAttribute(attr);
        if (attr === 'data-ag-cny27-warm-grad') el.style?.removeProperty?.('--cny-warm-grad');
      }
    }
    document.documentElement?.removeAttribute('data-ag-cny27-theme');
    document.documentElement?.removeAttribute('data-ag-cny27-warm-bg');
    document.documentElement?.removeAttribute('data-ag-cny27-warm-surfaces');
  } catch {}
  try { delete root.__agCny27Voxel; } catch {}
  try { delete root.__agCny27VoxelFactory; } catch {}
  return { ok: true, removed: true };
}
