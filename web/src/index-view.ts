// The border index: every segment listed under each state it touches. An interstate segment appears under both
// of its states. Entries are plain links (#segment=…), so they open on the map and work in a new tab.
import { PENDING_COLOR, esc, year, type Stories, type Story } from './data';
import { setupPage } from './page';
import type { Store } from './state';

const KIND_ORDER: Record<Story['kind'], number> = { interstate: 0, international: 1, coast: 2 };

export function createIndex(el: HTMLElement, data: Stories, store: Store) {
  const catBy = Object.fromEntries(data.categories.map(c => [c.key, c]));
  const all = Object.values(data.segments);

  // what's on the other side of the line, as seen from `code`
  const otherSide = (s: Story, code: string) =>
    s.kind === 'coast' ? 'Coast'
      : s.kind === 'international' ? s.country ?? 'International'
        : s.states[s.state_codes.findIndex(c => c !== code)] ?? s.pair;

  const sections = data.states.map(({ code, name }) => {
    const own = all
      .map((s, i) => ({ s, i }))
      .filter(({ s }) => s.state_codes.includes(code))
      // neighbors A–Z, then foreign countries, then the coast; segments of one border keep their file order
      .sort((a, b) => KIND_ORDER[a.s.kind] - KIND_ORDER[b.s.kind]
        || otherSide(a.s, code).localeCompare(otherSide(b.s, code)) || a.i - b.i)
      .map(({ s }) => s);
    const km = own.reduce((n, s) => n + s.length_km, 0);
    return { code, name, own, km };
  });

  el.innerHTML = `
    <header class="index-head">
      <button class="text-btn back" data-action="close-page">← Back to map</button>
      <h1>Every border, state by state</h1>
      <p class="muted">${all.length} border segments across ${data.states.filter(s => s.code !== 'DC').length} states and DC. Each border between two
      states is listed under both. Pick a border to read its story on the map.</p>
      <nav class="index-jump" aria-label="Jump to a state">
        ${sections.map(s => `<button data-jump="index-${s.code}" title="${esc(s.name)}">${s.code}</button>`).join('')}
      </nav>
    </header>
    <div class="index-body">
      ${sections.map(sec => `
        <section class="index-state" id="index-${sec.code}" aria-labelledby="index-h-${sec.code}">
          <div class="index-state-head">
            <h2 id="index-h-${sec.code}">${esc(sec.name)}</h2>
            <span class="muted">${sec.own.length} segment${sec.own.length === 1 ? '' : 's'} · ${sec.km.toLocaleString()} km</span>
            <a class="text-btn" href="#state=${sec.code}">Show on map</a>
          </div>
          <ul class="index-list">
            ${sec.own.map(s => `
              <li><a href="#segment=${encodeURIComponent(s.id)}">
                <span class="swatch line" style="background:${catBy[s.category]?.color ?? PENDING_COLOR}"
                  title="${esc(catBy[s.category]?.label ?? 'Not yet researched')}"></span>
                <span class="ix-main">
                  <span class="ix-name"><strong>${esc(otherSide(s, sec.code))}</strong>${s.physical ? ` <span class="ix-follows">· ${esc(s.physical.name)}</span>` : ''}</span>
                  ${s.quotes?.length ? `<span class="ix-summary">“${esc(s.quotes[0].text)}”</span>`
                    : s.summary ? `<span class="ix-summary">${esc(s.summary)}</span>` : ''}
                </span>
                <span class="ix-meta">${[year(s.established), `${s.length_km.toLocaleString()} km`].filter(Boolean).join('<br>')}</span>
              </a></li>`).join('')}
          </ul>
        </section>`).join('')}
    </div>`;

  // opened while a state is picked: start at that state
  setupPage(el, store, 'index', () => (store.state.focusState ? `index-${store.state.focusState}` : null));
}
