export const STYLE_ID = 'ag-cny27-voxel-css';
export const TOKEN_STYLE_ID = 'ag-cny27-warm-tokens';
export const OWNED_ATTR = 'data-ag-cny27-owned';
export const WARM_BG_ATTR = 'data-ag-cny27-warm-bg';
export const WARM_SURFACES_ATTR = 'data-ag-cny27-warm-surfaces';
export const WARM_SURFACE_ATTR = 'data-ag-cny27-warm-surface';
export const WARM_GRAD_ATTR = 'data-ag-cny27-warm-grad';
const RAW_HSL_RE = /^([0-9.]+)(?:deg|rad|grad|turn)?[\s,]+([0-9.]+)%[\s,]+([0-9.]+)%(?:\s*[,/]\s*([0-9.]+)(%?))?$/i;
export const CHROME_LANDMARKS = 'aside, nav, header, [role="navigation"], [role="complementary"], [role="banner"]';
export const MAIN_LANDMARKS = 'main, [role="main"]';
export const OVERLAY_LANDMARKS = 'dialog, [role="dialog"], [role="menu"], [role="listbox"], [role="tooltip"]';
export const CHROME_HINT_RE = /(?:^|[\s_-])(?:sidebar|side-bar|sidenav|left-pane|titlebar|title-bar|topbar|top-bar|activitybar|statusbar|nav-rail|navigation)(?:$|[\s_-])/i;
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
export const REJECT_TAGS = new Set(['SVG', 'CANVAS', 'IFRAME', 'WEBVIEW', 'VIDEO', 'AUDIO', 'IMG', 'PICTURE', 'SCRIPT', 'STYLE', 'NOSCRIPT', 'CODE']);
export const CONTAINER_TAGS = new Set(['DIV', 'SECTION', 'ASIDE', 'NAV', 'HEADER', 'FOOTER', 'MAIN', 'ARTICLE', 'UL', 'OL', 'LI', 'DIALOG', 'PRE', 'FORM', 'DETAILS', 'SUMMARY']);
export const HEADER_BAR_TAGS = new Set(['BUTTON', 'A', 'H1', 'H2', 'H3', 'H4']);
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

function hslToRgb(hDeg: number, sPct: number, lPct: number) {
  const h = (((hDeg % 360) + 360) % 360) / 360;
  const s = Math.max(0, Math.min(1, sPct / 100));
  const l = Math.max(0, Math.min(1, lPct / 100));
  if (s === 0) return [l, l, l];
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  const hue = (t: number) => {
    const u = t < 0 ? t + 1 : t > 1 ? t - 1 : t;
    if (u < 1 / 6) return p + (q - p) * 6 * u;
    if (u < 1 / 2) return q;
    if (u < 2 / 3) return p + (q - p) * (2 / 3 - u) * 6;
    return p;
  };
  return [hue(h + 1 / 3), hue(h), hue(h - 1 / 3)];
}

function rgbInfo(r: number, g: number, b: number, alpha: number, rawHsl = false, minAlpha = 0.8) {
  if (!Number.isFinite(alpha) || alpha < minAlpha) return null;
  return {
    lum: r * 0.299 + g * 0.587 + b * 0.114,
    chroma: Math.max(r, g, b) - Math.min(r, g, b),
    warmth: (r - b) * 255,
    alpha,
    rawHsl,
  };
}

type ColorInfo = NonNullable<ReturnType<typeof rgbInfo>>;
type Swatch = (typeof WARM_SWATCHES)[keyof typeof WARM_SWATCHES];

