import { z } from 'zod';

const date = z.iso.date();
const time = z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/);
const id = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
const url = z.url({ protocol: /^https$/ });
const status = z.enum(['confirmed', 'provisional', 'changed', 'cancelled']);
const year = z.string().regex(/^20\d{2}\/\d{2}$/);
const base = {
  id, schoolId: id, schoolYear: year, targetGrade: z.number().int().min(5).max(13),
  startDate: date, endDate: date.nullable(), status, sourceUrl: url, lastVerifiedAt: date,
  notes: z.string().nullable(),
};
const period = z.object({
  startDate: date, endDate: date.nullable(), startTime: time.nullable(), endTime: time.nullable(),
}).superRefine((item, ctx) => {
  if ((item.endDate && item.endDate < item.startDate) ||
      (item.endTime && (!item.startTime || ((!item.endDate || item.endDate === item.startDate) && item.endTime <= item.startTime)))) {
    ctx.addIssue({ code: 'custom', message: 'Invalid date or time interval' });
  }
});
export const schemas = {
  schools: z.array(z.strictObject({
    id, name: z.string().min(1), type: z.enum(['gym', 'igs', 'other']), classification: z.string(), alsoIgs: z.boolean().default(false),
    ownership: z.enum(['public', 'private']), operation: z.enum(['open', 'planned']),
    address: z.string().nullable(), website: url.nullable(), sourceUrl: url, eventSource: url,
    lastVerifiedAt: date, eventSourceStatus: z.enum(['checked', 'unavailable']), eventCheckedAt: date, notes: z.string().nullable(),
    enrollmentUrl: url, enrollmentInstructions: z.string(),
  })).min(1),
  events: z.array(z.strictObject({
    ...base, eventType: z.enum(['info', 'open-day', 'taster']), title: z.string().min(1),
    startTime: time.nullable(), endTime: time.nullable(), timezone: z.literal('Europe/Berlin'),
    location: z.string().nullable(), registrationRequired: z.boolean().nullable(),
    registrationUrl: url.nullable(), registrationDeadline: date.nullable(),
    revision: z.number().int().nonnegative(),
  })),
  enrollments: z.array(z.strictObject({
    ...base, hours: z.array(period), instructions: z.string(),
  })),
  sources: z.array(z.strictObject({
    id, label: z.string(), url, selector: z.string(), linkedPdf: z.boolean(),
  })).min(1),
  updates: z.array(z.strictObject({ date, text: z.string().min(1) })),
  settings: z.strictObject({
    schoolYear: year, targetGrade: z.number().int().min(5).max(13), municipalEvents: url,
    municipalEnrollment: url, directory: url, lastVerifiedAt: date,
    legal: z.strictObject({
      operator: z.string().trim().min(1).nullable(), address: z.string().trim().min(1).nullable(),
      email: z.email().nullable(), imprintExtra: z.string().trim().min(1).nullable(),
      privacyText: z.string().trim().min(1).nullable(), approved: z.boolean(),
    }),
  }),
};

export function validateData(raw) {
  const data = {
    schools: schemas.schools.parse(raw.schools),
    events: schemas.events.parse(raw.events),
    enrollments: schemas.enrollments.parse(raw.enrollments),
    sources: schemas.sources.parse(raw.sources),
    settings: schemas.settings.parse(raw.settings),
    updates: schemas.updates.parse(raw.updates),
  };
  for (const [label, rows] of Object.entries(data).filter(([label]) => label !== 'settings' && label !== 'updates')) {
    if (new Set(rows.map(row => row.id)).size !== rows.length) throw new Error('Duplicate ID in ' + label);
  }
  const schoolIds = new Set(data.schools.map(row => row.id));
  const sourceUrls = new Set(data.sources.map(row => row.url));
  for (const school of data.schools) {
    if (!sourceUrls.has(school.eventSource)) throw new Error(`Missing monitored source for ${school.id}`);
  }
  for (const item of [...data.events, ...data.enrollments]) {
    const startYear = Number(item.schoolYear.slice(0, 4));
    if ('startTime' in item && item.id === 'alle-termine') throw new Error('Reserved aggregate calendar ID');
    if (!schoolIds.has(item.schoolId) || Number(item.schoolYear.slice(-2)) !== (startYear + 1) % 100) {
      throw new Error(`Invalid school or school year for ${item.id}`);
    }
    const lastDate = item.endDate ?? item.startDate;
    if (item.startDate < `${startYear - 1}-08-01` || lastDate > `${startYear}-09-30`) {
      throw new Error(`Date outside admissions season for ${item.id}`);
    }
    if (item.startDate.slice(0, 4) === String(startYear - 1) && item.status !== 'cancelled') {
      // Previous-calendar-year events require explicit evidence of the intended intake.
      if (!item.notes || !item.notes.includes(item.schoolYear)) throw new Error(`Add intake evidence for ${item.id}`);
    }
    period.parse({ ...item, startTime: item.startTime ?? null, endTime: item.endTime ?? null });
    for (const slot of item.hours ?? []) {
      if (slot.startDate < item.startDate || (slot.endDate ?? slot.startDate) > lastDate) throw new Error(`Hours outside enrollment period for ${item.id}`);
    }
    if (item.registrationDeadline && item.registrationDeadline > item.startDate) throw new Error(`Registration deadline after event for ${item.id}`);
    if (item.registrationRequired === false && item.registrationUrl) throw new Error(`Unexpected registration URL for ${item.id}`);
    if (item.status === 'changed' && 'revision' in item && item.revision === 0) throw new Error(`Changed event needs a revision for ${item.id}`);
  }
  const { legal } = data.settings;
  if (legal.approved && (!legal.operator || !legal.address || !legal.email || !legal.privacyText)) {
    throw new Error('Complete the operator and privacy information before approving publication');
  }
  return data;
}
