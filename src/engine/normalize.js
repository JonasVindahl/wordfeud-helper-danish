// Fælles normalisering. Bruges både af ordbogsbuildet og af søgningen, så de aldrig kan være uenige.
export const JOKER_CHARS = '?_*';

export function normalizeWord(s) {
  return String(s).normalize('NFC').trim().toUpperCase().normalize('NFC');
}

// Skriver et ord med de brikker, sproget har. É lægges som E og portugisisk Ã som A, fordi der ingen brik er til dem.
// Har sproget brikken (Å, Ç), bliver den stående. Det gælder både ordbogen og det, spilleren skriver.
export function toTiles(s, alphabet) {
  let out = '';
  for (const c of normalizeWord(s)) {
    let x = c;
    if (!alphabet.includes(c)) { const d = [...c.normalize('NFD')]; while (d.length > 1 && !alphabet.includes(d.join('').normalize('NFC'))) d.pop(); const base = d.join('').normalize('NFC'); if (alphabet.includes(base)) x = base; }
    out += x;
  }
  return out;
}

// Deler det, spilleren har skrevet, i bogstaver, jokere og tegn, der ikke findes som brikker.
export function normalizeRack(input, lang) {
  let letters = '', jokers = 0;
  const rejected = [];
  for (const ch of toTiles(input, lang.alphabet)) {
    if (JOKER_CHARS.includes(ch)) jokers++;
    else if (/\s/.test(ch)) continue;
    else if (lang.alphabet.includes(ch)) letters += ch;
    else rejected.push(ch);
  }
  return { letters, jokers, rejected };
}
