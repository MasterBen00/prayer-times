import { CalculationMethod, Coordinates, Madhab, PrayerTimes, Qibla } from 'adhan';

export const zone = 'Asia/Dhaka';
export const prayerNames = ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha'] as const;
export const methods = { karachi: 'University of Islamic Sciences, Karachi', mwl: 'Muslim World League', egyptian: 'Egyptian General Authority of Survey' };
export type Method = keyof typeof methods;
export type Point = { latitude: number; longitude: number };
export type Meal = 'sehri' | 'iftar';
export type Settings = {
  method: Method;
  madhab: 'hanafi' | 'standard';
  fajr: number;
  maghrib: number;
  sehri: number;
  iftar: number;
  hijri: number;
};

export const defaults: Settings = { method: 'karachi', madhab: 'hanafi', fajr: 0, maghrib: 0, sehri: -3, iftar: 0, hijri: -1 };
const parameters = { karachi: CalculationMethod.Karachi, mwl: CalculationMethod.MuslimWorldLeague, egyptian: CalculationMethod.Egyptian };
const dayFormatter = new Intl.DateTimeFormat('en-CA', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit' });
const clockFormatter = new Intl.DateTimeFormat('en-GB', { timeZone: zone, hourCycle: 'h23', hour: '2-digit', minute: '2-digit' });
const hijriFormatter = new Intl.DateTimeFormat('en-GB-u-ca-islamic-civil', { timeZone: 'UTC', year: 'numeric', month: 'long', day: 'numeric' });
const fullDayFormatter = new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
const shortDayFormatter = new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', month: 'short', day: 'numeric' });

function utcDate(day: string) {
  return new Date(day + 'T12:00:00Z');
}

// Adhan takes the requested day from Date's local getters. Give it the civil
// fields directly, even if the device's time zone skipped that calendar day.
class CivilDate extends Date {
  override getFullYear() { return this.getUTCFullYear(); }
  override getMonth() { return this.getUTCMonth(); }
  override getDate() { return this.getUTCDate(); }
  override getHours() { return this.getUTCHours(); }
  override getMinutes() { return this.getUTCMinutes(); }
  override getSeconds() { return this.getUTCSeconds(); }
}

export function localDay(now: Date) {
  const parts = Object.fromEntries(dayFormatter.formatToParts(now).map(({type, value}) => [type, value]));
  return [parts.year, parts.month, parts.day].join('-');
}

export function shiftDay(day: string, delta: number) {
  const date = utcDate(day);
  date.setUTCDate(date.getUTCDate() + delta);
  return date.toISOString().slice(0, 10);
}

export function weekday(day: string) { return utcDate(day).getUTCDay(); }
export function fullDate(day: string) { return fullDayFormatter.format(utcDate(day)); }
export function shortDate(day: string) { return shortDayFormatter.format(utcDate(day)); }
export function clockTime(instant: number) { return clockFormatter.format(instant); }
export function bearing(point: Point) { return Qibla(new Coordinates(point.latitude, point.longitude)); }

export function schedule(day: string, point: Point, settings: Settings) {
  const dateForAdhan = new CivilDate(day + 'T12:00:00Z');
  const calculation = parameters[settings.method]();
  calculation.madhab = settings.madhab === 'hanafi' ? Madhab.Hanafi : Madhab.Shafi;
  calculation.adjustments.fajr = settings.fajr;
  calculation.adjustments.maghrib = settings.maghrib;
  const times = new PrayerTimes(new Coordinates(point.latitude, point.longitude), dateForAdhan, calculation);
  return {
    fajr: +times.fajr, sunrise: +times.sunrise, dhuhr: +times.dhuhr,
    asr: +times.asr, maghrib: +times.maghrib, isha: +times.isha,
    sehri: +times.fajr + settings.sehri * 60_000,
    iftar: +times.maghrib + settings.iftar * 60_000,
  };
}

export function nextMeal(event: Meal, now: Date, today: ReturnType<typeof schedule>, tomorrow: ReturnType<typeof schedule>) {
  return +now < today[event] ? today[event] : tomorrow[event];
}

export function countdown(instant: number, now: Date) {
  const seconds = Math.max(0, Math.ceil((instant - +now) / 1000));
  return [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60]
    .map(value => String(value).padStart(2, '0')).join(':');
}

// Delay until just after the next wall-clock second, so a countdown tick never
// lands on the wrong side of a second boundary and skips or repeats a value.
export function untilNextSecond(now: number) {
  return 1000 - (now % 1000) + 20;
}

export function hijriDate(day: string, adjustment: number) {
  const parts = Object.fromEntries(hijriFormatter.formatToParts(utcDate(shiftDay(day, adjustment)))
    .map(({type, value}) => [type, value]));
  return { day: Number(parts.day), month: parts.month, year: parts.year };
}

export function hijriMonth(day: string, adjustment: number) {
  const current = hijriDate(day, adjustment);
  const first = shiftDay(day, 1 - current.day);
  const days: string[] = [];
  for (let offset = 0; offset < 31; offset++) {
    const candidate = shiftDay(first, offset);
    if (hijriDate(candidate, adjustment).month !== current.month) break;
    days.push(candidate);
  }
  return { title: current.month + ' ' + current.year + ' AH', days };
}
