import { CONDITIONS, SCENES, SEASONS as seasons, WATCHES as periods, member, type Config } from '../src/shared/config.ts';

type Selection = Pick<Config, 'marketScene' | 'marketWeather' | 'marketHour' | 'seasonEffects'>;

function get(id: 's-ctx'): HTMLInputElement;
function get(id: 'v-ctx'): HTMLOutputElement;
function get(id: 'b-effects'): HTMLButtonElement;
function get(id: string): HTMLElement;
function get(id: string) {
  const element = document.getElementById(id);
  if (!element) throw new Error('Missing preview element #' + id);
  return element;
}
const editor = document.querySelector<HTMLElement>('.mock-editor')!;
const placeholder = document.querySelector<HTMLElement>('.mock-placeholder')!;
const send = document.querySelector<HTMLElement>('[data-testid="send-button"]')!;
editor.oninput = () => {
  const filled = Boolean(editor.textContent.trim());
  placeholder.hidden = filled;
  send.querySelector('.wave')!.toggleAttribute('hidden', filled);
  send.querySelector('.arrow')!.toggleAttribute('hidden', !filled);
};
const cssText = await fetch('/src/runtime/composer-skin.css').then(r => r.text());
let warmBg = true;
const selection: Selection = { marketScene:'auto', marketWeather:'auto', marketHour:'auto', seasonEffects:true };
const ctl = window.__agCny27Voxel = window.__agCny27VoxelFactory({
  cssText,
  initialContextPct: 42,
  config: { lightWarmBackground: warmBg, ...selection },
});
const branches = '子丑寅卯辰巳午未申酉戌亥';
const names = ['夜半','鸡鸣','平旦','日出','食时','隅中','日中','日昳','晡时','日入','黄昏','人定'];
const pad = (n: number) => String(n).padStart(2, '0');
const local = get('b-local'), effects = get('b-effects');
const sceneButtons = get('scenes').querySelectorAll<HTMLButtonElement>('[data-scene]');
const weatherButtons = get('weather').querySelectorAll<HTMLButtonElement>('[data-weather]');
const tours = [
  { key:'marketScene', button:get('b-season-tour'), label:'四季', delay:4000 },
  { key:'marketHour', button:get('b-tour'), label:'时辰', delay:3600 },
] as const;
let touring: (typeof tours)[number] | null = null, timer = 0;
for (const button of sceneButtons) button.onclick = () => {
  const value = button.dataset.scene;
  if (member(SCENES, value)) select('marketScene', value);
};
for (const button of weatherButtons) button.onclick = () => {
  const value = button.dataset.weather;
  if (member(CONDITIONS, value)) select('marketWeather', value);
};
effects.onclick = () => select('seasonEffects', !selection.seasonEffects);
local.onclick = () => select('marketHour', 'auto');
const hourButtons: HTMLButtonElement[] = periods.map((key, i) => {
  const button = document.createElement('button');
  const from = pad((i * 2 + 23) % 24), to = pad(i * 2 + 1);
  button.dataset.hour = key;
  button.title = branches[i] + '时 · ' + names[i] + ' ' + from + ':00–' + to + ':00';
  button.setAttribute('aria-label', button.title);
  const branch = document.createElement('span');
  const range = document.createElement('small');
  branch.textContent = branches[i];
  range.textContent = from + '–' + to;
  button.append(branch, range);
  button.onclick = () => select('marketHour', key);
  button.onkeydown = event => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    const next = hourButtons[(i + (event.key === 'ArrowRight' ? 1 : 11)) % 12];
    next.focus();
    next.click();
  };
  get('hours').append(button);
  return button;
});
function indexAt(now: Date) {
  return selection.marketHour === 'auto' ? Math.floor((now.getHours() + 1) % 24 / 2)
    : periods.indexOf(selection.marketHour);
}
const localSeason = (now: Date) => Math.floor(((now.getMonth() + 10) % 12) / 3);
function refreshClock() {
  const now = new Date(), current = indexAt(now);
  const original = selection.marketScene === 'classic';
  get('scenes').querySelector('[data-scene="auto"]')!.textContent = '自动 · ' + '春夏秋冬'[localSeason(now)];
  sceneButtons.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.scene === selection.marketScene)));
  weatherButtons.forEach(button => {
    button.disabled = original;
    button.setAttribute('aria-pressed', String(button.dataset.weather === selection.marketWeather));
  });
  effects.disabled = original;
  effects.setAttribute('aria-pressed', String(selection.seasonEffects));
  get('local-time').textContent = pad(now.getHours()) + ':' + pad(now.getMinutes());
  get('hour-title').textContent = branches[current] + '时 · ' + names[current];
  hourButtons.forEach((button, i) => button.setAttribute('aria-pressed', String(i === current)));
  local.setAttribute('aria-pressed', String(selection.marketHour === 'auto'));
  for (const tour of tours) {
    tour.button.setAttribute('aria-pressed', String(tour === touring));
    tour.button.querySelector('span')!.textContent = tour === touring ? '暂停巡游' : tour.label + '巡游';
  }
}
function select<K extends keyof Selection>(key: K, value: Selection[K], manual = true) {
  if (manual && touring?.key === key) stopTour();
  selection[key] = value;
  ctl.syncConfig({ [key]: value });
  refreshClock();
}
function stopTour() {
  clearTimeout(timer);
  touring = null;
}
function advance() {
  if (!touring) return;
  const now = new Date();
  if (touring.key === 'marketHour') {
    select('marketHour', periods[(indexAt(now) + 1) % periods.length], false);
  } else {
    const i = selection.marketScene === 'auto' ? localSeason(now)
      : selection.marketScene === 'classic' ? -1 : seasons.indexOf(selection.marketScene);
    select('marketScene', seasons[(i + 1) % seasons.length], false);
  }
  timer = setTimeout(advance, touring.delay);
}
for (const tour of tours) {
  tour.button.onclick = () => {
    const pause = touring === tour;
    stopTour();
    if (pause) return refreshClock();
    touring = tour;
    advance();
  };
}
function tick() {
  refreshClock();
  setTimeout(tick, 60000 - Date.now() % 60000);
}
tick();
document.addEventListener('visibilitychange', () => {
  if (document.hidden) stopTour();
  refreshClock();
});
function think(on: boolean) {
  get('b-think').setAttribute('aria-pressed', String(on));
  get('b-think').querySelector('span')!.textContent = on ? '模拟完成' : '模拟思考';
  get('cancel').hidden = !on;
  send.hidden = on;
}
function setSkin(enabled: boolean) {
  if (!enabled && touring) {
    stopTour();
    refreshClock();
  }
  think(false);
  get('native').setAttribute('aria-pressed', String(!enabled));
  get('fair').setAttribute('aria-pressed', String(enabled));
  get('scenes').inert = !enabled;
  document.querySelector<HTMLElement>('footer')!.inert = !enabled;
  // Crossfade the local comparison without delaying real host teardown.
  const apply = () => { ctl.syncConfig({ enabled }); };
  if (document.startViewTransition && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    document.startViewTransition(apply);
  } else apply();
}
get('native').onclick = () => setSkin(false);
get('fair').onclick = () => setSkin(true);
get('b-theme').onclick = () => {
  const html = document.documentElement;
  html.dataset.theme = html.dataset.theme === 'dark' ? 'light' : 'dark';
};
get('b-warm').onclick = () => {
  warmBg = !warmBg;
  get('b-warm').setAttribute('aria-pressed', String(warmBg));
  ctl.syncConfig({ lightWarmBackground: warmBg });
};
get('b-fw').onclick = () => ctl.launchFirework();
get('b-think').onclick = () => {
  const starting = get('cancel').hidden;
  think(starting);
  if (!starting) setContext(Math.min(100, get('s-ctx').valueAsNumber + 15));
};
get('cancel').onclick = () => think(false);
function setContext(pct: number, compressed = false) {
  get('s-ctx').value = String(pct);
  get('v-ctx').value = pct + '%';
  get('mock-level').textContent = pct + '%';
  get('mock-dial').style.setProperty('--progress', pct + '%');
  ctl.setDemoContext(pct, compressed);
}
get('s-ctx').oninput = () => setContext(get('s-ctx').valueAsNumber);
get('b-compact').onclick = () => setContext(Math.min(20, Math.floor(get('s-ctx').valueAsNumber / 2)), true);
get('b-high').onclick = () => setContext(92);
send.onclick = () => {
  editor.textContent = '';
  editor.dispatchEvent(new Event('input',{bubbles:true}));
};
editor.onkeydown = e => {
  if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && !send.hidden) {
    e.preventDefault();
    send.click();
  }
};
