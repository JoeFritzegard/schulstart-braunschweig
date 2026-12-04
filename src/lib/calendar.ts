import type { SchoolEvent } from './data';

export const berlinToday = (now = new Date()) =>
  new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Berlin' }).format(now);

export const confirmed = (event: SchoolEvent) => ['confirmed', 'changed'].includes(event.status);
export const upcoming = (event: SchoolEvent, today = berlinToday()) =>
  event.status !== 'cancelled' && (event.endDate ?? event.startDate) >= today;
export const byDate = (left: SchoolEvent, right: SchoolEvent) =>
  eventKey(left).localeCompare(eventKey(right)) || left.id.localeCompare(right.id);
export const eventKey = (event: SchoolEvent) => event.startDate + 'T' + (event.startTime ?? '99:99');

export const germanDate = (value: string, options: Intl.DateTimeFormatOptions = { dateStyle: 'medium' }) =>
  new Intl.DateTimeFormat('de-DE', { ...options, timeZone: 'UTC' }).format(new Date(value + 'T12:00:00Z'));

export const dateRange = (start: string, end: string | null) =>
  end && end !== start ? germanDate(start) + ' – ' + germanDate(end) : germanDate(start);

export const statusLabel = {
  confirmed: 'Termin bestätigt', provisional: 'Vorläufig angekündigt', changed: 'Termin geändert', cancelled: 'Abgesagt',
} as const;

export function overlaps(events: SchoolEvent[]) {
  const result = new Map<string, Set<string>>();
  const timed = events.filter(event => event.startTime && event.endTime && event.status !== 'cancelled').sort(byDate);
  for (const [index, event] of timed.entries()) {
    const end = (event.endDate ?? event.startDate) + 'T' + event.endTime;
    for (const candidate of timed.slice(index + 1)) {
      if (eventKey(candidate) >= end) break;
      if (candidate.schoolId === event.schoolId) continue;
      for (const [first, second] of [[event, candidate], [candidate, event]]) {
        const ids = result.get(first.id) ?? new Set<string>();
        ids.add(second.schoolId);
        result.set(first.id, ids);
      }
    }
  }
  return result;
}

const escape = (text: string) => text.replace(/\\/g, '\\\\').replace(/\r?\n/g, '\\n').replace(/[,;]/g, '\\$&');
const digits = (part: string) => part.replace(/[-:]/g, '');
const nextDay = (date: string) => {
  const value = new Date(date + 'T00:00:00Z');
  value.setUTCDate(value.getUTCDate() + 1);
  return value.toISOString().slice(0, 10);
};

// Convert Berlin wall time to UTC so calendar apps need no external time zone rules.
function utcStamp(date: string, time: string) {
  const wall = Date.parse(date + 'T' + time + ':00Z');
  const zone = new Intl.DateTimeFormat('en', { timeZone: 'Europe/Berlin', timeZoneName: 'longOffset' });
  const offsetAt = (instant: number) => {
    const offset = zone.formatToParts(instant).find(part => part.type === 'timeZoneName')?.value ?? '';
    const [, sign, hours, minutes] = /GMT([+-])(\d\d):(\d\d)/.exec(offset) ?? [];
    return sign ? (Number(hours) * 60 + Number(minutes)) * (sign === '+' ? 1 : -1) * 60_000 : 0;
  };
  const possibilities = [wall - offsetAt(wall - 86_400_000), wall - offsetAt(wall + 86_400_000)];
  const actual = possibilities.sort((a, b) => a - b).find(instant => instant + offsetAt(instant) === wall);
  if (actual === undefined) throw new Error('Nonexistent Berlin wall time: ' + date + ' ' + time);
  return new Date(actual).toISOString().replace(/[-:]|\.000/g, '');
}

function fold(line: string) {
  const encoder = new TextEncoder();
  const segments = [];
  let segment = '';
  let size = 0;
  for (const char of line) {
    const bytes = encoder.encode(char).length;
    if (size + bytes > 75) {
      segments.push(segment);
      segment = ' ';
      size = 1;
    }
    segment += char;
    size += bytes;
  }
  return [...segments, segment].join('\r\n');
}

export function toIcs(events: SchoolEvent[], schoolNames: Map<string, string>) {
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Schulstart Braunschweig//Termine//DE', 'CALSCALE:GREGORIAN'];
  for (const event of events) {
    lines.push('BEGIN:VEVENT', `UID:${event.id}@schulstart-braunschweig`,
      `DTSTAMP:${digits(event.lastVerifiedAt)}T000000Z`, `SEQUENCE:${event.revision}`,
      `STATUS:${event.status === 'cancelled' ? 'CANCELLED' : event.status === 'provisional' ? 'TENTATIVE' : 'CONFIRMED'}`);
    if (event.startTime) {
      lines.push('DTSTART:' + utcStamp(event.startDate, event.startTime));
      if (event.endTime) lines.push('DTEND:' + utcStamp(event.endDate ?? event.startDate, event.endTime));
    } else {
      lines.push('DTSTART;VALUE=DATE:' + digits(event.startDate));
      if (event.endDate && event.endDate !== event.startDate) lines.push('DTEND;VALUE=DATE:' + digits(nextDay(event.endDate)));
    }
    lines.push('SUMMARY:' + escape(event.title + ' · ' + schoolNames.get(event.schoolId)),
      'DESCRIPTION:' + escape([statusLabel[event.status], !event.startTime && 'Uhrzeit noch nicht bekannt',
        event.notes, event.registrationUrl, event.sourceUrl].filter(Boolean).join('\n')),
      'URL:' + event.sourceUrl);
    if (event.location) lines.push('LOCATION:' + escape(event.location));
    lines.push('END:VEVENT');
  }
  return [...lines, 'END:VCALENDAR'].map(fold).join('\r\n') + '\r\n';
}
