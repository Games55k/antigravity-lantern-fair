import { CONDITIONS, FPS, SCENES, SWITCHES, WATCHES as marketHours, member, type Config } from '../../src/shared/config.ts';
import type { FireworkResult, LiveStatus, PanelState, SavedConfig } from '../../src/shared/types.ts';

declare global {
  interface Window {
    sidecar?: { fetch?: typeof fetch };
  }
}

function $(id: 'sw-local-time' | 'btn-firework' | 'btn-reset'): HTMLButtonElement;
function $(id: string): HTMLElement;
function $(id: string) {
  const element = document.getElementById(id);
  if (!element) throw new Error('Missing panel element #' + id);
  return element;
}
const transportFetch = (url: string, init: RequestInit) => {
  const fn = window.sidecar?.fetch ? window.sidecar.fetch.bind(window.sidecar) : fetch;
  return fn(url, init);
};

let currentConfig: Config | null = null;
let busy = false;
let toastTimer = 0;

// Season, weather and clock are independent. Keep the weather preference
// when visiting the original street so it can resume on return.
const seasons = { spring: '春季', summer: '夏季', autumn: '秋季', winter: '冬季' };
function sceneNote(scene: Config['marketScene']) {
  if (scene === 'classic') return '原版街景 · 保留十二时辰';
  if (scene !== 'auto') return '固定 · ' + seasons[scene];
  const month = new Date().getMonth() + 1;
  return '随本地日期 · ' + ['冬季', '春季', '夏季', '秋季'][Math.floor(month % 12 / 3)];
}
const sceneInputs = document.querySelectorAll<HTMLInputElement>('#scene-card input[type="radio"]');
for (const input of sceneInputs) {
  input.addEventListener('click', (event) => {
    if (busy) return event.preventDefault();
    if (!currentConfig) return;
    const { name, value } = input;
    if (name === 'marketScene' && member(SCENES, value) && currentConfig.marketScene !== value) {
      void patchConfig({ marketScene: value }, sceneNote(value));
    } else if (name === 'marketWeather' && member(CONDITIONS, value) && currentConfig.marketWeather !== value) {
      const message = value === 'auto' ? '已恢复自然天气' : '天气已设为' + input.labels?.[0]?.textContent.trim();
      void patchConfig({ marketWeather: value }, message);
    }
  });
}

const hourNames = '子丑寅卯辰巳午未申酉戌亥';
const localTimeSwitch = $('sw-local-time');
function localHour() {
  // 子时 starts at 23:00 and continues across midnight.
  return marketHours[Math.floor(((new Date().getHours() + 1) % 24) / 2)];
}

const hourInputs = marketHours.map((value, index) => {
  const start = String((index * 2 + 23) % 24).padStart(2, '0');
  const end = String(index * 2 + 1).padStart(2, '0');
  const name = hourNames[index] + '时';
  const choice = document.createElement('label');
  choice.className = 'market-choice';
  choice.title = `固定为${name} · ${start}:00–${end}:00`;
  const input = document.createElement('input');
  input.type = 'radio';
  input.name = 'marketHour';
  input.value = value;
  input.disabled = true;
  input.setAttribute('aria-label', `${name} ${start}:00 至 ${end}:00`);
  const text = document.createElement('span');
  text.textContent = name;
  const range = document.createElement('small');
  range.textContent = `${start}–${end}`;
  text.append(range);
  choice.append(input, text);
  $('market-hours').append(choice);
  input.addEventListener('click', (event) => {
    if (busy) return event.preventDefault();
    if (currentConfig && currentConfig.marketHour !== value) {
      void patchConfig({ marketHour: value }, `灯市已固定在${name}`);
    }
  });
  return input;
});

localTimeSwitch.addEventListener('click', () => {
  if (!currentConfig) return;
  const follow = currentConfig.marketHour !== 'auto';
  void patchConfig({ marketHour: follow ? 'auto' : localHour() },
    follow ? '灯市已跟随本地时间' : '已固定当前时辰');
});

