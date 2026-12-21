// The agreement list: every treaty, charter, act, compact, survey and court case, grouped by type in date order,
// with the borders each one shaped. Entries are plain links, so they open on the map and work in a new tab.
import { AGREEMENT_TYPES, PENDING_COLOR, agreementText, esc, year, type Agreement, type Stories } from './data';
import { setupPage } from './page';
import type { Store } from './state';

const COLLAPSE_OVER = 6; // longer border lists start folded

export function createAgreements(el: HTMLElement, data: Stories, store: Store) {
  const color = Object.fromEntries(data.categories.map(c => [c.key, c.color]));
  const all = Object.values(data.agreements);
  const groups = Object.entries(AGREEMENT_TYPES)
    .map(([type, label]) => ({
      type, label,
      list: all.filter(a => a.type === type).sort((a, b) => String(a.date).localeCompare(String(b.date))),
    }))
    .filter(g => g.list.length);

  const borders = (a: Agreement) => {
    const segs = a.segments.map(id => data.segments[id]).filter(Boolean);
    const list = `<ul class="ag-borders">${segs.map(s => `
      <li><a href="#segment=${encodeURIComponent(s.id)}"><span class="swatch" style="background:${color[s.category] ?? PENDING_COLOR}"></span>${esc(s.name)}</a></li>`).join('')}</ul>`;
    return segs.length > COLLAPSE_OVER ? `<details><summary>${segs.length} border segments</summary>${list}</details>` : list;
  };

  el.innerHTML = `
    <header class="index-head">
      <button class="text-btn back" data-action="close-page">← Back to map</button>
      <h1>Every treaty, act and court case</h1>
      <p class="muted">${all.length} agreements and decisions that shaped the borders, oldest first within each type.
      Pick one to highlight its borders on the map, or pick a border to read its story.</p>
      <nav class="index-jump" aria-label="Jump to a type">
        ${groups.map(g => `<button data-jump="agreements-${g.type}">${esc(g.label)} (${g.list.length})</button>`).join('')}
      </nav>
    </header>
    <div class="index-body">
      ${groups.map(g => `
        <section class="index-state" id="agreements-${g.type}" aria-labelledby="agreements-h-${g.type}">
          <div class="index-state-head">
            <h2 id="agreements-h-${g.type}">${esc(g.label)}</h2>
            <span class="muted">${g.list.length}</span>
          </div>
          <ul class="ag-list">
            ${g.list.map(a => `
              <li id="agreement-${esc(a.id)}">
                <span class="ag-year">${year(a.date)}</span>
                <div class="ix-main">
                  <a class="ag-title" href="#agreement=${encodeURIComponent(a.id)}" title="Highlight its borders on the map">${esc(a.name)}</a>
                  ${agreementText(a)}
                  ${borders(a)}
                </div>
              </li>`).join('')}
          </ul>
        </section>`).join('')}
    </div>`;

  // opened while an agreement is picked: start at that agreement
  setupPage(el, store, 'agreements', () => {
    const id = store.state.agreement;
    return id && data.agreements[id] ? `agreement-${id}` : null;
  });
}
