// Compiles the paintings, street, garland, CSS and renderer into a single
// self-contained, zero-CDN CDP evaluation payload with idempotent hash reuse and clean teardown.

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { ROOT_DIR } from '../cdp/port.mjs';

const RUNTIME_DIR = path.join(ROOT_DIR, 'src', 'runtime');
const CSS_PATH = path.join(RUNTIME_DIR, 'composer-skin.css');
const RUNTIME_PATH = path.join(RUNTIME_DIR, 'lantern-composer.js');
const ASSETS = [
  'lantern-fair.webp', 'moon-city.webp', 'market-rim.webp', 'garland.webp', 'walkers.webp',
  'lane.webp', 'stalls.webp', 'shoppers.webp', 'vendors.webp', 'neighbors.webp', 'ram-poses.webp',
  'market-rim-winter.webp', 'market-rim-summer.webp', 'stalls-winter.webp', 'stalls-summer.webp',
  'market-rim-spring.webp', 'market-rim-autumn.webp', 'stalls-spring.webp', 'stalls-autumn.webp',
  'season-props.webp', 'shoppers-winter.webp',
];
const ASSET_RE = new RegExp('/src/runtime/(' + ASSETS.map(file => file.replace('.', '\\.')).join('|') + ')', 'g');

const assetCache = new Map();
let sourceCache = null;
const hashCache = new Map();
const exprCache = new Map();

function fileStamp(filePath) {
  const s = fs.statSync(filePath);
  return `${s.mtimeMs}:${s.size}`;
}

function loadSources() {
  const stamps = [fileStamp(CSS_PATH), fileStamp(RUNTIME_PATH)];
  for (const file of ASSETS) stamps.push(fileStamp(path.join(RUNTIME_DIR, file)));
  const stamp = stamps.join('|');
  if (sourceCache && sourceCache.stamp === stamp) return sourceCache;

  const dataUri = (file) => {
    const full = path.join(RUNTIME_DIR, file);
    const s = fileStamp(full);
    const hit = assetCache.get(file);
    if (hit && hit.stamp === s) return hit.uri;
    const uri = 'data:image/webp;base64,' + fs.readFileSync(full, 'base64');
    assetCache.set(file, { stamp: s, uri });
    return uri;
  };
  const inline = (source) => fs.readFileSync(source, 'utf8').replaceAll(ASSET_RE, (_, file) => dataUri(file));
  const cssText = inline(CSS_PATH);
  const runtimeCode = inline(RUNTIME_PATH);
  const cssJson = JSON.stringify(cssText);
  const assetHash = crypto
    .createHash('sha256')
    .update(cssText)
    .update('\0')
    .update(runtimeCode)
    .digest('hex')
    .slice(0, 16);
  sourceCache = { stamp, cssText, runtimeCode, cssJson, assetHash };
  hashCache.clear();
  exprCache.clear();
  return sourceCache;
}

export function buildInjectPayload(config = {}, initialTelemetry = null) {
  const src = loadSources();
  const cfgJson = JSON.stringify(config);
  const initCtx = Number.isFinite(initialTelemetry?.contextPct) ? initialTelemetry.contextPct : 0;

  let codeHash = hashCache.get(cfgJson);
  if (!codeHash) {
    codeHash = crypto
      .createHash('sha256')
      .update(src.assetHash)
      .update('\0')
      .update(cfgJson)
      .digest('hex')
      .slice(0, 16);
    if (hashCache.size > 16) hashCache.clear();
    hashCache.set(cfgJson, codeHash);
  }

  const exprKey = `${codeHash}\0${initCtx}`;
  const cached = exprCache.get(exprKey);
  if (cached) return cached;

  const hashJson = JSON.stringify(codeHash);
  const assetHashJson = JSON.stringify(src.assetHash);

  const expression = `(() => {
  try {
    const targetHash = ${hashJson};
    const targetAssetHash = ${assetHashJson};
    const cfg = ${cfgJson};
    const existing = globalThis.__agCny27Voxel;
    if (existing && existing.__cny27AssetHash === targetAssetHash && typeof existing.syncConfig === 'function') {
      existing.__cny27Hash = targetHash;
      existing.syncConfig(cfg);
      return { ok: true, reused: true, hash: targetHash, assetHash: targetAssetHash };
    }
    try { globalThis.__agCny27PendingMount?.cancel?.(); } catch {}
    try { delete globalThis.__agCny27PendingMount; } catch {}
    try { existing?.destroy?.(); } catch {}
    const epoch = (globalThis.__agCny27Epoch = (globalThis.__agCny27Epoch || 0) + 1);
    ${src.runtimeCode}
    const factory = globalThis.__agCny27VoxelFactory;
    if (typeof factory !== 'function') {
      return { ok: false, error: 'factory_missing' };
    }
    const mount = () => {
      if (globalThis.__agCny27Epoch !== epoch) return { ok: false, cancelled: true };
      try { globalThis.__agCny27Voxel?.destroy?.(); } catch {}
      const ctl = factory({ config: cfg, cssText: ${src.cssJson}, initialContextPct: ${initCtx} });
      ctl.__cny27Hash = targetHash;
      ctl.__cny27AssetHash = targetAssetHash;
      globalThis.__agCny27Voxel = ctl;
      return { ok: Boolean(ctl && ctl.ok), mounted: true, hash: targetHash, assetHash: targetAssetHash };
    };
    if (!document.documentElement || document.readyState === 'loading') {
      const onReady = () => {
        try { delete globalThis.__agCny27PendingMount; } catch {}
        try { mount(); } catch {}
      };
      globalThis.__agCny27PendingMount = {
        cancel() { document.removeEventListener('DOMContentLoaded', onReady); }
      };
      document.addEventListener('DOMContentLoaded', onReady, { once: true });
      return { ok: true, deferred: true, hash: targetHash, assetHash: targetAssetHash };
    }
    return mount();
  } catch (err) {
    return { ok: false, error: String((err && err.message) || err).slice(0, 300) };
  }
})()`;

  const result = { expression, codeHash, assetHash: src.assetHash };
  if (exprCache.size > 16) exprCache.clear();
  exprCache.set(exprKey, result);
  return result;
}

