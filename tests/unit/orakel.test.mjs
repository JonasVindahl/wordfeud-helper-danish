// En anden, langsom udregning, som ikke deler kode med motoren: tekst, regex og en almindelig optælling. Den skal give samme ord og samme point.
// Antal søgninger: ORAKEL=400 node --test tests/unit/orakel.test.mjs
import test from 'node:test'; import assert from 'node:assert/strict'; import { existsSync, readFileSync } from 'node:fs';
import { encodeDictionary, decodeDictionary } from '../../src/engine/format.js'; import { createSearcher } from '../../src/engine/search.js'; import { LANGS } from '../../src/engine/languages.js';
const root = new URL('../../', import.meta.url), file = (p) => new URL(p, root), lines = (p) => readFileSync(file(p), 'utf8').split(/\r?\n/).map((x) => x.trim()).filter((x) => x && !x.startsWith('#')).map((x) => x.normalize('NFC').toUpperCase());
const V = JSON.parse(readFileSync(file('docs/redesign/tile-values.json'), 'utf8')).da.values, ABC = 'ABCDEFGHIJKLMNOPQRSTUVWXYZÆØÅ';
// Et fast frø, så en fejl kan gentages
let seed = 20261224; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 2 ** 32; }, pick = (s) => s[Math.floor(rnd() * s.length)];
const BAG = 'AAAAAAABBBBCCDDDDDEEEEEEEEEFFFGGGHHIIIIJJKKKKLLLLLMMMNNNNNNNOOOOOPPRRRRRRRSSSSSSTTTTTTUUUVVVXYYZÆÆØØÅÅ';
const slow = (words, rack, pattern) => { const own = [...rack], rx = new RegExp('^' + [...(pattern || '*')].map((c) => (c === '*' ? '.*' : c === '.' ? '.' : c)).join('') + '$'), fixed = [...pattern].filter((c) => c !== '*' && c !== '.'), out = new Map();
  for (const w of words) { if (w.length < 2 || w.length > 15 || w.length <= fixed.length || w.length > own.length + fixed.length || !rx.test(w)) continue;
    const need = [...w]; for (const c of fixed) need.splice(need.indexOf(c), 1);
    const left = [...own]; let score = fixed.reduce((a, c) => a + (V[c] || 0), 0), ok = true, wild = 0;
    for (const c of need) { const i = left.indexOf(c); if (i >= 0) { left.splice(i, 1); score += V[c] || 0; } else { wild++; if (!ABC.includes(c)) ok = false; } }
    if (!ok || wild > own.filter((c) => c === '?').length) continue;
    if (own.length === 7 && need.length === 7) score += 40;
    out.set(w, score); } return out; };
test('samme ord og point som en uafhængig udregning', { skip: !existsSync(file('dictionaries/da/words.txt')) && 'ordlisten er ikke her' }, (t) => {
  const gone = new Set(lines('dictionaries/da/excluded.txt')), words = [...new Set([...lines('dictionaries/da/words.txt'), ...lines('dictionaries/da/added.txt')])].filter((w) => !gone.has(w));
  const S = createSearcher(decodeDictionary(encodeDictionary(words, { lang: 'da', alphabet: LANGS.da.alphabet, version: 't' })), LANGS.da), n = +process.env.ORAKEL || 40; let hits = 0, empty = 0, wild = 0, board = 0;
  for (let q = 0; q < n; q++) {
    const size = q % 3 ? 7 : 2 + Math.floor(rnd() * 8); let rack = ''; for (let i = 0; i < size; i++) rack += rnd() < 0.08 ? '?' : pick(BAG);
    let pattern = ''; if (q % 2) { const w = pick(words), a = Math.floor(rnd() * w.length), b = Math.min(w.length, a + 1 + Math.floor(rnd() * 3)); pattern = (rnd() < 0.5 ? '*' : '.'.repeat(a)) + [...w.slice(a, b)].map((c) => (rnd() < 0.25 ? '.' : c)).join('') + (rnd() < 0.7 ? '*' : ''); pattern = pattern.replace(/[^A-ZÆØÅ.*]/g, '.').replace(/\*+/g, '*').slice(0, 20); }
    if (rack.includes('?')) wild++; if (pattern) board++;
    const want = slow(words, rack, pattern), r = S.search({ rack, pattern }), got = r.slice(0, r.total), name = `${rack} | ${pattern}`;
    assert.equal(got.length, want.size, `${name}: antal`); let last = Infinity;
    for (const g of got) { assert.equal(g.score, want.get(g.word), `${name}: ${g.word}`); assert.ok(g.score <= last, `${name}: rækkefølge`); last = g.score; }
    // Hvert bogstav er enten bræt, joker eller en brik, man har
    for (const g of got.slice(0, 200)) { const mine = [...rack].filter((c) => c !== '?'); [...g.word].forEach((c, i) => { if (g.boardAt.includes(i) || g.jokerAt.includes(i)) return; const k = mine.indexOf(c); assert.ok(k >= 0, `${name}: ${g.word}, ${c} er hverken bræt, joker eller brik`); mine.splice(k, 1); }); assert.equal(g.jokerAt.length, g.jokers, `${name}: ${g.word} jokere`); }
    hits += got.length; if (!got.length) empty++; }
  t.diagnostic(`${n} søgninger, ${hits} ord sammenlignet, ${wild} med joker, ${board} med mønster, ${empty} uden svar`); });
