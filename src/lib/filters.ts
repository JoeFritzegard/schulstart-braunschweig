import { berlinToday } from './calendar';

const normalize = (value: string) => value.toLocaleLowerCase('de').normalize('NFD')
  .replace(/\p{Diacritic}/gu, '').replace(/ß/g, 'ss');

export function initFilters() {
  const form = document.querySelector<HTMLFormElement>('#filter')!;
  const body = document.querySelector('#school-rows')!;
  const count = document.querySelector('#result-count')!;
  const noResults = document.querySelector<HTMLElement>('#no-results')!;
  const today = berlinToday();
  const schoolTypes = new Set([...form.querySelectorAll<HTMLInputElement>('input[name=typ]')].map(input => input.value));
  const keys = ['suche', 'typ', 'sortierung', 'bestaetigt', 'ohne-anmeldung', 'kommend'];
  const rows = [...body.querySelectorAll<HTMLElement>('[data-school]')].map(row => ({
    row, name: row.dataset.name!, type: row.dataset.type!, next: '',
    events: [...row.querySelectorAll<HTMLElement>('[data-event]')],
    empty: row.querySelector<HTMLElement>('[data-no-school-events]')!,
  }));

  function readUrl() {
    const query = new URLSearchParams(location.search);
    for (const item of form.querySelectorAll<HTMLInputElement | HTMLSelectElement>('input,select')) {
      const value = query.get(item.name);
      if (item instanceof HTMLInputElement && item.type === 'checkbox') item.checked = value === '1';
      else if (item instanceof HTMLInputElement && item.type === 'radio') item.checked = item.value === (schoolTypes.has(value ?? '') ? value : 'alle');
      else if (item instanceof HTMLSelectElement) item.value = value === 'termin' ? 'termin' : 'name';
      else item.value = (value ?? '').slice(0, 100);
    }
  }

  function apply(writeUrl: boolean) {
    const values = new FormData(form);
    const search = String(values.get('suche') ?? '').trim();
    const type = String(values.get('typ'));
    const sort = String(values.get('sortierung'));
    const requireConfirmed = values.has('bestaetigt');
    const withoutRegistration = values.has('ohne-anmeldung');
    const onlyUpcoming = values.has('kommend');
    let shown = 0;
    for (const item of rows) {
      let visible = 0;
      item.next = '';
      for (const event of item.events) {
        const { status, registration, end, start } = event.dataset;
        const upcoming = end! >= today && status !== 'cancelled';
        const match = (!onlyUpcoming || upcoming)
          && (!requireConfirmed || ['confirmed', 'changed'].includes(status!))
          && (!withoutRegistration || registration === 'false');
        event.hidden = !match;
        if (match) visible++;
        if (match && upcoming && (!item.next || start! < item.next)) item.next = start!;
      }
      item.empty.hidden = visible > 0;
      item.row.hidden = (type !== 'alle' && !item.type.split(' ').includes(type))
        || !normalize(item.name).includes(normalize(search))
        || ((requireConfirmed || withoutRegistration || onlyUpcoming) && visible === 0);
      if (!item.row.hidden) shown++;
    }
    const ordered = [...rows].sort((a,b) => {
      const dateOrder = sort === 'termin' ? (a.next || '9999').localeCompare(b.next || '9999') : 0;
      return dateOrder || a.name.localeCompare(b.name, 'de');
    });
    // Move only rows that changed position and leave browser focus on the active control.
    let cursor = body.firstElementChild;
    for (const item of ordered) {
      if (cursor === item.row) cursor = cursor.nextElementSibling;
      else body.insertBefore(item.row, cursor);
    }
    count.textContent = shown + (shown === 1 ? ' Schule' : ' Schulen');
    noResults.hidden = shown > 0;
    if (writeUrl) {
      const url = new URL(location.href);
      keys.forEach(key => url.searchParams.delete(key));
      if (search) url.searchParams.set('suche', search);
      if (type !== 'alle') url.searchParams.set('typ', type);
      if (sort === 'termin') url.searchParams.set('sortierung', sort);
      keys.slice(3).filter(key => values.has(key)).forEach(key => url.searchParams.set(key, '1'));
      history.replaceState(null, '', url);
      window.dispatchEvent(new Event('schulstart:filters'));
    }
  }

  readUrl();
  apply(false);
  form.hidden = false;
  form.addEventListener('submit', event => { event.preventDefault(); apply(true); });
  form.addEventListener('input', () => apply(true));
  form.addEventListener('reset', () => setTimeout(() => apply(true), 0));
  window.addEventListener('popstate', () => { readUrl(); apply(false); window.dispatchEvent(new Event('schulstart:filters')); });
}
