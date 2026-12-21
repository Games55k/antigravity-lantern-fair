// An inset painting and a separate, click-through parade along the rim.
// Keep the legacy CDP API for replacing and removing earlier skins.
(function (root) {
  'use strict';

  const STYLE_ID = 'ag-cny27-voxel-css';
  const TOKEN_STYLE_ID = 'ag-cny27-warm-tokens';
  const OWNED_ATTR = 'data-ag-cny27-owned';
  const WARM_BG_ATTR = 'data-ag-cny27-warm-bg';
  const WARM_SURFACES_ATTR = 'data-ag-cny27-warm-surfaces';
  const WARM_SURFACE_ATTR = 'data-ag-cny27-warm-surface';
  const WARM_GRAD_ATTR = 'data-ag-cny27-warm-grad';
  const RAW_HSL_RE = /^([0-9.]+)(?:deg|rad|grad|turn)?[\s,]+([0-9.]+)%[\s,]+([0-9.]+)%(?:\s*[,/]\s*([0-9.]+)(%?))?$/i;
  const CHROME_LANDMARKS = 'aside, nav, header, [role="navigation"], [role="complementary"], [role="banner"]';
  const MAIN_LANDMARKS = 'main, [role="main"]';
  const OVERLAY_LANDMARKS = 'dialog, [role="dialog"], [role="menu"], [role="listbox"], [role="tooltip"]';
  const CHROME_HINT_RE = /(?:^|[\s_-])(?:sidebar|side-bar|sidenav|left-pane|titlebar|title-bar|topbar|top-bar|activitybar|statusbar|nav-rail|navigation)(?:$|[\s_-])/i;
  const CUSTOM_VAR_RE = /^--[a-zA-Z0-9_-]+$/;
  const SURFACE_VAR_RE = /(?:bg|background|surface|canvas|panel|pane|sidebar|side-bar|header|topbar|titlebar|toolbar|statusbar|activitybar|menubar|nav|drawer|card|popover|modal|dialog|menu|dropdown|tooltip|input|field|muted|secondary|subtle|tertiary|hover|selected|active|border|divider|separator|outline|stroke|hairline|gray|grey|slate|zinc|neutral|stone|chrome|sticky|scrim|fade|tint|container|fill|layer|base|elevated|row|item|list|tab|wash|shade|highlight|shell|frame|bar|strip|pill|chip|badge|button|control|action|overlay|backdrop|gradient)/i;
  const SKIP_VAR_RE = /^--(?:cny|pulse|sw)-|^--(?:color-)?white$|(?:^|[-_])(?:fg|on-|inverse|inverted|contrast)(?:$|[-_])|(?:foreground|text|ink|font|icon|glyph|caret|cursor|link|primary|brand|focus|ring|danger|error|warn|warning|success|info|destructive|chart|syntax|token|diff|added|deleted|modified|shadow|radius|spacing|size|width|height|padding|margin|gap|z-|duration|ease|opacity|blur|tracking|leading|weight)/i;
  const KNOWN_HOST_VARS = [
    '--background', '--secondary', '--sidebar', '--sidebar-background', '--muted', '--sidebar-accent',
    '--accent', '--card', '--popover', '--input', '--border', '--sidebar-border', '--card-border',
    '--color-background', '--color-background-primary', '--color-background-secondary', '--color-background-tertiary',
    '--color-card', '--color-border-primary', '--color-border-secondary',
    '--surface-base', '--surface-primary', '--surface-secondary', '--surface-sidebar', '--surface-elevated', '--surface-card',
    '--vscode-editor-background', '--vscode-panel-background', '--vscode-tab-activeBackground', '--vscode-breadcrumb-background',
    '--vscode-sideBar-background', '--vscode-sideBarSectionHeader-background', '--vscode-activityBar-background',
    '--vscode-titleBar-activeBackground', '--vscode-titleBar-inactiveBackground', '--vscode-statusBar-background',
    '--vscode-tab-inactiveBackground', '--vscode-editorGroupHeader-tabsBackground', '--vscode-editorWidget-background',
    '--vscode-menu-background', '--vscode-dropdown-background', '--vscode-input-background', '--vscode-quickInput-background',
    '--vscode-notifications-background', '--vscode-panel-border', '--vscode-sideBar-border', '--vscode-editorGroup-border',
    '--vscode-widget-border', '--vscode-titleBar-border', '--vscode-tab-border', '--vscode-chat-requestBackground',
    '--vscode-list-hoverBackground', '--vscode-list-activeSelectionBackground', '--vscode-list-inactiveSelectionBackground',
  ];
  const ROOT_RULE_RE = /(?::root|:host|\bhtml\b|\bbody\b|#root\b|#app\b|\.monaco-workbench\b|\.light\b|\.theme-light\b|\.vscode-light\b|\[data-(?:theme|color-scheme|color-mode))/i;
  const DARK_OR_SKIP_SEL_RE = /ag-cny27|surface-composer|agent-input-box|agentSidePanelInputBox|\.dark\b|\.vscode-dark\b|data-theme=["']?dark|data-color-(?:scheme|mode)=["']?dark|::(?:selection|backdrop|-webkit-scrollbar|placeholder)/i;
  const BARE_ROOT_SEL_RE = /(?:^|[\s>+~])(?:html|body|:root|:host|\*)(?:[.#[:][^\s>+~]*)?$/i;
  const DARK_MEDIA_RE = /(?:prefers-color-scheme\s*:\s*dark|\bprint\b)/i;
  const GRAD_COLOR_RE = /rgba?\([^)]+\)|color\([^)]+\)|oklch\([^)]+\)|hsla?\([^)]+\)|#[0-9a-f]{3,8}|\b(?:white|whitesmoke|gainsboro|transparent)\b/gi;
  const TW_GRAD_PROPS = ['--tw-gradient-from', '--tw-gradient-via', '--tw-gradient-to'];
  const REJECT_TAGS = new Set(['SVG', 'CANVAS', 'IFRAME', 'WEBVIEW', 'VIDEO', 'AUDIO', 'IMG', 'PICTURE', 'SCRIPT', 'STYLE', 'NOSCRIPT', 'CODE']);
  const CONTAINER_TAGS = new Set(['DIV', 'SECTION', 'ASIDE', 'NAV', 'HEADER', 'FOOTER', 'MAIN', 'ARTICLE', 'UL', 'OL', 'LI', 'DIALOG', 'PRE', 'FORM', 'DETAILS', 'SUMMARY']);
  const HEADER_BAR_TAGS = new Set(['BUTTON', 'A', 'H1', 'H2', 'H3', 'H4']);
  const WARM_SWATCHES = {
    bg: { hex: '#fbf4e6', rgb: '251, 244, 230', hsl: '40 72% 94%' },
    chrome: { hex: '#f4ead7', rgb: '244, 234, 215', hsl: '39 57% 90%' },
    muted: { hex: '#f1e4cd', rgb: '241, 228, 205', hsl: '38 56% 87%' },
    accent: { hex: '#efe0c6', rgb: '239, 224, 198', hsl: '38 56% 86%' },
    select: { hex: '#ebd9bc', rgb: '235, 217, 188', hsl: '37 53% 83%' },
    pressed: { hex: '#e3cfa9', rgb: '227, 207, 169', hsl: '39 50% 78%' },
    card: { hex: '#fffaf0', rgb: '255, 250, 240', hsl: '40 100% 97%' },
    border: { hex: '#e4d4bc', rgb: '228, 212, 188', hsl: '36 43% 82%' },
    cardBorder: { hex: '#decab0', rgb: '222, 202, 176', hsl: '34 42% 78%' },
  };

  function hslToRgb(hDeg, sPct, lPct) {
    const h = (((hDeg % 360) + 360) % 360) / 360;
    const s = Math.max(0, Math.min(1, sPct / 100));
    const l = Math.max(0, Math.min(1, lPct / 100));
    if (s === 0) return [l, l, l];
    const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
    const p = 2 * l - q;
    const hue = (t) => {
      const u = t < 0 ? t + 1 : t > 1 ? t - 1 : t;
      if (u < 1 / 6) return p + (q - p) * 6 * u;
      if (u < 1 / 2) return q;
      if (u < 2 / 3) return p + (q - p) * (2 / 3 - u) * 6;
      return p;
    };
    return [hue(h + 1 / 3), hue(h), hue(h - 1 / 3)];
  }

  function rgbInfo(r, g, b, alpha, rawHsl = false, minAlpha = 0.8) {
    if (!Number.isFinite(alpha) || alpha < minAlpha) return null;
    return {
      lum: r * 0.299 + g * 0.587 + b * 0.114,
      chroma: Math.max(r, g, b) - Math.min(r, g, b),
      warmth: (r - b) * 255,
      alpha,
      rawHsl,
    };
  }

  function parseColorInfo(color, minAlpha = 0.8) {
    const raw = String(color || '').trim();
    if (!raw) return null;
    const lower = raw.toLowerCase();
    if (lower === 'transparent') return minAlpha <= 0 ? rgbInfo(0, 0, 0, 0, false, minAlpha) : null;
    if (lower === 'white') return rgbInfo(1, 1, 1, 1, false, minAlpha);
    if (lower === 'whitesmoke') return rgbInfo(245 / 255, 245 / 255, 245 / 255, 1, false, minAlpha);
    if (lower === 'gainsboro') return rgbInfo(220 / 255, 220 / 255, 220 / 255, 1, false, minAlpha);
    if (raw.startsWith('#')) {
      const hex = raw.slice(1);
      if (/^[0-9a-f]{3,4}$/i.test(hex)) {
        const r = parseInt(hex[0] + hex[0], 16) / 255;
        const g = parseInt(hex[1] + hex[1], 16) / 255;
        const b = parseInt(hex[2] + hex[2], 16) / 255;
        const a = hex.length === 4 ? parseInt(hex[3] + hex[3], 16) / 255 : 1;
        return rgbInfo(r, g, b, a, false, minAlpha);
      }
      if (/^[0-9a-f]{6}(?:[0-9a-f]{2})?$/i.test(hex)) {
        const r = parseInt(hex.slice(0, 2), 16) / 255;
        const g = parseInt(hex.slice(2, 4), 16) / 255;
        const b = parseInt(hex.slice(4, 6), 16) / 255;
        const a = hex.length === 8 ? parseInt(hex.slice(6, 8), 16) / 255 : 1;
        return rgbInfo(r, g, b, a, false, minAlpha);
      }
    }
    const rgb = raw.match(
      /^rgba?\(\s*([0-9.]+)\s*[,\s]\s*([0-9.]+)\s*[,\s]\s*([0-9.]+)(?:\s*[,/]\s*([0-9.]+)(%?))?\s*\)$/i
    );
    if (rgb) {
      const alpha = rgb[4] !== undefined ? (rgb[5] === '%' ? Number(rgb[4]) / 100 : Number(rgb[4])) : 1;
      return rgbInfo(Number(rgb[1]) / 255, Number(rgb[2]) / 255, Number(rgb[3]) / 255, alpha, false, minAlpha);
    }
    const srgb = raw.match(
      /^color\(\s*srgb\s+([0-9.]+)\s+([0-9.]+)\s+([0-9.]+)(?:\s*\/\s*([0-9.]+)(%?))?\s*\)$/i
    );
    if (srgb) {
      const alpha = srgb[4] !== undefined ? (srgb[5] === '%' ? Number(srgb[4]) / 100 : Number(srgb[4])) : 1;
      return rgbInfo(Number(srgb[1]), Number(srgb[2]), Number(srgb[3]), alpha, false, minAlpha);
    }
    const hslFn = raw.match(
      /^hsla?\(\s*([0-9.]+)(?:deg)?\s*[,\s]\s*([0-9.]+)%\s*[,\s]\s*([0-9.]+)%(?:\s*[,/]\s*([0-9.]+)(%?))?\s*\)$/i
    );
    if (hslFn) {
      const alpha = hslFn[4] !== undefined ? (hslFn[5] === '%' ? Number(hslFn[4]) / 100 : Number(hslFn[4])) : 1;
      const [r, g, b] = hslToRgb(Number(hslFn[1]), Number(hslFn[2]), Number(hslFn[3]));
      return rgbInfo(r, g, b, alpha, false, minAlpha);
    }
    const rawHsl = raw.match(RAW_HSL_RE);
    if (rawHsl) {
      const alpha = rawHsl[4] !== undefined ? (rawHsl[5] === '%' ? Number(rawHsl[4]) / 100 : Number(rawHsl[4])) : 1;
      const [r, g, b] = hslToRgb(Number(rawHsl[1]), Number(rawHsl[2]), Number(rawHsl[3]));
      return rgbInfo(r, g, b, alpha, true, minAlpha);
    }
    const oklch = raw.match(
      /^oklch\(\s*([0-9.]+)(%?)(?:\s+([0-9.]+)(%?))?(?:\s+([0-9.]+)(?:deg)?)?(?:\s*\/\s*([0-9.]+)(%?))?\s*\)$/i
    );
    if (oklch) {
      const alpha = oklch[6] !== undefined ? (oklch[7] === '%' ? Number(oklch[6]) / 100 : Number(oklch[6])) : 1;
      if (!Number.isFinite(alpha) || alpha < minAlpha) return null;
      const lum = oklch[2] === '%' ? Number(oklch[1]) / 100 : Number(oklch[1]);
      const cRaw = oklch[3] !== undefined ? Number(oklch[3]) : 0;
      const cNorm = oklch[4] === '%' ? (cRaw / 100) * 0.4 : cRaw;
      const hue = oklch[5] !== undefined ? Number(oklch[5]) : 0;
      const warmth = cNorm >= 0.013 && hue >= 55 && hue <= 105 ? 20 : 0;
      return { lum, chroma: cNorm * 2.5, warmth, alpha, rawHsl: false };
    }
    return null;
  }

  function parseColorLuminance(color) {
    return parseColorInfo(color)?.lum ?? null;
  }

  function isNeutralLightColor(color) {
    const info = parseColorInfo(color);
    return Boolean(info && info.alpha >= 0.8 && info.lum >= 0.78 && info.chroma <= 0.09);
  }

  function isUnthemedLightColor(color) {
    const info = parseColorInfo(color);
    return Boolean(info && info.alpha >= 0.8 && info.lum >= 0.78 && info.chroma <= 0.09 && info.warmth < 12);
  }

  function pickWarmSwatch(varName, info) {
    if (/^--(?:background|color-background(?:-primary)?|surface-(?:base|primary)|vscode-(?:(?:editor|panel|breadcrumb)-background|tab-activeBackground))$/i.test(varName)) {
      return WARM_SWATCHES.bg;
    }
    if (/(?:border|divider|outline|separator|stroke|hairline)/i.test(varName)) {
      return info.lum < 0.86 ? WARM_SWATCHES.cardBorder : WARM_SWATCHES.border;
    }
    if (/(?:sidebar|side-bar|nav|rail|drawer|activity|titlebar|title-bar|header|topbar|top-bar|toolbar|menubar|statusbar|chrome|tab-inactive|color-background-secondary|surface-secondary)/i.test(varName)) {
      return info.lum < 0.91 ? WARM_SWATCHES.accent : WARM_SWATCHES.chrome;
    }
    if (/(?:popover|menu|dropdown|tooltip|modal|dialog|card|elevated|input|field|widget|notifications)/i.test(varName)) {
      return WARM_SWATCHES.card;
    }
    if (/^--secondary$/i.test(varName)) {
      return info.lum >= 0.92 ? WARM_SWATCHES.chrome : WARM_SWATCHES.muted;
    }
    if (/(?:hover|active|selected|muted|subtle|tertiary|secondary|chip|badge|pill|well|track|container-high|container-highest|chat-request)/i.test(varName)) {
      return info.lum < 0.9 ? WARM_SWATCHES.accent : WARM_SWATCHES.muted;
    }
    if (info.lum >= 0.965) return WARM_SWATCHES.bg;
    if (info.lum >= 0.92) return WARM_SWATCHES.chrome;
    if (info.lum >= 0.86) return WARM_SWATCHES.muted;
    return WARM_SWATCHES.border;
  }

  function formatWarmSwatch(swatch, info) {
    if (info.rawHsl) return swatch.hsl;
    if (info.alpha < 0.99) return `rgba(${swatch.rgb}, ${Number(info.alpha.toFixed(3))})`;
    return swatch.hex;
  }

  function withAttrSuspended(html, attr, fn) {
    const prev = html?.getAttribute?.(attr) ?? null;
    if (prev !== null) html.removeAttribute(attr);
    try {
      return fn();
    } finally {
      if (prev !== null && html) html.setAttribute(attr, prev);
    }
  }

  function withWarmSuspended(doc, fn) {
    return withAttrSuspended(doc?.documentElement, WARM_BG_ATTR, fn);
  }

  function isTransparentColor(color) {
    const raw = String(color || '').trim();
    if (!raw || raw === 'transparent') return true;
    const m = raw.match(/[,/]\s*([0-9.]+)(%?)\s*\)$/);
    if (!m) return false;
    const a = m[2] === '%' ? Number(m[1]) / 100 : Number(m[1]);
    return Number.isFinite(a) && a <= 0.02;
  }

  function hasVisibleShadow(shadow) {
    const raw = String(shadow || '').trim();
    if (!raw || raw === 'none') return false;
    const parts = raw.split(/,(?![^(]*\))/);
    for (let i = 0; i < parts.length; i++) {
      const p = parts[i].trim();
      if (!p || p === 'none') continue;
      const col = p.match(/rgba?\([^)]+\)|color\([^)]+\)|oklch\([^)]+\)|hsla?\([^)]+\)|#[0-9a-f]{3,8}/i)?.[0];
      if (col && isTransparentColor(col)) continue;
      // Ignore spread-only focus rings (x=0, y=0, blur=0), e.g. Tailwind ring-2.
      const rest = (col ? p.replace(col, '') : p).replace(/\binset\b/gi, '').trim();
      const nums = (rest.match(/-?[0-9.]+(?:px|rem|em)?/g) || []).map((v) => parseFloat(v) || 0);
      if (nums.length >= 3 && nums[0] === 0 && nums[1] === 0 && nums[2] === 0) continue;
      return true;
    }
    return false;
  }

  function rewriteNeutralLightGradient(bgImage, inChrome) {
    const raw = String(bgImage || '').trim();
    if (!raw || raw === 'none' || !/^linear-gradient\(/i.test(raw) || /url\(/i.test(raw)) return null;
    const matches = [...raw.matchAll(GRAD_COLOR_RE)];
    if (!matches.length) return null;
    let opaqueNeutralCount = 0;
    let minOpaqueLum = 1;
    for (let i = 0; i < matches.length; i++) {
      const info = parseColorInfo(matches[i][0], 0);
      if (!info) return null;
      if (info.alpha >= 0.25) {
        if (info.lum < 0.78 || info.chroma > 0.09 || info.warmth >= 12) return null;
        if (info.alpha >= 0.7) {
          opaqueNeutralCount += 1;
          if (info.lum < minOpaqueLum) minOpaqueLum = info.lum;
        }
      }
    }
    if (!opaqueNeutralCount) return null;
    const targetRgb = inChrome === null
      ? pickLiteralWarmSwatch(minOpaqueLum).rgb
      : inChrome
        ? (minOpaqueLum < 0.94 ? WARM_SWATCHES.select.rgb : WARM_SWATCHES.chrome.rgb)
        : (minOpaqueLum < 0.94 ? WARM_SWATCHES.muted.rgb : WARM_SWATCHES.bg.rgb);
    return raw.replace(GRAD_COLOR_RE, (token) => {
      const info = parseColorInfo(token, 0);
      if (!info) return token;
      if (info.alpha < 0.01) return `rgba(${targetRgb}, 0)`;
      if (info.alpha < 0.99) return `rgba(${targetRgb}, ${Number(info.alpha.toFixed(3))})`;
      return `rgb(${targetRgb})`;
    });
  }

  function hasVisibleEdge(cs) {
    const bw = parseFloat(cs.borderTopWidth) || 0;
    if (bw > 0 && cs.borderTopStyle !== 'none' && !isTransparentColor(cs.borderTopColor)) return true;
    return hasVisibleShadow(cs.boxShadow);
  }

  function resolveCssColorInfo(raw, probe) {
    const direct = parseColorInfo(raw);
    if (direct) return direct;
    if (!probe || !raw) return null;
    try {
      probe.style.color = '';
      probe.style.color = raw;
      if (!probe.style.color) return null;
      const resolved = getComputedStyle(probe).color;
      return parseColorInfo(resolved);
    } catch {
      return null;
    }
  }

  function pickLiteralWarmSwatch(lum) {
    if (lum >= 0.992) return WARM_SWATCHES.bg;
    if (lum >= 0.945) return WARM_SWATCHES.chrome;
    if (lum >= 0.88) return WARM_SWATCHES.select;
    return WARM_SWATCHES.pressed;
  }

  function isMirrorableLiteralBg(info) {
    return Boolean(info && info.alpha >= 0.8 && info.lum >= 0.8 && info.lum <= 0.992 &&
      info.chroma <= 0.07 && info.warmth < 12);
  }

  function hasNonTwVar(raw) {
    return /var\(\s*--(?!tw-(?:bg-opacity|gradient-))/i.test(String(raw || ''));
  }

  function stripTwOpacityVar(raw) {
    return String(raw || '').replace(/var\(\s*--tw-bg-opacity(?:\s*,\s*([0-9.]+))?\s*\)/gi, (_, fb) => fb || '1');
  }

  function splitSelectorList(selectorText) {
    const out = [];
    let start = 0;
    let paren = 0;
    let bracket = 0;
    for (let i = 0; i < selectorText.length; i++) {
      const ch = selectorText[i];
      if (ch === '(') paren += 1;
      else if (ch === ')') paren = Math.max(0, paren - 1);
      else if (ch === '[') bracket += 1;
      else if (ch === ']') bracket = Math.max(0, bracket - 1);
      else if (ch === ',' && !paren && !bracket) {
        const part = selectorText.slice(start, i).trim();
        if (part) out.push(part);
        start = i + 1;
      }
    }
    const tail = selectorText.slice(start).trim();
    if (tail) out.push(tail);
    return out;
  }

  function resolveNestedSelector(parentSel, childSel) {
    if (!parentSel) return childSel;
    const parents = splitSelectorList(parentSel);
    const children = splitSelectorList(childSel);
    const out = [];
    for (let i = 0; i < parents.length && out.length < 16; i++) {
      const p = parents[i];
      for (let j = 0; j < children.length && out.length < 16; j++) {
        const c = children[j];
        out.push(c.includes('&') ? c.replace(/&/g, p) : `${p} ${c}`);
      }
    }
    return out.join(',');
  }

  function scopeMirroredSelector(selectorText) {
    const cond = '[data-ag-cny27-theme="light"][data-ag-cny27-warm-bg]';
    const parts = splitSelectorList(selectorText);
    const scoped = [];
    for (let i = 0; i < parts.length; i++) {
      const sel = parts[i];
      if (!sel || sel.includes('&') || BARE_ROOT_SEL_RE.test(sel) || DARK_OR_SKIP_SEL_RE.test(sel)) continue;
      if (/^html(?=[.#[:\s>+~])/i.test(sel)) {
        scoped.push(sel.replace(/^html/i, `html:where(${cond})`));
      } else if (/^:root(?=[.#[:\s>+~])/i.test(sel)) {
        scoped.push(sel.replace(/^:root/i, `:root:where(${cond})`));
      } else {
        scoped.push(`:where(html${cond}) ${sel}`);
      }
    }
    return scoped.join(',');
  }

  function rewriteTwGradStop(raw, probe) {
    const text = String(raw || '').trim();
    if (!text || hasNonTwVar(text)) return null;
    const matches = text.match(GRAD_COLOR_RE);
    if (!matches || !matches.length) return null;
    const token = matches.find((m) => m.toLowerCase() !== 'transparent');
    if (!token) return null;
    const info = resolveCssColorInfo(token, probe) || parseColorInfo(token, 0);
    if (!info || info.lum < 0.8 || info.chroma > 0.07 || info.warmth >= 12) return null;
    const sw = pickLiteralWarmSwatch(info.lum);
    const replacement = info.alpha < 0.01
      ? `rgba(${sw.rgb}, 0)`
      : info.alpha < 0.99
        ? `rgba(${sw.rgb}, ${Number(info.alpha.toFixed(3))})`
        : sw.hex;
    return text.replace(token, replacement);
  }

  function collectDynamicWarmTokensCss(doc, scopeAnchor = null) {
    try {
      if (typeof getComputedStyle !== 'function' || !doc?.documentElement) return '';
      const names = new Set(KNOWN_HOST_VARS);
      const literalRuleEntries = [];
      const addFromStyle = (st) => {
        if (!st || !st.length) return;
        for (let i = 0; i < st.length; i++) {
          const prop = st[i];
          if (typeof prop === 'string' && prop.startsWith('--') && CUSTOM_VAR_RE.test(prop) &&
              !SKIP_VAR_RE.test(prop) && SURFACE_VAR_RE.test(prop)) {
            names.add(prop);
          }
        }
      };
      const considerStyleRule = (effectiveSel, st, wrappers) => {
        if (!effectiveSel || !st || literalRuleEntries.length >= 1200) return;
        const scoped = scopeMirroredSelector(effectiveSel);
        if (!scoped) return;
        const bgCol = (st.backgroundColor || st.getPropertyValue?.('background-color') || '').trim();
        let bgCandidate = '';
        if (bgCol && !hasNonTwVar(bgCol)) {
          const fast = parseColorInfo(stripTwOpacityVar(bgCol));
          if (!fast || isMirrorableLiteralBg(fast)) bgCandidate = bgCol;
        }
        const bgImg = (st.backgroundImage || st.getPropertyValue?.('background-image') || '').trim();
        const gradCandidate = (bgImg && /^linear-gradient\(/i.test(bgImg) && !hasNonTwVar(bgImg)) ? bgImg : '';
        const twGrad = [];
        for (let k = 0; k < TW_GRAD_PROPS.length; k++) {
          const prop = TW_GRAD_PROPS[k];
          const val = (st.getPropertyValue?.(prop) || '').trim();
          if (val && !hasNonTwVar(val)) twGrad.push([prop, val]);
        }
        const scopedVars = [];
        if (!ROOT_RULE_RE.test(effectiveSel) && st.length) {
          for (let k = 0; k < st.length && scopedVars.length < 8; k++) {
            const prop = st[k];
            if (typeof prop === 'string' && prop.startsWith('--') && CUSTOM_VAR_RE.test(prop) &&
                !SKIP_VAR_RE.test(prop) && SURFACE_VAR_RE.test(prop)) {
              const val = (st.getPropertyValue?.(prop) || '').trim();
              if (val && !hasNonTwVar(val)) {
                const fast = parseColorInfo(val);
                if (!fast || isMirrorableLiteralBg(fast)) scopedVars.push([prop, val]);
              }
            }
          }
        }
        if (bgCandidate || gradCandidate || twGrad.length || scopedVars.length) {
          literalRuleEntries.push({
            scoped,
            style: st,
            wrappers,
            bgCandidate,
            gradCandidate,
            twGrad,
            scopedVars,
          });
        }
      };
      const walkRules = (rules, depth, parentSel = '', wrappers = []) => {
        if (!rules || depth > 8) return;
        for (let i = 0; i < rules.length; i++) {
          const rule = rules[i];
          if (!rule) continue;
          const cond = typeof rule.conditionText === 'string' ? rule.conditionText : (rule.media?.mediaText || '');
          if (cond && DARK_MEDIA_RE.test(cond)) continue;
          if (rule.selectorText) {
            const effectiveSel = resolveNestedSelector(parentSel, rule.selectorText);
            if (ROOT_RULE_RE.test(effectiveSel)) {
              addFromStyle(rule.style);
            }
            considerStyleRule(effectiveSel, rule.style, wrappers);
            if (rule.cssRules?.length) {
              walkRules(rule.cssRules, depth + 1, effectiveSel, wrappers);
            }
          } else if (rule.cssRules) {
            let nextWrappers = wrappers;
            if (cond && (rule.type === 4 || rule.media)) {
              nextWrappers = wrappers.concat(`@media ${cond}`);
            } else if (cond && rule.type === 12) {
              nextWrappers = wrappers.concat(`@supports ${cond}`);
            } else if (typeof rule.name === 'string' && !rule.media) {
              nextWrappers = wrappers.concat(rule.name ? `@layer ${rule.name}` : '@layer');
            }
            walkRules(rule.cssRules, depth + 1, parentSel, nextWrappers);
          } else if (rule.style && parentSel) {
            // CSSNestedDeclarations inside nested @media/@supports within a style rule.
            considerStyleRule(parentSel, rule.style, wrappers);
          }
        }
      };
      addFromStyle(doc.documentElement.style);
      addFromStyle(doc.body?.style);
      const sheets = doc.styleSheets;
      if (sheets) {
        for (let i = 0; i < sheets.length; i++) {
          const sheet = sheets[i];
          const ownerId = sheet?.ownerNode?.id || '';
          if (ownerId === STYLE_ID || ownerId === TOKEN_STYLE_ID) continue;
          try {
            if (sheet.cssRules) walkRules(sheet.cssRules, 0, '', []);
          } catch {}
        }
      }
      const decls = [];
      const mirroredRules = [];
      withWarmSuspended(doc, () => {
        const probeHost = scopeAnchor?.isConnected ? scopeAnchor : (doc.body || doc.documentElement);
        let probe = null;
        if (probeHost && typeof doc.createElement === 'function') {
          try {
            probe = doc.createElement('span');
            probe.setAttribute?.(OWNED_ATTR, '1');
            if (probe.style) probe.style.cssText = 'position:absolute;visibility:hidden;pointer-events:none';
            probeHost.appendChild(probe);
          } catch {
            probe = null;
          }
        }
        try {
          const probeStyle = probe ? getComputedStyle(probe) : null;
          const htmlStyle = getComputedStyle(doc.documentElement);
          const bodyStyle = doc.body ? getComputedStyle(doc.body) : null;
          for (const name of names) {
            let raw = (probeStyle?.getPropertyValue?.(name) || '').trim();
            if (!raw) raw = (htmlStyle.getPropertyValue?.(name) || '').trim();
            if (!raw && bodyStyle) raw = (bodyStyle.getPropertyValue?.(name) || '').trim();
            if (!raw) continue;
            const info = resolveCssColorInfo(raw, probe);
            if (!info || info.alpha < 0.8 || info.lum < 0.78 || info.chroma > 0.09) continue;
            const swatch = pickWarmSwatch(name, info);
            decls.push(`${name}:${formatWarmSwatch(swatch, info)} !important`);
          }
          // Mirror hardcoded off-white/gray background-color, linear-gradient, Tailwind
          // --tw-gradient-*, and component-scoped surface vars at 0ms while keeping exact
          // specificity (:where), original @layer/@media nesting, and !important parity.
          for (let i = 0; i < literalRuleEntries.length && mirroredRules.length < 800; i++) {
            const { scoped, style: st, wrappers, bgCandidate, gradCandidate, twGrad, scopedVars } = literalRuleEntries[i];
            const ruleDecls = [];
            if (bgCandidate) {
              const info = resolveCssColorInfo(stripTwOpacityVar(bgCandidate), probe);
              if (isMirrorableLiteralBg(info)) {
                const sw = pickLiteralWarmSwatch(info.lum);
                const imp = st.getPropertyPriority?.('background-color') === 'important' ? ' !important' : '';
                const val = /--tw-bg-opacity/i.test(bgCandidate)
                  ? `rgb(${sw.rgb.replace(/,\s*/g, ' ')} / var(--tw-bg-opacity, 1))`
                  : info.alpha < 0.99
                    ? `rgba(${sw.rgb}, ${Number(info.alpha.toFixed(3))})`
                    : sw.hex;
                ruleDecls.push(`background-color:${val}${imp}`);
              }
            }
            if (gradCandidate) {
              const rewritten = rewriteNeutralLightGradient(gradCandidate, null);
              if (rewritten) {
                const imp = st.getPropertyPriority?.('background-image') === 'important' ? ' !important' : '';
                ruleDecls.push(`background-image:${rewritten}${imp}`);
              }
            }
            for (let k = 0; k < twGrad.length; k++) {
              const [prop, rawVal] = twGrad[k];
              const rewritten = rewriteTwGradStop(rawVal, probe);
              if (rewritten) {
                const imp = st.getPropertyPriority?.(prop) === 'important' ? ' !important' : '';
                ruleDecls.push(`${prop}:${rewritten}${imp}`);
              }
            }
            for (let k = 0; k < scopedVars.length; k++) {
              const [prop, rawVal] = scopedVars[k];
              const info = resolveCssColorInfo(rawVal, probe);
              if (isMirrorableLiteralBg(info)) {
                const sw = pickLiteralWarmSwatch(info.lum);
                const imp = st.getPropertyPriority?.(prop) === 'important' ? ' !important' : '';
                ruleDecls.push(`${prop}:${formatWarmSwatch(sw, info)}${imp}`);
              }
            }
            if (ruleDecls.length) {
              let cssRule = `${scoped}{${ruleDecls.join(';')}}`;
              for (let w = wrappers.length - 1; w >= 0; w--) {
                cssRule = `${wrappers[w]}{${cssRule}}`;
              }
              mirroredRules.push(cssRule);
            }
          }
        } finally {
          try { probe?.remove?.(); } catch {}
        }
      });
      const out = [];
      if (decls.length) {
        out.push(`html[data-ag-cny27-theme="light"][data-ag-cny27-warm-bg],html[data-ag-cny27-theme="light"][data-ag-cny27-warm-bg] :is(body,#root,#app,.monaco-workbench,.light,.theme-light,.vscode-light,[data-theme="light"]){${decls.join(';')}}`);
      }
      if (mirroredRules.length) out.push(mirroredRules.join(''));
      return out.join('');
    } catch {}
    return '';
  }

  function detectWarmTokenFormat(doc) {
    try {
      if (typeof getComputedStyle !== 'function' || !doc?.documentElement) return 'color';
      return withWarmSuspended(doc, () => {
        const html = doc.documentElement;
        let raw = (getComputedStyle(html).getPropertyValue?.('--background') || '').trim();
        if (!raw && doc.body) {
          raw = (getComputedStyle(doc.body).getPropertyValue?.('--background') || '').trim();
        }
        return raw && RAW_HSL_RE.test(raw) ? 'hsl' : 'color';
      });
    } catch {}
    return 'color';
  }

  function detectLightTheme(doc, anchor) {
    try {
      const html = doc.documentElement;
      const body = doc.body;
      if (!html) return false;
      const explicit = html.getAttribute('data-ag-cs-theme') || html.getAttribute('data-theme') || '';
      if (explicit === 'light') return true;
      if (explicit === 'dark') return false;
      if (html.classList.contains('light') || body?.classList?.contains('light') ||
          body?.classList?.contains('vscode-light') || body?.classList?.contains('vscode-high-contrast-light')) return true;
      if (html.classList.contains('dark') || body?.classList?.contains('dark') ||
          body?.classList?.contains('vscode-dark') || body?.classList?.contains('vscode-high-contrast')) return false;

      if (typeof getComputedStyle !== 'function') return false;

      // Suspend our own warm background override synchronously while probing
      // native host colors so Light -> Dark transitions never self-lock.
      return withWarmSuspended(doc, () => {
        // Skip transparent or lightly tinted layers (e.g. Electron browser pane
        // punch-through where body backgroundColor becomes rgba(0, 0, 0, 0)).
        let el = anchor?.parentElement || null;
        while (el) {
          if (!el.hasAttribute?.('data-ag-cny27-card') && !el.hasAttribute?.('data-ag-cny27-shell')) {
            const lum = parseColorLuminance(getComputedStyle(el).backgroundColor);
            if (lum !== null) return lum > 0.55;
          }
          el = el.parentElement;
        }
        for (const node of [body, html]) {
          if (!node) continue;
          const lum = parseColorLuminance(getComputedStyle(node).backgroundColor);
          if (lum !== null) return lum > 0.55;
        }

        const scheme = (getComputedStyle(html).colorScheme || getComputedStyle(body || html).colorScheme || '').trim();
        if (scheme === 'light') return true;
        if (scheme === 'dark') return false;

        const fgLum = parseColorLuminance(getComputedStyle(body || html).color);
        if (fgLum !== null) {
          if (fgLum < 0.45) return true;
          if (fgLum > 0.6) return false;
        }
        return false;
      });
    } catch {}
    return false;
  }

  function findComposerCard(doc) {
    const selectors = [
      '[data-testid="agent-input-box"] .surface-composer-card',
      '.surface-composer .surface-composer-card',
      '.surface-composer-card',
      '[data-testid="agent-input-box"]',
      '#antigravity\\.agentSidePanelInputBox',
    ];
    for (const sel of selectors) {
      try {
        const list = doc.querySelectorAll(sel);
        for (const el of list) {
          const r = el.getBoundingClientRect();
          if (r && r.width >= 220 && r.height >= 40) return el;
        }
      } catch {}
    }
    return null;
  }

  const FOOTER = '.agy-composer-footer, [data-testid="composer-footer"]';
  const EDITOR = '[contenteditable="true"], textarea, [role="textbox"]';
  const STOP = '[data-testid="input-cancel-button"], [data-testid="stop-generation-button"], ' +
    'button[aria-label*="stop generation" i], button[aria-label*="stop generating" i], ' +
    'button[aria-label*="停止生成"]';
  const SEND = '[data-testid="send-button"], [data-testid="input-send-button"]';

  function conversationOf(card) {
    // The sidebar also contains data-cascade-id entries. Only take the owner.
    return card?.closest('[data-cascade-id]')?.dataset.cascadeId ||
      document.location.pathname.match(/\b[\da-f]{8}(-[\da-f]{4}){3}-[\da-f]{12}\b/i)?.[0] || '';
  }

  function dashboardLevel(panel) {
    const chip = (panel?.shadowRoot || panel)?.querySelector(
      '[aria-label="Context window"], [aria-label="上下文窗口"], .context-label'
    );
    const title = chip?.closest('[title]')?.title || '';
    const number = title.match(/(?:Ctx|Context|上下文)\s*([0-9.]+)\s*%/i) ||
      chip?.querySelector('.context-label')?.textContent.match(/([0-9.]+)\s*%/) ||
      chip?.textContent.match(/^\s*([0-9.]+)\s*%/);
    if (!number || Number(number[1]) > 100) return null;
    const capacity = title.match(/\/\s*([\d.,]+\s*[km]?)/i)?.[1] || '';
    return { pct: Number(number[1]), capacity };
  }

  const spriteCache = new WeakMap();
  function getSprites(doc) {
    let set = spriteCache.get(doc);
    if (set) return set;
    const radial = (size, stops) => {
      const c = doc.createElement('canvas');
      c.width = c.height = size;
      const ctx = c.getContext('2d');
      if (ctx) {
        const r = size / 2;
        const grad = ctx.createRadialGradient(r, r, 0, r, r, r);
        for (const [o, col] of stops) grad.addColorStop(o, col);
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, size, size);
      }
      return c;
    };
    set = {
      warm: radial(64, [[0, 'rgba(255,237,148,1)'], [.37, 'rgba(255,139,38,.57)'], [1, 'rgba(255,96,6,0)']]),
      steam: radial(32, [[0, 'rgba(255,239,202,1)'], [1, 'rgba(253,227,190,0)']]),
      steamShade: radial(32, [[0, 'rgba(164,98,55,.6)'], [1, 'rgba(164,98,55,0)']]),
      snow: radial(24, [[0,'#fff'], [.28,'#edfaff'], [.55,'#b6cfe5cb'], [1,'#82a5c300']]),
      mist: radial(64, [[0,'#edf7f3'], [.52,'#c0cfd5a6'], [1,'#9fbac500']]),
      firefly: radial(48, [[0,'#ffffdd'], [.11,'#ffffa1'], [.2,'#ebfe689c'],
        [.42,'#c3f46944'], [.68,'#a1d95020'], [1,'#69984600']]),
      orange: radial(64, [[0, 'rgba(255,119,12,1)'], [1, 'rgba(255,119,12,0)']]),
      fire: radial(64, [[0, 'rgba(255,134,30,1)'], [1, 'rgba(255,122,22,0)']]),
      gold: radial(48, [[0, 'rgba(255,244,157,1)'], [.45, 'rgba(255,191,40,.62)'], [1, 'rgba(255,191,40,0)']]),
    };
    spriteCache.set(doc, set);
    return set;
  }

  function blit(ctx, sprite, x, y, r, alpha = 1) {
    if (r <= 0 || alpha <= 0) return;
    const prev = ctx.globalAlpha;
    ctx.globalAlpha = prev * alpha;
    ctx.drawImage(sprite, x - r, y - r, r * 2, r * 2);
    ctx.globalAlpha = prev;
  }

  function blitOval(ctx, sprite, x, y, rx, ry, alpha = 1) {
    if (rx <= 0 || ry <= 0 || alpha <= 0) return;
    const prev = ctx.globalAlpha;
    ctx.globalAlpha = prev * alpha;
    ctx.drawImage(sprite, x - rx, y - ry, rx * 2, ry * 2);
    ctx.globalAlpha = prev;
  }

  // Orthographic parts from art/garland.py. Only the articulated braid moves.
  // This shares the market's clock and does no extra painting when settled.
  function createGarland(canvas, motion, config, sprites) {
    const pen = canvas.getContext('2d');
    const sheet = new Image();
    const anchor = 35, top = 31, pitch = 4.18;
    const clamp = x => Math.max(0, Math.min(x, 1));
    canvas.width = 192;
    canvas.height = 402;
    pen?.scale(3, 3);
    let ready = false, room = false, visible = false, dirty = true;
    let shown = 0, target = 0, start = 0, age = 0, duration = 0;
    let burning = false, wind = 0, light = 0;
    const flecks = [];

    function place(available, clipped) {
      // When the right margin vanishes, remove the box immediately so a
      // fading strand cannot create horizontal overflow during a resize.
      if (clipped !== undefined) canvas.toggleAttribute('data-clipped', clipped);
      room = available;
      const next = ready && room && config.contextMeterEnabled !== false;
      if (next === visible) return;
      visible = next;
      canvas.toggleAttribute('data-visible', visible);
      settle();
      if (visible) draw(0);
    }
    sheet.onload = () => {
      ready = Boolean(pen);
      place(room);
    };
    sheet.src = '/src/runtime/garland.webp';

    function settle() {
      duration = 0;
      burning = false;
      shown = target;
      flecks.length = 0;
      dirty = true;
      canvas.dataset.action = 'still';
    }

    function update(pct, reset, compressed) {
      const next = pct / 5;
      place(room);
      if (!reset && next === target) return;
      target = next;
      canvas.dataset.pct = String(pct);
      canvas.dataset.whole = String(Math.floor(target));
      if (!visible || reset || motion.matches || document.hidden || target === shown) {
        settle();
        draw(0);
        return;
      }
      start = shown;
      age = 0;
      burning = compressed && target < start && config.fireworksEnabled !== false;
      duration = burning ? Math.min(1.35, .42 + (start - target) * .053) :
        Math.min(.72, .22 + Math.abs(start - target) * .08);
      canvas.dataset.action = burning ? 'compact' : target > start ? 'grow' : 'adjust';
      dirty = true;
    }

    function pieces(index) {
      const side = index % 2 ? 1 : -1;
      const x = anchor + side * 6, y = top + pitch * index + 4;
      for (let i = 0; i < 12; i++) {
        flecks.push({
          x, y, vx: side * Math.random() * 36 + Math.random() * 16 - 8,
          vy: -8 - Math.random() * 46, age: 0, life: .28 + Math.random() * .44,
          spin: Math.random() * 18 + 5, paper: i % 3 === 0
        });
      }
    }
    function stroke(x, y, x1, y1, w, color) {
      pen.beginPath();
      pen.moveTo(x, y);
      pen.lineTo(x1, y1);
      pen.lineWidth = w;
      pen.strokeStyle = color;
      pen.stroke();
    }
    function debris(dt) {
      for (let j = flecks.length - 1; j >= 0; j--) {
        const f = flecks[j];
        f.age += dt;
        if (f.age >= f.life) {
          flecks[j] = flecks[flecks.length - 1];
          flecks.pop();
          continue;
        }
        f.x += f.vx * dt;
        f.y += f.vy * dt;
        f.vy += 175 * dt;
        const a = clamp((f.life - f.age) * 5);
        if (f.paper) {
          pen.save();
          pen.globalAlpha = a;
          pen.translate(f.x, f.y);
          const ang = f.spin * f.age;
          pen.rotate(ang);
          const ca = Math.cos(ang);
          pen.fillStyle = ca > 0 ? '#d63911' : '#ff9254';
          pen.fillRect(-1, -1.8, ca * 2, 3.6);
          pen.restore();
        } else {
          pen.globalAlpha = a;
          blit(pen, sprites.orange, f.x, f.y, 3, 1);
          stroke(f.x, f.y, f.x - f.vx * .035, f.y - f.vy * .035, .98, '#ffda75');
          pen.globalAlpha = 1;
        }
      }
    }

    function draw(dt, intensity = light) {
      if (light !== intensity) {
        light = intensity;
        dirty = true;
      }
      if (!visible) return;
      if (motion.matches) settle();
      const thinking = light > 0 && !motion.matches;
      if (!dirty && !duration && !thinking && !flecks.length) return;
      wind += dt;
      let swing = thinking ? light * 1.6 * Math.sin(wind * 4.2) : 0;
      if (duration) {
        age += dt;
        const t = clamp(age / duration);
        const old = shown;
        const progress = burning ? t * (1.35 - .35 * t) : 1 - (1 - t) ** 3;
        shown = t === 1 ? target : start + (target - start) * progress;
        swing += Math.sin(t * Math.PI * 2) * (1 - t) * 3.8;
        if (burning && config.sparksEnabled !== false) {
          for (let i = Math.ceil(old) - 1; i >= Math.ceil(shown); i--) pieces(i);
        }
        if (t === 1) {
          duration = 0;
          burning = false;
          canvas.dataset.action = 'still';
        }
      }
      pen.clearRect(0, 0, 64, 134);
      pen.lineCap = 'round';
      pen.drawImage(sheet, 0, 0, 44*8, 24*8, 0, 9, 44, 24);
      const xAt = y => anchor + swing * (y - top) / 85;
      const end = top + shown * pitch;
      const tip = xAt(end);
      stroke(anchor, top, tip, end + 4, 2.1, '#801607');
      stroke(anchor - .3, top, tip - .3, end + 4, .86, '#ef6629');
      if (target >= 16) blit(pen, sprites.orange, tip, end + 7, 10, .73);
      pen.drawImage(sheet, 92*8, 0, 20*8, 20*8, tip - 10, end + 2, 20, 20);
      for (let i = Math.ceil(shown) - 1; i >= 0; i--) {
        const y = top + pitch * i;
        const portion = clamp(shown - i);
        const right = i % 2;
        pen.save();
        pen.translate(xAt(y), y);
        pen.rotate(-swing / 85);
        pen.globalAlpha = Math.sqrt(portion);
        pen.drawImage(sheet, (right ? 68 : 48)*8, (i & 2 ? 20 : 0)*8, 160, 160,
          right ? -4 : -16, -4, 20, 20);
        pen.restore();
      }
      if (burning) {
        blit(pen, sprites.orange, tip, end + 4, 15, 1);
        blit(pen, sprites.gold, tip, end + 4, 7, 1);
      } else if (thinking) {
        const u = (wind * .85) % 1;
        const y = top - 5 + u * (end - top + 11);
        const a = light * Math.min(1, u*7, (1-u)*7);
        blit(pen, sprites.orange, xAt(y), y, 11, a * .96);
        blit(pen, sprites.gold, xAt(y), y, 4.5, a);
      }
      debris(dt);
      dirty = false;
    }
    return {
      draw, place, update, settle,
      destroy() { sheet.onload = null; flecks.length = 0; }
    };
  }

  // The rear street keeps its own time on the shared animation clock. A
  // customer can finish an errand while the main lantern bearer is at rest.
  function createBazaar(canvas, walkers, glow, repaint, sprites, sky, prop) {
    const vendors = new Image(), shoppers = new Image(), winterCoats = new Image();
    const stallSheets = {
      classic: '/src/runtime/stalls.webp',
      spring: '/src/runtime/stalls-spring.webp',
      summer: '/src/runtime/stalls-summer.webp',
      autumn: '/src/runtime/stalls-autumn.webp',
      winter: '/src/runtime/stalls-winter.webp',
    };
    const sheets = {};
    for (const [season, url] of Object.entries(stallSheets)) {
      const sheet = sheets[season] = new Image();
      sheet.onload = repaint;
      sheet.src = url;
    }
    const stalls = sheets.classic;
    let seconds = 0, bustle = 0, energy = 0, busyFor = 0, span = 0, booths = [], scale = 1;
    const clamp = v => Math.max(0, Math.min(1, v));
    const smooth = v => clamp(v)**2 * (3-2*clamp(v));
    // The street stays open. Thin the crowd gradually, keeping the vendors
    // and one late shopper in the scene even at the quietest hour.
    const arrival = [.15, .46, .55, .67];
    const crowd = arrival.map(level => Number(sky.crowd >= level));
    function schedule(dt) {
      const fade = (value, present) => clamp(value + (present ? 1 : -1)*dt*3);
      for (let i = 0; i < arrival.length; i++) crowd[i] = fade(crowd[i], sky.crowd >= arrival[i]);
    }
    const people = [
      // The basket carrier browses the flowers. The child runs to the candy cart.
      { image: shoppers, row: 0, size: .82, speed: 10, x: .34, way: [.72,.88,.39,.12], y: 51.1 },
      { image: shoppers, row: 3, size: .61, speed: 13, x: .66, way: [.56,.29,.7,.89], y: 53 },
      // Stagger arrivals so a short pulse of activity doesn't flash a crowd.
      { image: walkers, row: 6, size: .79, speed: 14, x: 0, way: [.33,.135], home: 0, delay: .24, y: 52.1 },
      { image: walkers, row: 3, size: .78, speed: 13, x: 1, way: [.68,.85], home: 1, delay: .81, y: 51.6 }
    ];
    for (const p of people) {
      Object.assign(p, { next: 0, covered: 0, wait: 0, face: p.way[0] < p.x ? 1 : 0,
        opacity: p.home == null ? 1 : 0 });
    }

    function arrange(width) {
      span = width;
      const choices = width >= 190 ? [[0,.21],[1,.49],[2,.789]] :
        width >= 124 ? [[0,.275],[2,.73]] : width >= 64 ? [[1,.5]] : [];
      scale = Math.min(.97, width / (choices.length === 3 ? 224 : choices.length === 2 ? 151 : 81));
      booths = choices.map(([index, at]) => ({ index, x: at*width }));
    }

    function walk(p, dt, busy) {
      const visitor = p.home != null;
      if (visitor && !p.opacity && busyFor < p.delay) return;
      const leaving = visitor && !busy;
      const target = leaving ? p.home : p.way[p.next];
      const dx = (target-p.x)*span;
      const speed = leaving ? Math.max(p.speed*1.4, span*(p.home ? .11 : .095)) : p.speed*(1+energy*.28);
      // Pause to look at the wares, then pivot towards the next stall.
      if (leaving) p.next = p.wait = 0;
      const face = p.wait > .4 ? .5 : dx < 0 ? 1 : 0;
      p.face += Math.max(-dt*1.9, Math.min(dt*1.9,face-p.face));
      p.walking = p.wait <= 0 && p.face === face && dx !== 0;
      if (p.wait > 0) p.wait -= dt;
      if (!p.walking) return;
      const step = Math.min(Math.abs(dx), dt*speed);
      p.x += Math.sign(dx)*step / span;
      p.covered += step;
      const arrived = Math.abs(dx)-step < .01;
      if (arrived) p.x = target;
      // Opacity follows the walk through the lamppost, not a timer. Turning
      // around during a cancellation or restart preserves the current fade.
      if (visitor) {
        p.opacity = smooth(Math.abs(p.x-p.home)*span / Math.max(24,span*.105));
        if (!p.opacity) {
          p.covered = 0;
          p.face = p.home;
        }
      }
      if (arrived && !leaving) {
        p.next = (p.next+1) % p.way.length;
        p.wait = (p.size < .7 ? 1.7 : 2.4) - .7*energy;
      }
    }

    const guests = [];
    function steam(g) {
      // Faint warm plumes unfurl independently and disperse above the baskets.
      const drift = 2 + 1.8 * Math.sin(seconds * 1.14);
      const liftY = 11 + 7 * sky.steam + 3 * energy;
      const baseA = (.25 + .08 * energy) * sky.steam;
      const prev = g.globalAlpha;
      for (let i = 0; i < 3; i++) {
        const age = (bustle * .29 + i / 3) % 1;
        for (let j = 0; j < 6; j++) {
          const t = age - j * .042;
          if (t < 0) continue;
          const x = 41 + i + t * (drift + 2.8 * Math.sin(t * 7 + seconds * 1.6 + i));
          const y = 20.4 - t * liftY;
          const r = 1.9 + t * 3.3;
          g.globalAlpha = prev * (Math.sin(Math.PI * t) ** .7) * baseA * (1 - j / 8);
          // A warm edge keeps the plume legible against light parchment.
          g.drawImage(sprites.steamShade, x - r + 1.2, y - r + .6, r * 2, r * 2);
          g.drawImage(sprites.steam, x - r, y - r, r * 2, r * 2);
        }
      }
      g.globalAlpha = prev;
    }

    function stand(g, {index, x}, guests, ratio = scale) {
      g.save();
      g.translate(x,51.4);
      g.scale(ratio,ratio);
      g.translate(-32,-38);
      // Lift the awning over the steamer, keeping the posts planted on the paving.
      const drawLayer = row => {
        const rise = !row && index === 0 ? 3 : 0;
        const atlas = sheets[sky.scene];
        g.drawImage(atlas.naturalWidth ? atlas : stalls,index*256,row*160,256,160,0,-rise,64,40+rise);
      };
      if (index !== 1) drawLayer(0);
      const interest = guests.reduce((v,p) => Math.max(v,
        p.visible * smooth(1-Math.abs(p.x*span-x)/23)), 0);
      const phase = bustle * [1.16,.89,.75][index] + index*2.45;
      const lift = smooth(.32 - .42*Math.cos(phase) + .34*interest + .12*energy);
      const frame = Math.round(11*lift);
      const size = (index === 1 ? 18.5 : 17)/18;
      const anchor = [26,28,34][index];
      g.drawImage(vendors,frame*96,index*112,96,112,anchor-10*size,35.5-25*size,24*size,28*size);
      drawLayer(1);
      const wick = (.4 + .12*Math.sin(phase*2.3) + .18*energy)*sky.lamps;
      if (!index) {
        steam(g);
        glow(g,15.8,22,8,wick);
        glow(g,49,22,8,wick);
      } else if (index === 1) {
        glow(g,19.3,25.6,8,wick);
        if (sky.scene === 'autumn') {
          glow(g,51,34,7,.34+wick*.47);
          for (let i = 0; i < 4; i++) {
            const t = (bustle * .39 + i/4) % 1;
            blit(g,sprites.steam,51+2*Math.sin(t*6+seconds),28-11*t,1.5+2*t,.53*(1-t));
          }
        }
      } else glow(g,15,23.8,9,wick);
      g.restore();
    }

    function customer(g,p,bearer) {
      const x = p.x*span;
      const y = p.y - 2.4*(1-p.opacity);
      const size = p.size*Math.min(1,span/110);
      const row = p.row + (p.walking ? p.face : 2);
      const frame = p.walking ? Math.round(p.covered*16/(14.55*size))%16 : Math.round(15*p.face);
      // Keep the front lantern readable even when the traffic crosses it.
      const prev = g.globalAlpha;
      g.globalAlpha = prev * p.visible*(1-.35*smooth(1-Math.abs(bearer-x)/15));
      g.fillStyle = '#37170885';
      g.beginPath();
      g.ellipse(x,y,4.5*size,.85*size,0,0,Math.PI*2);
      g.fill();
      const winter = p.image === shoppers && sky.scene === 'winter' && winterCoats.naturalWidth;
      g.drawImage(winter ? winterCoats : p.image,frame*112,row*128,112,128,x-14*size,y-28*size,28*size,32*size);
      if (p.image === shoppers && sky.scene !== 'classic') {
        // Use the wrist projection from art/shoppers.py through the turn as
        // well as the stride. The new flower travels with the woven basket.
        const yaw = 1.36*(1-2*p.face);
        const step = p.walking ? frame*Math.PI/8 : 0;
        const swing = p.walking ? Math.cos(step) : 0;
        const handX = x + size*24*((.201+.018*Math.sin(step))*Math.cos(yaw)+(.236+.05*swing)*Math.sin(yaw));
        const side = Math.sin(yaw);
        if (p.row === 0 && sky.scene === 'spring') {
          const bought = span < 124 || p.next === 2 || p.next === 3 || p.next === 1 && p.wait > 0;
          if (bought) prop(g,3,handX,y-9*size,.47*size,28,-.44*side+.1*swing);
        }
        if (p.row === 3 && (sky.scene === 'autumn' || sky.festival === 'lantern') && sky.lamps > .4) {
          const rabbit = x - 9*side*size;
          prop(g,1,rabbit,y-12*size,.43*size,4,.12*swing,side>0);
          glow(g,rabbit,y-6*size,6,.47*sky.lamps);
        }
      }
      g.globalAlpha = prev;
    }

    function count(key,n) {
      if (canvas.dataset[key] !== String(n)) canvas.dataset[key] = String(n);
    }
    vendors.onload = shoppers.onload = winterCoats.onload = repaint;
    vendors.src = '/src/runtime/vendors.webp';
    shoppers.src = '/src/runtime/shoppers.webp';
    winterCoats.src = '/src/runtime/shoppers-winter.webp';
    const loneBooth = { x:149, index:0 };
    return {
      schedule, crowd,
      get time() { return seconds; },
      get energy() { return energy; },
      counter(g) {
        // The spare cell above the sugar cart holds the west lantern counter.
        if (stalls.naturalWidth) g.drawImage(stalls,256,0,256,160,115,18,64,40);
      },
      compact(g) {
        if (!stalls.naturalWidth || !vendors.naturalWidth) return;
        loneBooth.index = sky.scene === 'spring' ? 2 : sky.scene === 'winter' ? 0 : 1;
        loneBooth.x = loneBooth.index === 1 ? 144 : 149;
        guests.length = 0;
        stand(g,loneBooth,guests,loneBooth.index === 1 ? .94 : 1);
      },
      tick(dt, busy, compact = false) {
        const stroll = dt * sky.tempo;
        seconds += stroll;
        busyFor = busy ? busyFor+dt : 0;
        energy = clamp(energy + dt*(busy ? .72 : -.47));
        bustle += stroll * (1 + energy*.9);
        if (compact || span < 85) return;
        for (const p of people) walk(p,stroll,busy);
      },
      paint(g, width, bearer) {
        if (span !== width) arrange(width);
        if (!stalls.naturalWidth || !vendors.naturalWidth || !shoppers.naturalWidth) return;
        const limit = span >= 190 ? 4 : span >= 124 ? 2 : span >= 85 ? 1 : 0;
        guests.length = 0;
        for (let i = 0; i < limit; i++) {
          const p = people[i];
          p.visible = p.opacity*crowd[i];
          if (p.visible > 0) guests.push(p);
        }
        if (guests.length > 1) guests.sort((a,b) => a.y-b.y);
        count('stalls',booths.length);
        count('shoppers',guests.length);
        count('open',booths.length);
        for (const booth of booths) stand(g,booth,guests);
        for (const p of guests) customer(g,p,bearer);
      },
      destroy() {
        for (const sheet of Object.values(sheets)) sheet.onload = null;
        vendors.onload = shoppers.onload = winterCoats.onload = null;
      }
    };
  }

  // The lotus lamp and the market share a single, frame-limited clock.
  // The far rail is part of the street. The near rail, rendered from the
  // same camera, goes on last so the walkers pass behind individual posts.
  function createWalkers(bridge, tower, passage, motion, sprites, sky) {
    const doc = bridge.ownerDocument;
    const sheet = new Image();
    const east = bridge.getContext('2d'), west = tower.getContext('2d');
    bridge.width = 1024;
    bridge.height = 224;
    east?.scale(4, 4);
    let towerScale = 0;
    function syncTowerScale() {
      const tk = Math.min(2, root.devicePixelRatio || 1);
      if (tk === towerScale) return;
      towerScale = tk;
      tower.width = Math.round(256 * tk);
      tower.height = Math.round(56 * tk);
      west?.setTransform(tk, 0, 0, tk, 0, 0);
    }
    syncTowerScale();
    const clamp = x => Math.min(1, Math.max(0, x));
    const ease = x => clamp(x) ** 2 * (3 - 2 * clamp(x));
    const neighbors = new Image(), ram = new Image();
    const visitors = [
      { row: 3, path: 134, size: .91, courtesy: 0 },
      { row: 6, path: 21, size: .98, courtesy: 0 }
    ];
    let ready = false, pace = 0, elapsed = 0;
    let greeting = 0, approach = 0, nod = 0, glance = 0, welcome = 0;

    function glow(g, x, y, r, opacity) {
      blit(g, sprites.warm, x, y, r, opacity);
    }

    // Four independent 32px Blender cells, pivoting about the handle or stem.
    const accessories = new Image();
    function prop(g, index, x, y, scale, pivot, angle = 0, flip = false) {
      if (!accessories.naturalWidth) return;
      g.save();
      g.translate(x,y);
      g.rotate(angle);
      g.scale(flip ? -scale : scale,scale);
      g.drawImage(accessories,index*128,0,128,128,-16,-pivot,32,32);
      g.restore();
    }

    // Keep weather inside each street canvas. It inherits that bank's
    // occlusion, scale, visibility and reduced-motion clock.
    function snowfall(g, span, seed) {
      const n = Math.min(100, Math.ceil(span / 8.5));
      for (let j = 0; j < n; j++) {
        const i = j + seed;
        const near = (i * .41421) % 1;
        const phase = i * 2.39996;
        const age = (i * .7319 + elapsed * (.134 + .148 * near)) % 1;
        const x = span * ((i * .61803) % 1) + 9 * (age - .5) +
          2.8 * Math.sin(phase + 6 * age) + 2.4 * Math.sin(.73 * elapsed);
        const y = age * 56;
        const alpha = (.47 + .5 * near) * Math.min(1, age * 10, (1 - age) * 4);
        blit(g, sprites.snow, x, y, .96 + 1.42 * near, alpha * sky.snow);
      }
    }

    function weather(g, span, seed) {
      if (sky.snow) snowfall(g, span, seed);
      if (sky.rain) {
        g.save();
        // Backlit threads and the blue shadow stay faint on both host themes.
        g.globalAlpha *= sky.rain * .66;
        g.beginPath();
        const drops = Math.min(110, Math.ceil(span / 7.8));
        for (let j = 0; j < drops; j++) {
          const i = j + seed;
          const near = i * .41421 % 1;
          const t = (i * .7319 + elapsed * (1.03 + .63 * near)) % 1;
          const x = span * (i * .61803 % 1) - 8 * (t - .5);
          const y = 62*t - 4;
          g.moveTo(x,y);
          g.lineTo(x-.42-.31*near,y+2.9+2.4*near);
        }
        g.lineWidth = 1.12;
        g.strokeStyle = '#45699151';
        g.stroke();
        g.lineWidth = .68;
        g.strokeStyle = '#c4e1f4ac';
        g.stroke();
        g.restore();
      }
      if (sky.mist || sky.rain) {
        const fog = .17*sky.mist + .034*sky.rain;
        for (let i = 0; i < 4; i++) {
          const x = span*(.21+i*.19+.032*Math.sin(elapsed*.22+i));
          blitOval(g,sprites.mist,x,32+10*Math.sin(i*7+seed),span*.22,15,fog);
        }
      }
    }

    // Maple leaves occasionally show their edge in the breeze. Petals
    // follow a gentler arc, settling on the paving or just below the arch.
    function windfall(g, x, span, count, seed) {
      if (!sky.effects || (sky.scene !== 'spring' && sky.scene !== 'autumn')) return;
      const maple = sky.scene === 'autumn';
      const wind = Math.sin(.73*elapsed) * 3;
      const colors = maple ? ['#faac36','#d85216','#ffd465'] : ['#ff8eaf','#ffbcc9','#eb6488'];
      for (let j = 0; j < count; j++) {
        const i = seed + j, phase = i * 2.39996;
        // One leaf floats within reach of the sheep before blowing away.
        const landing = g === east && j === 0;
        const t = landing ? bankDrift() : (i*.61803+elapsed*(.117+.075*(i*.713%1)))%1;
        const f = unit(t*1.16);
        const spin = Math.cos(f*10+phase);
        const u = landing ? 35 - 16*f + 4*Math.sin(f*6.28) - 10*ease((t-.86)/.14)
          : x+span*(i*.413%1)+f*(14+wind)+6*Math.sin(f*7+phase);
        const v = 10+6*(i*.571%1)+f*36+3*Math.sin(f*6.28+phase)*(1-f);
        g.save();
        g.globalAlpha *= Math.min(1,t*7,(1-t)*9) * (.9-.26*sky.late);
        g.translate(u,v);
        g.rotate(phase+f*(maple ? 7 : 4));
        g.scale(.49+.51*Math.abs(spin),1);
        g.fillStyle = colors[i%3];
        g.beginPath();
        if (maple) {
          g.moveTo(-2.3,-.52);
          g.lineTo(-.86,-.32);
          g.lineTo(0,-2.86);
          g.lineTo(.78,-.4);
          g.lineTo(2.14,-.83);
          g.lineTo(.47,1.72);
          g.lineTo(-.55,1.67);
        } else {
          g.ellipse(0,0,1.2,2.23,.3,0,Math.PI*2);
        }
        g.fill();
        g.strokeStyle = maple ? '#8c3119aa' : '#bc49778c';
        g.lineWidth = .46;
        g.beginPath();
        g.moveTo(0,maple ? 2.64 : 2);
        g.lineTo(0,-.86);
        g.stroke();
        g.restore();
      }
    }

    function firefly(g, x, y, i, radius = 8) {
      const phase = i * 2.39996;
      const t = elapsed * (.85 + .08 * (i % 4));
      const pulse = .5 + .5 * Math.sin(2.18 * t + phase);
      const lit = .18 + .82 * pulse * pulse;
      const u = x + 6.8 * Math.sin(.83 * t + phase) + 2.5 * Math.cos(t * 1.72);
      const v = y + 4.6 * Math.cos(1.19 * t + phase) + 1.4 * Math.sin(t * 2.16);
      blit(g, sprites.firefly, u, v, radius * (.6 + .28 * pulse), lit * sky.flies);
      blit(g, sprites.firefly, u, v, radius * .5, (.44 + .56 * pulse) * sky.flies);
    }

    function hearth() {
      // The kettle spout projects to (180,44) on the tea-house render.
      const flicker = .48 + .12 * Math.sin(6 * elapsed) + .07 * Math.sin(11 * elapsed);
      blit(east, sprites.fire, 186, 49, 10, flicker);
      blitOval(east, sprites.warm, 186, 54, 10, 2, flicker);
      for (let i = 0; i < 7; i++) {
        const t = (elapsed * .37 + i / 7) % 1;
        const x = 180 - 5 * t + 1.1 * Math.sin(8 * t + elapsed * 2.3);
        blit(east, sprites.steam, x, 44 - t * 19, 1.6 + t * 3.4, (1 - t) * .9);
      }
    }

    // The stretch under the silk lamps changes length with the composer.
    // On the far bank we switch to the bridge model's coordinates, so the
    // same traveller can go behind the stone rail and through the tea door.
    const street = passage.getContext('2d');
    const props = new Image();
    const join = 20, steps = 159, departure = 215;
    let layout, laneCache = null, road = 0, direction = 1, stride = 0;
    let stop = 'turn', clock = 0, departed = false;
    const offering = 1.85, turnTime = .78;

    // Before the first journey, the night watch starts behind the tea-house
    // doors. Once walking, keep the same road position across changes of hour.
    function placeBearer() {
      if (departed || !layout || layout.hidden) return;
      stop = sky.quiet ? 'inside' : 'turn';
      road = sky.quiet ? layout.length + steps - join : 0;
      clock = sky.quiet ? 2.46 : 0;
    }

    function rebuildLaneCache() {
      laneCache = null;
      if (!layout || layout.hidden || !props.naturalWidth) return;
      const { start, end, a, b, scale, pk } = layout;
      const left = start + (244 - departure) * a, right = end - (join - 11) * b;
      const span = (right - left) / scale;
      if (span < 1) return;
      const res = scale * pk;
      const depth = span >= 64 ? 6 : 4;
      const pavingCanvas = doc.createElement('canvas');
      pavingCanvas.width = Math.max(1, Math.ceil((span + 2) * res));
      pavingCanvas.height = Math.max(1, Math.ceil((depth + 1) * res));
      const pc = pavingCanvas.getContext('2d');
      if (pc) {
        pc.scale(res, res);
        pc.translate(1, 0);
        const n = Math.max(1, Math.round(span / 64));
        for (let i = 0; i < n; i++) {
          pc.drawImage(props, 128 * 4, 50 * 4, 64 * 4, 6 * 4, i * span / n - .35, 0, span / n + .7, depth);
        }
      }
      let wireCanvas = null, wireW = 0, wireH = 0;
      const lamps = [];
      if (span >= 58) {
        const inset = Math.min(14, span * .12), length = span - 2 * inset;
        const sag = Math.min(4.5, length * .04);
        wireCanvas = doc.createElement('canvas');
        wireCanvas.width = Math.max(1, Math.ceil((span + 32) * res));
        wireCanvas.height = Math.max(1, Math.ceil(56 * res));
        wireW = wireCanvas.width / res;
        wireH = wireCanvas.height / res;
        const wc = wireCanvas.getContext('2d');
        if (wc) {
          wc.scale(res, res);
          wc.translate(16, 0);
          for (const post of [inset, span - inset]) {
            wc.drawImage(props, 0, 0, 32 * 4, 56 * 4, post - 16, 0, 32, 56);
          }
          wc.lineWidth = 1.05;
          wc.strokeStyle = '#784120';
          wc.beginPath();
          wc.moveTo(inset, 9);
          wc.quadraticCurveTo(span / 2, 9 + 2 * sag, span - inset, 9);
          wc.stroke();
          wc.lineWidth = .44;
          wc.strokeStyle = '#e7aa5c';
          wc.stroke();
        }
        // Odd count leaves a wider central bay for the suspended carp.
        const pairs = Math.min(10, Math.max(0, Math.floor((length - 35) / 46)));
        for (let i = -pairs; i <= pairs; i++) {
          const fish = !i, red = Math.abs(i) % 2 === 1;
          const u = .5 + i / (2 * pairs + 2);
          lamps.push({
            i, fish, red,
            at: inset + u * length,
            y: 9 + 4 * sag * u * (1 - u),
            size: fish ? .8 : .88
          });
        }
      }
      laneCache = {
        left, span, depth,
        pavingCanvas, pavingW: pavingCanvas.width / res, pavingH: pavingCanvas.height / res,
        wireCanvas, wireW, wireH, lamps
      };
    }

    function resize() {
      syncTowerScale();
      const rect = passage.getBoundingClientRect();
      if (!rect.width) {
        if (layout) layout.hidden = true;
        laneCache = null;
        paint();
        return;
      }
      const left = tower.parentElement.getBoundingClientRect();
      const right = bridge.parentElement.getBoundingClientRect();
      const width = passage.clientWidth;
      const ratio = width / rect.width;
      const a = left.width * ratio / 256, b = right.width * ratio / 256;
      const start = (left.left - rect.left) * ratio + departure*a;
      const end = (right.left - rect.left) * ratio + join*b;
      const scale = (a+b)/2, length = (end-start)/scale;
      // Preserve normalized progress on the variable span and the absolute
      // location on the fixed bridge, even across container breakpoints.
      if (layout) road = stop === 'offer' ? length + 2 - join :
        road < layout.length ? road / layout.length * length : length + road - layout.length;
      const pk = Math.min(2, root.devicePixelRatio || 1);
      layout = { start, end, a, b, length, scale, width, pk };
      placeBearer();
      passage.width = Math.max(1, Math.round(width * pk));
      passage.height = Math.round(56 * pk);
      street?.setTransform(pk, 0, 0, pk, 0, 0);
      rebuildLaneCache();
      paint();
    }

    function advance(dt) {
      if (!layout || layout.hidden) return;
      const limit = layout.length + steps - join;
      if (stop === 'walk') {
        const delta = dt*pace*22;
        const bank = layout.length + 2 - join;
        const next = Math.max(0, Math.min(limit, road + delta*direction));
        if (direction > 0 && road < bank && next >= bank) {
          // The lamp reaches the ram's muzzle at x=13 on the east bank.
          stop = 'offer';
          road = bank;
        } else road = next;
        stride += delta;
        if (direction > 0 && road === limit) stop = 'enter';
        if (direction < 0 && road === 0) stop = 'turn';
        clock = 0;
      } else {
        // Finish a threshold crossing before resting. Time inside the shop
        // advances only while the host is thinking.
        clock += dt * (stop === 'inside' || stop === 'turn' ? pace : 1);
        const duration = stop === 'inside' ? 2.7 : stop === 'turn' ? turnTime :
          stop === 'offer' ? offering : 1.65;
        if (clock < duration) return;
        if (stop === 'enter') stop = 'inside';
        else if (stop === 'inside') stop = 'exit';
        else {
          direction = stop === 'exit' ? -1 : 1;
          stop = 'walk';
          stride = 0;
        }
        clock = 0;
      }
    }

    function lane(x) {
      if (!laneCache) return;
      const { scale } = layout;
      const { left, span, depth, pavingCanvas, pavingW, pavingH, wireCanvas, wireW, wireH, lamps } = laneCache;
      const g = street;
      g.save();
      g.translate(left, 56 * (1 - scale));
      g.scale(scale, scale);
      g.drawImage(pavingCanvas, -1, 56 - depth, pavingW, pavingH);
      if (sky.scene === 'winter') {
        // Patches of snow along the back edge leave the busy path clear.
        for (let i = 8; i < span; i += 34) {
          blitOval(g, sprites.snow, i, 57 - depth, 12 + 4*Math.cos(i), 1.45, .68);
        }
      }
      const lightX = (x - left) / scale;
      bazaar.paint(g, span, lightX);
      if (wireCanvas) {
        g.drawImage(wireCanvas, -16, 0, wireW, wireH);
        const bt = bazaar.time * 1.55;
        const be = bazaar.energy;
        const swayAmp = .036 * sky.tempo + .045 * be;
        const reduced = motion.matches;
        for (let idx = 0; idx < lamps.length; idx++) {
          const item = lamps[idx];
          // The lantern bearer adds a moving highlight to the steady firelight.
          const near = ease(1 - Math.abs(lightX - item.at) / 46) * (.22 + .78*pace);
          const lit = lanternLight(sky, item.at / span);
          const angle = reduced ? 0 :
            swayAmp * Math.sin(bt + item.i * .65) + pace * near * .09 * direction;
          g.save();
          g.translate(item.at, item.y);
          if (angle) g.rotate(angle);
          g.scale(item.size, item.size);
          const w = item.fish ? 48 : 24, h = item.fish ? 24 : 20;
          const sx = (item.fish ? 80 : item.red ? 32 : 56)*4;
          const y = item.fish ? 10 : 7;
          glow(g, 0, y, item.fish ? 18 : 12, (.29 + .11*be)*lit + .58*near);
          g.drawImage(props, sx, 0, w*4, h*4, -w/2, -2, w, h);
          glow(g, 0, y, item.fish ? 8 : 5, .2*lit + near*.56);
          g.restore();
          blitOval(g, sprites.warm, item.at, 53, 16, 3.84, .15*lit + near*.36);
        }
      }
      if (lightX > -12 && lightX < span + 12) {
        blitOval(g, sprites.warm, lightX + 5 * direction, 53.4, 16, 3.2, .55);
      }
      windfall(g, 0, Math.max(1,span-14), Math.min(12,Math.floor(span/48)), 93);
      weather(g, span, 93);
      if (sky.flies) {
        for (let i = 0; i < Math.min(8, Math.floor(span / 74)); i++) {
          firefly(g, (i + .56) * 74, 33 + 7 * Math.cos(i * 2.7), i + 17, 7);
        }
      }
      g.restore();
    }

    // A pair of sliding lattice panels. The doorway follows the angled
    // storefront. The light falls onto the steps before the visitor turns.
    function doors(open, occupied) {
      east.save();
      east.translate(164.4,49.25);
      east.transform(1,.079,0,1,0,0);
      east.beginPath();
      east.rect(-6.15,-21.6,12.3,21.9);
      east.clip();
      for (const sign of [-1,1]) {
        east.save();
        east.scale(sign,1);
        east.drawImage(sheet,176*4,384*4,16*4,32*4,-6.4*open-10.85,-28.7,15.5,31.5);
        east.restore();
      }
      east.restore();
      if (open || occupied) {
        glow(east,164,39,14,.10*open+.21*occupied);
        glow(east,162,51,10,.32*open);
      }
    }

    function teaHouse() {
      tag(bridge,'keep',String(sky.keep > sky.late*.5));
      if (!sky.late) return;
      const light = Math.max(sky.keep, sky.late*welcome);
      // A single warm shade under the eaves and a pool of light on the
      // steps linger after the traveller stops, even with motion reduced.
      glow(east,170,33,18,.48*light);
      if (props.naturalWidth) {
        east.globalAlpha = light;
        east.drawImage(props, 56*4,0,24*4,20*4,161,26.7,18,15);
        east.globalAlpha = 1;
      }
      blit(east,sprites.gold,170,33.5,4.5,.74*light);
      blitOval(east,sprites.warm,165,51.5,18,4,.64*light);
      blitOval(east,sprites.gold,164,40,5,12,.45*light);
    }

    function traveller(drawMid) {
      if (!layout || layout.hidden) return;
      const { start, end, length, a, b, width } = layout;
      const local = join + road-length;
      const u = clamp(road/length);
      const x = start + (end-start)*u + Math.max(0,road-length)*b;
      const region = stop === 'inside' ? 'inside' : local >= 139 ? 'door' :
        local >= 50 ? 'bridge' : road > 244-departure ? 'street' : 'stall';
      if (passage.dataset.region !== region) passage.dataset.region = region;
      const carrierX = road < length ? x.toFixed(2) : '';
      if (passage.dataset.bearerX !== carrierX) passage.dataset.bearerX = carrierX;
      if (drawMid) {
        street.clearRect(0, 0, width, 56);
        lane(x);
      }
      if (stop === 'inside') return;
      if (stop === 'enter' || stop === 'exit') {
        const arriving = stop === 'enter';
        const t = clamp((clock-(arriving ? 0 : .43))/1.22);
        const up = arriving ? t : 1-t;
        return { x: steps+5.5*ease(up), y: 54.1-6.5*up,
          row: arriving ? 10 : 11, frame: Math.round(t*15), size: 1-.17*up,
          depth: 0, doorway: ease((up-.57)/.43) };
      }
      const turn = stop === 'turn';
      const walking = stop === 'walk' && pace > .15;
      const row = turn ? 9 : walking ? Number(direction < 0) : 2;
      const frame = turn ? Math.round(15*(1-ease(clock/turnTime))) :
        walking ? Math.round(stride*16/14.55)%16 : direction > 0 ? 0 : 15;
      if (road < length) {
        if (!drawMid) return;
        const size = a + (b-a)*u;
        const y = 56-1.9*size;
        if (stop === 'offer' && neighbors.naturalWidth) {
          const reach = ease(clock/.7) * ease((offering-clock)/.56);
          neighbor(street,6,reach,x,y,size);
          const fx = x + (6.55+4.43*reach)*size;
          const fy = y - (10.92+.49*reach+.91*Math.sin(Math.PI*reach))*size;
          glow(street,fx,fy,10*size,.73);
          glow(street,fx,fy,2.6*size,.94);
        } else person(street, { x, y, row, frame, size });
        return;
      }
      const arch = 9.5*Math.max(0,1-((local-92)/41)**2);
      const level = ease((local-40)/11)*ease((143-local)/10);
      return { x: local, y: 54.1 - 2*level - arch*.96126, size: 1, row, frame, depth: 6 };
    }

    function toward(value, target, amount) {
      return value + Math.max(-amount,Math.min(amount,target-value));
    }

    function bankDrift() {
      return (elapsed*.129+.32)%1;
    }

    // Spread the welcome over a few beats. Only an actual encounter changes
    // the pose: a long answer at the tea house never wakes the west stall.
    function updateBanks(dt) {
      elapsed += dt * sky.tempo;
      const compact = !layout || layout.hidden;
      const active = pace > .05 && !passage.hasAttribute('data-obstructed');
      const x = compact ? position(compactVisitor).x : join + road-layout.length;
      const atStall = active && (compact || road < 33);
      greeting = toward(greeting, atStall ? 1 : 0, dt*(atStall ? 1.05 : .68));
      welcome = toward(welcome, !compact && (stop === 'enter' || stop === 'exit' ||
        (active && x > 134 && stop !== 'inside')) ? 1 : 0, dt*1.06);

      // One short approach, a sniff of the lantern, then a glance over
      // the shoulder. Return to the keeper after the light has passed.
      const offeringLight = !compact && stop === 'offer';
      const coming = active && !compact && x > -35 && x < 55;
      const approaching = offeringLight || coming;
      const drift = sky.effects && !active && !sky.snow ? bankDrift() : 0;
      const chase = sky.scene === 'autumn' && drift > .66 && drift < .94;
      const target = approaching || chase ? 1 : 0;
      const walking = Math.abs(target-approach) > .001;
      // Raise the head to spot the light, then lower the muzzle to the wick.
      // A low-flying firefly visits the ram between lantern journeys.
      const tracking = sky.flies && !active ? sky.flies*ease((Math.sin(elapsed*.71) - .45) * 2) : 0;
      const shake = sky.effects && sky.snow && !active ? elapsed % 14 - 6 : -1;
      const flick = shake >= 0 && shake < .92 ? Math.sin(shake * Math.PI / .92) ** 2 : 0;
      const look = offeringLight ? .67-.65*ease(clock/.7)*ease((offering-clock)/.56) :
        coming && x > -12 && x < 14 ? .67 : .68 * tracking + .82*flick;
      const follow = coming && x >= 19 && x < 49;
      const sniff = sky.scene === 'spring' && drift > .6 ? ease((drift-.6)/.22) :
        .5-.5*Math.cos(elapsed*1.14);
      nod = toward(nod, walking || follow ? 0 : look ? look :
        approaching ? 0 : -.88*sniff*sniff, (flick ? 4.5 : 2.25)*dt);
      glance = toward(glance, follow ? 1 : 0, dt*2.1);
      if (Math.abs(nod) < .1 && glance < .1) {
        approach = toward(approach, target, dt*(approaching || chase ? 1.04 : .64));
      }

      compactVisitor.path = (compactVisitor.path + dt*16*pace) % (2*legLength);
      for (const v of visitors) {
        const guest = position(v);
        const gap = Math.abs(guest.x-x);
        const passing = active && (compact || stop === 'walk') && gap < 31 &&
          v.path % legLength < crossingLength && (x < 145 || v.courtesy > 0);
        v.courtesy = toward(v.courtesy, passing ? 1 : 0, dt*(passing ? 1.58 : 1.22));
        if (!v.courtesy) v.path = (v.path + dt*(8.2*sky.tempo+5.7*pace)) % (2*legLength);
      }
    }

    function neighbor(g,row,amount,x,y,size,flip=false) {
      if (!neighbors.naturalWidth) return;
      g.save();
      g.translate(x,y);
      g.scale(flip ? -size : size,size);
      if (row !== 2) shadow(g,0,0,4.6);
      g.drawImage(neighbors,Math.round(15*clamp(amount))*112,row*128,112,128,-14,-28,28,32);
      g.restore();
    }

    function shadow(g,x,y,r) {
      g.fillStyle = '#270e0699';
      g.beginPath();
      g.ellipse(x,y,r,r*.18,0,0,Math.PI*2);
      g.fill();
    }

    function tag(node,key,value) {
      if (node.dataset[key] !== value) node.dataset[key] = value;
    }

    function lanternStall(compact) {
      // Normally the three are taking turns looking at the wares.
      const lift = Math.max(ease(greeting*1.7), .42+.38*Math.sin(1.36*elapsed));
      const jade = Math.max(ease((greeting-.21)*1.45), .21+.2*Math.sin(.97*elapsed-1));
      const bow = Math.max(ease((greeting-.37)*1.6), .12+.12*Math.sin(1.63*elapsed+1));
      const attendance = bazaar.crowd;
      west.globalAlpha = attendance[0];
      neighbor(west,2,lift,146.9,50.4,.76);
      bazaar.counter(west);
      glow(west,151.3+1.9*lift,43.83-5.3*lift,7,(.35+lift*.45)*sky.lamps);
      west.globalAlpha = attendance[2];
      neighbor(west,1,bow,158,54.2,.86);
      west.globalAlpha = attendance[1];
      neighbor(west,0,jade,137,54.4,.9);
      tag(tower,'greeting',String(greeting > .25 && attendance[0] > .5));

      // The scholar steps out of the near lane and follows the lamp.
      const near = compact ? greeting : ease(1-Math.abs(road-19)/28)*pace;
      const turn = compact ? greeting : ease((road-7)/24);
      west.globalAlpha = attendance[0];
      person(west,{x:compact ? 217 : 234, y:53.35-2.9*near, size:.96,
        row:8, frame:Math.round(15*(1-turn))});
      west.globalAlpha = 1;
      if (compact) person(west,{x:232,y:54.2,size:.94,row:9,frame:Math.round(15*greeting)});
    }

    function westBank(compact) {
      west.clearRect(0, 0, 256, 56);
      const small = compact && tower.parentElement.clientWidth < 256;
      tag(tower,'booth',small ? sky.scene : 'lantern');
      if (small) {
        if (props.naturalWidth) west.drawImage(props,512,200,256,24,120,50,58,6);
        bazaar.compact(west);
      } else {
        lanternStall(compact);
      }
      if (sky.scene === 'autumn') glow(west,114,44,8,.34*sky.lamps);
      windfall(west, 90, 127, 4, 35);
      weather(west, 245, 35);
      if (sky.flies) {
        firefly(west, 8, 39, 7);
        firefly(west, 114, 19, 8);
        firefly(west, 121, 35, 9);
        firefly(west, 224, 27, 10);
      }
    }

    function riverbank() {
      // Leave the animal in front of its keeper, behind the lamp bearer.
      const beckon = Math.max(.21+.19*Math.sin(elapsed*1.49+.9),ease(approach));
      east.globalAlpha = bazaar.crowd[0];
      neighbor(east,3,beckon,46.5,53.55,.96);
      east.globalAlpha = 1;
      if (ram.naturalWidth) {
        const x = 33-4.1*approach;
        const walking = approach > 0 && approach < 1;
        const row = walking ? 2 : glance > .01 ? 3 : nod > 0 ? 1 : 0;
        const frame = walking ? Math.round(approach*8) :
          Math.round(15*(row === 3 ? glance : Math.abs(nod)));
        shadow(east,x,54,9);
        east.drawImage(ram,frame*160,row*128,160,128,x-20,26.3,40,32);
        if (nod > 0 && (sky.scene === 'classic' || pace)) glow(east,x-12,40,7,.29*nod);
        if (sky.effects && sky.snow && !pace) {
          // A quick flick of the ears scatters the flakes on the wool.
          const age = elapsed % 14 - 6.28;
          for (let i = 0; i < 6 && age < 1.2; i++) {
            const t = clamp(age - i * .035);
            const dx = (i - 2.5) * (2 + 5 * t);
            const y = 40.33 + .66*Math.cos(2.33*i) - (20 + i * 3) * t + 46 * t * t;
            const settled = age < 0 ? ease(-age / (4 + i)) : 1;
            blit(east, sprites.snow, x + dx, y, 1.25 + (i%3)*.27, .74 * settled * (1 - t));
          }
        }
        tag(bridge,'ram',walking ? 'step' : row === 3 ? 'watch' :
          nod > .35 || stop === 'offer' ? 'curious' : 'rest');
      }
      // A guest by the tea counter turns to acknowledge the new arrival.
      east.globalAlpha = bazaar.crowd[2];
      neighbor(east,5,.1+.1*Math.sin(elapsed*.92)+.8*welcome,208,54.3,.94,true);
      east.globalAlpha = 1;
    }

    // Independent round trips between the plum and the tea house. The
    // last 18 units of each leg turn the walker into the opposite lane.
    const crossingLength = 82, legLength = crossingLength + 18;
    const compactVisitor = {row:0,path:15,size:1.03,courtesy:0};
    function position(visitor) {
      const {path,courtesy,size} = visitor;
      const back = path >= legLength;
      const leg = path % legLength;
      const track = Math.min(crossingLength,leg);
      const x = 55+(back ? crossingLength-track : track);
      const turn = ease((leg-crossingLength)/18);
      const facing = back ? 1-turn : turn;
      // Match the bridge's 16-degree camera tilt. Step back to the far rail.
      const arch = 2.1 + 9.5*Math.max(0,1-((x-92)/41)**2);
      const lane = 7.6+6.8*facing;
      const depth = lane + (16-lane)*ease(courtesy) - 4*ease((x-132)/14);
      const y = 56-arch*.96126-depth*.27564;
      const walking = leg < crossingLength && (visitor.row !== 0 || pace > .15);
      const row = visitor.row + (walking ? Number(back) : 2);
      const frame = walking ? Math.round(track/(14.55*size)*16)%16 : Math.round(facing*15);
      return {x,y,depth,row,frame,size,courtesy,back,facing};
    }

    function person(g, { x, y, size, row, frame, doorway = 0 }) {
      // Let the warm interior soften the silhouette as the doors slide
      // across it. Retain the figure until the panels meet.
      if (doorway) {
        g.save();
        g.globalAlpha = 1-.52*doorway;
      }
      shadow(g,x,y,4.6*size);
      g.drawImage(sheet, frame*112, row*128, 112, 128,
        x-14*size, y-28*size, 28*size, 32*size);
      if (row > 2 && row < 9) return;
      // Follow the wrist through each stride and the turn towards the tower.
      const u = frame / 15;
      const yaw = row === 10 ? 1.36 + (Math.PI-.28-1.36)*ease(u) :
        row === 11 ? -.28-1.08*ease(u) :
        row === 9 ? .84-2.2*u : row === 2 ? 1.36*(1-2*u) : row ? -1.36 : 1.36;
      const lift = row === 9 ? .235 * Math.sin(u*Math.PI*.7) : 0;
      const reach = .236 + (row < 2 ? .073*Math.cos(frame*Math.PI/8) : .19*lift);
      const fx = x + 24*size*(.201*Math.cos(yaw) + reach*Math.sin(yaw));
      const fy = y - 24*size*((.431+lift)*.96126 + (.201*Math.sin(yaw)-reach*Math.cos(yaw))*.27564);
      glow(g, fx, fy, 9*size, row >= 10 ? .31 : .54 + pace*.31);
      glow(g, fx, fy, 2.6*size, .93);
      if (doorway) g.restore();
      return { x: fx, y };
    }

    const crowd = [];

    function dressVisitor(v) {
      // The bridge visitor's hand holds the parasol clear of the railing.
      // Keep her face visible when turning, or when making way for the light.
      const facing = 1-2*v.facing;
      const stride = v.row % 3 === 2 ? 0 : Math.sin(v.frame * Math.PI / 8);
      const x = v.x + 4.6*facing*v.size, y = v.y - (14+.35*stride*stride)*v.size;
      if (sky.rain > .38) {
        prop(east,0,x,y,1.03*v.size,22,-.16*facing+.014*stride);
      } else if (sky.scene === 'summer' && sky.night < .65) {
        const sway = sky.effects ? Math.sin(elapsed*4.5) : 0;
        prop(east,2,x,y+.8,.45*v.size,27,facing*(.68+.43*sway));
      } else if (sky.festival === 'moon' || sky.festival === 'lantern') {
        prop(east,1,x,y,.49*v.size,4,.09*stride,facing>0);
        glow(east,x,y+7,7,.62*sky.lamps);
      }
    }

    function festivalLights() {
      if (sky.festival === 'stars') {
        // Two lights meet above the arch on the seventh night.
        const gap = 4 + 20*(.5+.5*Math.cos(elapsed*.62));
        for (const side of [-1,1]) {
          const x = 92+gap*side, y = 9+gap*.16;
          blit(east, sprites.gold, x,y,7,.62*sky.night);
          blit(east, sprites.snow, x,y,2.6,sky.night);
        }
      } else if (sky.festival === 'dragon') {
        // Dragon Boat Festival: a palm-sized boat crossing under the arch.
        const t = (elapsed*.059+.5)%1;
        east.save();
        east.translate(67+50*t,53.5+.36*Math.sin(elapsed*4));
        east.globalAlpha = Math.min(1, t*6, (1-t)*6);
        east.fillStyle = '#c54318';
        east.beginPath();
        east.moveTo(-12,-2); east.lineTo(-8,1); east.lineTo(8,1);
        east.lineTo(11,-4); east.lineTo(6,-2); east.fill();
        east.fillStyle = '#ffca53';
        east.fillRect(8,-5,5,2.4);
        for (let i = -7; i <= 6; i += 3) {
          east.fillRect(i,-3,2,1.4);
          east.fillRect(i+Math.cos(elapsed*5),-.5,.68,2.2);
        }
        east.restore();
      }
    }

    function paint() {
      if (!ready) return;
      const midVisible = !passage.hasAttribute('data-obstructed');
      const eastVisible = !bridge.parentElement.hasAttribute('data-obstructed') && bridge.clientWidth > 0;
      const westVisible = !tower.parentElement.hasAttribute('data-obstructed') && tower.clientWidth > 0;
      const bearer = traveller(midVisible);
      const compact = !layout || layout.hidden;
      if (eastVisible) {
        east.clearRect(0, 0, 256, 56);
        const crossing = stop === 'enter' || stop === 'exit';
        const open = stop === 'inside' ? 0 : stop === 'enter' ? 1-ease((clock-1.22)/.43) :
          stop === 'exit' ? ease(clock/.43) :
          direction > 0 && layout && !layout.hidden ? ease((road-layout.length+join-148)/11) : 0;
        if (!crossing) doors(open, stop === 'inside' ? 1 : 0);
        teaHouse();
        if (sky.scene === 'winter') hearth();
        riverbank();
        crowd.length = 0;
        let yielding = false;
        for (let i = 0; i < visitors.length; i++) {
          if (!bazaar.crowd[i]) continue;
          const v = position(visitors[i]);
          v.opacity = bazaar.crowd[i];
          if (v.courtesy > .25) yielding = true;
          crowd.push(v);
        }
        tag(bridge, 'yielding', String(yielding));
        if (bearer) crowd.push(bearer);
        else if (compact) crowd.push(position(compactVisitor));
        crowd.sort((a,b) => b.depth - a.depth);
        let light;
        for (let i = 0; i < crowd.length; i++) {
          const v = crowd[i];
          east.globalAlpha = v.opacity ?? 1;
          if (v.courtesy && neighbors.naturalWidth) {
            const jade = v.row < 6;
            neighbor(east,jade ? 4 : 5,ease(v.courtesy),v.x,v.y,v.size,jade !== v.back);
          } else {
            const carried = person(east,v);
            if (carried) light = carried;
          }
          if (v.row >= 3 && v.row < 6 && !v.courtesy) dressVisitor(v);
        }
        east.globalAlpha = 1;
        east.drawImage(sheet, 0, 1536, 576, 128, 0, 24, 144, 32);
        if (crossing) doors(open, bearer?.doorway || 0);
        // The rail catches the warm pool from the moving lantern.
        if (light && !crossing) glow(east, light.x, light.y-2, 8, .17 + .24*pace);
        if (sky.festival) festivalLights();
        windfall(east, 14, 62, 10, 3);
        weather(east, 251, 3);
        if (sky.flies) {
          const watch = Math.sin(elapsed * .71);
          firefly(east, 18, 32 - 6 * watch, 1, 10);
          firefly(east, 32, 16, 2);
          firefly(east, 53, 25, 3, 9);
          firefly(east, 78, 14, 4);
          firefly(east, 94, 44, 5, 9);
          firefly(east, 107, 16, 6, 10);
          firefly(east, 128, 29, 12);
          firefly(east, 226, 36, 13);
        } else if (pace && sky.scene === 'classic') {
          for (let i = 0; i < 7; i++) {
            const age = (elapsed*.34 + i*.618) % 1;
            const x = 33 + (i*19)%40 + 18*age + 4*Math.sin(7*age+i);
            const y = 13 + 39*age;
            east.save();
            east.globalAlpha = pace*Math.sin(age*Math.PI)*.9;
            east.translate(x,y);
            east.rotate(i+age*8);
            east.fillStyle = i%2 ? '#ff9676' : '#d95233';
            east.beginPath();
            east.ellipse(0,0,1.26,.54,0,0,Math.PI*2);
            east.fill();
            east.restore();
          }
        }
      }
      if (westVisible) westBank(compact);
    }

    const bazaar = createBazaar(passage, sheet, glow, paint, sprites, sky, prop);
    sheet.onload = () => {
      ready = Boolean(east && west && street);
      paint();
    };
    sheet.src = '/src/runtime/walkers.webp';
    props.onload = () => { rebuildLaneCache(); paint(); };
    neighbors.onload = ram.onload = paint;
    accessories.onload = paint;
    accessories.src = '/src/runtime/season-props.webp';
    props.src = '/src/runtime/lane.webp';
    neighbors.src = '/src/runtime/neighbors.webp';
    ram.src = '/src/runtime/ram-poses.webp';
    return {
      resize,
      paint,
      draw(state, dt) {
        bazaar.schedule(motion.matches ? 1 : dt);
        if (!ready) return;
        placeBearer();
        if (motion.matches) {
          pace = 0;
          // Finish a crossing instead of freezing astride the tea threshold.
          if (stop === 'enter' || stop === 'exit') {
            stop = 'inside';
            clock = 0;
          }
          paint();
          return;
        }
        const busy = state === 'thinking';
        if (busy && layout && !layout.hidden) departed = true;
        if (layout && !layout.hidden && !passage.hasAttribute('data-obstructed')) {
          bazaar.tick(dt,busy);
        } else if ((!layout || layout.hidden) && sky.scene !== 'classic') {
          bazaar.tick(dt,busy,true);
        }
        pace = toward(pace,busy ? 1 : 0,dt*(busy ? 3.5 : 2.7));
        advance(dt);
        updateBanks(dt);
        paint();
      },
      destroy() {
        sheet.onload = props.onload = neighbors.onload = ram.onload = accessories.onload = null;
        laneCache = null;
        bazaar.destroy();
      }
    };
  }

  // Seasons and watches keep local civil time. Festival events and the
  // existing Spring Festival countdown share the same Beijing day.
  const DAY_MS = 86400000;
  const DINGWEI = Date.UTC(2027, 1, 6) / DAY_MS;
  const beijingDay = ms => Math.floor((ms + 8 * 3600000) / DAY_MS);
  const WATCHES = ['zi', 'chou', 'yin', 'mao', 'chen', 'si', 'wu', 'wei', 'shen', 'you', 'xu', 'hai'];
  const TABLETS = ['子夜留灯', '丑时更深', '寅时将晓', '卯时初市', '辰时朝食', '巳时花市',
    '午时正阳', '未时茶香', '申时斜照', '酉时掌灯', '戌时夜市', '亥时归家'];
  const SEASONS = ['spring', 'summer', 'autumn', 'winter'];
  const VERSES = {
    spring: ['春夜留灯','花影更深','春山欲晓','桃花初市','春笋朝食','花开满街',
      '春日融融','花间煮茶','燕过小桥','花下掌灯','桃花灯市','踏春归家'],
    summer: ['荷塘留灯','柳岸流萤','荷风将晓','荷露初市','柳下朝食','新荷上市',
      '瓜甜日长','柳荫凉茶','摇扇纳凉','荷塘掌灯','夏夜流萤','提灯听蝉'],
    autumn: ['秋夜留灯','桂影更深','秋山将晓','金叶初市','栗香朝食','金桂满街',
      '秋高气爽','桂花入茶','秋阳照桥','金风掌灯','桂香满街','月下归家'],
    winter: ['寒夜留灯','炉火未眠','寒梅将晓','寒梅初市','热笼朝食','炉边暖手',
      '冬日暖阳','围炉煮茶','梅影斜阳','暖炉掌灯','冬夜听雪','踏雪归家'],
  };
  const FESTIVAL_SIGNS = { lantern: '上元灯会', dragon: '端午安康', stars: '七夕鹊桥', moon: '中秋月圆' };
  function festivalOn(day) {
    // Some host ICU versions place the first lunar month one day late.
    // Anchor its fifteenth day to the same New Year as the gate plaque.
    if (Math.abs(day - DINGWEI) < 30) return day === DINGWEI + 14 ? 'lantern' : '';
    try {
      // Read the calendar once per civil day. A leap month is not a second festival.
      const lunar = new Intl.DateTimeFormat('en-u-ca-chinese', { month:'numeric', day:'numeric', timeZone:'UTC' });
      if (lunar.resolvedOptions().calendar !== 'chinese') return '';
      const parts = lunar.formatToParts(day * DAY_MS);
      const key = ['month','day'].map(id => parts.find(p => p.type === id)?.value).join('/');
      return ({'1/15':'lantern','5/5':'dragon','7/7':'stars','8/15':'moon'})[key] || '';
    } catch { return ''; }
  }

  function weatherFor(scene, watch, day, setting) {
    if (scene === 'classic') return 'clear';
    if (['clear','mist','rain','snow'].includes(setting)) return setting;
    // A repeatable local forecast. Reopening a conversation in the same
    // watch never rolls the weather again. Keep the two signature nights.
    const roll = ((day * 37 + watch * 23) % 100 + 100) % 100;
    if (scene === 'winter') return watch === 10 || roll < 54 ? 'snow' : 'clear';
    if (scene === 'spring' && watch === 3) return 'rain';
    if ((scene === 'autumn' || scene === 'spring') && watch >= 2 && watch <= 4 && roll < 68) return 'mist';
    if (watch === 10 && scene !== 'spring') return 'clear';
    if (scene === 'summer') return watch >= 6 && watch <= 8 && roll < 35 ? 'rain' : 'clear';
    return roll < (scene === 'spring' ? 32 : 13) ? 'rain' : 'clear';
  }

  function watchTitle(sky, watch) {
    if (sky.scene === 'classic') return TABLETS[watch];
    if (sky.weather === 'rain' && watch === 3) return sky.scene === 'spring' ? '春雨初市' : '雨中初市';
    if (sky.weather === 'mist' && watch >= 2 && watch <= 4) return '雾绕石桥';
    if (watch === 10) {
      if (sky.weather === 'rain') return sky.scene === 'spring' ? '杏花微雨' : '灯下听雨';
      if (sky.scene === 'winter' && sky.weather !== 'snow') return '围炉夜话';
      if (sky.scene === 'summer' && !sky.fliesEnabled) return '荷塘月色';
    }
    return VERSES[sky.scene][watch];
  }
  const unit = x => Math.max(0, Math.min(1, x));
  const smooth = t => t * t * (3 - 2 * t);
  const mix = (a, b, t) => a + (b - a) * t;
  // Both rows kindle from left to right at sunset. Keep the red paper
  // and a warm wick visible throughout the day and after midnight.
  function lanternLight(sky, position) {
    const wave = smooth(unit((sky.lamps - .25 - position * .48) / .27));
    return mix(sky.lamps, .25 + .75 * wave, sky.dusk);
  }
  function marketLight(hour, sky) {
    const rise = (a, b, t = hour) => smooth(unit((t - a) / (b - a)));
    const between = (a, b, c, d, t) => rise(a, b, t) - rise(c, d, t);
    // Lengthen summer daylight and bring winter dusk forward. The actual
    // watch, hours of quiet feedback and shoppers' errands stay on civil time.
    const shift = ({spring:.12, summer:.58, autumn:-.22, winter:-.68})[sky.scene] || 0;
    const solar = hour + shift * Math.sin(hour * Math.PI / 12);
    const night = 1 - between(4.65, 6, 18, 19.8, solar);
    const late = 1 - between(4.4, 6, 21.1, 23);
    const sun = unit((solar - 5.5) / 13.25);
    const rain = Number(sky.weather === 'rain'), snow = Number(sky.weather === 'snow');
    const mist = Number(sky.weather === 'mist');
    const cloud = .48 * rain + .26 * snow + .62 * mist;
    const steam = ({spring:1.05,summer:.77,autumn:1.18,winter:1.84})[sky.scene] || 1;
    const stars = sky.scene === 'summer' || sky.festival === 'stars' ? 1 : between(.1, 1.8, 2.6, 4.75);
    return {
      night, late, rain, snow, mist, cloud,
      flies: sky.fliesEnabled ? night * (1 - .48 * late) : 0,
      stars: stars * (1 - cloud),
      firstLight: between(2.7, 4.85, 5, 6.25, solar),
      dawn: between(4.5, 5.8, 6.2, 11.5, solar),
      dusk: between(12.5, 18.15, 18.5, 20.2, solar),
      sunX: .119 + sun * .084,
      sunY: .72 - .44 * Math.sin(sun * Math.PI),
      lamps: 1 - (.75 - cloud * .29) * between(5, 6.75, 17.15, 18.85, solar) - .09 * late,
      crowd: .27 + .55 * between(5.25, 8, 21, 22.95) + .18 * between(17, 19, 21, 22.25),
      tempo: (1 - .38 * late) * (sky.scene === 'winter' ? .92 : 1) + .045 * rain,
      steam: Math.min(1.82, steam * (.84 + .41 * between(5, 5.8, 8, 10))),
    };
  }

  // A daylight scroll in front of the original moon painting. The canvas
  // is repainted only on resize, a new minute, or a manual change of watch.
  // Positions share the foreground lanterns' coordinate system.
  function paintHorizon(canvas, sky) {
    const g = canvas.getContext('2d');
    if (!g) return;
    const w = canvas.width, h = canvas.height;
    g.clearRect(0, 0, w, h);
    const { night, late, dawn, dusk } = sky;
    const tone = (noon, morning, evening) => {
      const channels = [16, 8, 0].map(shift => {
        const base = (noon >> shift) & 255;
        return Math.round(base + dawn * (((morning >> shift) & 255) - base) +
          dusk * (((evening >> shift) & 255) - base));
      });
      return 'rgb(' + channels.join(',') + ')';
    };
    if (night < 1) {
      const colors = {
        spring: [0x8ccac1, 0xe1a5ad, 0x3a7262],
        summer: [0x529ec6, 0xbcaaa3, 0x145365],
        autumn: [0x80a6b9, 0xe7b27a, 0x80452D],
        winter: [0xabc4da, 0xcab3c1, 0x496084],
        classic: [0x659db4, 0xba8f98, 0x265064],
      }[sky.scene];
      const top = tone(colors[0], colors[1], 0xa54f53);
      const haze = tone(0xfff1cc, 0xffdc9e, 0xffb04e);
      const ink = tone(colors[2], 0x75495b, 0x673141);
      const wash = g.createLinearGradient(0, 0, 0, h * .84);
      wash.addColorStop(0, top);
      wash.addColorStop(.69, tone(0xc5dfda, 0xffc993, 0xfa8145));
      wash.addColorStop(1, haze);
      g.fillStyle = wash;
      g.fillRect(0, 0, w, h);
      const x = sky.sunX * w, y = sky.sunY * h, r = h * (.16 + .09 * (dawn + dusk));
      const halo = g.createRadialGradient(x, y, 0, x, y, r * 3.8);
      halo.addColorStop(0, '#fffcd6');
      halo.addColorStop(.42, '#ffe29078');
      halo.addColorStop(1, '#ffdc8d00');
      g.fillStyle = halo;
      g.fillRect(0, 0, w, h);
      g.globalAlpha = unit(1 - night * 2) * (1 - sky.cloud);
      g.fillStyle = '#ffffdf';
      g.beginPath();
      g.arc(x, y, r, 0, Math.PI * 2);
      g.fill();

      // Fine ribbons of cloud and three receding, broken ink ridges.
      for (let i = 0; i < 13; i++) {
        const u = (i * .382) % 1;
        g.globalAlpha = .22 + .28 * (i % 3) / 2;
        g.beginPath();
        g.ellipse(w * u * .65, h * (.1 + (i * .137) % .5),
          w * (.024 + (i % 5) * .008), h * (.006 + .003 * (i % 4)), -.02, 0, Math.PI * 2);
        g.fill();
      }
      g.fillStyle = ink;
      for (let row = 0; row < 3; row++) {
        const base = h * (.58 + row * .21);
        g.globalAlpha = .34 + row * .17;
        g.beginPath();
        g.moveTo(0, h);
        for (let i = 0; i <= w; i += 2) {
          const u = i / h + 1.02 * row;
          const ridge = .11 * Math.sin(4.2*u) + .047 * Math.cos(10*u) +
            .016 * Math.sin(29*u) + .014 * Math.cos(71*u) + .01 * Math.sin(143*u);
          g.lineTo(i, base + h * ridge);
        }
        g.lineTo(w, h);
        g.fill();
        if (row === 0) {
          // Pagoda on the far bank, beyond the traveller's path.
          g.save();
          g.translate(w * .254, h * .72);
          g.scale(h, h);
          g.globalAlpha = .87;
          g.fillRect(-.008, -.62, .016, .63);
          for (let j = 0; j < 5; j++) {
            const b = -.025 - .103*j, a = .175 - .015*j;
            g.fillRect(-a*.57, b, a*1.14, .115);
            g.beginPath();
            g.moveTo(-a, b - .038);
            g.quadraticCurveTo(-a*.73, b + .015, 0, b - .118);
            g.quadraticCurveTo(a*.73, b + .015, a, b - .038);
            g.quadraticCurveTo(0, b + .052, -a, b - .038);
            g.fill();
            g.fillStyle = haze;
            for (let k = -1; k <= 1; k++) g.fillRect(k*a*.32 - .009, b+.032, .018, .04);
            g.fillStyle = ink;
          }
          g.restore();
        }
        if (row < 2) {
          const mist = g.createLinearGradient(0, base - .07*h, 0, base + .18*h);
          mist.addColorStop(0, 'rgba(255,239,194,0)');
          mist.addColorStop(1, haze);
          g.globalAlpha = .5 + .28 * dawn;
          g.fillStyle = mist;
          g.fillRect(0, base - .07*h, w, h);
          g.fillStyle = ink;
        }
      }
    }
    g.globalAlpha = 1;
    // The moon remains visible through the last watch. The first light
    // before sunrise warms the valley before it reaches the roofs.
    if (night > 0) {
      g.globalAlpha = night;
      g.globalCompositeOperation = 'destination-out';
      g.fillStyle = '#000';
      g.fillRect(0, 0, w, h);
      g.globalCompositeOperation = 'source-over';
      if (sky.firstLight) {
        const glow = g.createLinearGradient(0, 0, 0, h);
        glow.addColorStop(0, '#a974b438');
        glow.addColorStop(.75, '#ff9b6fce');
        glow.addColorStop(1, '#845d9344');
        g.globalAlpha = sky.firstLight * night;
        g.fillStyle = glow;
        g.fillRect(0, 0, w, h);
      }
      if (sky.stars) {
        g.fillStyle = '#ecfaff';
        for (let i = 1; i <= 46; i++) {
          const x = (i * .618 % 1) * .55 * w;
          const y = (i * .271 % 1) * .66 * h;
          const r = i % 6 ? .85 : 1.65;
          g.globalAlpha = (.38 + .16 * (i % 4)) * sky.stars * night;
          g.beginPath();
          g.arc(x, y, r, 0, Math.PI * 2);
          g.fill();
        }
      }
      g.globalAlpha = 1;
    }
    if (sky.cloud > 0) {
      const cloud = g.createLinearGradient(0, 0, 0, h);
      cloud.addColorStop(0, '#68849d');
      cloud.addColorStop(.63, '#e9edef');
      cloud.addColorStop(1, '#7d98a355');
      g.globalAlpha = sky.cloud * (1 - .54 * night);
      g.fillStyle = cloud;
      g.fillRect(0, 0, w, h);
      g.globalAlpha = 1;
    }
  }

  function createMarketClock(stage, frieze, horizon, motion) {
    let minute = -1, selected, from, target, elapsed = 1, waiting = false;
    let calendarDay, festival;
    const sky = {};
    function paint() {
      sky.keep = sky.late * (waiting ? 1 : .4);
      const { late, night, dusk, dawn, lamps } = sky;
      const daylight = 1 - night;
      const amber = dusk + dawn * .6;
      const tint = (brightness, saturation, shift) =>
        'brightness(' + brightness.toFixed(3) + ') saturate(' + saturation.toFixed(3) +
        ') hue-rotate(' + shift.toFixed(1) + 'deg)';
      frieze.style.setProperty('--cny-light', lamps.toFixed(3));
      frieze.style.setProperty('--cny-roof', tint(1 + daylight * .23, 1 + dusk * .16, -5 * amber));
      stage.style.setProperty('--cny-city', tint(1 + daylight * .24,
        1 - daylight * .48 + amber * .36, 6 * daylight - 9 * amber));
      stage.style.setProperty('--cny-fair', tint(1 + daylight * .18,
        1 - daylight * .49 + amber * .42, 7 * daylight - 9 * amber));
      const moonlight = sky.scene === 'classic' ? late * (.2 + .18 * sky.stars - .16 * sky.firstLight) :
        night * ({spring:.29, summer:.44, autumn:.38, winter:.52})[sky.scene];
      stage.style.setProperty('--cny-blue', String(moonlight));
      paintHorizon(horizon, sky);
    }
    function advance(dt) {
      if (elapsed >= 1) return;
      elapsed = motion.matches ? 1 : Math.min(1, elapsed + dt / .95);
      const p = smooth(elapsed);
      for (const key in target) sky[key] = mix(from[key], target[key], p);
      paint();
    }
    function update({ marketHour: setting, marketScene, marketWeather, seasonEffects }) {
      const now = new Date();
      const month = now.getMonth();
      const day = Date.UTC(now.getFullYear(), month, now.getDate()) / DAY_MS;
      const bjDay = beijingDay(now.getTime());
      if (bjDay !== calendarDay) {
        festival = festivalOn(bjDay);
        calendarDay = bjDay;
      }
      const auto = marketScene !== 'classic' && !SEASONS.includes(marketScene);
      const scene = auto ? SEASONS[Math.floor(((month + 10) % 12) / 3)] : marketScene;
      const local = now.getHours() * 60 + now.getMinutes();
      const manual = WATCHES.indexOf(setting);
      const index = manual < 0 ? Math.floor((local + 60) / 120) % 12 : manual;
      const nextMinute = manual < 0 ? local : manual * 120;
      const weather = weatherFor(scene, index, day, marketWeather);
      const effects = seasonEffects !== false && scene !== 'classic';
      const holiday = auto ? festival : '';
      const changeScene = sky.scene !== scene || sky.auto !== auto || sky.weather !== weather ||
        sky.effects !== effects || sky.festival !== holiday;
      const changed = changeScene || nextMinute !== minute || selected !== setting;
      if (changeScene || nextMinute !== minute) {
        const animate = minute >= 0 && (changeScene || selected !== setting) && !motion.matches;
        minute = nextMinute;
        if (changeScene) {
          sky.scene = stage.dataset.scene = frieze.dataset.scene = scene;
          sky.weather = stage.dataset.weather = weather;
          sky.festival = stage.dataset.festival = holiday;
          sky.auto = auto;
          sky.effects = effects;
          sky.fliesEnabled = effects && scene === 'summer' && weather !== 'rain' && weather !== 'snow';
        }
        sky.quiet = minute >= 22 * 60 || minute < 5 * 60;
        if (!sky.quiet) waiting = false;
        target = marketLight(minute / 60, sky);
        stage.dataset.hour = WATCHES[index];
        elapsed = animate ? 0 : 1;
        if (animate) {
          from = { ...sky };
        } else {
          Object.assign(sky, target);
          paint();
        }
      }
      selected = setting;
      return changed;
    }
    function leaveLamp(on) {
      if (on === waiting) return false;
      waiting = on;
      sky.keep = sky.late * (on ? 1 : .4);
      return true;
    }
    function resize(w, h) {
      horizon.width = Math.max(1, Math.round(w * 2));
      horizon.height = Math.max(1, Math.round(h * 2));
      paintHorizon(horizon, sky);
    }
    return { sky, update, advance, leaveLamp, resize };
  }

  function createProcession(canvas, motion, embers, garland, walkers, sprites, clock) {
    const sky = clock.sky;
    const doc = canvas.ownerDocument;
    const g = canvas.getContext('2d');
    const lamp = embers.getContext('2d');
    embers.width = 128;
    embers.height = 112;
    lamp?.scale(2, 2);
    let w = 0, h = 0, stall = 0, count = 0, request = 0, last = 0, time = 0;
    let state = 'idle', config = {}, visible = false, stream = 0, embersDirty = false;
    let lead = 1.1, bloom = -10, activity = 0, intensity = 0, emberPhase = 0;
    let cordPath = null, lampPos = [], lampRadius = 0, lampDrawW = 0, lampDrawH = 0;
    let lampBase = null, lampLit = null, lampHot = null;
    const sparks = [];
    const sparkBuckets = [[], [], [], [], [], [], [], []];
    const tau = Math.PI * 2;

    function rebuildCanopy(dpr) {
      lampPos = [];
      cordPath = null;
      lampBase = lampLit = lampHot = null;
      if (!count || !w || !h) return;
      const x0 = w * .287, span = w - stall * .77 - x0;
      lampRadius = Math.min(6.1, h * .127, span / count * .332);
      const strand = u => -1 + Math.sin(Math.PI * u) * h * .285;
      cordPath = new Path2D();
      for (let i = 0; i <= 60; i++) cordPath.lineTo(x0 + span * i / 60, strand(i / 60));
      for (let i = 0; i < count; i++) {
        const u = (i + .5) / count;
        lampPos.push({ u, x: x0 + span * u, y: strand(u) });
      }
      const s = Math.max(1, lampRadius * dpr);
      const cw = Math.ceil(2.8 * s), ch = Math.ceil(4.3 * s);
      lampDrawW = cw * lampRadius / s;
      lampDrawH = ch * lampRadius / s;
      const make = (fn) => {
        const c = doc.createElement('canvas');
        c.width = cw;
        c.height = ch;
        const ctx = c.getContext('2d');
        if (ctx) {
          ctx.scale(s, s);
          ctx.translate(1.4, .2);
          fn(ctx);
        }
        return c;
      };
      lampBase = make(ctx => {
        ctx.fillStyle = '#482117';
        ctx.fillRect(-.07, 0, .14, .92);
        ctx.fillStyle = '#f5aa47';
        ctx.fillRect(-.36, .68, .72, .24);
        ctx.fillRect(-.36, 2.65, .72, .22);
        ctx.fillStyle = '#eb5121';
        ctx.fillRect(-.12, 2.88, .24, 1.01);
        ctx.fillStyle = '#ffc966';
        ctx.fillRect(-.15, 3.08, .3, .18);
        const ink = ctx.createRadialGradient(-.11, 1.65, 0, 0, 1.77, 1.19);
        ink.addColorStop(0, '#ad4833');
        ink.addColorStop(.7, '#701f1b');
        ink.addColorStop(1, '#481619');
        ctx.beginPath();
        ctx.ellipse(0, 1.76, 1.04, 1, 0, 0, tau);
        ctx.fillStyle = ink;
        ctx.fill();
      });
      const makeSilk = (hot) => make(ctx => {
        const silk = ctx.createRadialGradient(-.11, 1.65, .05, 0, 1.77, 1.16);
        silk.addColorStop(0, hot ? '#fffece' : '#ffcd64');
        silk.addColorStop(.46, '#ff6517');
        silk.addColorStop(.84, '#d8270b');
        silk.addColorStop(1, '#9e2b10');
        ctx.beginPath();
        ctx.ellipse(0, 1.76, 1.04, 1, 0, 0, tau);
        ctx.fillStyle = silk;
        ctx.fill();
        ctx.lineWidth = .09;
        ctx.strokeStyle = '#ffbc6380';
        ctx.stroke();
        ctx.beginPath();
        ctx.ellipse(0, 1.76, .54, .97, 0, 0, tau);
        ctx.strokeStyle = '#83251277';
        ctx.stroke();
      });
      lampLit = makeSilk(false);
      lampHot = makeSilk(true);
    }

    function spray(n, force) {
      // The performer's two hands are at 36% and 43% in the market artwork.
      for (let i = 0; i < n && sparks.length < 150; i++) {
        const side = Math.random() > .5 ? 1 : -1;
        const speed = (.54 + Math.random() * .7) * force * h;
        const angle = Math.random() * 1.34;
        sparks.push({
          x: w - stall * (.605 - side * .03), y: h * (.65 - side * .02),
          dx: side * Math.sin(angle) * speed, dy: -Math.cos(angle) * speed,
          life: .32 + Math.random() * .65, pale: Math.random() < .33
        });
      }
    }

    function fire(t, dt) {
      if (config.sparksEnabled !== false && !motion.matches) {
        stream += dt * (10 * sky.lamps + intensity*36) * (1 - sky.late);
        if (stream >= 1) {
          spray(Math.floor(stream), 1 + intensity*.35);
          stream %= 1;
        }
      }
      g.save();
      g.globalCompositeOperation = 'lighter';
      const pulse = Math.max(0, 1 - (t - bloom) * 1.6);
      blit(g, sprites.fire, w - stall * .265, h * .46, h * .58, (.16 + .09 * Math.sin(3*t)) * sky.lamps + pulse * .52);
      if (pulse) blit(g, sprites.fire, w - stall * .605, h * .65, h * .6, pulse * .72);
      if (sparks.length) {
        for (let b = 0; b < 8; b++) sparkBuckets[b].length = 0;
        for (let i = sparks.length - 1; i >= 0; i--) {
          const p = sparks[i];
          p.life -= dt;
          p.x += p.dx * dt;
          p.y += p.dy * dt;
          p.dy += 2.05 * h * dt;
          if (p.life <= 0 || p.y > h) {
            sparks[i] = sparks[sparks.length - 1];
            sparks.pop();
            continue;
          }
          const a = Math.min(1, p.life * 2.5);
          const tier = a >= .75 ? 3 : a >= .5 ? 2 : a >= .25 ? 1 : 0;
          sparkBuckets[(p.pale ? 4 : 0) + tier].push(p);
        }
        g.lineCap = 'round';
        const alphas = [.18, .38, .63, .92];
        for (let c = 0; c < 2; c++) {
          g.strokeStyle = c ? '#fff4bc' : '#ff9724';
          g.lineWidth = c ? 1.1 : .75;
          for (let tier = 0; tier < 4; tier++) {
            const list = sparkBuckets[c * 4 + tier];
            if (!list.length) continue;
            g.globalAlpha = alphas[tier];
            g.beginPath();
            for (let j = 0; j < list.length; j++) {
              const p = list[j];
              g.moveTo(p.x, p.y);
              g.lineTo(p.x - p.dx * .035, p.y - p.dy * .035);
            }
            g.stroke();
          }
        }
      }
      g.restore();
    }

    function canopy(t) {
      if (!cordPath || !lampBase) return;
      g.lineWidth = 1.45;
      g.strokeStyle = '#47251d';
      g.stroke(cordPath);
      g.lineWidth = .62;
      g.strokeStyle = '#ffbb60';
      g.stroke(cordPath);
      const drawX = -1.4 * lampRadius, drawY = -.2 * lampRadius;
      const auraY = 1.8 * lampRadius, auraR = 3.3 * lampRadius;
      for (let i = 0; i < lampPos.length; i++) {
        const p = lampPos[i];
        const shine = Math.max(0, 1 - Math.abs(p.u - lead) * 7);
        // At dusk the flame travels from the gate to the tea house.
        const lit = lanternLight(sky, p.u);
        const strength = Math.max(lit * (.84 + .06 * Math.sin(t * 2.55 + i)), shine);
        const tilt = .085 * sky.tempo * Math.sin(t * 1.6 - i * .52) + shine * .15;
        g.save();
        g.translate(p.x, p.y);
        g.rotate(tilt);
        blit(g, sprites.orange, 0, auraY, auraR, .63 * strength);
        g.drawImage(lampBase, drawX, drawY, lampDrawW, lampDrawH);
        g.globalAlpha = strength;
        g.drawImage(shine > .35 ? lampHot : lampLit, drawX, drawY, lampDrawW, lampDrawH);
        g.restore();
      }
      if (lead > 0 && lead < 1) {
        const x0 = w * .287, span = w - stall * .77 - x0;
        const x = x0 + span * lead, y = -1 + Math.sin(Math.PI * lead) * h * .285;
        const a = Math.min(1, lead * 10, (1 - lead) * 10);
        blit(g, sprites.gold, x, y, 12, a * .9);
        g.globalAlpha = a;
        g.fillStyle = '#fffce4';
        g.beginPath();
        g.arc(x, y, 1.65, 0, tau);
        g.fill();
        g.globalAlpha = 1;
      }
    }

    // A pair of distant swifts crosses the moon, then disappears among
    // the rooftops. The more frequent sky lanterns signal ongoing work.
    function flight(t) {
      if (!count || motion.matches) return;
      const phase = (t + 1) % 14;
      if (phase < 6 && sky.late < 1) {
        g.lineWidth = 1;
        g.strokeStyle = '#261613';
        for (let i = 0; i < 3; i++) {
          const u = phase / 6 - i * .071;
          const a = .88 * (1 - sky.late) * Math.max(0, Math.min(1, u * 6, (1 - u) * 8));
          if (a <= 0) continue;
          const x = (.048 + u * .23) * w;
          const y = (.61 - u * .35 + Math.sin(i * 4.45 + u) * .115) * h;
          const wing = 1.3 + Math.cos(7.6 * t + i) * 1.8;
          g.globalAlpha = a;
          g.beginPath();
          g.moveTo(x - 4, y - wing);
          g.quadraticCurveTo(x - 2, y - wing - .8, x, y);
          g.quadraticCurveTo(x + 1.5, y - wing - .5, x + 3, y - wing);
          g.stroke();
        }
      }
      if (intensity && config.sparksEnabled !== false) {
        for (let i = 0; i < 4; i++) {
          const age = (t * .28 + i * .25) % 1;
          const x = (.255 + i * .062 + age * .045) * w;
          const y = h * (.97 - .96 * age);
          const a = intensity * sky.lamps * Math.sin(age * Math.PI);
          blit(g, sprites.orange, x, y, 6, a * .88);
          g.globalAlpha = a;
          g.fillStyle = '#ff9936';
          g.fillRect(x - 1.6, y - 2, 3.2, 4);
          g.fillStyle = '#fff7c3';
          g.fillRect(x - 1, y, 2, 1.6);
        }
      }
      g.globalAlpha = 1;
    }

    // Falling gold from the lotus crown. Its wick is at (188,33) in the
    // western half of the model. Ballistic arcs start at the petal tips.
    const lotusHalo = [], lotusWarm = [], lotusPale = [];
    function lotus(t) {
      if (!lamp) return;
      if (motion.matches || !embers.isConnected || !embers.clientWidth ||
          embers.parentElement?.hasAttribute('data-obstructed')) {
        if (embersDirty) {
          lamp.clearRect(0, 0, 64, 56);
          embersDirty = false;
        }
        return;
      }
      const celebrating = t - bloom;
      const steady = config.sparksEnabled === false ? 0 : Math.round((intensity ? 24 : 7) * sky.lamps * (1 - sky.late));
      const burst = celebrating < 1.19 ? 52 : 0;
      const total = steady + burst;
      if (!total) {
        if (embersDirty) {
          lamp.clearRect(0, 0, 64, 56);
          embersDirty = false;
        }
        return;
      }
      lamp.clearRect(0, 0, 64, 56);
      embersDirty = true;
      lotusHalo.length = lotusWarm.length = lotusPale.length = 0;
      for (let i = 0; i < total; i++) {
        const flare = i >= steady;
        const seed = i * 2.39996;
        const age = flare ? celebrating - .095 * (1 + Math.cos(seed)) :
          (emberPhase + i * .618) % 1;
        if (age < 0 || age > 1) continue;
        const alpha = Math.min(1, age * 10, (1 - age) * 3) * (flare || i < 7 ? 1 : intensity);
        if (alpha < .03) continue;
        const vx = Math.sin(seed) * (flare ? 27 : 16);
        const vy = (flare ? -29 : -11) + Math.cos(i * 7) * 8;
        const x = 32 + Math.sign(vx) * 5 + vx * age;
        const y = 18 + vy * age + 51 * age * age;
        const x2 = x - vx * .034, y2 = y - (vy + 102 * age) * .034;
        const tier = alpha > .62 ? 1 : 0;
        lotusHalo.push(tier, x, y, x2, y2);
        (i % 3 ? lotusWarm : lotusPale).push(tier, x, y, x2, y2);
      }
      lamp.lineCap = 'round';
      const flush = (list, color, width, a0, a1) => {
        if (!list.length) return;
        lamp.strokeStyle = color;
        lamp.lineWidth = width;
        for (let tier = 0; tier < 2; tier++) {
          let open = false;
          for (let k = 0; k < list.length; k += 5) {
            if (list[k] !== tier) continue;
            if (!open) { lamp.beginPath(); open = true; }
            lamp.moveTo(list[k + 1], list[k + 2]);
            lamp.lineTo(list[k + 3], list[k + 4]);
          }
          if (open) {
            lamp.globalAlpha = tier ? a1 : a0;
            lamp.stroke();
          }
        }
      };
      flush(lotusHalo, '#ff8f1d', 2.4, .14, .34);
      flush(lotusWarm, '#ffd07a', .86, .45, .95);
      flush(lotusPale, '#fff3b6', .86, .45, .95);
      lamp.globalAlpha = 1;
    }

    function draw(dt, redrawStreet = true) {
      if (!g || !w || !h) return;
      // Integrate phase instead of multiplying absolute time by a speed
      // that changes mid-flight. Reversals pick up at the current brightness.
      const active = state === 'sending' || state === 'thinking';
      activity = Math.min(1, Math.max(0, activity + dt*(active ? 1/.55 : -1/.84)));
      intensity = activity*activity*(3-2*activity);
      emberPhase += dt*(.72 + intensity*.5);
      if (lead < 1.09) lead += dt*(state === 'sending' ? 1.53 : .56);
      if (lead >= 1.09 && state === 'thinking' && !motion.matches) lead -= 1.18;
      g.clearRect(0, 0, w, h);
      clock.advance(dt);
      flight(time);
      canopy(time);
      fire(time, dt);
      lotus(time);
      garland.draw(dt, intensity);
      if (redrawStreet) walkers.draw(state, dt);
    }
    function frame(now) {
      request = requestAnimationFrame(frame);
      const interval = 1000 / Math.min(60, Math.max(15, Number(config.targetFps) || 30));
      if (now - last < interval - 1) return;
      const dt = Math.min(.08, (now - last) / 1000);
      last = now;
      time += dt;
      draw(dt);
    }
    function sync() {
      if (!g || !w || !visible || motion.matches || document.hidden) {
        cancelAnimationFrame(request);
        request = 0;
        sparks.length = 0;
        garland.settle();
        if (motion.matches) {
          lead = 1.1;
          activity = intensity = 0;
          bloom = -10;
          draw(0);
        }
      } else if (!request) {
        last = performance.now();
        request = requestAnimationFrame(frame);
      }
    }
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      sync();
    });
    observer.observe(canvas);
    document.addEventListener('visibilitychange', sync);
    motion.addEventListener('change', sync);
    return {
      resize(width, height, marketWidth) {
        clock.resize(width, height);
        walkers.resize();
        const dpr = Math.min(2, root.devicePixelRatio || 1);
        w = width;
        h = height;
        stall = marketWidth;
        count = w >= 295 ? 10 : 0;
        canvas.dataset.lit = String(count);
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
        g?.setTransform(dpr, 0, 0, dpr, 0, 0);
        rebuildCanopy(dpr);
        sparks.length = 0;
        sync();
      },
      reveal() {
        walkers.paint();
      },
      update(next, options, redrawStreet) {
        config = options;
        if (state !== next && (next === 'thinking' || next === 'sending') &&
          lead >= 1.09 && !motion.matches) lead = -.09;
        state = next;
        if (motion.matches) draw(0, redrawStreet);
      },
      burst() {
        if (motion.matches || !visible || document.hidden) return;
        spray(96, 1.63);
        bloom = time;
      },
      destroy() {
        observer.disconnect();
        garland.destroy();
        walkers.destroy();
        motion.removeEventListener('change', sync);
        document.removeEventListener('visibilitychange', sync);
        w = 0;
        sync();
      }
    };
  }

  root.__agCny27VoxelFactory = function createLanternComposer(options = {}) {
    const doc = root.document;
    const config = { enabled: true, lightWarmBackground: true, marketHour: 'auto', marketScene: 'auto',
      marketWeather: 'auto', seasonEffects: true, ...options.config };
    const motion = root.matchMedia('(prefers-reduced-motion: reduce)');
    const style = doc.createElement('style');
    style.id = STYLE_ID;
    style.setAttribute(OWNED_ATTR, '1');
    style.textContent = options.cssText || '';
    (doc.head || doc.documentElement).appendChild(style);

    const sprites = getSprites(doc);
    let card, shell, stage, painting, stall, scene, resize, editor, footer, changes;
    let frieze, tablet, parade, garden, garland, passage, lastProbe = 0, lastWarmProbe = 0, scrollProbe;
    let panelRef = null, modelRef = null, nextTabletAt = 0;
    let marketClock;
    let textRange = null, lastText = null, lastTextDims = '', lastMask = '', lastFilled = false;
    let levelKey = '', pendingDrop = null, fallbackCapacity = 0;
    let pct = options.initialContextPct || 0, fallback = pct, dashboard = null;
    let conversation = '', requestId = '', telemetryReady = false, awaitingCache = false;
    let state = 'idle', timer, finish, cancelled = false, lastSend = -Infinity;
    let destroyed = false, dims = '', scheduled = 0, textScheduled = 0;
    let leaseOwner = '', leaseMs = 0, leaseDeadline = Infinity;
    let tokenStyle = null, lastTokenSig = '', warmObserver = null, warmSweepTimer = 0;
    let lastHoverRow = null, hoverWarmBound = false, hoverMicroQueued = false;
    const hitCache = new Map();
    const warmNodes = new Set();
    const warmGradNodes = new Set();
    const hoverMicroRows = new Set();
    const litState = (redrawStreet = false) => scene?.update(state, config, redrawStreet);

    function layer(parent, name, tag = 'div') {
      const node = doc.createElement(tag);
      node.className = 'ag-cny27-' + name;
      parent.appendChild(node);
      return node;
    }

    function createFrieze(horizon) {
      // The painting clips at the corners. Its sibling is free to sit on the
      // outside edge, without participating in the host's flex layout.
      frieze = layer(card, 'frieze');
      frieze.setAttribute(OWNED_ATTR, '1');
      frieze.setAttribute('aria-hidden', 'true');
      frieze.contentEditable = 'false';
      parade = layer(frieze, 'parade');
      layer(parade, 'roofs');
      tablet = layer(parade, 'tablet');
      layer(tablet, 'days');
      garden = layer(frieze, 'garden');
      layer(garden, 'roofs');
      marketClock = createMarketClock(stage, frieze, horizon, motion);
      marketClock.update(config);
      passage = layer(frieze, 'passage', 'canvas');
      garland = createGarland(layer(garden, 'garland', 'canvas'), motion, config, sprites);
      const walkers = createWalkers(layer(garden, 'walkers', 'canvas'),
        layer(parade, 'visitors', 'canvas'), passage, motion, sprites, marketClock.sky);
      return { embers: layer(parade, 'embers', 'canvas'), walkers };
    }

    function updateTime(force = false) {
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
      const automatic = !WATCHES.includes(config.marketHour);
      const greeting = automatic && FESTIVAL_SIGNS[sky.festival];
      const festival = !greeting && automatic && (sky.auto || sky.scene === 'classic') && days >= -14;
      const label = greeting || (festival ? (days > 0 ? String(days) : days === 0 ? '新春大吉' : '喜气洋洋')
        : watchTitle(sky, WATCHES.indexOf(stage.dataset.hour)));
      if (tablet.firstElementChild.dataset.value === label) return;
      tablet.firstElementChild.dataset.value = label;
      tablet.toggleAttribute('data-counting', festival && days > 0);
    }

    const OBSTRUCT_SEL = 'p, pre, li, code, a, button, input, textarea, [role="button"], [role="menu"], [role="dialog"], [role="listbox"], [contenteditable="true"]';
    function occupied(x, y) {
      const hit = doc.elementFromPoint(x, y);
      if (!hit) return false;
      const cached = hitCache.get(hit);
      if (cached !== undefined) return cached;
      let busy = false;
      if (!hit.contains(card)) {
        if (hit.closest(OBSTRUCT_SEL)) {
          busy = true;
        } else {
          for (let n = hit.firstChild; n; n = n.nextSibling) {
            if (n.nodeType === 3 && n.length) { busy = true; break; }
          }
        }
      }
      hitCache.set(hit, busy);
      return busy;
    }

    function garlandFits(box) {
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
      if (!frieze || doc.hidden) return;
      lastProbe = performance.now();
      hitCache.clear();
      let crowded = false;
      let revealed = false;
      const west = parade.getBoundingClientRect();
      const east = garden.getBoundingClientRect();
      for (const [side, box] of [[parade, west], [garden, east]]) {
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
          const fits = garlandFits(box);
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
      if (revealed) scene?.reveal();
    }

    function setWaiting(value) {
      if (marketClock?.leaveLamp(value) && motion.matches) litState(true);
    }
    function transition(next, duration = 0) {
      if (!stage) return;
      clearTimeout(timer);
      if (next === 'thinking' || next === 'sending') setWaiting(false);
      state = next;
      stage.dataset.state = next;
      stage.toggleAttribute('data-busy', next === 'thinking');
      litState();
      if (duration) timer = setTimeout(() => transition('idle'), duration);
    }

    function showLevel(value, reset = false, compressed = false) {
      pct = Math.max(0, Math.min(100, Number(value) || 0));
      if (!stage) return;
      garland.update(pct, reset, compressed);
      litState();
    }

    function readLevel(reset) {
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
      if (!stage) return;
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
      if (!stage) return;
      const box = stage.getBoundingClientRect();
      const w = stage.clientWidth, h = stage.clientHeight;
      if (!w || !h) return;
      // Work in local CSS pixels, also when the host applies zoom. The
      // dashboard, model and voice controls always get an opaque background.
      const y = footer?.getBoundingClientRect().top;
      const bottom = y > box.top ? (y - box.top) * h / box.height : h - 36;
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
        stall?.animate([{ filter: 'brightness(1.46)' }, { filter: 'brightness(1)' }],
          { duration: 950, easing: 'ease-out' });
      }
    }
    function celebrate() {
      if (!stage || config.fireworksEnabled === false) return;
      scene.burst();
      if (state !== 'thinking') transition('complete', 1220);
    }
    function send() {
      const now = performance.now();
      if (!stage || state === 'thinking' || now - lastSend < 260) return;
      cancelled = false;
      lastSend = now;
      transition('sending', 1150);
    }
    function stopVisible() {
      const list = card.querySelectorAll(STOP);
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
          if (!card?.isConnected || stopVisible() || state !== 'thinking') return;
          transition('idle');
          // A stopped generation is not necessarily a successful task. At
          // closing time leave a visible cue even after a background return.
          const quiet = marketClock.sky.quiet;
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
      changes?.disconnect();
      resize?.disconnect();
      scene?.destroy();
      stage?.remove();
      frieze?.remove();
      shell?.removeAttribute('data-ag-cny27-shell');
      card?.removeAttribute('data-ag-cny27-card');
      shell = frieze = tablet = parade = garden = garland = passage = null;
      panelRef = modelRef = textRange = null;
      lastText = null;
      lastTextDims = lastMask = '';
      lastFilled = false;
      nextTabletAt = 0;
      marketClock = null;
      levelKey = '';
      pendingDrop = null;
      card = stage = painting = stall = scene = resize = changes = editor = footer = null;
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
    function mount(next) {
      release();
      if (!next) return;
      card = next;
      shell = card.closest('.surface-composer');
      if (shell === card) shell = null;
      shell?.setAttribute('data-ag-cny27-shell', '');
      const positioned = getComputedStyle(card).position !== 'static';
      card.setAttribute('data-ag-cny27-card', positioned ? 'positioned' : 'static');
      stage = layer(card, 'stage');
      stage.setAttribute(OWNED_ATTR, '1');
      stage.setAttribute('aria-hidden', 'true');
      stage.contentEditable = 'false';
      stage.dataset.state = 'idle';
      painting = layer(stage, 'painting');
      layer(painting, 'sky');
      layer(painting, 'eaves');
      const horizon = layer(painting, 'horizon', 'canvas');
      stall = layer(painting, 'market');
      const { embers, walkers } = createFrieze(horizon);
      scene = createProcession(layer(painting, 'sparks', 'canvas'), motion, embers, garland, walkers, sprites, marketClock);
      litState();
      layer(stage, 'rail');
      resize = new ResizeObserver(fit);
      resize.observe(stage);
      if (shell) resize.observe(shell);
      changes = new MutationObserver(records => {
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
    }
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
      const scopeAnchor = (shell || card)?.parentElement || doc.body || doc.documentElement;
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
      if (warmSweepTimer || doc.hidden || destroyed) return;
      warmSweepTimer = setTimeout(() => {
        warmSweepTimer = 0;
        if (destroyed || doc.hidden) return;
        if (doc.documentElement?.getAttribute?.(WARM_BG_ATTR) !== null) {
          syncWarmSurfaces();
        }
      }, 48);
    }
    function isTransientInteractive(node) {
      try {
        return Boolean(node?.matches?.(':hover, :active, :focus, :focus-within'));
      } catch {
        return false;
      }
    }
    function isInsideChrome(el) {
      const innerW = root.innerWidth || doc.documentElement?.clientWidth || 1200;
      const innerH = root.innerHeight || doc.documentElement?.clientHeight || 800;
      for (let cur = el; cur && cur !== doc.body && cur !== doc.documentElement; cur = cur.parentElement) {
        if (cur.getAttribute?.(WARM_SURFACE_ATTR) === 'chrome' || isChromeHint(cur)) return true;
        try {
          const r = cur.getBoundingClientRect?.();
          if (r && r.left <= 8 && r.width >= 140 && r.width <= innerW * 0.42 && r.height >= innerH * 0.45) return true;
        } catch {}
      }
      return false;
    }
    function isOwnedOrComposerNode(el) {
      return !el || el === doc.documentElement ||
        el.hasAttribute?.('data-ag-cny27-card') || el.hasAttribute?.('data-ag-cny27-shell') ||
        el.hasAttribute?.(OWNED_ATTR) || card?.contains?.(el) || shell?.contains?.(el);
    }
    function classifyWarmNode(el, cs, inChrome, innerW, innerH, chromeSet, nextGrads) {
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
    function applyIncrementalWarm(html, nextSurf, nextGrads) {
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
    function resolveHoverRow(target) {
      let row = target?.closest?.('li, [role="listitem"], [role="treeitem"], button, a') || target?.parentElement;
      if (row && (row.tagName === 'BUTTON' || row.tagName === 'A') && row.parentElement && row.parentElement !== doc.body) {
        const pr = row.parentElement.getBoundingClientRect?.();
        if (!pr || pr.height <= 96) row = row.parentElement;
      }
      return row;
    }
    function sweepHoverRows(rows) {
      if (destroyed || doc.hidden || typeof getComputedStyle !== 'function') return;
      const html = doc.documentElement;
      if (!html || html.getAttribute(WARM_BG_ATTR) === null) return;
      const innerW = root.innerWidth || html.clientWidth || 1200;
      const innerH = root.innerHeight || html.clientHeight || 800;
      const candidates = [];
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
      const nextSurf = new Map();
      const nextGrads = new Map();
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
    function sweepAddedSubtrees(roots) {
      if (destroyed || doc.hidden || typeof getComputedStyle !== 'function') return;
      const html = doc.documentElement;
      if (!html || html.getAttribute(WARM_BG_ATTR) === null) return;
      const innerW = root.innerWidth || html.clientWidth || 1200;
      const innerH = root.innerHeight || html.clientHeight || 800;
      const nextSurf = new Map();
      const nextGrads = new Map();
      const chromeSet = new Set();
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
            const inChrome = rootInChrome || chromeSet.has(el.parentElement) || isChromeHint(el);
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
    function onWarmHover(event) {
      if (destroyed || doc.hidden) return;
      const target = event?.target;
      if (!target || target.nodeType !== 1 || card?.contains?.(target) || shell?.contains?.(target)) return;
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
          if (destroyed || doc.hidden) return;
          const html = doc.documentElement;
          if (!html || html.getAttribute(WARM_BG_ATTR) === null) return;
          let touched = false;
          const added = [];
          for (let i = 0; i < records.length; i++) {
            const rec = records[i];
            const target = rec.target;
            if (stage?.contains?.(target) || frieze?.contains?.(target)) continue;
            touched = true;
            const nodes = rec.addedNodes;
            if (nodes && nodes.length && added.length < 48) {
              for (let j = 0; j < nodes.length && added.length < 48; j++) {
                const n = nodes[j];
                if (n && n.nodeType === 1 && !isOwnedOrComposerNode(n)) added.push(n);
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
    function isChromeHint(el) {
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
      const next = new Map();
      const nextGrads = new Map();
      const innerW = root.innerWidth || html.clientWidth || 1200;
      const innerH = root.innerHeight || html.clientHeight || 800;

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

        const chromeSet = new Set();

        if (body && body.children?.length) {
          // Breadth-first walk ensures a deep chat transcript can never starve
          // sidebars, headers, or sticky project groups in sibling panes.
          const queue = [];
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
          let el = (shell || card)?.parentElement || null;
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
      const tone = detectLightTheme(doc, shell || card) ? 'light' : 'dark';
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
    function refresh(full = true) {
      if (destroyed || !config.enabled || doc.hidden) return;
      const next = full || !card?.isConnected ? findComposerCard(doc) : card;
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
      const reset = switched || card !== next || (next && (!stage?.isConnected || !frieze?.isConnected));
      if (reset) mount(next);
      syncTheme(reset || full);
      if (!card) return;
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
      if (!card?.isConnected || !stage?.isConnected || !frieze?.isConnected ||
          conversationOf(card) !== conversation) {
        refresh(true);
        return;
      }
      syncTheme(false);
      readLevel(false);
      updateTime(false);
      observeThinking();
      if (performance.now() - lastProbe > 2000) checkClearance();
    }
    function syncConfig(next = {}) {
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
      return { ok: true };
    }
    function onKey(event) {
      if (!card?.contains(event.target) || event.isComposing) return;
      if (event.key === 'Escape' && state === 'thinking') cancelled = true;
      if (event.key === 'Enter' && editor?.contains(event.target) && !event.shiftKey &&
        !event.altKey && !event.metaKey && !event.ctrlKey) send();
    }
    function onClick(event) {
      if (!card?.contains(event.target)) return;
      if (event.target.closest?.(STOP)) cancelled = true;
      const button = event.target.closest?.(SEND);
      if (button && !button.disabled) send();
    }
    function onInput(event) {
      if (!card?.contains(event.target)) return;
      if (editor?.contains(event.target)) setWaiting(false);
      updateText();
    }
    function onScroll() {
      if (doc.hidden) return;
      if (doc.documentElement?.getAttribute?.(WARM_BG_ATTR) !== null) {
        queueWarmSweep();
      }
      if (!frieze) return;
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
    const listeners = { input: onInput, click: onClick, keydown: onKey, scroll: onScroll, visibilitychange: onVisibility };
    root.addEventListener('resize', checkClearance);
    for (const [name, handler] of Object.entries(listeners)) doc.addEventListener(name, handler, true);
    refresh(true);
    const interval = setInterval(poll, 520);
    const api = {
      ok: true,
      syncConfig,
      getActiveConversationId: () => card?.isConnected ? conversationOf(card) : '',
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
        if (Number.isFinite(data.contextPct)) {
          fallback = data.contextPct;
          fallbackCapacity = data.maxTokens || 0;
          if (card && !doc.hidden) readLevel(!telemetryReady && dashboard == null);
        }
        if (data.latestRequestId && data.latestRequestId !== requestId) {
          requestId = data.latestRequestId;
          awaitingCache = telemetryReady;
        }
        if (awaitingCache && requestId === data.latestRequestId && Number.isFinite(data.cacheHitPct)) {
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
        for (const [name, handler] of Object.entries(listeners)) doc.removeEventListener(name, handler, true);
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
})(globalThis);
