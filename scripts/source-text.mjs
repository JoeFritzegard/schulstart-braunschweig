import { load } from 'cheerio';

const categories = [
  [/anmeld|aufnahme|zulassung|admissions/i, 'Anmeldung oder Aufnahme'],
  [/schnupper|hospitation/i, 'Schnuppern oder Hospitation'],
  [/offenen tür|open day/i, 'Tag der offenen Tür'],
  [/info(?:abend|nachmittag|tag|rmation)/i, 'Informationsveranstaltung'],
  [/einschulung|jahrgang|klasse|viertkläss|wendenring/i, 'Jahrgang oder Schulstart'],
];
const date = /\b(?:20\d{2}-\d{2}-\d{2}|\d{1,2}\.\s*(?:\d{1,2}\.(?:\s*20\d{2})?|(?:Januar|Februar|März|April|Mai|Juni|Juli|August|September|Oktober|November|Dezember)(?:\s*20\d{2})?))/giu;
const time = /\b(?:[01]?\d|2[0-3])[:.]\d{2}(?=\s*(?:Uhr|[-–—]|$))/giu;
const schoolYear = /\b20\d{2}\s*\/\s*(?:20)?\d{2}\b/g;
const cancellation = [
  [/abgesagt|entfällt|cancelled/i, 'Absage'],
  [/verschoben|geändert|postponed/i, 'Änderung'],
  [/ausgebucht/i, 'Ausgebucht'],
  [/vorläufig/i, 'Vorläufig'],
];
const normalize = text => text.replace(/\s+/gu, ' ').trim();

export function candidates(lines) {
  const relevant = [];
  let previousCategory = null;
  let previousIndex = -100;
  const categoryOf = line => categories.find(([pattern]) => pattern.test(line))?.[1];
  for (const [index, raw] of lines.entries()) {
    const line = normalize(raw);
    if (!line) continue;
    const category = categoryOf(line);
    if (category) {
      previousCategory = category;
      previousIndex = index;
    }
    const signals = [
      ...(line.match(date) ?? []), ...(line.match(time) ?? []), ...(line.match(schoolYear) ?? []),
      ...cancellation.filter(([pattern]) => pattern.test(line)).map(([,label]) => label),
    ];
    if (!signals.length) continue;
    const label = category || (index - previousIndex <= 6 ? previousCategory : null)
      || categoryOf(lines.slice(index + 1, index + 3).join(' '));
    if (label) relevant.push(label + ' · ' + [...new Set(signals)].join(' · ').slice(0, 245));
  }
  return [...new Set(relevant)].sort();
}

export function htmlContent(html, selector, finalUrl) {
  const $ = load(html);
  $('script,style,noscript,svg,header,footer,nav,[hidden],.bs-breadcrumb').remove();
  const content = $(selector).first();
  if (!content.length) throw new Error('Configured content selector had no match');
  const blocks = content.find('h1,h2,h3,h4,p,li,tr,time,.date,.description');
  const lines = blocks.length ? blocks.toArray().map(element =>
    normalize($(element).clone().find('br').replaceWith(' ').end().text())).filter(Boolean) : [normalize(content.text())];
  if (!lines.length || !lines.some(line => line.length > 10)) throw new Error('No readable source text');
  const pdfs = [];
  for (const element of content.find('a[href]')) {
    try {
      const link = new URL($(element).attr('href'), finalUrl);
      if (link.protocol !== 'https:' || link.origin !== finalUrl.origin || link.username || link.password || !/\.pdf$/i.test(link.pathname)) continue;
      link.hash = '';
      pdfs.push({ url: link.href, label: normalize($(element).text()) });
    } catch { /* malformed link */ }
  }
  const rank = ({label, url}) => Number(categories.some(([pattern]) => pattern.test(label + url)));
  return { lines, pdfs: pdfs.sort((a,b) => rank(b) - rank(a)) };
}
