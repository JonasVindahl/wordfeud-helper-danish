// Søgning i den udpakkede ordbog. Kører i en worker, men er ren og kan testes i Node.
import { normalizeRack } from './normalize.js';
import { makeComparator } from './format.js';
import { parsePattern, matchTokens, boardLetters, constrains, ONE, MANY } from './pattern.js';

export const MIN_LEN = 2, MAX_LEN = 15, RACK = 7, ALL_TILES = 40;   // wordfeud.com/wf/help: 40 point for alle syv brikker
const popcount = (x) => { x -= (x >>> 1) & 0x55555555; x = (x & 0x33333333) + ((x >>> 2) & 0x33333333); return (((x + (x >>> 4)) & 0x0f0f0f0f) * 0x01010101) >>> 24; };
const bit = (c) => 1 << (c < 31 ? c : 31);

export function createSearcher(dict, lang) {
  const N = dict.chars.length;
  const value = Uint8Array.from(dict.chars, (c) => lang.values[c] ?? 0);
  const isTile = Uint8Array.from(dict.chars, (c) => (lang.alphabet.includes(c) ? 1 : 0));
  const have = new Int8Array(N), left = new Int8Array(N);
  const { start, mask, letters, count } = dict;

  // Ord, brugeren har meldt. De tælles ikke med og vises ikke. Svarer med dem, ordbogen slet ikke har.
  const hidden = new Uint8Array(count), order = makeComparator(lang.alphabet);
  function hide(words) {
    hidden.fill(0); const missing = [];
    for (const w of words) {                                   // ordbogen er sorteret, så hvert opslag er omkring 19 skridt
      let lo = 0, hi = count - 1, at = -1;
      while (lo <= hi && at < 0) { const mid = (lo + hi) >> 1, c = order(dict.word(mid), w); if (c === 0) at = mid; else if (c < 0) lo = mid + 1; else hi = mid - 1; }
      if (at < 0) missing.push(w); else hidden[at] = 1;
    }
    return missing;
  }

  function search({ rack, pattern = '', min = MIN_LEN, max = MAX_LEN, lens = null, sort = 'score' }) {
    const r = normalizeRack(rack, lang);
    const { tokens } = parsePattern(pattern, lang);
    const own = r.letters.length + r.jokers;
    const counts = new Array(MAX_LEN + 1).fill(0);
    const empty = result([], sort, null, false, counts);
    if (!own) return empty;

    // Bogstaver, som slet ikke findes i ordbogen, kan ikke bruges. Er de på brættet, er der intet svar.
    have.fill(0);
    let avail = 0;
    const board = boardLetters(tokens);
    for (const ch of r.letters) { const c = dict.code(ch); if (c >= 0) { have[c]++; avail |= bit(c); } }
    const usePattern = constrains(tokens);
    const codes = [];
    for (const t of tokens) {
      if (t === ONE) codes.push(-1); else if (t === MANY) codes.push(-2);
      else { const c = dict.code(t); if (c < 0) return empty; codes.push(c); }
    }
    let must = 0;
    for (const b of board) { const c = dict.code(b); have[c]++; avail |= bit(c); must |= bit(c); }

    const lo = Math.max(MIN_LEN, min || MIN_LEN, board.length + 1);
    const hi = Math.min(MAX_LEN, max || MAX_LEN, own + board.length);
    const notAvail = ~avail;
    const hits = [];
    for (let id = 0; id < count; id++) {
      const m = mask[id];
      if ((m & must) !== must || hidden[id]) continue;
      const miss = m & notAvail;
      if (miss !== 0 && popcount(miss) > r.jokers) continue;
      const a = start[id], b = start[id + 1], len = b - a;
      if (len < lo || len > hi) continue;
      let need = 0, score = 0, ok = true;
      for (let k = a; k < b; k++) left[letters[k]] = have[letters[k]];
      for (let k = a; k < b; k++) {
        const c = letters[k];
        if (left[c] > 0) { left[c]--; score += value[c]; }
        else if (++need > r.jokers || !isTile[c]) { ok = false; break; }
      }
      if (!ok) continue;
      if (usePattern && !matchTokens(letters.subarray(a, b), codes, undefined, -1, -2)) continue;
      counts[len]++;                                       // tælles før længdevalget, så rækken med længder viser, hvad der findes
      if (lens && lens.length && !lens.includes(len)) continue;
      const bingo = own === RACK && len - board.length === RACK;
      if (bingo) score += ALL_TILES;
      hits.push({ id, score, jokers: need, len, bingo });
    }
    return result(hits, sort, codes, usePattern, counts);
  }

  function result(hits, sort, codes, usePattern, counts) {
    if (sort === 'length') hits.sort((a, b) => b.len - a.len || b.score - a.score || a.jokers - b.jokers || a.id - b.id);
    else if (sort === 'alpha') hits.sort((a, b) => a.id - b.id);
    else hits.sort((a, b) => b.score - a.score || a.jokers - b.jokers || a.len - b.len || a.id - b.id);
    return { total: hits.length, counts, slice: (from, to) => hits.slice(from, to).map((h) => detail(h, codes, usePattern)), hits };
  }

  // Finder hvilke pladser i ordet der er bræt, joker eller egne brikker
  function detail(h, codes, usePattern) {
    const a = start[h.id], w = letters.subarray(a, start[h.id + 1]);
    const boardAt = usePattern ? matchTokens(w, codes, undefined, -1, -2) : [];
    const jokerAt = [];
    if (h.jokers) {
      left.set(rackOnly(codes));
      const onBoard = new Set(boardAt);
      for (let k = 0; k < w.length; k++) if (!onBoard.has(k)) { if (left[w[k]] > 0) left[w[k]]--; else jokerAt.push(k); }
    }
    return { word: dict.word(h.id), score: h.score, jokers: h.jokers, bingo: !!h.bingo, boardAt, jokerAt };
  }
  function rackOnly(codes) {
    const x = Int8Array.from(have);
    if (codes) for (const c of codes) if (c >= 0) x[c]--;
    return x;
  }
  return { search, hide, dict };
}
