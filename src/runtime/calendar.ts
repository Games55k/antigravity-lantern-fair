import { WEATHER, member, type Config, type Scene, type Weather } from '../shared/config.ts';
// Seasons and watches keep local civil time. Festival events and the
// existing Spring Festival countdown share the same Beijing day.
const DAY_MS = 86400000;
const DINGWEI = Date.UTC(2027, 1, 6) / DAY_MS;
const beijingDay = (ms: number) => Math.floor((ms + 8 * 3600000) / DAY_MS);
const TABLETS = [
  '子夜留灯',
  '丑时更深',
  '寅时将晓',
  '卯时初市',
  '辰时朝食',
  '巳时花市',
  '午时正阳',
  '未时茶香',
  '申时斜照',
  '酉时掌灯',
  '戌时夜市',
  '亥时归家',
];
const VERSES = {
  spring: [
    '春夜留灯',
    '花影更深',
    '春山欲晓',
    '桃花初市',
    '春笋朝食',
    '花开满街',
    '春日融融',
    '花间煮茶',
    '燕过小桥',
    '花下掌灯',
    '桃花灯市',
    '踏春归家',
  ],
  summer: [
    '荷塘留灯',
    '柳岸流萤',
    '荷风将晓',
    '荷露初市',
    '柳下朝食',
    '新荷上市',
    '瓜甜日长',
    '柳荫凉茶',
    '摇扇纳凉',
    '荷塘掌灯',
    '夏夜流萤',
    '提灯听蝉',
  ],
  autumn: [
    '秋夜留灯',
    '桂影更深',
    '秋山将晓',
    '金叶初市',
    '栗香朝食',
    '金桂满街',
    '秋高气爽',
    '桂花入茶',
    '秋阳照桥',
    '金风掌灯',
    '桂香满街',
    '月下归家',
  ],
  winter: [
    '寒夜留灯',
    '炉火未眠',
    '寒梅将晓',
    '寒梅初市',
    '热笼朝食',
    '炉边暖手',
    '冬日暖阳',
    '围炉煮茶',
    '梅影斜阳',
    '暖炉掌灯',
    '冬夜听雪',
    '踏雪归家',
  ],
};
const FESTIVAL_SIGNS = { lantern: '上元灯会', dragon: '端午安康', stars: '七夕鹊桥', moon: '中秋月圆' };
export type Festival = keyof typeof FESTIVAL_SIGNS | '';
type Conditions = { scene: Scene; weather: Weather; fliesEnabled: boolean; festival: Festival };
export type Light = ReturnType<typeof marketLight>;
export type Sky = Conditions & Light & {
  auto: boolean;
  effects: boolean;
  quiet: boolean;
  keep: number;
};

function festivalOn(day: number): Festival {
  // Some host ICU versions place the first lunar month one day late.
  // Anchor its fifteenth day to the same New Year as the gate plaque.
  if (Math.abs(day - DINGWEI) < 30) return day === DINGWEI + 14 ? 'lantern' : '';
  try {
    // Read the calendar once per civil day. A leap month is not a second festival.
    const lunar = new Intl.DateTimeFormat('en-u-ca-chinese', {
      month: 'numeric',
      day: 'numeric',
      timeZone: 'UTC',
    });
    if (lunar.resolvedOptions().calendar !== 'chinese') return '';
    const parts = lunar.formatToParts(day * DAY_MS);
    const key = ['month', 'day'].map((id) => parts.find((p) => p.type === id)?.value).join('/');
    const calendar: Record<string, Festival> = {
      '1/15': 'lantern',
      '5/5': 'dragon',
      '7/7': 'stars',
      '8/15': 'moon',
    };
    return calendar[key] || '';
  } catch {
    return '';
  }
}

