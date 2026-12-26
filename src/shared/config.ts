export const WATCHES = [
  'zi',
  'chou',
  'yin',
  'mao',
  'chen',
  'si',
  'wu',
  'wei',
  'shen',
  'you',
  'xu',
  'hai',
] as const;
export const SEASONS = ['spring', 'summer', 'autumn', 'winter'] as const;
export const WEATHER = ['clear', 'mist', 'rain', 'snow'] as const;
export const SCENES = ['auto', ...SEASONS, 'classic'] as const;
export const CONDITIONS = ['auto', ...WEATHER] as const;
export const HOURS = ['auto', ...WATCHES] as const;
export const SWITCHES = [
  'enabled',
  'seasonEffects',
  'lightWarmBackground',
  'sparksEnabled',
  'fireworksEnabled',
  'contextMeterEnabled',
  'cacheGlowEnabled',
] as const;
export type Season = (typeof SEASONS)[number];
export type Watch = (typeof WATCHES)[number];
export type Scene = Exclude<(typeof SCENES)[number], 'auto'>;
export type Weather = (typeof WEATHER)[number];
export type Config = Record<(typeof SWITCHES)[number], boolean> & {
  marketScene: (typeof SCENES)[number];
  marketWeather: (typeof CONDITIONS)[number];
  marketHour: (typeof HOURS)[number];
  targetFps: number;
  pollIntervalMs: number;
};
// Config files historically accept up to 120. The Canvas loop caps rendering at 60.
export const FPS = { min: 15, max: 120, renderMax: 60, default: 30 } as const;
export const DEFAULT_CONFIG: Readonly<Config> = Object.freeze({
  enabled: true,
  marketScene: 'auto',
  marketWeather: 'auto',
  seasonEffects: true,
  marketHour: 'auto',
  lightWarmBackground: true,
  sparksEnabled: true,
  fireworksEnabled: true,
  contextMeterEnabled: true,
  cacheGlowEnabled: true,
  targetFps: FPS.default,
  pollIntervalMs: 2000,
});

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
export function member<T extends string>(options: readonly T[], value: unknown): value is T {
  return typeof value === 'string' && options.some((item) => item === value);
}
export function normalizeConfig(raw: unknown = {}, base: Partial<Config> = DEFAULT_CONFIG): Config {
  const out: Config = { ...DEFAULT_CONFIG, ...base };
  if (isRecord(raw)) {
    for (const key of SWITCHES) {
      const value = raw[key];
      if (typeof value === 'boolean') out[key] = value;
    }
    if (member(SCENES, raw.marketScene)) out.marketScene = raw.marketScene;
    if (member(CONDITIONS, raw.marketWeather)) out.marketWeather = raw.marketWeather;
    if (member(HOURS, raw.marketHour)) out.marketHour = raw.marketHour;
    for (const key of ['targetFps', 'pollIntervalMs'] as const) {
      const value = raw[key];
      if (value !== undefined && Number.isFinite(Number(value))) out[key] = Math.round(Number(value));
    }
  }
  out.targetFps = Math.max(FPS.min, Math.min(FPS.max, Number(out.targetFps) || DEFAULT_CONFIG.targetFps));
  out.pollIntervalMs = Math.max(
    800,
    Math.min(15000, Number(out.pollIntervalMs) || DEFAULT_CONFIG.pollIntervalMs)
  );
  return out;
}
