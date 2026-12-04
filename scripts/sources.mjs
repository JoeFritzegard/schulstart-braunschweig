import { createHash } from 'node:crypto';
import { execFile } from 'node:child_process';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { promisify } from 'node:util';
import robotsParser from 'robots-parser';
import { candidates, htmlContent } from './source-text.mjs';
import { schemas } from '../src/lib/schema.mjs';

const run = promisify(execFile);
const readJson = async path => JSON.parse(await readFile(path, 'utf8'));
const sources = schemas.sources.parse(await readJson(new URL('../src/data/sources.json', import.meta.url)));
const selected = process.argv.slice(2);
if (selected.some(id => !sources.some(source => source.id === id))) throw new Error('Unknown source ID');
const location = process.env.SOURCE_CHECK_DIR || '.source-check';
await mkdir(location, { recursive: true });
const stateFile = join(location, 'state.json');
const previous = await readJson(stateFile).catch(error => {
  if (error.code === 'ENOENT') return {};
  throw error;
});
const next = { ...previous };
const userAgent = 'SchulstartBraunschweig';
const lastRequest = new Map();
const robotsCache = new Map();
const results = [];
const changes = [];

async function request(url, delay = 1100) {
  await sleep(Math.max(0, (lastRequest.get(url.host) ?? 0) + delay - Date.now()));
  lastRequest.set(url.host, Date.now());
  return fetch(url, {
    redirect: 'manual', signal: AbortSignal.timeout(12_000),
    headers: { 'User-Agent': userAgent + '/1.0', 'Accept-Language': 'de' },
  });
}

