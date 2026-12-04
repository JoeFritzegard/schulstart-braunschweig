import { expect, test } from '@playwright/test';
import { berlinToday, byDate, overlaps, toIcs } from '../src/lib/calendar';
import type { SchoolEvent } from '../src/lib/data';
import source from '../src/data/events.json' with { type: 'json' };

const seed = source[0] as SchoolEvent;
const event = (changes: Partial<SchoolEvent>): SchoolEvent => ({ ...seed, ...changes });

test('overlap excludes adjacent slots, same-school sessions and unknown end times', () => {
  const base = event({ id: 'one', startTime: '10:00', endTime: '12:00' });
  const simultaneous = event({ id: 'two', schoolId: 'other', startTime: '11:00', endTime: '13:00' });
  const adjacent = event({ id: 'three', schoolId: 'next', startTime: '13:00', endTime: '14:00' });
  const same = event({ id: 'four', startTime: '10:05', endTime: '10:45' });
  const unknown = event({ id: 'five', schoolId: 'unknown', startTime: '11:00', endTime: null });
  const items = [unknown, adjacent, simultaneous, same, base];
  expect(items.sort(byDate).map(item => item.id)).toEqual(['one', 'four', 'five', 'two', 'three']);
  expect([...overlaps(items)]).toEqual([['one', new Set(['other'])], ['two', new Set([base.schoolId])]]);
});

test('Berlin day boundary, ICS date ranges, revision, line folding and daylight saving', () => {
  expect(berlinToday(new Date('2027-04-24T22:30:00Z'))).toBe('2027-04-25');
  const range = event({ id: 'range', startDate: '2027-04-24', endDate: '2027-04-25',
    startTime: null, endTime: null, status: 'changed', revision: 3, notes: 'ä'.repeat(90) });
  const transition = event({ id: 'transition', startDate: '2027-03-28', startTime: '01:30', endTime: '03:30' });
  const ics = toIcs([range, transition], new Map([[seed.schoolId, 'Test']]));
  expect(ics).toContain('DTEND;VALUE=DATE:20270426');
  expect(ics).toContain('SEQUENCE:3');
  expect(ics).toContain('DTSTART:20270328T003000Z');
  expect(ics).toContain('DTEND:20270328T013000Z');
  expect(ics.split('\r\n').every(line => Buffer.byteLength(line) <= 75)).toBe(true);
  expect(toIcs([event({ endTime: null })], new Map())).not.toContain('DTEND');
});