export function parseColorInfo(color: string, minAlpha = 0.8) {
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

function parseColorLuminance(color: string) {
  return parseColorInfo(color)?.lum ?? null;
}

export function isUnthemedLightColor(color: string) {
  const info = parseColorInfo(color);
  return Boolean(info && info.alpha >= 0.8 && info.lum >= 0.78 && info.chroma <= 0.09 && info.warmth < 12);
}

function pickWarmSwatch(varName: string, info: ColorInfo) {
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

function formatWarmSwatch(swatch: Swatch, info: ColorInfo) {
  if (info.rawHsl) return swatch.hsl;
  if (info.alpha < 0.99) return `rgba(${swatch.rgb}, ${Number(info.alpha.toFixed(3))})`;
  return swatch.hex;
}

export function withAttrSuspended<T>(html: HTMLElement, attr: string, fn: () => T): T {
  const prev = html?.getAttribute?.(attr) ?? null;
  if (prev !== null) html.removeAttribute(attr);
  try {
    return fn();
  } finally {
    if (prev !== null && html) html.setAttribute(attr, prev);
  }
}

function withWarmSuspended<T>(doc: Document, fn: () => T): T {
  return withAttrSuspended(doc?.documentElement, WARM_BG_ATTR, fn);
}

function isTransparentColor(color: string) {
  const raw = String(color || '').trim();
  if (!raw || raw === 'transparent') return true;
  const m = raw.match(/[,/]\s*([0-9.]+)(%?)\s*\)$/);
  if (!m) return false;
  const a = m[2] === '%' ? Number(m[1]) / 100 : Number(m[1]);
  return Number.isFinite(a) && a <= 0.02;
}

export function hasVisibleShadow(shadow: string) {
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

export function rewriteNeutralLightGradient(bgImage: string, inChrome: boolean | null) {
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

export function hasVisibleEdge(cs: CSSStyleDeclaration) {
  const bw = parseFloat(cs.borderTopWidth) || 0;
  if (bw > 0 && cs.borderTopStyle !== 'none' && !isTransparentColor(cs.borderTopColor)) return true;
  return hasVisibleShadow(cs.boxShadow);
}

function resolveCssColorInfo(raw: string, probe: HTMLElement | null) {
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

function pickLiteralWarmSwatch(lum: number) {
  if (lum >= 0.992) return WARM_SWATCHES.bg;
  if (lum >= 0.945) return WARM_SWATCHES.chrome;
  if (lum >= 0.88) return WARM_SWATCHES.select;
  return WARM_SWATCHES.pressed;
}

function isMirrorableLiteralBg(info: ColorInfo | null): info is ColorInfo {
  return Boolean(info && info.alpha >= 0.8 && info.lum >= 0.8 && info.lum <= 0.992 &&
    info.chroma <= 0.07 && info.warmth < 12);
}

function hasNonTwVar(raw: string) {
  return /var\(\s*--(?!tw-(?:bg-opacity|gradient-))/i.test(String(raw || ''));
}

function stripTwOpacityVar(raw: string) {
  return String(raw || '').replace(/var\(\s*--tw-bg-opacity(?:\s*,\s*([0-9.]+))?\s*\)/gi, (_, fb) => fb || '1');
}

function splitSelectorList(selectorText: string) {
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

function resolveNestedSelector(parentSel: string, childSel: string) {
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

function scopeMirroredSelector(selectorText: string) {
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

function rewriteTwGradStop(raw: string, probe: HTMLElement | null) {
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

// Host stylesheets can mix style, conditional, layer and nested-declaration rules.
interface HostRule extends CSSRule {
  media?: MediaList;
  conditionText?: string;
  name?: string;
  style?: CSSStyleDeclaration;
  selectorText?: string;
  cssRules?: CSSRuleList;
}

type Declarations = Array<[property: string, value: string]>;
interface LiteralRule {
  scoped: string;
  style: CSSStyleDeclaration;
  wrappers: string[];
  bgCandidate: string;
  gradCandidate: string;
  twGrad: Declarations;
  scopedVars: Declarations;
}

export function collectDynamicWarmTokensCss(doc: Document, scopeAnchor: HTMLElement | null = null) {
  try {
    if (typeof getComputedStyle !== 'function' || !doc?.documentElement) return '';
    const names = new Set(KNOWN_HOST_VARS);
    const literalRuleEntries: LiteralRule[] = [];
    const addFromStyle = (st?: CSSStyleDeclaration) => {
      if (!st || !st.length) return;
      for (let i = 0; i < st.length; i++) {
        const prop = st[i];
        if (typeof prop === 'string' && prop.startsWith('--') && CUSTOM_VAR_RE.test(prop) &&
            !SKIP_VAR_RE.test(prop) && SURFACE_VAR_RE.test(prop)) {
          names.add(prop);
        }
      }
    };
    const considerStyleRule = (effectiveSel: string, st: CSSStyleDeclaration | undefined, wrappers: string[]) => {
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
      const twGrad: Declarations = [];
      for (let k = 0; k < TW_GRAD_PROPS.length; k++) {
        const prop = TW_GRAD_PROPS[k];
        const val = (st.getPropertyValue?.(prop) || '').trim();
        if (val && !hasNonTwVar(val)) twGrad.push([prop, val]);
      }
      const scopedVars: Declarations = [];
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
    const walkRules = (rules: CSSRuleList, depth: number, parentSel = '', wrappers: string[] = []): void => {
      if (!rules || depth > 8) return;
      for (let i = 0; i < rules.length; i++) {
        const rule: HostRule = rules[i];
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
        const owner = sheet?.ownerNode;
      const ownerId = owner && 'id' in owner ? owner.id : '';
        if (ownerId === STYLE_ID || ownerId === TOKEN_STYLE_ID) continue;
        try {
          if (sheet.cssRules) walkRules(sheet.cssRules, 0, '', []);
        } catch {}
      }
    }
    const decls: string[] = [];
    const mirroredRules: string[] = [];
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

export function detectWarmTokenFormat(doc: Document) {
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

export function detectLightTheme(doc: Document, anchor: HTMLElement | null) {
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
