// Alt, der huskes mellem besøg. Ligger kun i browseren. Nøglen til seneste søgninger er den samme som i den gamle udgave.
const RECENT = 'wordfeud_recent_searches', LAST = 'wordfeud_senest';
const read = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
const write = (k, v) => { try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); } catch { /* privat vindue eller fuldt lager: så huskes det bare ikke */ } };

export function recent() {
  const l = read(RECENT);
  if (!Array.isArray(l)) return [];
  return l.filter((s) => s && typeof s.letters === 'string' && s.letters && s.letters.length <= 15)
    .map((s) => ({ letters: s.letters, boardPattern: typeof s.boardPattern === 'string' ? s.boardPattern.slice(0, 50) : '', timestamp: Number(s.timestamp) || 0 })).slice(0, 5);
}
export function remember(letters, boardPattern) {
  const l = recent().filter((s) => s.letters !== letters || s.boardPattern !== boardPattern);
  write(RECENT, [{ letters, boardPattern, timestamp: Date.now() }, ...l].slice(0, 5));
}
export const forget = () => write(RECENT, null);
export const saveLast = (s) => write(LAST, s && { ...s, at: Date.now() });
export const loadLast = (maxAge) => { const s = read(LAST); return s && typeof s.rack === 'string' && Date.now() - s.at < maxAge ? s : null; };

// Ord, brugeren har meldt som afvist i spillet: { w, at, sent }. De skjules på enheden, også uden net.
const GONE = 'wordfeud_meldt_', KEY = 'wordfeud_ejer';
export const reported = (lang) => { const l = read(GONE + lang); return Array.isArray(l) ? l.filter((x) => x && typeof x.w === 'string' && x.w.length <= 15).slice(0, 500) : []; };
export const saveReported = (lang, l) => write(GONE + lang, l.length ? l : null);
// Ord, ejeren har fjernet for alle. Hentes, når der er net, og gemmes, så de også er væk uden net.
const REMOVED = 'wordfeud_fjernet_', UNDONE = 'wordfeud_fortrudt_';
export const wordList = (l) => (Array.isArray(l) ? l.filter((w) => typeof w === 'string' && w.length >= 2 && w.length <= 15).slice(0, 5000) : []);
export const loadRemoved = (lang) => wordList(read(REMOVED + lang));
export const saveRemoved = (lang, l) => write(REMOVED + lang, l.length ? l : null);
// Ord, ejeren har fortrudt: { w, sent }. De bliver vist igen med det samme og huskes, til listen fra nettet også er rettet.
export const loadUndone = (lang) => { const l = read(UNDONE + lang); return Array.isArray(l) ? l.filter((x) => x && typeof x.w === 'string' && x.w.length <= 15).slice(0, 500) : []; };
export const saveUndone = (lang, l) => write(UNDONE + lang, l.length ? l : null);
// Ejernøglen sættes kun, hvis der ikke er en i forvejen. Så kan et fremmed link hverken skifte eller slette den.
// Siger modtageren, at nøglen er forkert, glemmes den. Så kan et fremmed link heller ikke låse en forkert fast.
const KEY_SHAPE = /^[A-Za-z0-9_-]{32,100}$/;
export const ownerKey = () => { const k = read(KEY); return typeof k === 'string' && KEY_SHAPE.test(k) ? k : ''; };
export const dropOwnerKey = () => write(KEY, null);
export const setOwnerKey = (k) => { if (!ownerKey() && KEY_SHAPE.test(k)) write(KEY, k); };
