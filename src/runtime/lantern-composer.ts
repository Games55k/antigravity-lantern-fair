// An inset painting and a separate, click-through parade along the rim.
// Keep the legacy CDP API for replacing and removing earlier skins.
import { DEFAULT_CONFIG, WATCHES, member, type Config } from '../shared/config.ts';
import type { AnimationState, ComposerController, ComposerOptions } from '../shared/types.ts';
import { STYLE_ID, OWNED_ATTR, WARM_BG_ATTR } from './theme.ts';
import { createWarmTheme } from './warm-surfaces.ts';
import { dashboardLevel, STOP, findComposerCard, conversationOf, EDITOR, FOOTER, SEND } from './host.ts';
import { getSprites } from './sprites.ts';
import { createMarketClock } from './clock.ts';
import { createGarland } from './garland.ts';
import { createWalkers } from './walkers.ts';
import { createProcession } from './procession.ts';
import { beijingDay, DAY_MS, DINGWEI, FESTIVAL_SIGNS, watchTitle } from './calendar.ts';

const root = globalThis as typeof window;

root.__agCny27VoxelFactory = function createLanternComposer(options: ComposerOptions = {}): ComposerController {
  const doc = root.document;
  const config: Config = { ...DEFAULT_CONFIG, ...options.config };
  const motion = root.matchMedia('(prefers-reduced-motion: reduce)');
  const style = doc.createElement('style');
  style.id = STYLE_ID;
  style.setAttribute(OWNED_ATTR, '1');
  style.textContent = options.cssText || '';
  (doc.head || doc.documentElement).appendChild(style);

  const sprites = getSprites(doc);
  let mounted: ReturnType<typeof createMount> | null = null;
  let editor: (HTMLElement & { value?: string }) | null = null;
  let footer: Element | null = null;
  let lastProbe = 0, scrollProbe = 0, nextTabletAt = 0;
  let panelRef: Element | null = null, modelRef: Element | null = null;
  let textRange: Range | null = null, lastText: string | null = null;
  let lastTextDims = '', lastMask = '', lastFilled = false;
  let levelKey = '', pendingDrop: { value: number; since: number } | null = null, fallbackCapacity = 0;
  let pct = options.initialContextPct || 0, fallback = pct, dashboard: number | null = null;
  let conversation = '', requestId = '', telemetryReady = false, awaitingCache = false;
  let state: AnimationState = 'idle', timer = 0, finish = 0, cancelled = false, lastSend = -Infinity;
  let destroyed = false, dims = '', scheduled = 0, textScheduled = 0;
  let leaseOwner = '', leaseMs = 0, leaseDeadline = Infinity;
  const { syncTheme, clearWarmBg, queueWarmSweep } = createWarmTheme(doc, config, {
    get card() { return mounted?.card ?? null; },
    get shell() { return mounted?.shell ?? null; },
    get stage() { return mounted?.stage ?? null; },
    get frieze() { return mounted?.frieze ?? null; },
    get destroyed() { return destroyed; },
  });
  const hitCache = new Map<Element, boolean>();
  const litState = (redrawStreet = false) => mounted?.scene.update(state, config, redrawStreet);

  function layer(parent: HTMLElement, name: string, tag: 'canvas'): HTMLCanvasElement;
  function layer(parent: HTMLElement, name: string): HTMLDivElement;
  function layer(parent: HTMLElement, name: string, tag: 'canvas' | 'div' = 'div') {
    const node = doc.createElement(tag);
    node.className = 'ag-cny27-' + name;
    parent.appendChild(node);
    return node;
  }

  function updateTime(force = false) {
    if (!mounted) return;
    const { marketClock, stage, tablet, dayLabel } = mounted;
    const now = Date.now();
    const changed = marketClock.update(config);
    if (changed && motion.matches) litState(true);
    if (!force && !changed && now < nextTabletAt) return;
    // Count civil days in China, including when a window stays open overnight.
    const bjDay = beijingDay(now);
    nextTabletAt = (bjDay + 1) * DAY_MS - 8 * 3600000;
    const days = DINGWEI - bjDay;
    // The automatic plaque returns to the current watch after Lantern Festival.
    const sky = marketClock.sky;
    const automatic = !member(WATCHES, config.marketHour);
    const greeting = automatic && sky.festival && FESTIVAL_SIGNS[sky.festival];
    const festival = !greeting && automatic && (sky.auto || sky.scene === 'classic') && days >= -14;
    const label = greeting || (festival ? (days > 0 ? String(days) : days === 0 ? '新春大吉' : '喜气洋洋')
      : watchTitle(sky, member(WATCHES, stage.dataset.hour) ? WATCHES.indexOf(stage.dataset.hour) : -1));
    if (dayLabel.dataset.value === label) return;
    dayLabel.dataset.value = label;
    tablet.toggleAttribute('data-counting', festival && days > 0);
  }

  const OBSTRUCT_SEL = 'p, pre, li, code, a, button, input, textarea, [role="button"], [role="menu"], [role="dialog"], [role="listbox"], [contenteditable="true"]';
  function occupied(x: number, y: number) {
    const hit = doc.elementFromPoint(x, y);
    if (!hit) return false;
    const cached = hitCache.get(hit);
    if (cached !== undefined) return cached;
    let busy = false;
    if (!hit.contains(mounted?.card ?? null)) {
      if (hit.closest(OBSTRUCT_SEL)) {
        busy = true;
      } else {
        for (let n = hit.firstChild; n; n = n.nextSibling) {
          if (n.nodeType === 3 && n.nodeValue?.length) { busy = true; break; }
        }
      }
    }
    hitCache.set(hit, busy);
    return busy;
  }

  function garlandFits(box: DOMRect, card: HTMLElement) {
    // Children scale with the east street. Check clipping ancestors too:
    // the pane can be narrower than the window and must never gain a scrollbar.
    const scale = box.width / 256;
    if (!scale || box.top + scale * 134 > card.getBoundingClientRect().bottom + 1) return false;
    const edge = box.right + scale * 48;
    if (edge > doc.documentElement.clientWidth) return false;
    for (let el = card.parentElement; el; el = el.parentElement) {
      if (getComputedStyle(el).overflowX !== 'visible' && edge > el.getBoundingClientRect().right) return false;
    }
    for (let y = 14; y < 134; y += 28) {
      if (occupied(box.right + 10 * scale, box.top + y * scale) ||
          occupied(box.right + 28 * scale, box.top + y * scale)) return false;
    }
    return true;
  }

  function checkClearance() {
    // Yield either end independently when the last message, attachment
    // controls or a popup scrolls under the art. Only inspect hit geometry.
    if (!mounted || doc.hidden) return;
    const { card, parade, garden, garland, passage, scene } = mounted;
    lastProbe = performance.now();
    hitCache.clear();
    let crowded = false;
    let revealed = false;
    const west = parade.getBoundingClientRect();
    const east = garden.getBoundingClientRect();
    for (const [side, box] of [[parade, west], [garden, east]] as const) {
      let blocked = box.top < 0;
      const y0 = box.bottom - 10, y1 = box.top + 14;
      for (let x = box.left + 12; !blocked && x < box.right; x += 48) {
        if (occupied(x, y0) || occupied(x, y1)) blocked = true;
      }
      const was = side.hasAttribute('data-obstructed');
      if (was !== blocked) {
        side.toggleAttribute('data-obstructed', blocked);
        if (!blocked) revealed = true;
      }
      if (side === garden) {
        const fits = garlandFits(box, card);
        garland.place(!blocked && fits, !fits);
      }
      crowded ||= blocked;
    }
    if (!crowded && east.left > west.right) {
      const y0 = west.bottom - 10, y1 = west.top + 14;
      for (let x = west.right + 10; !crowded && x < east.left; x += 40) {
        if (occupied(x, y0) || occupied(x, y1)) crowded = true;
      }
    }
    const wasMid = passage.hasAttribute('data-obstructed');
    if (wasMid !== crowded) {
      passage.toggleAttribute('data-obstructed', crowded);
      if (!crowded) revealed = true;
    }
    hitCache.clear();
    if (revealed) scene.reveal();
  }

  function setWaiting(value: boolean) {
    if (mounted?.marketClock.leaveLamp(value) && motion.matches) litState(true);
  }
  function transition(next: AnimationState, duration = 0) {
    if (!mounted) return;
    const { stage } = mounted;
    clearTimeout(timer);
    if (next === 'thinking' || next === 'sending') setWaiting(false);
    state = next;
    stage.dataset.state = next;
    stage.toggleAttribute('data-busy', next === 'thinking');
    litState();
    if (duration) timer = setTimeout(() => transition('idle'), duration);
  }

  function showLevel(value: number, reset = false, compressed = false) {
    pct = Math.max(0, Math.min(100, Number(value) || 0));
    if (!mounted) return;
    mounted.garland.update(pct, reset, compressed);
    litState();
  }

  function readLevel(reset: boolean) {
    if (!mounted) return;
    const { card } = mounted;
    if (!panelRef?.isConnected) panelRef = card.querySelector('#ag-pulse-status-bar');
    const reading = panelRef ? dashboardLevel(panelRef) : null;
    dashboard = reading?.pct ?? null;
    const value = dashboard ?? fallback;
    if (!modelRef?.isConnected) modelRef = card.querySelector('[data-testid="model-selector-trigger"]');
    const model = modelRef?.textContent || '';
    const key = [conversation, model, reading ? 'panel' : 'db', reading?.capacity ?? fallbackCapacity].join('|');
    const changed = reset || key !== levelKey;
    levelKey = key;

    // There is no explicit compaction notification. Ignore missing values,
    // small corrections and changes of model, source or context capacity.
    const drop = !changed && conversation && value > 0 && pct - value >= 15;
    if (drop) {
      const now = performance.now();
      if (!pendingDrop || Math.abs(value - pendingDrop.value) > 2) {
        pendingDrop = { value, since: now };
        return;
      }
      if (now - pendingDrop.since < 350) return;
    }
    pendingDrop = null;
    if (changed || value !== pct) showLevel(value, changed || !value, Boolean(drop));
  }

  function updateText() {
    if (!mounted) return;
    const { stage, painting } = mounted;
    // Range measurement leaves the selection and IME untouched. Blanking
    // the whole painting is unnecessary when the text ends left of the moon.
    const raw = editor ? (editor.value !== undefined ? editor.value : editor.textContent || '') : '';
    if (raw === lastText && dims === lastTextDims) return;
    lastText = raw;
    lastTextDims = dims;
    const placeholder = editor?.nextElementSibling;
    const filled = Boolean(raw.trim());
    const element = filled ? editor : placeholder?.matches('p') ? placeholder : null;
    let overlap = Boolean(editor?.value);
    let inset = 0;
    const pw = painting.clientWidth;
    if (element && !overlap) {
      if (!textRange) textRange = doc.createRange();
      textRange.selectNodeContents(element);
      const bounds = painting.getBoundingClientRect();
      const end = Math.min(textRange.getBoundingClientRect().right, element.getBoundingClientRect().right);
      const scale = pw / (bounds.width || 1);
      inset = Math.max(0, Math.ceil((end + 5 - bounds.left) * scale));
      overlap = inset > pw * .59;
    }
    // Never uncover the text when crossing the fade threshold.
    const mask = Math.min(inset, Math.ceil(pw * .59)) + 'px';
    if (lastMask !== mask) {
      lastMask = mask;
      painting.style.setProperty('--cny-inset', mask);
    }
    if (lastFilled !== overlap) {
      lastFilled = overlap;
      stage.toggleAttribute('data-filled', overlap);
    }
  }

  function fit() {
    if (!mounted) return;
    const { stage, shell, painting, stall, scene, frieze } = mounted;
    const box = stage.getBoundingClientRect();
    const w = stage.clientWidth, h = stage.clientHeight;
    if (!w || !h) return;
    // Work in local CSS pixels, also when the host applies zoom. The
    // dashboard, model and voice controls always get an opaque background.
    const y = footer?.getBoundingClientRect().top;
    const bottom = y !== undefined && y > box.top ? (y - box.top) * h / box.height : h - 36;
    const cut = Math.max(0, Math.min(h, Math.floor(bottom) - 1));
    const span = Math.round(w * .64);
    const height = Math.min(cut, 82, Math.round(span / 2.8));
    const width = Math.min(span, Math.round(height * (span < 295 ? 3.55 : 10.9)), 520);
    const marketWidth = Math.round(width * (width < 295 ? .68 : .355));
    // New chats have a workspace selector inside the shell, above the
    // card. Rise by the actual in-flow header height, never by popup size.
    const above = shell ? (box.top-shell.getBoundingClientRect().top)*h/box.height : 0;
    const shelf = above >= 16 ? Math.round(above) : 0;
    const next = [w, h, cut, shelf, root.devicePixelRatio].join('/');
    if (dims !== next) {
      dims = next;
      frieze.style.setProperty('--cny-shelf', shelf + 'px');
      stage.style.setProperty('--cny-cut', cut + 'px');
      painting.style.width = width + 'px';
      painting.style.height = height + 'px';
      stall.style.width = marketWidth + 'px';
      stage.toggleAttribute('data-small', width < 295);
      stage.toggleAttribute('data-tall', cut > height);
      scene.resize(width, height, marketWidth);
      checkClearance();
    }
    updateText();
  }

  function illuminate() {
    if (config.cacheGlowEnabled !== false && !motion.matches) {
      mounted?.stall.animate([{ filter: 'brightness(1.46)' }, { filter: 'brightness(1)' }],
        { duration: 950, easing: 'ease-out' });
    }
  }
  function celebrate() {
    if (!mounted || config.fireworksEnabled === false) return;
    mounted.scene.burst();
    if (state !== 'thinking') transition('complete', 1220);
  }
  function send() {
    const now = performance.now();
    if (!mounted || state === 'thinking' || now - lastSend < 260) return;
    cancelled = false;
    lastSend = now;
    transition('sending', 1150);
  }
  function stopVisible() {
    if (!mounted) return false;
    const list = mounted.card.querySelectorAll<HTMLElement>(STOP);
    for (let i = 0; i < list.length; i++) {
      const node = list[i];
      if (node.hidden) continue;
      if (node.getClientRects().length && getComputedStyle(node).visibility !== 'hidden') return true;
    }
    return false;
  }
  function observeThinking() {
    if (stopVisible()) {
      clearTimeout(finish);
      finish = 0;
      if (state !== 'thinking') {
        cancelled = false;
        transition('thinking');
      }
    } else if (state === 'thinking' && !finish) {
      // React can replace the stop control momentarily between tool calls.
      finish = setTimeout(() => {
        finish = 0;
        if (!mounted?.card.isConnected || stopVisible() || state !== 'thinking') return;
        transition('idle');
        // A stopped generation is not necessarily a successful task. At
        // closing time leave a visible cue even after a background return.
        const quiet = mounted.marketClock.sky.quiet;
        setWaiting(!cancelled && quiet);
        if (!cancelled && !doc.hidden && !quiet) celebrate();
        cancelled = false;
      }, 380);
    }
  }
  function release() {
    clearTimeout(timer);
    clearTimeout(finish);
    clearTimeout(scrollProbe);
    finish = 0;
    if (mounted) {
      const { changes, resize, scene, stage, frieze, shell, card } = mounted;
      changes.disconnect();
      resize.disconnect();
      scene.destroy();
      stage.remove();
      frieze.remove();
      shell?.removeAttribute('data-ag-cny27-shell');
      card.removeAttribute('data-ag-cny27-card');
      mounted = null;
    }
    panelRef = modelRef = textRange = null;
    lastText = null;
    lastTextDims = lastMask = '';
    lastFilled = false;
    nextTabletAt = 0;
    levelKey = '';
    pendingDrop = null;
    editor = footer = null;
    dims = '';
    state = 'idle';
    cancelled = false;
  }
  function queueRefresh() {
    if (!scheduled && !doc.hidden && !destroyed) {
      scheduled = requestAnimationFrame(() => {
        scheduled = 0;
        refresh(false);
      });
    }
  }
  function queueText() {
    if (!textScheduled && !doc.hidden && !destroyed) {
      textScheduled = requestAnimationFrame(() => {
        textScheduled = 0;
        updateText();
      });
    }
  }
  function createMount(card: HTMLElement) {
    let shell = card.closest<HTMLElement>('.surface-composer');
    if (shell === card) shell = null;
    shell?.setAttribute('data-ag-cny27-shell', '');
    const positioned = getComputedStyle(card).position !== 'static';
    card.setAttribute('data-ag-cny27-card', positioned ? 'positioned' : 'static');
    const stage = layer(card, 'stage');
    stage.setAttribute(OWNED_ATTR, '1');
    stage.setAttribute('aria-hidden', 'true');
    stage.contentEditable = 'false';
    stage.dataset.state = 'idle';
    const painting = layer(stage, 'painting');
    layer(painting, 'sky');
    layer(painting, 'eaves');
    const horizon = layer(painting, 'horizon', 'canvas');
    const stall = layer(painting, 'market');

    // The painting clips at the corners. Its sibling is free to sit on the
    // outside edge, without participating in the host's flex layout.
    const frieze = layer(card, 'frieze');
    frieze.setAttribute(OWNED_ATTR, '1');
    frieze.setAttribute('aria-hidden', 'true');
    frieze.contentEditable = 'false';
    const parade = layer(frieze, 'parade');
    layer(parade, 'roofs');
    const tablet = layer(parade, 'tablet');
    const dayLabel = layer(tablet, 'days');
    const garden = layer(frieze, 'garden');
    layer(garden, 'roofs');
    const marketClock = createMarketClock(stage, frieze, horizon, motion, config);
    const passage = layer(frieze, 'passage', 'canvas');
    const garland = createGarland(layer(garden, 'garland', 'canvas'), motion, config, sprites);
    const walkers = createWalkers(layer(garden, 'walkers', 'canvas'),
      layer(parade, 'visitors', 'canvas'), passage, motion, sprites, marketClock.sky);
    const embers = layer(parade, 'embers', 'canvas');
    const scene = createProcession(layer(painting, 'sparks', 'canvas'), motion, embers, garland, walkers, sprites, marketClock);
    scene.update(state, config, false);
    layer(stage, 'rail');
    const resize = new ResizeObserver(fit);
    resize.observe(stage);
    if (shell) resize.observe(shell);
    const changes = new MutationObserver(records => {
      let structural = false, edited = false;
      for (let i = 0; i < records.length; i++) {
        const target = records[i].target;
        if (stage.contains(target) || frieze.contains(target)) continue;
        if (editor?.contains(target)) edited = true;
        else { structural = true; break; }
      }
      if (structural) queueRefresh();
      else if (edited) queueText();
    });
    changes.observe(card, { childList: true, subtree: true, attributes: true,
      attributeFilter: ['data-testid', 'aria-label', 'hidden', 'aria-busy'] });
    return { card, shell, stage, painting, stall, frieze, parade, tablet, dayLabel, garden,
      marketClock, passage, garland, scene, resize, changes };
  }

  function refresh(full = true) {
    if (destroyed || !config.enabled || doc.hidden) return;
    const next = full || !mounted?.card.isConnected ? findComposerCard(doc) : mounted.card;
    const id = conversationOf(next);
    const switched = id !== conversation;
    if (switched) {
      if (conversation || telemetryReady) fallback = 0;
      fallbackCapacity = 0;
      conversation = id;
      requestId = '';
      awaitingCache = false;
      telemetryReady = false;
    }
    const reset = switched || (mounted?.card ?? null) !== next ||
      Boolean(next && (!mounted?.stage.isConnected || !mounted?.frieze.isConnected));
    if (reset) {
      release();
      if (next) mounted = createMount(next);
    }
    syncTheme(reset || full);
    if (!mounted) return;
    const { card, resize } = mounted;
    editor = card.querySelector(EDITOR);
    const tools = card.querySelector(FOOTER);
    if (footer !== tools) {
      if (footer) resize.unobserve(footer);
      footer = tools;
      if (footer) resize.observe(footer);
    }
    readLevel(reset);
    fit();
    updateTime(reset);
    if (reset || (full && performance.now() - lastProbe > 350)) checkClearance();
    observeThinking();
  }
  function poll() {
    if (destroyed || !config.enabled || doc.hidden) return;
    if (leaseMs > 0 && performance.now() > leaseDeadline) {
      api.destroy();
      return;
    }
    if (!mounted?.card.isConnected || !mounted.stage.isConnected || !mounted.frieze.isConnected ||
        conversationOf(mounted.card) !== conversation) {
      refresh(true);
      return;
    }
    syncTheme(false);
    readLevel(false);
    updateTime(false);
    observeThinking();
    if (performance.now() - lastProbe > 2000) checkClearance();
  }
  function syncConfig(next: Partial<Config> = {}) {
    const toggle = config.contextMeterEnabled;
    Object.assign(config, next);
    if (config.enabled) {
      refresh(true);
      litState();
      if (toggle !== config.contextMeterEnabled) showLevel(pct, true);
    } else {
      release();
      clearWarmBg();
      doc.documentElement.removeAttribute('data-ag-cny27-theme');
    }
    return { ok: true } as const;
  }
  function onKey(event: KeyboardEvent) {
    const target = event.target as Node | null;
    if (!mounted?.card.contains(target) || event.isComposing) return;
    if (event.key === 'Escape' && state === 'thinking') cancelled = true;
    if (event.key === 'Enter' && editor?.contains(target) && !event.shiftKey &&
      !event.altKey && !event.metaKey && !event.ctrlKey) send();
  }
  function onClick(event: MouseEvent) {
    const target = event.target as Element | null;
    if (!target) return;
    if (!mounted?.card.contains(target)) return;
    if (target.closest?.(STOP)) cancelled = true;
    const button = target.closest?.<HTMLButtonElement>(SEND);
    if (button && !button.disabled) send();
  }
  function onInput(event: Event) {
    const target = event.target as Node | null;
    if (!mounted?.card.contains(target)) return;
    if (editor?.contains(target)) setWaiting(false);
    updateText();
  }
  function onScroll() {
    if (doc.hidden) return;
    if (doc.documentElement?.getAttribute?.(WARM_BG_ATTR) !== null) {
      queueWarmSweep();
    }
    if (!mounted) return;
    clearTimeout(scrollProbe);
    const wait = 70 - (performance.now() - lastProbe);
    if (wait <= 0) checkClearance();
    else scrollProbe = setTimeout(checkClearance, wait);
  }
  const onVisibility = () => {
    if (!doc.hidden && leaseMs > 0) {
      // Grant a grace window after system sleep or hidden-tab timer throttling.
      leaseDeadline = Math.max(leaseDeadline, performance.now() + Math.min(leaseMs, 15000));
    }
    refresh(true);
  };
  const unlisten: Array<() => void> = [];
  function listen<K extends keyof DocumentEventMap>(name: K, handler: (event: DocumentEventMap[K]) => void) {
    doc.addEventListener(name, handler, true);
    unlisten.push(() => doc.removeEventListener(name, handler, true));
  }
  root.addEventListener('resize', checkClearance);
  listen('input', onInput);
  listen('click', onClick);
  listen('keydown', onKey);
  listen('scroll', onScroll);
  listen('visibilitychange', onVisibility);
  refresh(true);
  const interval = setInterval(poll, 520);
  const api: ComposerController = {
    ok: true,
    syncConfig,
    getActiveConversationId: () => mounted?.card.isConnected ? conversationOf(mounted.card) : '',
    heartbeat(ownerToken = '', ttlMs = 0) {
      if (destroyed) return { ok: false, unmounted: true };
      const ttl = Number(ttlMs) || 0;
      if (ttl > 0) {
        leaseOwner = String(ownerToken || leaseOwner);
        leaseMs = Math.max(10000, ttl);
        leaseDeadline = performance.now() + leaseMs;
      } else {
        leaseMs = 0;
        leaseDeadline = Infinity;
      }
      return { ok: true, owner: leaseOwner };
    },
    setDemoContext(value, compressed = false) {
      fallback = value;
      if (dashboard == null) showLevel(value, false, compressed);
    },
    launchFirework: celebrate,
    updateTelemetry(data = {}) {
      if (destroyed) return { ok: false };
      if (data.conversationId && conversation && data.conversationId !== conversation) {
        refresh(true);
        if (conversation && data.conversationId !== conversation) return { ok: false, changed: true };
      }
      if (typeof data.contextPct === 'number' && Number.isFinite(data.contextPct)) {
        fallback = data.contextPct;
        fallbackCapacity = data.maxTokens || 0;
        if (mounted && !doc.hidden) readLevel(!telemetryReady && dashboard == null);
      }
      if (data.latestRequestId && data.latestRequestId !== requestId) {
        requestId = data.latestRequestId;
        awaitingCache = telemetryReady;
      }
      if (awaitingCache && requestId === data.latestRequestId && typeof data.cacheHitPct === 'number' && Number.isFinite(data.cacheHitPct)) {
        awaitingCache = false;
        if (data.cacheHitPct >= 70) illuminate();
      }
      telemetryReady = true;
      return { ok: true };
    },
    destroy() {
      if (destroyed) return;
      destroyed = true;
      clearInterval(interval);
      cancelAnimationFrame(scheduled);
      cancelAnimationFrame(textScheduled);
      root.removeEventListener('resize', checkClearance);
      for (const unsubscribe of unlisten) unsubscribe();
      release();
      clearWarmBg();
      style.remove();
      doc.documentElement.removeAttribute('data-ag-cny27-theme');
      if (root.__agCny27Voxel === api) {
        try { delete root.__agCny27Voxel; } catch {}
      }
    }
  };
  return api;
};
