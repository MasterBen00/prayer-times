import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import * as calculation from '../src/calculation.ts';

const { localDay, defaults, schedule, clockTime, nextMeal, hijriDate, hijriMonth, shiftDay } = calculation;
const dhaka = { latitude: 23.71, longitude: 90.41 };
const date = '2025-03-02';

test('Bangla timetables localize dates and allow either numeral system', () => {
  const prayer = schedule(date, dhaka, defaults).fajr;
  assert.equal(calculation.displayDigits(calculation.clockTime(prayer), true), '০৫:০৪');
  assert.equal(calculation.clockTime(prayer), '05:04');
  assert.match(calculation.fullDate(date, 'bn', false), /রবিবার.*2.*মার্চ.*2025/);
  assert.match(calculation.shortDate(date, 'bn', true), /২.*মার্চ/);
  const englishMonth = hijriMonth(date, -1);
  const banglaMonth = hijriMonth(date, -1, 'bn', true);
  assert.deepEqual(banglaMonth.days, englishMonth.days);
  assert.match(banglaMonth.title, /রমজান ১৪৪৬ হিজরি/);
});

test('a Bangladesh date rolls over at local midnight even in a different browser zone', () => {
  assert.equal(localDay(new Date('2025-03-01T18:59:59Z')), date);
  assert.equal(localDay(new Date('2025-02-28T18:00:00Z')), '2025-03-01');
});

test('a date skipped in the device zone still has its own Bangladesh prayer times', () => {
  const previousZone = process.env.TZ;
  try {
    process.env.TZ = 'Pacific/Apia';
    const prayers = schedule('2011-12-30', dhaka, defaults);
    assert.equal(localDay(new Date(prayers.fajr)), '2011-12-30');
  } finally {
    if (previousZone === undefined) delete process.env.TZ;
    else process.env.TZ = previousZone;
  }
});

test('Hanafi Asr is later, and separate fasting offsets use the adjusted prayer times', () => {
  const base = schedule(date, dhaka, defaults);
  const offsets = schedule(date, dhaka, {
    ...defaults, madhab: 'standard', fajr: 2, maghrib: -2, sehri: -5, iftar: 3,
  });
  assert.ok(base.asr > offsets.asr);
  assert.equal((offsets.sehri - base.fajr) / 60_000, -3);
  assert.equal((offsets.iftar - base.maghrib) / 60_000, 1);
  assert.equal(clockTime(base.fajr).length, 5);
});

test('countdowns roll each event separately through midnight', () => {
  const day = schedule(date, dhaka, defaults);
  const nextDay = schedule('2025-03-03', dhaka, defaults);
  const noon = new Date('2025-03-02T06:00:00Z');
  assert.equal(nextMeal('sehri', noon, day, nextDay), nextDay.sehri);
  assert.equal(nextMeal('iftar', noon, day, nextDay), day.iftar);
});

test('finds the upcoming salah on the timetable and excludes sunrise', () => {
  const prayers = schedule(date, dhaka, defaults);
  assert.equal(calculation.nextPrayerName(new Date(prayers.fajr - 1), prayers), 'fajr');
  assert.equal(calculation.nextPrayerName(new Date(prayers.fajr), prayers), 'dhuhr');
  assert.equal(calculation.nextPrayerName(new Date(prayers.sunrise + 1), prayers), 'dhuhr');
  assert.equal(calculation.nextPrayerName(new Date(prayers.maghrib), prayers), 'isha');
  assert.equal(calculation.nextPrayerName(new Date(prayers.isha), prayers), undefined);
});

test('calculated Hijri month begins at day 1 and a local adjustment shifts its Gregorian mapping', () => {
  const normal = hijriMonth('2025-03-14', 0);
  const adjusted = hijriMonth('2025-03-14', -1);
  assert.ok([29, 30].includes(normal.days.length));
  assert.equal(hijriDate(normal.days[0], 0).day, 1);
  assert.equal(adjusted.days[0], shiftDay(normal.days[0], 1));
});

test('bundled districts and defaults reproduce the documented timetable comparisons', () => {
  const districts = JSON.parse(readFileSync(new URL('../src/districts.json', import.meta.url), 'utf8'));
  assert.equal(new Set(districts.map(({ id }) => id)).size, 64);
  const samples = [
    ['Dhaka', '2025-03-02', ['05:01', '05:04', '18:02']],
    ['Rajshahi', '2025-03-02', ['05:09', '05:12', '18:09']],
    ['Dhaka', '2026-02-19', ['05:10', '05:13', '17:56']],
    ['Narayanganj', '2026-02-19', ['05:09', '05:12', '17:56']],
  ];
  for (const [name, day, expected] of samples) {
    const district = districts.find(district => district.name === name);
    assert.ok(district, name);
    const { sehri, fajr, iftar } = schedule(day, district, defaults);
    assert.deepEqual([sehri, fajr, iftar].map(clockTime), expected, `${name} ${day}`);
  }
});

test('countdown ticks land just after each wall-clock second', () => {
  for (const ms of [0, 1, 500, 979, 999]) {
    const at = Date.UTC(2025, 2, 2) + ms;
    const next = at + calculation.untilNextSecond(at);
    assert.ok(next % 1000 > 0 && next % 1000 < 100, String(ms));
    assert.ok(next - at > 0 && next - at <= 1020);
  }
});

test('default Hijri shift matches the Bangladesh first-of-Ramadan dates in the README spot checks', () => {
  assert.equal(defaults.hijri, -1);
  for (const day of ['2025-03-02', '2026-02-19']) {
    const label = hijriDate(day, defaults.hijri);
    assert.equal(label.day, 1);
    assert.match(label.month, /Ramadan/);
  }
});
