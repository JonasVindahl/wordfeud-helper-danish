// Bygger ordlisten for ét sprog: words.txt + added.txt - excluded.txt. Fjernelser kommer altid sidst.
// Ord skrives med de brikker, sproget har, så NÃO og NAO er samme ord (toTiles). Kildelisten ændres aldrig.
import { readFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { gzipSync, constants } from 'node:zlib';
import { join } from 'node:path';
import { normalizeWord, toTiles } from '../src/engine/normalize.js';
import { encodeDictionary, decodeDictionary } from '../src/engine/format.js';
import { LANGS } from '../src/engine/languages.js';

export const sha256 = (b) => createHash('sha256').update(b).digest('hex');
export const readList = (file) => (existsSync(file) ? readFileSync(file, 'utf8').split(/\r?\n/).map((l) => l.trim()).filter((l) => l && !l.startsWith('#')) : []);

// Kan ordet ligge på et bræt: 2 til 15 bogstaver, som alle er brikker eller kan være joker?
export const canLay = (w, alphabet) => w.length > 1 && w.length < 16 && [...w].every((c) => alphabet.includes(c));

export function merge(base, added, excluded, alphabet = LANGS.da.alphabet) {
  const N = (l) => l.map((w) => toTiles(w, alphabet)).filter(Boolean);
  const b = N(base), a = N(added), x = N(excluded), asWritten = new Set(base.map(normalizeWord).filter(Boolean)).size;
  const words = new Set(b), report = { base: b.length, dubletter: b.length - asWritten, sammeBrikker: asWritten - words.size, tilføjet: [], fandtesAllerede: [], fjernet: [], fandtesIkke: [], konflikt: [], mistænkelige: [] };
  for (const w of new Set(a)) {
    if (!/^\p{L}+$/u.test(w)) report.mistænkelige.push(w);
    if (words.has(w)) report.fandtesAllerede.push(w); else { words.add(w); report.tilføjet.push(w); }
  }
  const add = new Set(a);
  for (const w of new Set(x)) {
    if (add.has(w)) report.konflikt.push(w);                    // står begge steder: fjernes, men nævnes
    if (words.delete(w)) report.fjernet.push(w); else report.fandtesIkke.push(w);
  }
  report.total = words.size;
  return { words: [...words], report };
}

export function buildDictionary(dir, lang, alphabet) {
  const { words, report } = merge(readList(join(dir, 'words.txt')), readList(join(dir, 'added.txt')), readList(join(dir, 'excluded.txt')), alphabet);
  const version = sha256([...words].sort().join('\n')).slice(0, 12);      // samme ord giver altid samme version
  const text = encodeDictionary(words, { lang, alphabet, version });
  const back = decodeDictionary(text), want = new Set(words);
  if (back.count !== want.size) throw new Error(`${lang}: ${back.count} ord efter pakning, ventede ${want.size}`);
  for (let i = 0; i < back.count; i++) if (!want.has(back.word(i))) throw new Error(`${lang}: ${back.word(i)} opstod under pakning`);
  const sum = sha256(text), bytes = gzipSync(text, { level: 9, strategy: constants.Z_DEFAULT_STRATEGY });
  bytes[9] = 255;                                                        // styresystem-feltet i gzip varierer mellem maskiner
  return { bytes, report, words: words.filter((w) => canLay(w, alphabet)), meta: { url: `/ordbog/${lang}.${sum.slice(0, 12)}.wfd`, sha256: sum, version, count: back.count, spilbare: words.reduce((n, w) => n + canLay(w, alphabet), 0), bytes: bytes.length } };
}
