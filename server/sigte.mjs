// En sigte over ordbogen, så modtageren kan kende et ord uden at pakke hele ordbogen ud. Den siger altid ja til et ord, der står i ordbogen,
// og ja ved en fejl til omkring 1 ud af 1.700 andre. Det gør intet: et ord, der ikke findes, kan hverken skjules eller skrives i listen.
import { createHash } from 'node:crypto';
const BITS = 16;
const places = (word, size) => { const h = createHash('sha256').update(word).digest(); return Array.from({ length: 8 }, (_, i) => h.readUInt32LE(i * 4) % size); };
export function makeSieve(words) { const b = new Uint8Array(Math.max(8, words.length * BITS / 8)); for (const w of words) for (const p of places(w, b.length * 8)) b[p >> 3] |= 1 << (p & 7); return b; }
export const inSieve = (b, word) => !!b?.length && places(word, b.length * 8).every((p) => b[p >> 3] & (1 << (p & 7)));
