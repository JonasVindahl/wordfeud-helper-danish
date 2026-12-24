// Ordbogsformat wf1: ren tekst. Første linje er hoved, derefter ét ord pr. linje.
// Hvert ord skrives som ét tegn for antal fælles begyndelsesbogstaver med forrige ord plus resten af ordet.
// Filen komprimeres med gzip ved build og pakkes ud i browseren.
import { normalizeWord } from './normalize.js';

export const FORMAT = 'wf1';
const BASE = 48;       // "0" betyder ingen fælles bogstaver
const MAX_PREFIX = 60;

// Sorterer efter sprogets eget alfabet, så stabil sortering giver korrekt rækkefølge (dansk: Æ Ø Å til sidst).
export function makeComparator(alphabet) {
  const rank = new Map([...alphabet].map((c, i) => [c, i]));
  const r = (c) => rank.has(c) ? rank.get(c) : 1000 + c.codePointAt(0);
  return (a, b) => {
    const n = Math.min(a.length, b.length);
    for (let i = 0; i < n; i++) if (a[i] !== b[i]) return r(a[i]) - r(b[i]);
    return a.length - b.length;
  };
}

export function encodeDictionary(words, { lang, alphabet, version }) {
  const list = [...new Set(words.map(normalizeWord))].filter(Boolean).sort(makeComparator(alphabet));
  const out = [`${FORMAT}\t${lang}\t${version}\t${list.length}`];
  let prev = '';
  for (const w of list) {
    let p = 0;
    while (p < w.length && p < prev.length && p < MAX_PREFIX && w[p] === prev[p]) p++;
    out.push(String.fromCharCode(BASE + p) + w.slice(p));
    prev = w;
  }
  return out.join('\n') + '\n';
}

// Pakker ud til flade tabeller: ét tal pr. bogstav, startposition pr. ord og en bitmaske over ordets bogstaver.
export function decodeDictionary(text) {
  const nl = text.indexOf('\n');
  const head = nl < 0 ? [] : text.slice(0, nl).split('\t');
  if (head[0] !== FORMAT || head.length !== 4) throw new Error('Ukendt ordbogsformat');
  const count = Number(head[3]);
  if (!Number.isInteger(count) || count < 0 || text.charCodeAt(text.length - 1) !== 10) throw new Error('Ordbogen er ufuldstændig');

  const chars = [], code = new Map();
  const quick = new Uint8Array(1024);                         // hurtigt opslag for almindelige bogstaver
  const codeOf = (u) => {
    if (u < 1024 && quick[u]) return quick[u] - 1;
    let c = code.get(u);
    if (c === undefined) {
      c = chars.length;
      if (c > 254) throw new Error('Ordbogen har for mange forskellige tegn');
      code.set(u, c); chars.push(String.fromCharCode(u));
      if (u < 1024) quick[u] = c + 1;
    }
    return c;
  };
  const start = new Uint32Array(count + 1), mask = new Uint32Array(count);
  let letters = new Uint8Array(Math.max(1024, text.length * 4));
  let pos = 0, i = nl + 1, n = 0, prevStart = 0;
  const end = text.length;
  while (i < end) {
    if (n >= count) throw new Error('Ordbogen har flere ord end angivet');
    const p = text.charCodeAt(i++) - BASE;
    if (p < 0 || p > MAX_PREFIX || p > pos - prevStart) throw new Error('Ordbogen er beskadiget');
    if (pos + 128 > letters.length) { const b = new Uint8Array(letters.length * 2); b.set(letters); letters = b; }
    const s = pos;
    start[n] = s;
    let m = 0;
    for (let k = 0; k < p; k++) { const c = letters[prevStart + k]; letters[pos++] = c; m |= 1 << (c < 31 ? c : 31); }
    for (;;) {
      if (i >= end) throw new Error('Ordbogen er ufuldstændig');
      const u = text.charCodeAt(i++);
      if (u === 10) break;
      if (pos >= letters.length) { const b = new Uint8Array(letters.length * 2); b.set(letters); letters = b; }
      const c = codeOf(u);
      letters[pos++] = c; m |= 1 << (c < 31 ? c : 31);
    }
    mask[n++] = m >>> 0;
    prevStart = s;
  }
  if (n !== count) throw new Error('Ordbogen er ufuldstændig');
  start[n] = pos;
  letters = letters.slice(0, pos);
  return {
    lang: head[1], version: head[2], count, chars, start, mask, letters,
    code: (ch) => { const c = code.get(ch.charCodeAt(0)); return c === undefined ? -1 : c; },
    word(id) { let s = ''; for (let k = start[id]; k < start[id + 1]; k++) s += chars[letters[k]]; return s; },
  };
}
