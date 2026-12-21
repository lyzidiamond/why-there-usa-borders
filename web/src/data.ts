// Shapes of the files written by scripts/build-web-data.mjs, and loading them.
import type { FeatureCollection, LineString, MultiLineString } from 'geojson';

/** A passage from a book, shown verbatim. */
export interface Quote { text: string; source: string; page: string }

export interface Story {
  id: string;
  name: string;
  pair: string;
  border_id: string;
  kind: 'interstate' | 'international' | 'coast';
  states: string[];
  state_codes: string[];
  country: string | null;
  category: string;
  length_km: number;
  // absent for borders not yet researched
  physical?: { type: string; name: string };
  established?: string;
  agreements?: string[];
  summary?: string;
  points?: string[];
  quotes?: Quote[]; // shown above the generated summary and points
  commentary?: string; // written by the site's author
  tags?: string[];
  sources?: string[];
}

export interface Agreement {
  id: string;
  name: string;
  date: string;
  type: string;
  summary?: string;
  quotes: Quote[];
  commentary?: string;
  segments: string[];
}

export interface Category { key: string; label: string; color: string }

export interface Stories {
  segments: Record<string, Story>;
  agreements: Record<string, Agreement>;
  categories: Category[];
  tags: { tag: string; count: number }[];
  states: { code: string; name: string }[];
}

export type Segments = FeatureCollection<LineString | MultiLineString, { id: string; name: string; category: string }>;
export interface StateLabel { code: string; at: [number, number] }

export const dataUrl = (name: string) => new URL(`${import.meta.env.BASE_URL}data/${name}`, location.href).href;

async function get<T>(name: string): Promise<T> {
  const res = await fetch(dataUrl(name));
  if (!res.ok) throw new Error(`Could not load ${name} (${res.status}). Run \`npm run data\`.`);
  return res.json();
}

export const loadAll = () => Promise.all([get<Stories>('stories.json'), get<Segments>('segments.geojson'), get<StateLabel[]>('labels.json')]);

// ---- small helpers shared by the UI ----

export const PENDING_COLOR = '#9AA0A8';

export const year = (d: string | undefined) => (d ? String(d).slice(0, 4) : '');

const PROPER = /\b(britain|spain|mexico|mormon)\b/g;
export const tagLabel = (t: string) => {
  const s = t.replace(/-/g, ' ').replace(PROPER, w => w.charAt(0).toUpperCase() + w.slice(1));
  return s.charAt(0).toUpperCase() + s.slice(1);
};

export const AGREEMENT_TYPES: Record<string, string> = {
  treaty: 'Treaties',
  charter: 'Royal charters & grants',
  act: 'Acts of Congress & statehood',
  ordinance: 'Ordinances',
  compact: 'Interstate compacts',
  court_case: 'Court cases',
  survey: 'Surveys',
};

export const AGREEMENT_TYPE_SINGULAR: Record<string, string> = {
  treaty: 'Treaty', charter: 'Charter', act: 'Act', ordinance: 'Ordinance', compact: 'Compact', court_case: 'Court case', survey: 'Survey',
};

export function esc(s: string): string {
  return s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
}

export const quotesHtml = (quotes: Quote[]) => quotes.map(q => `
  <figure class="quote"><blockquote>${esc(q.text)}</blockquote><figcaption>${esc(q.source)}, ${/[–,-]/.test(q.page) ? 'pp.' : 'p.'} ${esc(q.page)}</figcaption></figure>`).join('');

/** An agreement's text: quotes, then the author's commentary, then the generated summary. */
export const agreementText = (a: Agreement, cls = '', withQuotes = true) => (withQuotes ? quotesHtml(a.quotes) : '')
  + [a.commentary, a.summary].filter(Boolean).map(t => `<p class="${cls}">${esc(t!)}</p>`).join('');