export function buildConfigSyncExpression(config = {}, codeHash = '') {
  const cfgJson = JSON.stringify(config);
  const hashJson = JSON.stringify(String(codeHash || ''));
  return `(() => {
  try {
    const api = globalThis.__agCny27Voxel;
    if (!api || typeof api.syncConfig !== 'function') return { ok: false, unmounted: true };
    if (${hashJson}) api.__cny27Hash = ${hashJson};
    return api.syncConfig(${cfgJson});
  } catch (err) {
    return { ok: false, error: String((err && err.message) || err).slice(0, 200) };
  }
})()`;
}

export const LAUNCH_FIREWORK_EXPRESSION = `(() => {
  try {
    const api = globalThis.__agCny27Voxel;
    if (!api || typeof api.launchFirework !== 'function') return { ok: false, unmounted: true };
    api.launchFirework();
    return { ok: true };
  } catch (err) {
    return { ok: false, error: String((err && err.message) || err).slice(0, 200) };
  }
})()`;

export function buildTelemetryPushExpression(telemetry) {
  const payloadJson = JSON.stringify({
    conversationId: String(telemetry?.conversationId || ''),
    contextPct: Number.isFinite(telemetry?.contextPct) ? telemetry.contextPct : 0,
    cacheHitPct: Number.isFinite(telemetry?.cacheHitPct) ? telemetry.cacheHitPct : null,
    maxTokens: Number(telemetry?.maxTokens || 0),
    latestRequestId: String(telemetry?.latestRequestId || ''),
  });
  return `(() => {
  try {
    const api = globalThis.__agCny27Voxel;
    if (!api || typeof api.updateTelemetry !== 'function') return { ok: false, unmounted: true };
    return api.updateTelemetry(${payloadJson});
  } catch (err) {
    return { ok: false, error: String((err && err.message) || err).slice(0, 200) };
  }
})()`;
}

export function buildHeartbeatExpression(ownerToken, leaseMs) {
  return `(() => {
  try {
    const api = globalThis.__agCny27Voxel;
    if (!api || typeof api.heartbeat !== 'function') return { ok: false, unmounted: true };
    return api.heartbeat(${JSON.stringify(String(ownerToken || ''))}, ${Number(leaseMs) || 0});
  } catch (err) {
    return { ok: false, error: String((err && err.message) || err).slice(0, 200) };
  }
})()`;
}

export const READ_ACTIVE_CONV_EXPRESSION = `(() => {
  try {
    const active = globalThis.__agCny27Voxel?.getActiveConversationId?.();
    if (active) return active;
    for (const el of document.querySelectorAll('.surface-composer-card, [data-testid="agent-input-box"]')) {
      const holder = el.closest('[data-cascade-id]');
      if (!holder) continue;
      const r = el.getBoundingClientRect();
      if (r.width >= 220 && r.height >= 40) return holder.getAttribute('data-cascade-id') || '';
    }
    return '';
  } catch { return ''; }
})()`;

export const TEARDOWN_EXPRESSION = `(() => {
  try { globalThis.__agCny27Epoch = (globalThis.__agCny27Epoch || 0) + 1; } catch {}
  try { globalThis.__agCny27PendingMount?.cancel?.(); } catch {}
  try { delete globalThis.__agCny27PendingMount; } catch {}
  try { globalThis.__agCny27Voxel?.destroy?.(); } catch {}
  try { document.getElementById('ag-cny27-voxel-css')?.remove(); } catch {}
  try { document.querySelectorAll('.ag-cny27-stage, [data-ag-cny27-owned="1"]').forEach((n) => n.remove()); } catch {}
  try {
    document.querySelectorAll('[data-ag-cny27-card]').forEach((el) => el.removeAttribute('data-ag-cny27-card'));
    document.querySelectorAll('[data-ag-cny27-shell]').forEach((el) => el.removeAttribute('data-ag-cny27-shell'));
    document.querySelectorAll('[data-ag-cny27-warm-surface]').forEach((el) => el.removeAttribute('data-ag-cny27-warm-surface'));
    document.querySelectorAll('[data-ag-cny27-warm-grad]').forEach((el) => {
      el.removeAttribute('data-ag-cny27-warm-grad');
      el.style?.removeProperty?.('--cny-warm-grad');
    });
    document.documentElement.removeAttribute('data-ag-cny27-theme');
    document.documentElement.removeAttribute('data-ag-cny27-warm-bg');
    document.documentElement.removeAttribute('data-ag-cny27-warm-surfaces');
  } catch {}
  try { delete globalThis.__agCny27Voxel; } catch {}
  try { delete globalThis.__agCny27VoxelFactory; } catch {}
  return { ok: true, removed: true };
})()`;