function detectThemeFromRoot() {
  const rawVar = getComputedStyle(document.documentElement).getPropertyValue('--background').trim();
  if (rawVar) {
    const probe = document.createElement('span');
    probe.style.cssText = 'position:absolute;visibility:hidden;color:var(--background)';
    document.documentElement.appendChild(probe);
    const raw = getComputedStyle(probe).color;
    probe.remove();
    const nums = (raw.match(/[\d.]+/g) || []).map(Number);
    if (nums.length >= 3) {
      const scale = raw.startsWith('color(') ? 1 : 255;
      const [r, g, b] = nums.slice(0, 3).map((v) => v / scale);
      const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
      return lum < 0.5 ? 'dark' : 'light';
    }
  }
  return matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

function syncTheme() {
  const theme = detectThemeFromRoot();
  if (document.documentElement.dataset.theme !== theme) {
    document.documentElement.dataset.theme = theme;
  }
}

function showToast(message: string, tone: 'ok' | 'err' = 'ok') {
  const el = $('toast');
  if (!el) return;
  clearTimeout(toastTimer);
  el.textContent = message;
  el.dataset.tone = tone;
  if (message) {
    toastTimer = setTimeout(() => {
      el.textContent = '';
    }, 2400);
  }
}

function renderStatus(status: LiveStatus) {
  const pill = $('status-pill');
  const text = $('status-text');
  if (!pill || !text) return;
  const windows = Number(status?.attachedWindows) || 0;
  const port = status?.cdpPort;
  if (windows > 0) {
    pill.dataset.tone = 'ok';
    text.textContent = `已连接 ${windows} 个窗口`;
  } else if (port) {
    pill.dataset.tone = 'pending';
    text.textContent = '等待窗口挂载';
  } else {
    pill.dataset.tone = 'err';
    text.textContent = '未检测到 CDP 端口';
  }
}

function renderConfig(cfg: Config | null) {
  if (!cfg) return;
  currentConfig = cfg;
  const enabled = cfg.enabled !== false;
  const classic = cfg.marketScene === 'classic';
  document.documentElement.dataset.warmBg = String(enabled && cfg.lightWarmBackground !== false);

  for (const btn of document.querySelectorAll<HTMLButtonElement>('.switch[data-key]')) {
    const key = btn.dataset.key;
    if (!member(SWITCHES, key)) continue;
    const on = cfg[key] !== false;
    btn.setAttribute('aria-checked', String(on));
    btn.disabled = busy || (key !== 'enabled' && !enabled) || (key === 'seasonEffects' && classic);
  }

  for (const id of ['warm-row', 'scene-card', 'hour-card', 'effects-card', 'perf-card']) {
    $(id).dataset.dimmed = String(!enabled);
  }

  const note = sceneNote(cfg.marketScene);
  if ($('scene-note').textContent !== note) $('scene-note').textContent = note;
  $('season-controls').dataset.dimmed = String(enabled && classic);
  for (const input of sceneInputs) {
    if (input.name !== 'marketWeather' && input.name !== 'marketScene') continue;
    input.checked = input.value === cfg[input.name];
    input.disabled = !enabled || (input.name === 'marketWeather' && classic);
  }
  const follow = cfg.marketHour === 'auto';
  const selected = follow ? localHour() : cfg.marketHour;
  localTimeSwitch.setAttribute('aria-checked', String(follow));
  localTimeSwitch.disabled = busy || !enabled;
  for (const input of hourInputs) {
    input.checked = input.value === selected;
    input.disabled = !enabled;
  }

  const fps = Number(cfg.targetFps) || FPS.default;
  const fpsLabel = $('fps-label');
  if (fpsLabel) fpsLabel.textContent = `${fps} FPS`;
  for (const btn of document.querySelectorAll<HTMLButtonElement>('.seg-btn[data-fps]')) {
    const val = Number(btn.dataset.fps);
    btn.setAttribute('aria-checked', String(val === fps));
    btn.disabled = busy || !enabled;
  }

  const fwBtn = $('btn-firework');
  if (fwBtn) fwBtn.disabled = busy || !enabled || cfg.fireworksEnabled === false;
  const resetBtn = $('btn-reset');
  if (resetBtn) resetBtn.disabled = busy;
}

async function fetchState({ silent = false } = {}) {
  try {
    const res = await transportFetch('/api/state', { method: 'GET', cache: 'no-store' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data: PanelState = await res.json();
    if (data?.config) renderConfig(data.config);
    if (data?.status) renderStatus(data.status);
    const pathNode = $('config-path');
    if (pathNode && data?.configPath) {
      pathNode.textContent = `配置文件：${data.configPath}`;
    }
  } catch {
    if (!silent) showToast('无法读取插件状态，请确认守护进程正在运行', 'err');
  }
}

async function patchConfig(patch: Partial<Config>, toastText = '已同步生效') {
  if (busy || !currentConfig) return;
  busy = true;
  renderConfig({ ...currentConfig, ...patch });
  try {
    const res = await transportFetch('/api/config', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(patch),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data: SavedConfig = await res.json();
    busy = false;
    if (data?.config) renderConfig(data.config);
    if (data?.status) renderStatus(data.status);
    showToast(toastText, 'ok');
  } catch {
    busy = false;
    await fetchState({ silent: true });
    showToast('保存配置失败，请稍后重试', 'err');
  }
}

async function resetAll() {
  if (busy) return;
  busy = true;
  renderConfig(currentConfig);
  try {
    const res = await transportFetch('/api/reset', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{}',
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data: SavedConfig = await res.json();
    busy = false;
    if (data?.config) renderConfig(data.config);
    if (data?.status) renderStatus(data.status);
    showToast('已恢复默认配置', 'ok');
  } catch {
    busy = false;
    await fetchState({ silent: true });
    showToast('恢复默认失败', 'err');
  }
}

async function triggerFirework() {
  const btn = $('btn-firework');
  if (busy || !btn || btn.disabled) return;
  btn.disabled = true;
  try {
    const res = await transportFetch('/api/firework', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{}',
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data: FireworkResult = await res.json();
    if (data?.ok) {
      showToast(`已在 ${data.windows} 个窗口绽放打铁花`, 'ok');
    } else {
      showToast('当前没有已挂载的 Antigravity 输入框窗口', 'err');
    }
  } catch {
    showToast('触发打铁花失败', 'err');
  } finally {
    renderConfig(currentConfig);
  }
}

for (const btn of document.querySelectorAll<HTMLButtonElement>('.switch[data-key]')) {
  btn.addEventListener('click', () => {
    if (!currentConfig) return;
    const key = btn.dataset.key;
    if (!member(SWITCHES, key)) return;
    const next = currentConfig[key] === false;
    const label = key === 'lightWarmBackground'
      ? (next ? '已开启白天暖色背景' : '已关闭白天暖色背景')
      : key === 'enabled'
        ? (next ? '已启用上元灯市皮肤' : '已暂停上元灯市皮肤')
        : '已同步生效';
    void patchConfig({ [key]: next }, label);
  });
}

for (const btn of document.querySelectorAll<HTMLButtonElement>('.seg-btn[data-fps]')) {
  btn.addEventListener('click', () => {
    const fps = Number(btn.dataset.fps);
    if (!fps || currentConfig?.targetFps === fps) return;
    void patchConfig({ targetFps: fps }, `帧率上限已设为 ${fps} FPS`);
  });
}

$('btn-firework')?.addEventListener('click', () => { void triggerFirework(); });
$('btn-reset')?.addEventListener('click', () => { void resetAll(); });

syncTheme();
new MutationObserver(syncTheme).observe(document.documentElement, {
  attributes: true,
  attributeFilter: ['style', 'class', 'data-theme'],
});
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', syncTheme);

void fetchState();
setInterval(() => {
  if (!document.hidden && !busy) void fetchState({ silent: true });
}, 4000);
