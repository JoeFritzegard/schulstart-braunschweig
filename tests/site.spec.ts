import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import events from '../src/data/events.json' with { type: 'json' };
import settings from '../src/data/settings.json' with { type: 'json' };
import schools from '../src/data/schools.json' with { type: 'json' };
import { berlinToday } from '../src/lib/calendar';

test('search, category, event filters, and shared URL', async ({ page }) => {
  await page.goto('./?typ=igs');
  await expect(page.getByRole('radio', { name: 'IGS', exact: true })).toBeChecked();
  const search = page.getByRole('searchbox', { name: 'Schule suchen' });
  await search.fill('franzsches');
  await expect(page.locator('#result-count')).toHaveText('1 Schule');
  await expect(page.getByRole('heading', { name: 'IGS Franzsches Feld' })).toBeVisible();
  await expect(page).toHaveURL(/typ=igs/);
  await expect(page).toHaveURL(/suche=franzsches/);
  await page.reload();
  await expect(search).toHaveValue('franzsches');
  await page.getByRole('checkbox', { name: 'Nur bestätigte Termine' }).check();
  await expect(page.locator('#result-count')).toHaveText('1 Schule');
  await page.getByRole('checkbox', { name: 'Termine ohne Voranmeldung' }).check();
  await expect(page.locator('#no-results')).toBeVisible();
  await page.getByRole('button', { name: 'Filter zurücksetzen' }).click();
  await expect(page.locator('#result-count')).toHaveText(schools.length + ' Schulen');
  await page.getByRole('radio', { name: 'Weitere Schulen' }).check();
  await expect(page.locator('tbody tr:visible')).toHaveCount(schools.filter(school => school.type === 'other').length);
  await expect(page.getByRole('heading', { name: 'CJD Oberschule Braunschweig' })).toBeVisible();
  await page.getByRole('button', { name: 'Filter zurücksetzen' }).click();
  await page.getByRole('checkbox', { name: 'Kommende Veranstaltungen' }).check();
  await expect(page.locator('tbody tr:visible')).toHaveCount(new Set(events.filter(event => event.startDate >= berlinToday()).map(event => event.schoolId)).size);
});

test('alphabetical and next-date sorting, and direct school links', async ({ page }) => {
  await page.goto('./');
  const visible = page.locator('tbody tr:visible');
  const names = await visible.evaluateAll(rows => rows.map(row => (row as HTMLElement).dataset.name!));
  expect(names).toEqual([...names].sort((a,b) => a.localeCompare(b, 'de')));
  await page.getByLabel('Sortieren nach').selectOption('termin');
  const expected = events.filter(event => event.startDate >= berlinToday()).sort((a,b) => a.startDate.localeCompare(b.startDate))[0];
  if (expected) await expect(visible.first()).toHaveAttribute('id', expected.schoolId);
  await page.locator('#igs-franzsches-feld').getByRole('link', { name: 'IGS Franzsches Feld' }).click();
  await expect(page).toHaveURL(/\/schulstart-braunschweig\/schulen\/igs-franzsches-feld\/$/);
  await expect(page.getByRole('heading', { name: 'IGS Franzsches Feld' })).toBeVisible();
  await expect(page.getByText('03.05.2027 – 05.05.2027', { exact: true })).toBeVisible();
});

test('calendar ordering, overlapping times, and valid ICS downloads', async ({ page, request }) => {
  await page.goto('./kalender/');
  const starts = await page.locator('[data-event]').evaluateAll(nodes => nodes.map(node => (node as HTMLElement).dataset.start!));
  expect(starts).toEqual([...starts].sort());
  if (berlinToday() <= '2027-04-24') {
    await expect(page.getByRole('heading', { name: 'April 2027' })).toBeVisible();
    await expect(page.getByText('Zeitliche Überschneidung mit ', { exact: false })).toHaveCount(2);
  }
  const download = page.getByRole('link', { name: 'Alle bestätigten Termine als ICS' });
  const upcoming = events.filter(event => ['confirmed', 'changed'].includes(event.status) && (event.endDate ?? event.startDate) >= berlinToday());
  const batch = await request.get((await download.getAttribute('href'))!);
  expect(batch.ok()).toBe(true);
  expect((await batch.text()).match(/BEGIN:VEVENT/g)?.length ?? 0).toBe(upcoming.length);
  const knownTime = await request.get('./2027-mk-info.ics');
  expect(await knownTime.text()).toContain('DTSTART:20270209T160000Z');
  const unknownTime = await request.get('./2027-kb-tuer.ics');
  const text = await unknownTime.text();
  expect(text).toContain('UID:2027-kb-tuer@schulstart-braunschweig');
  expect(text).toContain('DTSTART;VALUE=DATE:20270218');
  expect(text).not.toContain('DTEND:');
  expect(text).not.toContain('2026' + '0218');
});

