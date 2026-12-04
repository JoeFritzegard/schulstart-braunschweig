import schools from '../data/schools.json';
import events from '../data/events.json';
import enrollments from '../data/enrollments.json';
import sources from '../data/sources.json';
import settings from '../data/settings.json';
import updates from '../data/updates.json';
import { validateData } from './schema.mjs';

const data = validateData({ schools, events, enrollments, sources, settings, updates });
export const { schools: schoolList, settings: siteSettings } = data;
export type School = (typeof schoolList)[number];
export type SchoolEvent = (typeof data.events)[number];
export const seasonEvents = data.events.filter(item =>
  item.schoolYear === settings.schoolYear && item.targetGrade === settings.targetGrade);
export const enrollmentPeriods = data.enrollments.filter(item =>
  item.schoolYear === settings.schoolYear && item.targetGrade === settings.targetGrade);
export const base = import.meta.env.BASE_URL.replace(/\/?$/, '/');
