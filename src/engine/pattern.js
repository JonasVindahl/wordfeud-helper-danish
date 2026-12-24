// Brætmønster: bogstav = ligger på brættet, "." = præcis ét felt, "*" = nul eller flere felter.
import { toTiles } from './normalize.js';

export const ONE = '.';
export const MANY = '*';
export const MAX_TOKENS = 20;

export function parsePattern(input, lang) {
  const tokens = [], rejected = [];
  for (const ch of toTiles(input || '', lang.alphabet)) {
    if (/\s/.test(ch)) continue;
    if (ch === MANY) { if (tokens[tokens.length - 1] !== MANY) tokens.push(MANY); }
    else if (ch === ONE || ch === '?' || ch === '_') tokens.push(ONE);
    else if (lang.alphabet.includes(ch)) tokens.push(ch);
    else rejected.push(ch);
  }
  return { tokens: tokens.slice(0, MAX_TOKENS), rejected };
}

export const patternToString = (tokens) => tokens.join('');
export const boardLetters = (tokens) => tokens.filter((t) => t !== ONE && t !== MANY);
// Et mønster uden bogstaver og med kun "*" begrænser ingenting
export const constrains = (tokens) => tokens.some((t) => t !== MANY);

// Matcher hele ordet. Returnerer indeks for de bogstaver, der ligger på brættet, eller null.
// Grådig jokermatch uden regex: kan ikke gå i eksponentiel tid.
export function matchTokens(word, tokens, eq = (a, b) => a === b, one = ONE, many = MANY) {
  let w = 0, t = 0, starT = -1, starW = 0;
  const at = [];
  const marks = [];
  while (w < word.length) {
    const tok = tokens[t];
    if (t < tokens.length && tok === many) { starT = t++; starW = w; marks.length = 0; marks.push(at.length); }
    else if (t < tokens.length && (tok === one || eq(tok, word[w]))) { if (tok !== one) at.push(w); t++; w++; }
    else if (starT >= 0) { t = starT + 1; w = ++starW; at.length = marks[0]; }
    else return null;
  }
  while (tokens[t] === many) t++;
  return t === tokens.length ? at : null;
}
