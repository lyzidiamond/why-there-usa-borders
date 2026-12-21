// Shared behavior of the full-page lists (border index, agreement list) that open over the map:
// showing and hiding with the view, jump buttons, Esc, and remembering the scroll position.
import type { Store, View } from './state';

/** `startAt` returns the element id to open at, or null to return to where the reader left off. */
export function setupPage(el: HTMLElement, store: Store, view: View, startAt: () => string | null) {
  const scrollTo = (id: string) => {
    el.style.setProperty('--index-head', `${el.querySelector<HTMLElement>('.index-head')!.offsetHeight}px`);
    document.getElementById(id)?.scrollIntoView({ block: 'start' });
  };

  el.addEventListener('click', e => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('button');
    if (b?.dataset.action === 'close-page') store.set({ view: 'map' });
    else if (b?.dataset.jump) scrollTo(b.dataset.jump);
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && store.state.view === view) store.set({ view: 'map' });
  });

  let lastScroll = 0;
  function render() {
    const open = store.state.view === view;
    document.body.classList.toggle('page-open', store.state.view !== 'map');
    if (open === !el.hidden) return;
    if (!open) lastScroll = el.scrollTop;
    el.hidden = !open;
    if (open) {
      const id = startAt();
      if (id) scrollTo(id);
      else el.scrollTop = lastScroll;
      el.querySelector<HTMLElement>('.back')!.focus({ preventScroll: true });
    }
  }
  store.subscribe((_, changed) => { if (changed.has('view')) render(); });
  render();
}
