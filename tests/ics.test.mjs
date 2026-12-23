import assert from 'node:assert/strict';
import test from 'node:test';
import { clockTime, defaults, hijriMonth, localDay, schedule } from '../src/calculation.ts';
import { calendarFile, exportNames } from '../src/ics.ts';

const dhaka = { latitude: 23.71, longitude: 90.41 };
const settings = { ...defaults, fajr: 2, maghrib: -1, iftar: 3 };
const days = hijriMonth('2025-03-14', settings.hijri).days.map(day => ({ day, times: schedule(day, dhaka, settings) }));
const labels = { fajr: 'ফজর', sunrise: 'সূর্যোদয়', dhuhr: 'যোহর', asr: 'আসর', maghrib: 'মাগরিব', isha: 'এশা', sehri: 'সেহরি শেষ', iftar: 'ইফতার' };
const options = {
  days, names: exportNames, title: 'নামাজের সময় · রমজান', labels, place: '1', alarmMinutes: null,
  description: 'ঢাকা; হিসাব করা সময়, মসজিদের সঙ্গে মিলিয়ে নিন \\ '.repeat(4) + '\nশেষ', now: new Date('2025-03-01T01:02:03.456Z'),
};
const unfold = file => file.replaceAll('\r\n ', '');
const values = (file, name) => unfold(file).split('\r\n').filter(line => line.startsWith(name + ':')).map(line => line.slice(name.length + 1));

test('calendar events carry the exact displayed times as UTC instants', () => {
  const starts = values(calendarFile(options), 'DTSTART');
  assert.equal(starts.length, days.length * exportNames.length);
  const instants = starts.map(value => Date.parse(value.replace(/(\d{4})(\d\d)(\d\d)T(\d\d)(\d\d)(\d\d)Z/, '$1-$2-$3T$4:$5:$6Z')));
  days.forEach(({ day, times }, row) => exportNames.forEach((name, column) => {
    const instant = instants[row * exportNames.length + column];
    assert.equal(instant, times[name]);
    assert.equal(clockTime(instant), clockTime(times[name]));
    assert.equal(localDay(new Date(instant)), day);
  }));
  const [fajr] = values(calendarFile({ ...options, days: [{ day: '2025-03-02', times: schedule('2025-03-02', dhaka, defaults) }] }), 'DTSTART');
  assert.equal(fajr, '20250301T230400Z');
});

test('calendar lines use CRLF, fold by octets and escape text', () => {
  const file = calendarFile({ ...options, alarmMinutes: 10 });
  assert.ok(file.endsWith('END:VCALENDAR\r\n'));
  assert.doesNotMatch(file.replaceAll('\r\n', ''), /[\r\n]/);
  assert.ok(file.split('\r\n').every(line => Buffer.byteLength(line) <= 75));
  assert.ok(file.split('\r\n').some(line => Buffer.byteLength(line) > 72));
  assert.doesNotMatch(file, /\ufffd/);
  assert.match(values(file, 'DESCRIPTION')[0], /^ঢাকা\\; হিসাব করা সময়\\, .* \\\\ .*\\nশেষ$/);
});

test('event IDs are unique and stay the same when settings change', () => {
  const ids = values(calendarFile(options), 'UID');
  assert.equal(new Set(ids).size, ids.length);
  const changed = days.map(({ day }) => ({ day, times: schedule(day, dhaka, defaults) }));
  assert.deepEqual(values(calendarFile({ ...options, days: changed, now: new Date() }), 'UID'), ids);
  assert.ok(values(calendarFile(options), 'DTSTAMP').every(stamp => stamp === '20250301T010203Z'));
});

test('only selected prayers are exported and alarms are optional', () => {
  const file = calendarFile({ ...options, names: ['fajr', 'isha'] });
  assert.deepEqual([...new Set(values(file, 'SUMMARY'))], ['ফজর', 'এশা']);
  assert.doesNotMatch(file, /VALARM/);
  assert.deepEqual(new Set(values(calendarFile({ ...options, alarmMinutes: 10 }), 'TRIGGER')), new Set(['-PT10M']));
  assert.deepEqual(new Set(values(calendarFile({ ...options, alarmMinutes: 0 }), 'TRIGGER')), new Set(['PT0M']));
});