function weatherFor(
  scene: Scene,
  watch: number,
  day: number,
  setting: Config['marketWeather']
): Weather {
  if (scene === 'classic') return 'clear';
  if (member(WEATHER, setting)) return setting;
  // A repeatable local forecast. Reopening a conversation in the same
  // watch never rolls the weather again. Keep the two signature nights.
  const roll = (((day * 37 + watch * 23) % 100) + 100) % 100;
  if (scene === 'winter') return watch === 10 || roll < 54 ? 'snow' : 'clear';
  if (scene === 'spring' && watch === 3) return 'rain';
  if ((scene === 'autumn' || scene === 'spring') && watch >= 2 && watch <= 4 && roll < 68)
    return 'mist';
  if (watch === 10 && scene !== 'spring') return 'clear';
  if (scene === 'summer') return watch >= 6 && watch <= 8 && roll < 35 ? 'rain' : 'clear';
  return roll < (scene === 'spring' ? 32 : 13) ? 'rain' : 'clear';
}

function watchTitle(sky: Conditions, watch: number) {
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
const unit = (x: number) => Math.max(0, Math.min(1, x));
const smooth = (t: number) => t * t * (3 - 2 * t);
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
// Both rows kindle from left to right at sunset. Keep the red paper
// and a warm wick visible throughout the day and after midnight.
function lanternLight(sky: { lamps: number; dusk: number }, position: number) {
  const wave = smooth(unit((sky.lamps - 0.25 - position * 0.48) / 0.27));
  return mix(sky.lamps, 0.25 + 0.75 * wave, sky.dusk);
}
function marketLight(hour: number, sky: Conditions) {
  const rise = (a: number, b: number, t = hour) => smooth(unit((t - a) / (b - a)));
  const between = (a: number, b: number, c: number, d: number, t?: number) =>
    rise(a, b, t) - rise(c, d, t);
  // Lengthen summer daylight and bring winter dusk forward. The actual
  // watch, hours of quiet feedback and shoppers' errands stay on civil time.
  const shift =
    { classic: 0, spring: 0.12, summer: 0.58, autumn: -0.22, winter: -0.68 }[sky.scene] || 0;
  const solar = hour + shift * Math.sin((hour * Math.PI) / 12);
  const night = 1 - between(4.65, 6, 18, 19.8, solar);
  const late = 1 - between(4.4, 6, 21.1, 23);
  const sun = unit((solar - 5.5) / 13.25);
  const rain = Number(sky.weather === 'rain'),
    snow = Number(sky.weather === 'snow');
  const mist = Number(sky.weather === 'mist');
  const cloud = 0.48 * rain + 0.26 * snow + 0.62 * mist;
  const steam = { classic: 1, spring: 1.05, summer: 0.77, autumn: 1.18, winter: 1.84 }[sky.scene] || 1;
  const stars = sky.scene === 'summer' || sky.festival === 'stars' ? 1 : between(0.1, 1.8, 2.6, 4.75);
  return {
    night,
    late,
    rain,
    snow,
    mist,
    cloud,
    flies: sky.fliesEnabled ? night * (1 - 0.48 * late) : 0,
    stars: stars * (1 - cloud),
    firstLight: between(2.7, 4.85, 5, 6.25, solar),
    dawn: between(4.5, 5.8, 6.2, 11.5, solar),
    dusk: between(12.5, 18.15, 18.5, 20.2, solar),
    sunX: 0.119 + sun * 0.084,
    sunY: 0.72 - 0.44 * Math.sin(sun * Math.PI),
    lamps: 1 - (0.75 - cloud * 0.29) * between(5, 6.75, 17.15, 18.85, solar) - 0.09 * late,
    crowd: 0.27 + 0.55 * between(5.25, 8, 21, 22.95) + 0.18 * between(17, 19, 21, 22.25),
    tempo: (1 - 0.38 * late) * (sky.scene === 'winter' ? 0.92 : 1) + 0.045 * rain,
    steam: Math.min(1.82, steam * (0.84 + 0.41 * between(5, 5.8, 8, 10))),
  };
}

export {
  DAY_MS,
  DINGWEI,
  beijingDay,
  FESTIVAL_SIGNS,
  festivalOn,
  weatherFor,
  watchTitle,
  unit,
  smooth,
  mix,
  lanternLight,
  marketLight,
};
