import type { schedule } from './calculation';

export const exportNames = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha', 'sunrise', 'sehri', 'iftar'] as const;
export type ExportName = typeof exportNames[number];
type CalendarOptions = {
  days: { day: string; times: ReturnType<typeof schedule> }[];
  names: readonly ExportName[];
  title: string;
  labels: Record<ExportName, string>;
  description: string;
  place: string;
  alarmMinutes: number | null;
  now: Date;
};

function escapeText(value: string) {
  return value.replace(/\\/g, '\\\\').replace(/\r\n|\r|\n/g, '\\n').replace(/[,;]/g, '\\$&');
}

// RFC 5545 limits a line to 75 octets, and a Bangla letter takes three.
function foldLine(line: string) {
  const encoder = new TextEncoder();
  let folded = '';
  let length = 0;
  for (const character of line) {
    const size = encoder.encode(character).length;
    if (length + size > 75) {
      folded += '\r\n ';
      length = 1;
    }
    folded += character;
    length += size;
  }
  return folded;
}

function utcTime(instant: number) {
  return new Date(instant).toISOString().slice(0, 19).replace(/[-:]/g, '') + 'Z';
}

export function calendarFile({ days, names, title, labels, description, place, alarmMinutes, now }: CalendarOptions) {
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Prayer Companion//Prayer times//EN', 'CALSCALE:GREGORIAN', 'X-WR-CALNAME:' + escapeText(title)];
  for (const { day, times } of days) {
    for (const name of names) {
      lines.push(
        'BEGIN:VEVENT',
        // The same day, prayer and place keep one ID, so a newer export can replace an older one.
        `UID:${day}-${name}-${place}@prayer-times-bd`,
        'DTSTAMP:' + utcTime(+now),
        'DTSTART:' + utcTime(times[name]),
        'SUMMARY:' + escapeText(labels[name]),
        'DESCRIPTION:' + escapeText(description),
        'TRANSP:TRANSPARENT',
      );
      if (alarmMinutes !== null) {
        lines.push('BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + escapeText(labels[name]),
          'TRIGGER:' + (alarmMinutes ? '-' : '') + `PT${alarmMinutes}M`, 'END:VALARM');
      }
      lines.push('END:VEVENT');
    }
  }
  lines.push('END:VCALENDAR');
  return lines.map(foldLine).join('\r\n') + '\r\n';
}
