// The story panel that opens when a segment is selected.
import { AGREEMENT_TYPE_SINGULAR, PENDING_COLOR, agreementText, esc, quotesHtml, tagLabel, year, type Stories } from './data';
import type { Store } from './state';

export function createPanel(el: HTMLElement, data: Stories, store: Store) {
  const catBy = Object.fromEntries(data.categories.map(c => [c.key, c]));
  const siblings: Record<string, string[]> = {};
  for (const s of Object.values(data.segments)) (siblings[s.border_id] ??= []).push(s.id);

  function render() {
    const s = store.state.selected ? data.segments[store.state.selected] : null;
    el.classList.toggle('open', !!s);
    el.setAttribute('aria-hidden', String(!s));
    if (!s) { el.innerHTML = ''; return; }

    const cat = catBy[s.category];
    const color = cat?.color ?? PENDING_COLOR;
    const ags = (s.agreements ?? []).map(id => data.agreements[id]).filter(Boolean);
    const others = siblings[s.border_id].filter(id => id !== s.id);

    el.innerHTML = `
      <header class="panel-head">
        <div class="eyebrow"><span class="swatch" style="background:${color}"></span>${esc(cat?.label ?? 'Not yet researched')}</div>
        <button class="icon-btn" data-action="close" aria-label="Close panel">×</button>
      </header>
      <div class="panel-body">
        <h2>${esc(s.name)}</h2>
        <div class="state-links">${s.state_codes.map((c, i) => `<button class="chip ${store.state.focusState === c ? 'on' : ''}" data-state="${c}"
          title="Highlight all of ${esc(s.states[i])}'s borders">${esc(s.states[i])}</button>`).join('')}</div>
        <p class="meta">${[s.established && `Established ${year(s.established)}`, `${s.length_km.toLocaleString()} km`]
          .filter(Boolean).map(x => esc(String(x))).join(' · ')}</p>
        ${s.physical ? `
          <dl class="facts">
            <dt>Follows</dt><dd>${esc(s.physical.name)} <span class="muted">(${esc(s.physical.type.replace(/_/g, ' '))})</span></dd>
          </dl>
          ${quotesHtml(s.quotes ?? [])}
          ${s.commentary ? `<p>${esc(s.commentary)}</p>` : ''}
          ${s.summary ? `<p class="summary">${esc(s.summary)}</p>` : ''}
          ${s.points?.length ? `<ul class="points">${s.points.map(p => `<li>${esc(p)}</li>`).join('')}</ul>` : ''}
          ${ags.length ? `
            <h3>Defined by</h3>
            <ul class="agreements">${ags.map(a => `
              <li>
                <button class="agreement ${store.state.agreement === a.id ? 'active' : ''}" data-agreement="${esc(a.id)}"
                  title="Highlight every border this created">
                  <span class="ag-name">${esc(a.name)}</span>
                  <span class="ag-meta">${esc(AGREEMENT_TYPE_SINGULAR[a.type] ?? a.type)} · ${year(a.date)} · ${a.segments.length} segment${a.segments.length === 1 ? '' : 's'}</span>
                </button>
                ${agreementText(a, 'ag-summary', !s.quotes?.length) /* don't repeat quotes shown above */}
              </li>`).join('')}
            </ul>` : ''}
          ${s.tags?.length ? `
            <h3>Themes</h3>
            <div class="chips">${s.tags.map(t => `<button class="chip ${store.state.tags.has(t) ? 'on' : ''}" data-tag="${esc(t)}">${esc(tagLabel(t))}</button>`).join('')}</div>` : ''}
          ${s.sources?.length ? `
            <h3>Sources</h3>
            <ol class="sources">${s.sources.map(u => `<li><a href="${esc(u)}" target="_blank" rel="noopener">${esc(new URL(u).hostname.replace(/^www\./, ''))}</a></li>`).join('')}</ol>` : ''}
        ` : '<p class="summary muted">This border has not been researched yet.</p>'}
        ${others.length ? `
          <h3>Other parts of the ${esc(s.pair)} border</h3>
          <ul class="siblings">${others.map(id => {
            const o = data.segments[id];
            return `<li><button data-segment="${esc(id)}"><span class="swatch" style="background:${catBy[o.category]?.color ?? PENDING_COLOR}"></span>${esc(o.physical?.name ?? o.name)}</button></li>`;
          }).join('')}</ul>` : ''}
        <footer class="panel-foot">
          <button class="text-btn" data-action="copy">Copy link to this border</button>
        </footer>
      </div>`;
    el.querySelector<HTMLElement>('.panel-body')!.scrollTop = 0;
  }

  el.addEventListener('click', async e => {
    const t = (e.target as HTMLElement).closest<HTMLElement>('button');
    if (!t) return;
    if (t.dataset.action === 'close') store.set({ selected: null });
    else if (t.dataset.action === 'copy') {
      await navigator.clipboard.writeText(location.href);
      t.textContent = 'Link copied';
      setTimeout(() => (t.textContent = 'Copy link to this border'), 1500);
    } else if (t.dataset.agreement) {
      const id = t.dataset.agreement;
      store.set({ agreement: store.state.agreement === id ? null : id });
    } else if (t.dataset.tag) {
      const tags = new Set(store.state.tags);
      tags.has(t.dataset.tag) ? tags.delete(t.dataset.tag) : tags.add(t.dataset.tag);
      store.set({ tags });
    } else if (t.dataset.state) store.set({ focusState: store.state.focusState === t.dataset.state ? null : t.dataset.state });
    else if (t.dataset.segment) store.set({ selected: t.dataset.segment });
  });

  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && store.state.selected && !(e.target as HTMLElement).closest('input, select')) store.set({ selected: null });
  });

  store.subscribe((_, changed) => {
    if (changed.has('selected') || changed.has('agreement') || changed.has('tags') || changed.has('focusState')) render();
  });
  render();
}
