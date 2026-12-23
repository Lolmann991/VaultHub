// Kleine Helfer für alle Seiten: Menü, Theme, Suche/Filter, Kopieren, Vorschau.
const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T | null;

// Menü
const menu = $<HTMLDialogElement>('menu');
$('menu-open')?.addEventListener('click', () => menu?.showModal());
$('menu-close')?.addEventListener('click', () => menu?.close());
menu?.addEventListener('click', e => { if (e.target === menu) menu.close(); });

// Hell / Dunkel
$('theme')?.addEventListener('click', () => {
  const root = document.documentElement;
  root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark';
  try { localStorage.setItem('vault-theme', root.dataset.theme); } catch {}
});

// Suche, Filter, Sortierung
const grid = $('grid');
const q = $<HTMLInputElement>('q');
const sort = $<HTMLSelectElement>('sort');
if (grid && q && sort) {
  const cards = [...grid.querySelectorAll<HTMLElement>('.locker')];
  const chips = [...document.querySelectorAll<HTMLButtonElement>('[data-filter]')];
  let kind = 'all';
  const apply = () => {
    const words = q.value.toLowerCase().split(/\s+/).filter(Boolean);
    let n = 0;
    for (const c of cards) {
      const ok = (kind === 'all' || c.dataset.kind === kind) && words.every(w => c.dataset.text!.includes(w));
      c.parentElement!.hidden = !ok;
      if (ok) n++;
    }
    $('none')!.hidden = n > 0;
    $('hits')!.textContent = String(n);
  };
  const order = () => {
    const by = sort.value;
    cards.sort((a, b) => a.dataset.example!.localeCompare(b.dataset.example!) || (by === 'az' ? a.dataset.title!.localeCompare(b.dataset.title!, document.documentElement.lang)
      : by === 'added' ? b.dataset.created!.localeCompare(a.dataset.created!)
      : b.dataset.updated!.localeCompare(a.dataset.updated!)));
    cards.forEach(c => grid.append(c.parentElement!));
  };
  q.addEventListener('input', apply);
  sort.addEventListener('change', order);
  chips.forEach(b => b.addEventListener('click', () => {
    kind = b.dataset.filter!;
    chips.forEach(x => x.setAttribute('aria-pressed', String(x === b)));
    apply();
  }));
  addEventListener('keydown', e => {
    const typing = /^(INPUT|TEXTAREA|SELECT)$/.test((e.target as HTMLElement).tagName);
    if ((e.key === '/' && !typing) || (e.key.toLowerCase() === 'k' && (e.ctrlKey || e.metaKey))) { e.preventDefault(); menu?.close(); q.focus(); q.select(); }
    if (e.key === 'Escape' && document.activeElement === q) { q.value = ''; apply(); q.blur(); }
  });
  // Browser stellen Eingaben beim Zurückgehen wieder her
  addEventListener('pageshow', () => { apply(); order(); });
}

// Kopieren
document.querySelectorAll<HTMLButtonElement>('[data-copy]').forEach(b => b.addEventListener('click', async () => {
  const label = b.querySelector('span')!, old = label.textContent;
  try { await navigator.clipboard.writeText(b.dataset.copy!); }
  catch {
    const r = document.createRange(); r.selectNodeContents(b.parentElement!.querySelector('code')!);
    const s = getSelection()!; s.removeAllRanges(); s.addRange(r); return;
  }
  label.textContent = b.dataset.done!;
  setTimeout(() => { label.textContent = old; }, 1600);
}));

// Linux / Windows umschalten
const tabs = [...document.querySelectorAll<HTMLButtonElement>('[data-os]')];
const pick = (os: string) => {
  tabs.forEach(t => t.setAttribute('aria-pressed', String(t.dataset.os === os)));
  document.querySelectorAll<HTMLElement>('[data-pane]').forEach(p => { p.hidden = p.dataset.pane !== os; });
};
if (tabs.length > 1) {
  tabs.forEach(t => t.addEventListener('click', () => pick(t.dataset.os!)));
  pick(/Windows/.test(navigator.userAgent) ? 'windows' : 'linux');
}

// Breite der Live-Ansicht
const frame = $<HTMLIFrameElement>('frame');
const sizes = [...document.querySelectorAll<HTMLButtonElement>('[data-w]')];
sizes.forEach(b => b.addEventListener('click', () => {
  frame!.style.maxWidth = b.dataset.w!;
  sizes.forEach(x => x.setAttribute('aria-pressed', String(x === b)));
}));
$('reload')?.addEventListener('click', () => { frame!.src = frame!.src; });
