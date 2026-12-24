// De 37 søgninger, som blev frosset fra den gamle motor, før noget blev ændret. Ordene skal være de samme, bortset fra forskelle, der er skrevet ned her.
import test from 'node:test'; import assert from 'node:assert/strict'; import { createHash } from 'node:crypto'; import { existsSync, readFileSync } from 'node:fs'; import { fileURLToPath } from 'node:url';
import { merge, readList } from '../../scripts/dictionary.mjs'; import { encodeDictionary, decodeDictionary } from '../../src/engine/format.js'; import { createSearcher } from '../../src/engine/search.js'; import { LANGS } from '../../src/engine/languages.js';
const at = (p) => fileURLToPath(new URL('../../' + p, import.meta.url)), list = at('dictionaries/da/words.txt'), old = JSON.parse(readFileSync(at('tests/baseline/old-engine-da.json'), 'utf8'));
// [før, nu]. Den gamle glemte jokere, da den regnede ud, hvor langt et ord må være, og fandt intet, når man kun havde jokere. Den nye finder derfor flere, aldrig færre.
const MORE = { '??': [0, 211], 'TRÆNOE??': [5442, 5569], 'TRÆNOE? *ING*': [194, 197], 'TRÆNOE? *Å*': [185, 197] };
test('37 frosne søgninger', { skip: !existsSync(list) && 'ordlisten er ikke her' }, () => {
  const S = createSearcher(decodeDictionary(encodeDictionary(merge(readList(list), [], []).words, { lang: 'da', alphabet: LANGS.da.alphabet, version: 't' })), LANGS.da), seen = {}; let points = 0;
  for (const c of old.cases) { const f = c.filters, b = f.boardPattern, from = f.lengthMode === 'exact' ? f.exactLength : f.minLength || 0, to = f.lengthMode === 'exact' ? f.exactLength : f.maxLength || (from ? 15 : 0);
    const r = S.search({ rack: c.letters, pattern: b, min: from || undefined, max: to || undefined, sort: f.sortBy }), got = r.slice(0, r.total), sum = createHash('sha256').update(got.map((x) => x.word).sort().join('\n')).digest('hex'), name = [c.letters, b, from && `${from} til ${to}`, f.sortBy && f.sortBy !== 'score' && f.sortBy].filter(Boolean).join(' ');
    if (sum !== c.set_sha256) seen[name] = [c.count, got.length];
    // Point uden joker og uden de 40 for alle syv brikker skal være præcis som før
    for (const [w, p, j] of c.top) { const x = got.find((y) => y.word === w); assert.ok(x, `${name}: ${w} mangler`); if (!j && x.score < 40) { assert.equal(x.score, p, `${name}: ${w}`); points++; } } }
  assert.deepEqual(seen, MORE); assert.ok(points > 100, points + ' point sammenlignet'); });
