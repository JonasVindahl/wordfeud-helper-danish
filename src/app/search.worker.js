// Al søgning og al håndtering af ordbogen sker her, så skærmen aldrig venter.
import { createSearcher } from '../engine/search.js';
import { LANGS } from '../engine/languages.js';
import { readStored, download, openDictionary, store } from './dictionary.js';

let lang, searcher = null, current = null, saved = false, last = null, hidden = [];
const post = (m) => self.postMessage(m);

function use(dict, meta, stored) {
  searcher = createSearcher(dict, LANGS[lang]); hide();
  current = meta; saved = stored; last = null;
}

// Er et meldt ord væk fra ordbogen, behøver det ikke stå på brugerens egen liste mere
function hide() { if (searcher && hidden.length) { const words = searcher.hide(hidden); if (words.length) post({ t: 'missing', words }); } else searcher?.hide([]); }

async function fetchAndUse(meta, quiet) {
  const bytes = await download(meta, quiet ? null : (p) => post({ t: 'progress', p }));
  const dict = await openDictionary(bytes, meta, lang);
  let why = null;
  try { await store(lang, meta, bytes); } catch (e) { why = e.name === 'QuotaExceededError' ? 'quota' : 'storage'; }
  if (why && quiet) return false;          // en opdatering, der ikke kan gemmes, må ikke fortrænge den gemte
  use(dict, meta, !why);
  post({ t: 'ready', version: meta.version, count: meta.spilbare, saved, why, updated: quiet });
  return true;
}

async function init({ lang: l, meta }) {
  lang = l;
  let found = null;
  try { found = await readStored(lang); } catch { /* ødelagt eller ulæselig: hentes igen nedenfor */ }
  if (found) {
    use(found.dict, found.meta, true);
    post({ t: 'ready', version: found.meta.version, count: found.meta.spilbare, saved: true });
    return;
  }
  if (!meta) { post({ t: 'failed', why: 'withheld' }); return; }
  // Siden kan være ældre end ordbogen på serveren. Så spørges der efter den nyeste.
  try { await fetchAndUse(meta, false); return; } catch { /* prøv den nyeste */ }
  try { await fetchAndUse((await latest()) || meta, false); } catch (e) { post({ t: 'failed', why: navigator.onLine === false ? 'offline' : 'network', detail: String(e.message || e) }); }
}

async function latest() {
  const r = await fetch('/version.json', { cache: 'no-store' });
  return r.ok ? (await r.json()).ordbog?.[lang] || null : null;
}

// Kaldes først, når der allerede kan søges. Fejler noget, sker der ingenting.
async function update() {
  if (!searcher) return;
  try {
    const meta = await latest();
    if (!meta || (saved && meta.sha256 === current.sha256)) return;
    await fetchAndUse(meta, true);
  } catch { /* uden net, afbrudt eller ødelagt: den nuværende ordbog bruges videre */ }
}

self.onmessage = async ({ data: m }) => {
  if (m.t === 'init') await init(m);
  else if (m.t === 'update') await update();
  else if (m.t === 'hide') { hidden = m.words; hide(); }
  else if (m.t === 'q') {
    if (!searcher) return post({ t: 'r', id: m.id, waiting: true });
    const t0 = performance.now();
    last = { id: m.id, res: searcher.search(m.q) };
    post({ t: 'r', id: m.id, total: last.res.total, counts: last.res.counts, items: last.res.slice(0, m.n), ms: performance.now() - t0 });
  } else if (m.t === 'more') {
    if (last?.id === m.id) post({ t: 'more', id: m.id, from: m.from, items: last.res.slice(m.from, m.from + m.n) });
  }
};
