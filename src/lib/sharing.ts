export function initSharing() {
  for (const group of document.querySelectorAll<HTMLElement>('[data-share-group]')) {
    const native = group.querySelector<HTMLButtonElement>('[data-native]')!;
    const whatsapp = group.querySelector<HTMLAnchorElement>('[data-whatsapp]')!;
    const status = group.querySelector<HTMLElement>('[data-share-status]')!;
    const title = group.dataset.title ?? document.title;
    const link = () => window.location.href;
    const updateWhatsApp = () => { whatsapp.href = 'https://wa.me/?text=' + encodeURIComponent(title + '\n' + link()); };
    updateWhatsApp();
    window.addEventListener('schulstart:filters', updateWhatsApp);
    window.addEventListener('hashchange', updateWhatsApp);
    group.hidden = false;
    native.hidden = typeof navigator.share !== 'function';
    native.addEventListener('click', async () => {
      try { await navigator.share({ title, url: link() }); }
      catch (error) {
        if (!(error instanceof Error && error.name === 'AbortError')) status.textContent = 'Teilen fehlgeschlagen. Du kannst den Link kopieren.';
      }
    });
    group.querySelector('[data-copy]')!.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(link());
        status.textContent = 'Link kopiert.';
      } catch {
        window.prompt('Diesen Link zum Teilen kopieren', link());
      }
    });
  }
}