async function body(response, limit) {
  if (!response.body) return Buffer.alloc(0);
  const chunks = [];
  let size = 0;
  for await (const chunk of response.body) {
    size += chunk.length;
    if (size > limit) throw new Error('Response exceeds size limit');
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

async function rules(origin) {
  if (!robotsCache.has(origin)) robotsCache.set(origin, loadRules(origin));
  return robotsCache.get(origin);
}

async function loadRules(origin) {
  const original = new URL('/robots.txt', origin);
  let url = original;
  for (let hop = 0; hop < 4; hop++) {
    const response = await request(url);
    if ([301, 302, 303, 307, 308].includes(response.status)) {
      const target = new URL(response.headers.get('location') ?? '', url);
      await response.body?.cancel();
      if (target.protocol !== 'https:' || target.origin !== origin) throw new Error('robots.txt redirects off origin');
      url = target;
      continue;
    }
    if ([404, 410].includes(response.status)) {
      await response.body?.cancel();
      return robotsParser(original.href, '');
    }
    if (!response.ok) {
      await response.body?.cancel();
      throw new Error('robots.txt returned HTTP ' + response.status);
    }
    return robotsParser(original.href, (await body(response, 512_000)).toString('utf8'));
  }
  throw new Error('Too many robots.txt redirects');
}

const allowedOrigins = new Set(sources.map(source => new URL(source.url).origin));
async function fetchPage(start, initial = new URL(start).origin) {
  let url = new URL(start);
  for (let hop = 0; hop < 5; hop++) {
    if (url.protocol !== 'https:' || url.username || url.password || (!allowedOrigins.has(url.origin) && initial !== url.origin)) {
      throw new Error('Redirect left configured HTTPS sources');
    }
    const robots = await rules(url.origin);
    if (robots.isAllowed(url.href, userAgent) === false) throw new Error('robots.txt disallows this path');
    const delay = Math.max(1100, (robots.getCrawlDelay(userAgent) || 0) * 1000);
    if (delay > 15_000) throw new Error('Crawl delay exceeds scheduled checker budget');
    const response = await request(url, delay);
    if ([301, 302, 303, 307, 308].includes(response.status)) {
      url = new URL(response.headers.get('location') ?? '', url);
      await response.body?.cancel();
      continue;
    }
    if (!response.ok) {
      await response.body?.cancel();
      throw new Error('HTTP ' + response.status);
    }
    const type = response.headers.get('content-type') ?? '';
    return { url, bytes: await body(response, type.includes('application/pdf') ? 8_000_000 : 3_000_000), type };
  }
  throw new Error('Too many source redirects');
}

async function pdfLines(bytes) {
  const temporary = await mkdtemp(join(tmpdir(), 'schulstart-pdf-'));
  try {
    const file = join(temporary, 'source.pdf');
    await writeFile(file, bytes);
    const { stdout } = await run('pdftotext', ['-layout', '-nopgbrk', file, '-'], { timeout: 10_000, maxBuffer: 1_000_000 });
    if (!stdout.trim()) throw new Error('PDF has no selectable text');
    return stdout.split('\n').map(line => line.trim()).filter(Boolean);
  } finally { await rm(temporary, { recursive: true, force: true }); }
}

function update(source, key, values, evidenceUrl) {
  const before = previous[key];
  const checkedAt = new Date().toISOString();
  next[key] = { items: values, checkedAt };
  const added = before ? values.filter(value => !before.items.includes(value)) : [];
  const removed = before ? before.items.filter(value => !values.includes(value)) : [];
  if (added.length || removed.length) changes.push({ source: source.id, url: evidenceUrl, added, removed });
  results.push({ source: source.id, url: evidenceUrl, status: 'ok', checkedAt, candidates: values.length,
    baseline: !before, added: added.length, removed: removed.length });
}

function failure(source, key, url, error) {
  results.push({ source: source.id, url, status: 'failed', checkedAt: new Date().toISOString(),
    lastSuccessfulCheck: previous[key]?.checkedAt ?? null, reason: error.message });
}

const cache = new Map();
function readPage(url) {
  if (!cache.has(url)) cache.set(url, fetchPage(url));
  return cache.get(url);
}

for (const source of sources.filter(source => !selected.length || selected.includes(source.id))) {
  const key = source.id + ' ' + source.url;
  try {
    const { url, bytes, type } = await readPage(source.url);
    if (type.includes('application/pdf')) {
      update(source, key, candidates(await pdfLines(bytes)), source.url);
      continue;
    }
    if (!type.includes('html')) throw new Error('Unsupported content type');
    const { lines, pdfs } = htmlContent(bytes.toString('utf8'), source.selector, url);
    const links = source.linkedPdf ? [...new Set(pdfs.map(pdf => pdf.url))].slice(0, 2) : [];
    update(source, key, [...candidates(lines), ...links.map(pdf => 'PDF: ' + pdf)].sort(), source.url);
    for (const link of links) {
      const pdfKey = key + ' ' + link;
      try {
        const pdf = await readPage(link);
        if (!pdf.type.includes('application/pdf') && pdf.bytes.subarray(0,5).toString() !== '%PDF-') throw new Error('Linked file is not a PDF');
        update(source, pdfKey, candidates(await pdfLines(pdf.bytes)), link);
      } catch (error) { failure(source, pdfKey, link, error); }
    }
  } catch (error) { failure(source, key, source.url, error); }
}

const success = results.filter(result => result.status === 'ok');
const failures = results.filter(result => result.status === 'failed');
const safe = value => String(value).replace(/[\r\n\u0000-\u001f]/g, ' ');
const changesForIssue = changes.map(change => ({ ...change,
  added: change.added.filter(line => !line.startsWith('PDF: ')).length,
  removed: change.removed.filter(line => !line.startsWith('PDF: ')).length,
}));
const fingerprint = createHash('sha256').update(JSON.stringify(changes)).digest('hex');
const issue = changes.length ? [
  'Mögliche Änderungen bei offiziellen Schulquellen. Bitte Originalquelle, Jahrgang und Schuljahr prüfen, dann die JSON-Daten per Pull Request aktualisieren.',
  '',
  ...changesForIssue.slice(0, 35).map(change => `- \`${change.source}\` · ${change.added} neue, ${change.removed} entfernte Textkandidaten · [Quelle](${change.url.replace(/[()]/g, char => encodeURIComponent(char))})`),
  '',
  process.env.GITHUB_RUN_URL ? `[Prüflauf mit vollständigem Bericht](${process.env.GITHUB_RUN_URL})` : 'Vollständiger Bericht im Workflow-Artefakt.',
  '',
  `<!-- schulstart:${fingerprint} -->`,
].join('\n') : '';
const report = [
  '# Quellenprüfung · ' + new Date().toISOString(), '',
  `${success.length} erfolgreich · ${failures.length} fehlgeschlagen · ${changes.length} mit prüfenswerten Änderungen`, '',
  '## Änderungen', '',
  ...changes.flatMap(change => [`### ${change.source}`, change.url, '',
    '    NEU', ...change.added.map(line => '    + ' + safe(line)),
    '    ENTFERNT', ...change.removed.map(line => '    - ' + safe(line)), '']),
  '## Erfolgreich', '',
  ...success.map(result => `- ${result.source} · ${result.candidates} Kandidaten${result.baseline ? ' · Ausgangsstand erfasst' : ''} · ${result.url}`),
  '', '## Fehlgeschlagen', '',
  ...failures.map(result => `- ${result.source} · ${safe(result.reason)} · Letzter Erfolg ${result.lastSuccessfulCheck ?? 'unbekannt'} · ${result.url}`),
].join('\n');

await writeFile(join(location, 'report.md'), report + '\n');
await writeFile(join(location, 'results.json'), JSON.stringify(results, null, 2) + '\n');
await writeFile(join(location, 'issue.md'), issue);
await writeFile(stateFile, JSON.stringify(next, null, 2) + '\n');
console.log(`${success.length} successful checks, ${failures.length} failures, ${changes.length} changed sources. See ${location}/report.md.`);
