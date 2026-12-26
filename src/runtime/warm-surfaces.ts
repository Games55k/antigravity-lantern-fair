import type { Config } from '../shared/config.ts';
import {
  CHROME_HINT_RE, CHROME_LANDMARKS, CONTAINER_TAGS, HEADER_BAR_TAGS, MAIN_LANDMARKS,
  OVERLAY_LANDMARKS, OWNED_ATTR, REJECT_TAGS, TOKEN_STYLE_ID,
  WARM_BG_ATTR, WARM_GRAD_ATTR, WARM_SURFACE_ATTR, WARM_SURFACES_ATTR,
  collectDynamicWarmTokensCss, detectLightTheme, detectWarmTokenFormat,
  hasVisibleEdge, hasVisibleShadow, isUnthemedLightColor, parseColorInfo,
  rewriteNeutralLightGradient, withAttrSuspended,
} from './theme.ts';

type Surface = 'body' | 'chrome' | 'chrome-muted' | 'card' | 'main' | 'muted' | 'accent';
type Surfaces = Map<Element, Surface>;
type Gradients = Map<Element & { style?: CSSStyleDeclaration }, string>;

function isElement(node: EventTarget | null): node is Element {
  return !!node && 'nodeType' in node && node.nodeType === 1;
}

interface Host {
  readonly card: HTMLElement | null;
  readonly shell: HTMLElement | null;
  readonly frieze: HTMLElement | null;
  readonly stage: HTMLElement | null;
  readonly destroyed: boolean;
}

