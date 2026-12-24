// Alt, der huskes mellem besøg. Ligger kun i browseren.
const LAST = 'wordfeud_senest';
const read = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
const write = (k, v) => { try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); } catch { /* privat vindue eller fuldt lager: så huskes det bare ikke */ } };

export const saveLast = (s) => write(LAST, s && { ...s, at: Date.now() });
export const loadLast = (maxAge) => { const s = read(LAST); return s && typeof s.rack === 'string' && Date.now() - s.at < maxAge ? s : null; };

// Ord, brugeren har rapporteret: { w, at, sent, k }. De skjules på enheden, også uden net. k er en tilfældig kode, ny for hvert ord. Med den kan enheden fortryde for alle.
const GONE = 'wordfeud_meldt_';
export const code = () => [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, '0')).join('');
export const reported = (lang) => { const l = read(GONE + lang); return Array.isArray(l) ? l.filter((x) => x && typeof x.w === 'string' && x.w.length <= 15).slice(0, 500) : []; };
export const saveReported = (lang, l) => write(GONE + lang, l.length ? l : null);
// Ord, der er fjernet for alle. Hentes, når der er net, og gemmes, så de også er væk uden net.
const REMOVED = 'wordfeud_fjernet_', UNDONE = 'wordfeud_fortrudt_';
export const wordList = (l) => (Array.isArray(l) ? l.filter((w) => typeof w === 'string' && w.length >= 2 && w.length <= 15).slice(0, 5000) : []);
export const loadRemoved = (lang) => wordList(read(REMOVED + lang));
export const saveRemoved = (lang, l) => write(REMOVED + lang, l.length ? l : null);
// Ord, brugeren har fortrudt: { w, sent, k }. De bliver vist igen med det samme og huskes, til listen fra nettet også er rettet.
export const loadUndone = (lang) => { const l = read(UNDONE + lang); return Array.isArray(l) ? l.filter((x) => x && typeof x.w === 'string' && x.w.length <= 15).slice(0, 500) : []; };
export const saveUndone = (lang, l) => write(UNDONE + lang, l.length ? l : null);
for (const k of ['wordfeud_ejer', 'wordfeud_recent_searches']) write(k, null);                       // to gamle nøgler, som siden ikke bruger mere
