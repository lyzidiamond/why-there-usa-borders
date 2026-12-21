// Left sidebar: search, agreement dropdown, category legend/filter and theme filter.
import { AGREEMENT_TYPES, PENDING_COLOR, agreementText, esc, tagLabel, year, type Stories, type Story } from './data';
import type { Store } from './state';

/** Segments that pass the category and theme filters. */
export function visibleIds(data: Stories, store: Store): string[] {
  const { categories, tags, selected } = store.state;
  return Object.values(data.segments)
    .filter(s => s.id === selected // the open story's line never disappears under it
      || ((s.category === 'pending' || categories.has(s.category)) && (!tags.size || s.tags?.some(t => tags.has(t)))))
    .map(s => s.id);
}

export function createSidebar(el: HTMLElement, data: Stories, store: Store) {
  const all = Object.values(data.segments);
  const count = (pred: (s: Story) => boolean) => all.filter(pred).length;

  // search index: name, states, what it follows, themes and agreement names
  const haystack = Object.fromEntries(all.map(s => [s.id, [
    s.name, ...s.states, s.country ?? '', s.physical?.name ?? '', ...(s.tags ?? []).map(tagLabel),
    ...(s.agreements ?? []).map(id => data.agreements[id]?.name ?? ''),
  ].join(' ').toLowerCase()]));

  const byType: Record<string, typeof data.agreements[string][]> = {};
  for (const a of Object.values(data.agreements)) (byType[a.type] ??= []).push(a);
  for (const list of Object.values(byType)) list.sort((a, b) => String(a.date).localeCompare(String(b.date)));

  el.innerHTML = `
    <header class="intro">
      <h1>How the States Got Their Shapes</h1>
      <p>Every US state border, and why it is where it is. Click a line to read its story: the river, ridge or line of
      latitude it follows, and the treaty, charter, act or court case that put it there.</p>
      <button class="index-link" data-action="open-index">Browse every border, state by state →</button>
      <button class="index-link" data-action="open-agreements">All treaties, acts and court cases →</button>
    </header>

    <section class="block search">
      <label for="q" class="block-title">Find a border</label>
      <input id="q" type="search" placeholder="State, river, treaty…" autocomplete="off" />
      <ul class="results" role="listbox" hidden></ul>
    </section>

    <section class="block">
      <label for="focus-state" class="block-title">State</label>
      <select id="focus-state">
        <option value="">All states</option>
        ${data.states.map(s => `<option value="${s.code}">${esc(s.name)}</option>`).join('')}
      </select>
      <div class="state-card muted" hidden></div>
    </section>

    <section class="block">
      <label for="agreement" class="block-title">Treaty, act or court case</label>
      <select id="agreement">
        <option value="">All agreements</option>
        ${Object.entries(AGREEMENT_TYPES).filter(([t]) => byType[t]).map(([t, label]) => `
          <optgroup label="${esc(label)}">
            ${byType[t].map(a => `<option value="${esc(a.id)}">${esc(a.name)} (${year(a.date)})</option>`).join('')}
          </optgroup>`).join('')}
      </select>
      <div class="agreement-card" hidden></div>
    </section>

    <section class="block">
      <div class="block-title">Border follows…</div>
      <ul class="legend">
        ${data.categories.map(c => `
          <li><label>
            <input type="checkbox" data-category="${c.key}" checked />
            <span class="swatch line" style="background:${c.color}"></span>
            <span class="legend-label">${esc(c.label)}</span>
            <span class="count">${count(s => s.category === c.key)}</span>
          </label></li>`).join('')}
        ${all.some(s => s.category === 'pending') ? `<li class="static"><span class="swatch line" style="background:${PENDING_COLOR}"></span><span class="legend-label">Not yet researched</span></li>` : ''}
      </ul>
    </section>

    <section class="block">
      <div class="block-title">Themes <span class="hint">show borders with any selected</span></div>
      <div class="chips">
        ${data.tags.map(({ tag, count }) => `<button class="chip" data-tag="${esc(tag)}">${esc(tagLabel(tag))} <span class="count">${count}</span></button>`).join('')}
      </div>
    </section>

    <footer class="block status">
      <span class="showing"></span>
      <button class="text-btn" data-action="reset" hidden>Reset filters</button>
    </footer>`;

  const q = el.querySelector<HTMLInputElement>('#q')!;
  const results = el.querySelector<HTMLUListElement>('.results')!;
  const select = el.querySelector<HTMLSelectElement>('#agreement')!;
  const card = el.querySelector<HTMLDivElement>('.agreement-card')!;
  const stateSelect = el.querySelector<HTMLSelectElement>('#focus-state')!;
  const stateCard = el.querySelector<HTMLDivElement>('.state-card')!;
  const catColor = Object.fromEntries(data.categories.map(c => [c.key, c.color]));

  // --- search ---
  let matches: Story[] = [];
  let active = 0;
  function search() {
    const terms = q.value.toLowerCase().split(/\s+/).filter(Boolean);
    const rank = (s: Story) => {
      const name = `${s.name} ${s.physical?.name ?? ""}`.toLowerCase();
      return terms.every(t => s.pair.toLowerCase().includes(t)) ? 0 : terms.every(t => name.includes(t)) ? 1 : 2;
    };
    matches = terms.length ? all.filter(s => terms.every(t => haystack[s.id].includes(t)))
      .sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name)).slice(0, 12) : [];
    active = 0;
    renderResults();
  }
  function renderResults() {
    results.hidden = !q.value.trim();
    results.innerHTML = matches.length
      ? matches.map((s, i) => `<li role="option" aria-selected="${i === active}" data-segment="${esc(s.id)}" class="${i === active ? 'active' : ''}">
          <span class="swatch" style="background:${catColor[s.category] ?? PENDING_COLOR}"></span>${esc(s.name)}</li>`).join('')
      : '<li class="empty">No borders match.</li>';
  }
  function pick(id: string) {
    q.value = '';
    results.hidden = true;
    store.set({ selected: id });
  }
  q.addEventListener('input', search);
  q.addEventListener('keydown', e => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      active = (active + (e.key === 'ArrowDown' ? 1 : -1) + matches.length) % Math.max(matches.length, 1);
      renderResults();
    } else if (e.key === 'Enter' && matches[active]) pick(matches[active].id);
    else if (e.key === 'Escape') { q.value = ''; search(); }
  });
  results.addEventListener('mousedown', e => {
    const li = (e.target as HTMLElement).closest<HTMLElement>('[data-segment]');
    if (li) { e.preventDefault(); pick(li.dataset.segment!); }
  });
  q.addEventListener('blur', () => (results.hidden = true));
  q.addEventListener('focus', () => q.value.trim() && renderResults());

  // --- agreement dropdown ---
  select.addEventListener('change', () => store.set({ agreement: select.value || null }));
  stateSelect.addEventListener('change', () => store.set({ focusState: stateSelect.value || null }));

  // --- filters ---
  el.addEventListener('change', e => {
    const box = e.target as HTMLInputElement;
    if (!box.dataset.category) return;
    const categories = new Set(store.state.categories);
    box.checked ? categories.add(box.dataset.category) : categories.delete(box.dataset.category);
    store.set({ categories });
  });
  el.addEventListener('click', e => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('button');
    if (!b) return;
    if (b.dataset.tag) {
      const tags = new Set(store.state.tags);
      tags.has(b.dataset.tag) ? tags.delete(b.dataset.tag) : tags.add(b.dataset.tag);
      store.set({ tags });
    } else if (b.dataset.action === 'reset') {
      store.set({ categories: new Set(store.allCategories), tags: new Set(), agreement: null, focusState: null });
    } else if (b.dataset.action === 'clear-agreement') store.set({ agreement: null });
    else if (b.dataset.action === 'clear-state') store.set({ focusState: null });
    else if (b.dataset.action === 'open-index') store.set({ view: 'index' });
    else if (b.dataset.action === 'open-agreements') store.set({ view: 'agreements' });
  });

  function render() {
    const { agreement, categories, tags, focusState } = store.state;
    select.value = agreement ?? '';
    stateSelect.value = focusState ?? '';
    const own = focusState ? all.filter(s => s.state_codes.includes(focusState)) : [];
    stateCard.hidden = !focusState;
    stateCard.innerHTML = focusState ? `${own.length} border segment${own.length === 1 ? '' : 's'}, ${own.reduce((n, s) => n + s.length_km, 0).toLocaleString()} km in all.
      <button class="text-btn" data-action="clear-state">Clear</button>` : '';
    const a = agreement ? data.agreements[agreement] : null;
    card.hidden = !a;
    card.innerHTML = a ? `
      ${agreementText(a)}
      <p class="muted">Created ${a.segments.length} border segment${a.segments.length === 1 ? '' : 's'}, highlighted on the map.
      <button class="text-btn" data-action="clear-agreement">Clear</button></p>` : '';

    for (const box of el.querySelectorAll<HTMLInputElement>('[data-category]')) box.checked = categories.has(box.dataset.category!);
    for (const chip of el.querySelectorAll<HTMLElement>('.chips [data-tag]')) chip.classList.toggle('on', tags.has(chip.dataset.tag!));

    const shown = visibleIds(data, store).length;
    el.querySelector('.showing')!.textContent = `Showing ${shown} of ${all.length} border segments`;
    const filtered = categories.size !== store.allCategories.length || tags.size > 0 || !!agreement || !!focusState;
    el.querySelector<HTMLElement>('[data-action="reset"]')!.hidden = !filtered;
  }

  store.subscribe((_, changed) => {
    if (changed.has('agreement') || changed.has('focusState') || changed.has('categories') || changed.has('tags')) render();
  });
  render();
}
