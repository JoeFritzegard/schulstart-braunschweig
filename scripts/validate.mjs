import { readFile } from 'node:fs/promises';
import { validateData } from '../src/lib/schema.mjs';

const names = ['schools', 'events', 'enrollments', 'sources', 'settings', 'updates'];
const raw = Object.fromEntries(await Promise.all(names.map(async name => [
  name, JSON.parse(await readFile(new URL(`../src/data/${name}.json`, import.meta.url), 'utf8')),
])));
const data = validateData(raw);
if (process.argv.includes('--release') && !data.settings.legal.approved) {
  throw new Error('Public deployment requires approved operator and privacy information.');
}
console.log(`${data.schools.length} schools, ${data.events.length} events, ${data.enrollments.length} enrollment periods validated.`);
