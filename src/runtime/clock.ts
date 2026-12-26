import { paintHorizon } from './horizon.ts';
import { smooth, mix, DAY_MS, beijingDay, festivalOn, weatherFor, marketLight, type Sky, type Light, type Festival } from './calendar.ts';
import { SEASONS, WATCHES, member, type Config } from '../shared/config.ts';

function createMarketClock(
  stage: HTMLElement, frieze: HTMLElement, horizon: HTMLCanvasElement,
  motion: MediaQueryList, initial: Config,
) {
  let minute = -1, selected: Config['marketHour'] | undefined, elapsed = 1, waiting = false;
  let calendarDay: number | undefined, festival: Festival = '';
  let from: Light, target: Light;
  // Consumers keep this object for the life of a mounted scene.
  let sky: Sky;
  function paint() {
    sky.keep = sky.late * (waiting ? 1 : .4);
    const { late, night, dusk, dawn, lamps } = sky;
    const daylight = 1 - night;
    const amber = dusk + dawn * .6;
    const tint = (brightness: number, saturation: number, shift: number) =>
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
  function advance(dt: number) {
    if (elapsed >= 1) return;
    elapsed = motion.matches ? 1 : Math.min(1, elapsed + dt / .95);
    const p = smooth(elapsed);
    for (const key in target) {
      const field = key as keyof Light;
      sky[field] = mix(from[field], target[field], p);
    }
    paint();
  }
  function update({ marketHour: setting, marketScene, marketWeather, seasonEffects }: Config) {
    const now = new Date();
    const month = now.getMonth();
    const day = Date.UTC(now.getFullYear(), month, now.getDate()) / DAY_MS;
    const bjDay = beijingDay(now.getTime());
    if (bjDay !== calendarDay) {
      festival = festivalOn(bjDay);
      calendarDay = bjDay;
    }
    const auto = marketScene !== 'classic' && !member(SEASONS, marketScene);
    const scene = auto ? SEASONS[Math.floor(((month + 10) % 12) / 3)] : marketScene;
    const local = now.getHours() * 60 + now.getMinutes();
    const manual = member(WATCHES, setting) ? WATCHES.indexOf(setting) : -1;
    const index = manual < 0 ? Math.floor((local + 60) / 120) % 12 : manual;
    const nextMinute = manual < 0 ? local : manual * 120;
    const weather = weatherFor(scene, index, day, marketWeather);
    const effects = seasonEffects !== false && scene !== 'classic';
    const holiday = auto ? festival : '';
    const changeScene = !sky || sky.scene !== scene || sky.auto !== auto || sky.weather !== weather ||
      sky.effects !== effects || sky.festival !== holiday;
    const changed = changeScene || nextMinute !== minute || selected !== setting;
    if (changeScene || nextMinute !== minute) {
      const animate = minute >= 0 && (changeScene || selected !== setting) && !motion.matches;
      minute = nextMinute;
      const quiet = minute >= 22 * 60 || minute < 5 * 60;
      const conditions = {
        scene, weather, festival: holiday, auto, effects, quiet,
        fliesEnabled: effects && scene === 'summer' && weather !== 'rain' && weather !== 'snow',
      };
      if (!quiet) waiting = false;
      target = marketLight(minute / 60, conditions);
      if (!sky) sky = { ...conditions, ...target, keep: 0 };
      else Object.assign(sky, conditions);
      if (changeScene) {
        stage.dataset.scene = frieze.dataset.scene = scene;
        stage.dataset.weather = weather;
        stage.dataset.festival = holiday;
      }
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
  function leaveLamp(on: boolean) {
    if (on === waiting) return false;
    waiting = on;
    sky.keep = sky.late * (on ? 1 : .4);
    return true;
  }
  function resize(w: number, h: number) {
    horizon.width = Math.max(1, Math.round(w * 2));
    horizon.height = Math.max(1, Math.round(h * 2));
    paintHorizon(horizon, sky);
  }
  update(initial);
  return { get sky() { return sky; }, update, advance, leaveLamp, resize };
}

export { createMarketClock };