export function createWarmTheme(doc: Document, config: Config, host: Host) {
  let lastWarmProbe = 0;
  let tokenStyle: HTMLElement | null = null, lastTokenSig = '', warmObserver: MutationObserver | null = null, warmSweepTimer = 0;
  let lastHoverRow: Element | null = null, hoverWarmBound = false, hoverMicroQueued = false;
  const warmNodes = new Set<Element>();
  const warmGradNodes = new Set<Element & { style?: CSSStyleDeclaration }>();
  const hoverMicroRows = new Set<Element>();
  function clearWarmSurfaces() {
    clearTimeout(warmSweepTimer);
    warmSweepTimer = 0;
    lastHoverRow = null;
    hoverMicroRows.clear();
    hoverMicroQueued = false;
    for (const node of warmNodes) {
      try { node.removeAttribute(WARM_SURFACE_ATTR); } catch {}
    }
    warmNodes.clear();
    for (const node of warmGradNodes) {
      try {
        node.removeAttribute(WARM_GRAD_ATTR);
        node.style?.removeProperty?.('--cny-warm-grad');
      } catch {}
    }
    warmGradNodes.clear();
    lastWarmProbe = 0;
    try { doc.documentElement?.removeAttribute(WARM_SURFACES_ATTR); } catch {}
  }
  function stopWarmObserver() {
    warmObserver?.disconnect?.();
    warmObserver = null;
    if (hoverWarmBound) {
      try { doc.removeEventListener('mouseover', onWarmHover, true); } catch {}
      hoverWarmBound = false;
    }
  }
  function clearWarmBg() {
    stopWarmObserver();
    clearWarmSurfaces();
    if (tokenStyle) {
      try { tokenStyle.remove(); } catch {}
      tokenStyle = null;
    }
    lastTokenSig = '';
    try { doc.documentElement?.removeAttribute(WARM_BG_ATTR); } catch {}
  }
  function syncWarmTokens(force = false, format = 'color') {
    const sheetsLen = doc.styleSheets?.length || 0;
    const inlineLen = (doc.documentElement?.style?.length || 0) + (doc.body?.style?.length || 0);
    const sig = `${format}:${sheetsLen}:${inlineLen}`;
    if (!force && sig === lastTokenSig && tokenStyle?.isConnected) return;
    lastTokenSig = sig;
    const scopeAnchor = (host.shell || host.card)?.parentElement || doc.body || doc.documentElement;
    const css = collectDynamicWarmTokensCss(doc, scopeAnchor);
    if (!css) {
      if (tokenStyle) tokenStyle.textContent = '';
      return;
    }
    const headParent = doc.head || doc.documentElement;
    if (!tokenStyle || !tokenStyle.isConnected) {
      tokenStyle = doc.getElementById?.(TOKEN_STYLE_ID) || doc.createElement('style');
      tokenStyle.id = TOKEN_STYLE_ID;
      tokenStyle.setAttribute(OWNED_ATTR, '1');
      headParent.appendChild(tokenStyle);
    } else if (tokenStyle.nextElementSibling && !tokenStyle.nextElementSibling.hasAttribute?.(OWNED_ATTR)) {
      // Keep mirrored rules after lazy-loaded host stylesheets; composer-skin.css
      // uses !important so card/shell/surface rules still win cascade precedence.
      headParent.appendChild(tokenStyle);
    }
    if (tokenStyle.textContent !== css) tokenStyle.textContent = css;
  }
  function queueWarmSweep() {
    if (warmSweepTimer || doc.hidden || host.destroyed) return;
    warmSweepTimer = setTimeout(() => {
      warmSweepTimer = 0;
      if (host.destroyed || doc.hidden) return;
      if (doc.documentElement?.getAttribute?.(WARM_BG_ATTR) !== null) {
        syncWarmSurfaces();
      }
    }, 48);
  }
  function isTransientInteractive(node: Element) {
    try {
      return Boolean(node?.matches?.(':hover, :active, :focus, :focus-within'));
    } catch {
      return false;
    }
  }
  function isInsideChrome(el: Element) {
    const innerW = globalThis.innerWidth || doc.documentElement?.clientWidth || 1200;
    const innerH = globalThis.innerHeight || doc.documentElement?.clientHeight || 800;
    for (let cur: Element | null = el; cur && cur !== doc.body && cur !== doc.documentElement; cur = cur.parentElement) {
      if (cur.getAttribute?.(WARM_SURFACE_ATTR) === 'chrome' || isChromeHint(cur)) return true;
      try {
        const r = cur.getBoundingClientRect?.();
        if (r && r.left <= 8 && r.width >= 140 && r.width <= innerW * 0.42 && r.height >= innerH * 0.45) return true;
      } catch {}
    }
    return false;
  }
  function isOwnedOrComposerNode(el: Element) {
    return !el || el === doc.documentElement ||
      el.hasAttribute?.('data-ag-cny27-card') || el.hasAttribute?.('data-ag-cny27-shell') ||
      el.hasAttribute?.(OWNED_ATTR) || host.card?.contains?.(el) || host.shell?.contains?.(el);
  }
  function classifyWarmNode(
    el: Element, cs: CSSStyleDeclaration, inChrome: boolean, innerW: number, innerH: number,
    chromeSet: Set<Element> | null, nextGrads: Gradients,
  ): Surface | null {
    const grad = rewriteNeutralLightGradient(cs.backgroundImage, inChrome);
    if (grad) nextGrads.set(el, grad);
    const info = parseColorInfo(cs.backgroundColor);
    if (!info || info.alpha < 0.8 || info.lum < 0.78) return null;
    const pos = cs.position || '';
    // Already warmed by Layer 1 tokens (#f4ead7 has chroma ~0.114, warmth ~29);
    // check before the strict neutral chroma cutoff so warmed chrome sidebars
    // propagate chromeSet to hardcoded/sticky #fafafa children inside them.
    if (info.warmth >= 12) {
      if (chromeSet && info.lum >= 0.91 && info.lum <= 0.94 && info.warmth >= 24 && info.warmth <= 34) {
        chromeSet.add(el);
      }
      if (inChrome && pos === 'sticky' && info.lum > 0.945) return 'chrome';
      return null;
    }
    if (info.chroma > 0.09) return null;
    if (cs.backgroundImage && cs.backgroundImage !== 'none' && /url\(/i.test(cs.backgroundImage)) {
      return null;
    }
    const r = el.getBoundingClientRect?.();
    if (r && (r.width < 20 || r.height < 18)) return null;
    const radius = parseFloat(cs.borderRadius) || 0;
    const hasEdge = hasVisibleEdge(cs);
    if (HEADER_BAR_TAGS.has(el.tagName)) {
      const isSidebarBar = pos === 'sticky' || (inChrome && !hasEdge && ((!r || r.width >= 80) || info.lum < 0.94));
      if (!isSidebarBar) return null;
    }
    const overlay = Boolean(el.matches?.(OVERLAY_LANDMARKS)) ||
      ((pos === 'fixed' || pos === 'absolute') && hasVisibleShadow(cs.boxShadow) &&
        (!r || r.height < innerH * 0.85));
    if (overlay) return 'card';

    const dockedSidebar = Boolean(r && r.left <= 8 && r.width >= 140 &&
      r.width <= innerW * 0.42 && r.height >= innerH * 0.45);
    if (dockedSidebar || isChromeHint(el)) {
      chromeSet?.add(el);
      inChrome = true;
    }
    if (inChrome) {
      return pos === 'sticky' || info.lum >= 0.94 ? 'chrome' : 'chrome-muted';
    }
    if (pos === 'sticky') return 'main';
    if (info.lum >= 0.945) {
      if (r && radius >= 8 && r.width < innerW * 0.72 && hasEdge) return 'card';
      return 'main';
    }
    if (info.lum >= 0.86) return 'muted';
    return 'accent';
  }
  function applyIncrementalWarm(html: HTMLElement, nextSurf: Surfaces, nextGrads: Gradients) {
    for (const [el, kind] of nextSurf.entries()) {
      if (el.getAttribute?.(WARM_SURFACE_ATTR) !== kind) el.setAttribute?.(WARM_SURFACE_ATTR, kind);
      warmNodes.add(el);
    }
    for (const [el, grad] of nextGrads.entries()) {
      el.style?.setProperty?.('--cny-warm-grad', grad);
      if (el.getAttribute?.(WARM_GRAD_ATTR) !== '1') el.setAttribute?.(WARM_GRAD_ATTR, '1');
      warmGradNodes.add(el);
    }
    if ((warmNodes.size || warmGradNodes.size) && html.getAttribute(WARM_SURFACES_ATTR) !== '1') {
      html.setAttribute(WARM_SURFACES_ATTR, '1');
    }
  }
  function resolveHoverRow(target: Element) {
    let row = target?.closest?.('li, [role="listitem"], [role="treeitem"], button, a') || target?.parentElement;
    if (row && (row.tagName === 'BUTTON' || row.tagName === 'A') && row.parentElement && row.parentElement !== doc.body) {
      const pr = row.parentElement.getBoundingClientRect?.();
      if (!pr || pr.height <= 96) row = row.parentElement;
    }
    return row;
  }
  function sweepHoverRows(rows: Element[]) {
    if (host.destroyed || doc.hidden || typeof getComputedStyle !== 'function') return;
    const html = doc.documentElement;
    if (!html || html.getAttribute(WARM_BG_ATTR) === null) return;
    const innerW = globalThis.innerWidth || html.clientWidth || 1200;
    const innerH = globalThis.innerHeight || html.clientHeight || 800;
    const candidates: Element[] = [];
    for (let rIdx = 0; rIdx < rows.length && candidates.length < 96; rIdx++) {
      const row = rows[rIdx];
      if (!row || !row.isConnected || isOwnedOrComposerNode(row) || !isInsideChrome(row)) continue;
      const start = candidates.length;
      candidates.push(row);
      for (let i = start; i < candidates.length && candidates.length < 96; i++) {
        const kids = candidates[i]?.children;
        if (!kids) continue;
        for (let j = 0; j < kids.length && candidates.length < 96; j++) candidates.push(kids[j]);
      }
    }
    if (!candidates.length) return;
    const nextSurf: Surfaces = new Map();
    const nextGrads: Gradients = new Map();
    withAttrSuspended(html, WARM_SURFACES_ATTR, () => {
      for (let i = 0; i < candidates.length; i++) {
        const el = candidates[i];
        if (!el || REJECT_TAGS.has(el.tagName) || isOwnedOrComposerNode(el)) continue;
        const cs = getComputedStyle(el);
        const kind = classifyWarmNode(el, cs, true, innerW, innerH, null, nextGrads);
        if (kind) nextSurf.set(el, kind);
      }
    });
    applyIncrementalWarm(html, nextSurf, nextGrads);
  }
  function sweepAddedSubtrees(roots: Element[]) {
    if (host.destroyed || doc.hidden || typeof getComputedStyle !== 'function') return;
    const html = doc.documentElement;
    if (!html || html.getAttribute(WARM_BG_ATTR) === null) return;
    const innerW = globalThis.innerWidth || html.clientWidth || 1200;
    const innerH = globalThis.innerHeight || html.clientHeight || 800;
    const nextSurf: Surfaces = new Map();
    const nextGrads: Gradients = new Map();
    const chromeSet = new Set<Element>();
    let visited = 0;
    withAttrSuspended(html, WARM_SURFACES_ATTR, () => {
      for (let rIdx = 0; rIdx < roots.length && visited < 96; rIdx++) {
        const rootNode = roots[rIdx];
        if (!rootNode || !rootNode.isConnected || isOwnedOrComposerNode(rootNode)) continue;
        const rootInChrome = isInsideChrome(rootNode);
        if (rootInChrome) chromeSet.add(rootNode);
        const q = [rootNode];
        for (let i = 0; i < q.length && visited < 96; i++) {
          const el = q[i];
          if (!el || isOwnedOrComposerNode(el) || REJECT_TAGS.has(el.tagName)) continue;
          const inChrome = rootInChrome || !!el.parentElement && chromeSet.has(el.parentElement) || isChromeHint(el);
          if (inChrome) chromeSet.add(el);
          if (CONTAINER_TAGS.has(el.tagName) || HEADER_BAR_TAGS.has(el.tagName) ||
              el.hasAttribute?.('role') || (inChrome && el.tagName === 'SPAN')) {
            visited += 1;
            const cs = getComputedStyle(el);
            const kind = classifyWarmNode(el, cs, inChrome, innerW, innerH, chromeSet, nextGrads);
            if (kind) {
              nextSurf.set(el, kind);
              if (kind === 'chrome') chromeSet.add(el);
            }
          }
          const kids = el.children;
          if (kids && kids.length && q.length < 160) {
            for (let j = 0; j < kids.length; j++) q.push(kids[j]);
          }
        }
      }
    });
    if (nextSurf.size || nextGrads.size) applyIncrementalWarm(html, nextSurf, nextGrads);
  }
  function flushHoverMicro() {
    hoverMicroQueued = false;
    if (!hoverMicroRows.size) return;
    const batch = [...hoverMicroRows];
    hoverMicroRows.clear();
    sweepHoverRows(batch);
  }
  function onWarmHover(event: MouseEvent) {
    if (host.destroyed || doc.hidden) return;
    const target = event?.target;
    if (!isElement(target) || host.card?.contains?.(target) || host.shell?.contains?.(target)) return;
    const row = resolveHoverRow(target);
    if (!row) {
      lastHoverRow = null;
      return;
    }
    if (row === lastHoverRow) return;
    lastHoverRow = row;
    // Sweep immediately for pure CSS :hover, then once more in a microtask
    // before paint to catch bubble-phase React onMouseEnter class/style toggles.
    sweepHoverRows([row]);
    hoverMicroRows.add(row);
    if (!hoverMicroQueued) {
      hoverMicroQueued = true;
      Promise.resolve().then(flushHoverMicro);
    }
  }
  function ensureWarmObserver() {
    if (!hoverWarmBound) {
      try {
        doc.addEventListener('mouseover', onWarmHover, true);
        hoverWarmBound = true;
      } catch {}
    }
    if (warmObserver || typeof MutationObserver !== 'function' || !doc.body) return;
    try {
      warmObserver = new MutationObserver((records) => {
        if (host.destroyed || doc.hidden) return;
        const html = doc.documentElement;
        if (!html || html.getAttribute(WARM_BG_ATTR) === null) return;
        let touched = false;
        const added: Element[] = [];
        for (let i = 0; i < records.length; i++) {
          const rec = records[i];
          const target = rec.target;
          if (host.stage?.contains?.(target) || host.frieze?.contains?.(target)) continue;
          touched = true;
          const nodes = rec.addedNodes;
          if (nodes && nodes.length && added.length < 48) {
            for (let j = 0; j < nodes.length && added.length < 48; j++) {
              const n = nodes[j];
              if (isElement(n) && !isOwnedOrComposerNode(n)) added.push(n);
            }
          }
        }
        if (!touched) return;
        if (added.length) {
          lastHoverRow = null;
          sweepAddedSubtrees(added);
        }
        queueWarmSweep();
      });
      warmObserver.observe(doc.body, { childList: true, subtree: true });
    } catch {}
  }
  function isChromeHint(el: Element) {
    if (!el) return false;
    try {
      if (el.matches?.(CHROME_LANDMARKS)) return true;
      const meta = [
        typeof el.className === 'string' ? el.className : '',
        el.id || '',
        el.getAttribute?.('data-testid') || '',
        el.getAttribute?.('aria-label') || '',
      ].join(' ');
      return Boolean(meta && CHROME_HINT_RE.test(meta));
    } catch {}
    return false;
  }
  function syncWarmSurfaces() {
    if (typeof getComputedStyle !== 'function') return;
    const html = doc.documentElement;
    const body = doc.body;
    if (!html) return;
    lastWarmProbe = performance.now();
    const next: Surfaces = new Map();
    const nextGrads: Gradients = new Map();
    const innerW = globalThis.innerWidth || html.clientWidth || 1200;
    const innerH = globalThis.innerHeight || html.clientHeight || 800;

    // Suspend only Layer 2 (surface tags) while keeping Layer 1 (CSS tokens)
    // active: elements already warmed via CSS variables have warmth >= 12 and
    // are left untouched, preserving their native :hover/:active states.
    withAttrSuspended(html, WARM_SURFACES_ATTR, () => {
      if (body) {
        const cs = getComputedStyle(body);
        if (isUnthemedLightColor(cs.backgroundColor) && (!cs.backgroundImage || cs.backgroundImage === 'none')) {
          next.set(body, 'body');
        }
      }

      const chromeSet = new Set<Element>();

      if (body && body.children?.length) {
        // Breadth-first walk ensures a deep chat transcript can never starve
        // sidebars, headers, or sticky project groups in sibling panes.
        const queue: Element[] = [];
        for (let i = 0; i < body.children.length; i++) queue.push(body.children[i]);
        let headIdx = 0;
        let checked = 0;
        while (headIdx < queue.length && checked < 3500) {
          const node = queue[headIdx++];
          if (!node || isOwnedOrComposerNode(node) || REJECT_TAGS.has(node.tagName)) continue;
          const parentInChrome = Boolean(node.parentElement && chromeSet.has(node.parentElement));
          let inChrome = parentInChrome || isChromeHint(node);
          if (inChrome) chromeSet.add(node);
          if (CONTAINER_TAGS.has(node.tagName) || HEADER_BAR_TAGS.has(node.tagName) ||
              node.hasAttribute?.('role') || (inChrome && node.tagName === 'SPAN')) {
            checked += 1;
            const cs = getComputedStyle(node);
            const kind = classifyWarmNode(node, cs, inChrome, innerW, innerH, chromeSet, nextGrads);
            if (kind) {
              next.set(node, kind);
              if (kind === 'chrome') chromeSet.add(node);
            }
          }
          const kids = node.children;
          if (kids && kids.length && queue.length < 12000) {
            for (let i = 0; i < kids.length; i++) queue.push(kids[i]);
          }
        }
      } else {
        // Minimal-DOM fallback (e.g. unit test sandboxes without children).
        let el = (host.shell || host.card)?.parentElement || null;
        while (el && el !== html && el !== body) {
          if (!isOwnedOrComposerNode(el) && isUnthemedLightColor(getComputedStyle(el).backgroundColor)) {
            next.set(el, 'main');
          }
          el = el.parentElement;
        }
        if (typeof doc.querySelectorAll === 'function') {
          try {
            for (const node of doc.querySelectorAll(CHROME_LANDMARKS)) {
              if (node === body || isOwnedOrComposerNode(node)) continue;
              const r = node.getBoundingClientRect?.();
              if (r && (r.width < 32 || r.height < 28)) continue;
              if (isUnthemedLightColor(getComputedStyle(node).backgroundColor)) {
                next.set(node, 'chrome');
              }
            }
            for (const node of doc.querySelectorAll(MAIN_LANDMARKS)) {
              if (node === body || isOwnedOrComposerNode(node) || next.has(node)) continue;
              const r = node.getBoundingClientRect?.();
              if (r && (r.width < 32 || r.height < 28)) continue;
              if (isUnthemedLightColor(getComputedStyle(node).backgroundColor)) {
                next.set(node, 'main');
              }
            }
          } catch {}
        }
      }
    });

    for (const node of [...warmNodes]) {
      if (!node.isConnected) {
        try { node.removeAttribute(WARM_SURFACE_ATTR); } catch {}
        warmNodes.delete(node);
        continue;
      }
      if (!next.has(node)) {
        // Never strip a warm tag while the element is temporarily hovered/focused
        // (its transient :hover background may be translucent while idle is #fafafa).
        if (isTransientInteractive(node)) continue;
        try { node.removeAttribute(WARM_SURFACE_ATTR); } catch {}
        warmNodes.delete(node);
      }
    }
    for (const [node, kind] of next.entries()) {
      if (node.getAttribute?.(WARM_SURFACE_ATTR) !== kind) {
        node.setAttribute?.(WARM_SURFACE_ATTR, kind);
      }
      warmNodes.add(node);
    }
    for (const node of [...warmGradNodes]) {
      if (!node.isConnected) {
        try {
          node.removeAttribute(WARM_GRAD_ATTR);
          node.style?.removeProperty?.('--cny-warm-grad');
        } catch {}
        warmGradNodes.delete(node);
        continue;
      }
      if (!nextGrads.has(node)) {
        if (isTransientInteractive(node)) continue;
        try {
          node.removeAttribute(WARM_GRAD_ATTR);
          node.style?.removeProperty?.('--cny-warm-grad');
        } catch {}
        warmGradNodes.delete(node);
      }
    }
    for (const [node, grad] of nextGrads.entries()) {
      node.style?.setProperty?.('--cny-warm-grad', grad);
      if (node.getAttribute?.(WARM_GRAD_ATTR) !== '1') {
        node.setAttribute?.(WARM_GRAD_ATTR, '1');
      }
      warmGradNodes.add(node);
    }
    if (warmNodes.size || warmGradNodes.size) {
      if (html.getAttribute(WARM_SURFACES_ATTR) !== '1') html.setAttribute(WARM_SURFACES_ATTR, '1');
    } else {
      html.removeAttribute(WARM_SURFACES_ATTR);
    }
  }
  function syncTheme(forceSurfaces = false) {
    const tone = detectLightTheme(doc, host.shell || host.card) ? 'light' : 'dark';
    const html = doc.documentElement;
    if (!html) return;
    const toneChanged = html.getAttribute('data-ag-cny27-theme') !== tone;
    if (toneChanged) {
      html.setAttribute('data-ag-cny27-theme', tone);
    }
    const wantWarm = config.enabled !== false && config.lightWarmBackground !== false && tone === 'light';
    if (wantWarm) {
      const hadWarm = html.getAttribute(WARM_BG_ATTR) !== null;
      let format = html.getAttribute(WARM_BG_ATTR) || 'color';
      if (!hadWarm || toneChanged || forceSurfaces) {
        format = detectWarmTokenFormat(doc);
        html.setAttribute(WARM_BG_ATTR, format);
      }
      syncWarmTokens(forceSurfaces || !hadWarm || toneChanged, format);
      ensureWarmObserver();
      if (forceSurfaces || !hadWarm || toneChanged || performance.now() - lastWarmProbe > 2000) {
        syncWarmSurfaces();
      }
    } else if (html.getAttribute(WARM_BG_ATTR) !== null || warmNodes.size || warmGradNodes.size || tokenStyle || warmObserver) {
      clearWarmBg();
    }
  }
  return { syncTheme, clearWarmBg, queueWarmSweep };
}
