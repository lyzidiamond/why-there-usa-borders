// The UI's single source of truth, mirrored into the URL hash so any view can be shared:
//   #segment=OK-TX-red-river&state=TX&agreement=adams-onis-1819&types=river,graticule&tags=slavery
//   #view=index&state=TX   (the border index, scrolled to Texas)
//   #view=agreements       (the list of treaties, acts and court cases)
export type View = 'map' | 'index' | 'agreements';
const PAGES: View[] = ['index', 'agreements'];
export interface ViewState {
  view: View; // the map, or one of the full-page lists over it
  selected: string | null; // segment id shown in the story panel
  focusState: string | null; // state code whose borders are highlighted
  agreement: string | null; // agreement whose segments are highlighted
  categories: Set<string>; // visible line categories
  tags: Set<string>; // if non-empty, show only segments with any of these tags
}

type Listener = (s: ViewState, changed: Set<keyof ViewState>) => void;

export function createStore(allCategories: string[]) {
  const state: ViewState = { view: 'map', selected: null, focusState: null, agreement: null, categories: new Set(allCategories), tags: new Set() };
  const listeners: Listener[] = [];

  const set = (patch: Partial<ViewState>) => {
    // switching between the map and a list is a page change: give it a history entry so Back returns
    const newView = patch.view !== undefined && patch.view !== state.view;
    const changed = new Set(Object.keys(patch) as (keyof ViewState)[]);
    Object.assign(state, patch);
    writeHash(newView);
    for (const l of listeners) l(state, changed);
  };

  function writeHash(push: boolean) {
    const p = new URLSearchParams();
    if (state.view !== 'map') p.set('view', state.view);
    if (state.selected) p.set('segment', state.selected);
    if (state.focusState) p.set('state', state.focusState);
    if (state.agreement) p.set('agreement', state.agreement);
    if (state.categories.size !== allCategories.length) p.set('types', [...state.categories].join(','));
    if (state.tags.size) p.set('tags', [...state.tags].join(','));
    const hash = p.toString().replace(/%2C/g, ',');
    if (hash === location.hash.slice(1)) return;
    const url = hash ? `#${hash}` : location.pathname + location.search;
    push ? history.pushState(null, '', url) : history.replaceState(null, '', url);
  }

  function readHash(): Partial<ViewState> {
    const p = new URLSearchParams(location.hash.slice(1));
    const list = (k: string) => (p.get(k) ?? '').split(',').filter(Boolean);
    return {
      view: PAGES.find(v => v === p.get('view')) ?? 'map',
      selected: p.get('segment'),
      focusState: p.get('state')?.toUpperCase() ?? null,
      agreement: p.get('agreement'),
      categories: p.has('types') ? new Set(list('types').filter(c => allCategories.includes(c))) : new Set(allCategories),
      tags: new Set(list('tags')),
    };
  }

  return {
    state,
    set,
    readHash,
    subscribe: (l: Listener) => listeners.push(l),
    allCategories,
  };
}

export type Store = ReturnType<typeof createStore>;