test('native sharing, clipboard, and WhatsApp use the filtered URL', async ({ page }) => {
  await page.addInitScript(() => {
      Object.defineProperty(navigator, 'share', { configurable: true, value: (data: ShareData) => {
        document.documentElement.dataset.shared = data.url;
        return Promise.resolve();
      } });
      Object.defineProperty(navigator, 'clipboard', { configurable: true, value: {
        writeText: (url: string) => {
          document.documentElement.dataset.copied = url;
          return Promise.resolve();
        },
      } });
  });
  await page.goto('./');
  await page.getByRole('searchbox', { name: 'Schule suchen' }).fill('CJD');
  const group = page.locator('[data-share-group]');
  await group.getByRole('button', { name: 'Teilen', exact: true }).click();
  await expect(page.locator('html')).toHaveAttribute('data-shared', page.url());
  await group.getByRole('button', { name: 'Link kopieren' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-copied', page.url());
  await expect(group.getByRole('status')).toHaveText('Link kopiert.');
  const url = new URL((await group.getByRole('link', { name: 'WhatsApp' }).getAttribute('href'))!);
  expect(url.hostname).toBe('wa.me');
  expect(url.searchParams.get('text')).toContain(page.url());
});

test('responsive layout, keyboard access, and automated WCAG checks', async ({ page }) => {
  for (const target of ['./', './kalender/', './schulen/igs-wendenring/', './datenschutz/']) {
    await page.goto(target);
    expect(await page.locator('body').evaluate(body => body.scrollWidth)).toBeLessThanOrEqual(page.viewportSize()!.width);
    await page.keyboard.press('Tab');
    await expect(page.getByRole('link', { name: 'Zum Inhalt' })).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/#inhalt$/);
    const audit = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
    expect(audit.violations.map(rule => ({ id: rule.id, nodes: rule.nodes.map(node => node.target) })), target).toEqual([]);
  }
});

test('all built internal links resolve at the project base', async ({ page, request }) => {
  const queue = ['./'];
  const visited = new Set<string>();
  while (queue.length) {
    await page.goto(queue.shift()!);
    const route = new URL(page.url());
    visited.add(route.pathname);
    expect(route.pathname).toMatch(/^\/schulstart-braunschweig\//);
    const links = await page.locator('a[href], link[rel="icon"], link[rel="stylesheet"], script[src]').evaluateAll(elements =>
      [...new Set(elements.map(el => el.getAttribute('href') || el.getAttribute('src') || ''))]);
    for (const href of links) {
      const url = new URL(href, route);
      if (url.origin !== route.origin) continue;
      if (url.hash && url.pathname === route.pathname) {
        expect(await page.evaluate(id => Boolean(document.getElementById(id)), url.hash.slice(1))).toBe(true);
      }
      if (visited.has(url.pathname)) continue;
      if (url.pathname.endsWith('/')) queue.push(url.pathname);
      else {
        expect((await request.get(url.pathname)).ok(), url.pathname).toBe(true);
        visited.add(url.pathname);
      }
    }
    for (let index = queue.length - 1; index >= 0; index--) {
      if (visited.has(queue[index]) || queue.indexOf(queue[index]) !== index) queue.splice(index, 1);
    }
  }
  expect(visited.has('/schulstart-braunschweig/schulen/international-school/')).toBe(true);
  expect(settings.schoolYear).toMatch(/^20\d\d\/\d\d$/);
});

test('Realschule and Hauptschule filters support direct links and selection', async ({ page }) => {
  await page.goto('./?typ=real');
  await expect(page.getByRole('radio', { name: 'Realschulen', exact: true })).toBeChecked();
  const realCount = schools.filter(school => school.type === 'real').length;
  await expect(page.locator('#result-count')).toHaveText(realCount + ' Schulen');
  await expect(page.getByRole('heading', { name: 'Realschule LebenLernen Braunschweig' })).toBeVisible();

  await page.getByRole('radio', { name: 'Hauptschulen', exact: true }).check();
  await expect(page).toHaveURL(/typ=haupt/);
  const hauptCount = schools.filter(school => school.type === 'haupt').length;
  await expect(page.locator('#result-count')).toHaveText(hauptCount + ' Schulen');
  await expect(page.getByRole('heading', { name: 'Grund- und Hauptschule Rüningen' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Realschule LebenLernen Braunschweig' })).toBeHidden();
});
