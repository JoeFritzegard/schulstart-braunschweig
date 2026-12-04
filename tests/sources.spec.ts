import { expect, test } from '@playwright/test';
import { candidates, htmlContent } from '../scripts/source-text.mjs';
import { validateData } from '../src/lib/schema.mjs';
import schools from '../src/data/schools.json' with { type: 'json' };
import events from '../src/data/events.json' with { type: 'json' };
import enrollments from '../src/data/enrollments.json' with { type: 'json' };
import settings from '../src/data/settings.json' with { type: 'json' };
import sources from '../src/data/sources.json' with { type: 'json' };
import updates from '../src/data/updates.json' with { type: 'json' };

test('source extraction omits scripts and contact text, tracks changed times and selects local PDFs', () => {
  const source = `<main><script>throw new Error('untrusted')</script>
    <h2>Infoabend für Klasse 5</h2><p>18. Februar 2027<br>17:30 Uhr · Name einer Kontaktperson</p>
    <p>Anmeldung bis 16.02.2027.</p><a href="/brief.pdf#page=1">Anmeldung</a>
    <a href="https://random.example/test.pdf">Extern</a></main>`;
  const parse = (html: string) => htmlContent(html, 'main', new URL('https://school.example/'));
  const parsed = parse(source);
  const old = candidates(parsed.lines);
  const changed = candidates(parse(source.replace('17:30', '18:30')).lines);
  expect(parsed.pdfs.map(pdf => pdf.url)).toEqual(['https://school.example/brief.pdf']);
  expect(old.join(' ')).toContain('18. Februar 2027 · 17:30');
  expect(old.join(' ')).toContain('16.02.2027');
  expect(old.join(' ')).not.toContain('Kontaktperson');
  expect(changed.filter(item => !old.includes(item))).toEqual(['Informationsveranstaltung · 18. Februar 2027 · 18:30']);
});

test('rejects a previous season date and blocks release without legal approval', () => {
  const data = { schools, events, enrollments, settings, sources, updates };
  expect(() => validateData(data)).not.toThrow();
  expect(() => validateData({ ...data, events: [{ ...events[0], startDate: '2026-02-09' }] })).toThrow(/outside admissions season/);
  const legal = validateData(data).settings.legal;
  if (!legal.approved) {
    expect(() => validateData({ ...data, settings: { ...settings, legal: { ...legal, approved: true, operator: null } } }))
      .toThrow(/operator and privacy/);
  }
});
