// Fjerner meldte ord fra ordbogen på én gang, så de ikke skal skrives ind i hånden.
//   node scripts/meldinger.mjs --fra liste.txt            ord kopieret fra "Ord, du har rapporteret" i appen, ét pr. linje
//   node scripts/meldinger.mjs --modtager https://siden --noegle fil     ord fra modtageren på nettet. Dine egne er valgt på forhånd, andres vises med opslag i Retskrivningsordbogen
//   node scripts/meldinger.mjs --base meldinger.sqlite    det samme fra en base på egen maskine
//     --godkend ORD,ORD   eller   --godkend-alle          vælg også andres
//     --afvis ORD,ORD     eller   --afvis-alle            smid andres væk. Er ordet fjernet for alle, kommer det tilbage
// På nettet gør --godkend, at ordet er fjernet for altid, og at kun du kan fortryde. Ordene skrives også i excluded.txt, så de er ude af ordbogen næste gang, der bygges.
// Uden --skriv vises kun, hvad der ville ske. --sprog da (standard). --mange: tillad over 50 ord på én gang.
//
// Sikkerhed: et meldt ord er kun en tekst, der slås op. Der skrives aldrig andet i excluded.txt end ord, som allerede står i ordbogen,
// og intet af det meldte bliver til en kommando, en sti eller en del af en forespørgsel. Alt andet tælles og smides væk uden at blive vist.
import { readFileSync, appendFileSync, readdirSync, lstatSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { merge, readList } from './dictionary.mjs';
import { toTiles } from '../src/engine/normalize.js';
import { LANGS } from '../src/engine/languages.js';

export function plan({ words, excluded, own = [], others = [], approve = [], approveAll = false, lang = 'da' }) {
  const have = new Set(merge(words, [], excluded, LANGS[lang].alphabet).words), abc = LANGS[lang].alphabet;
  // Hvert tegn skal selv være ét bogstav, der kan lægges. Så kan fx ß ikke blive til SS undervejs, men É må gerne blive til E.
  const letter = (c) => { const u = c.toUpperCase(); return [...u].length === 1 && (c === u || c === u.toLowerCase()) && abc.includes(toTiles(u, abc)); };
  const N = (l) => [...new Set(l.filter((w) => typeof w === 'string').map((w) => w.trim().normalize('NFC')).filter((w) => [...w].length >= 2 && [...w].length <= 15 && [...w].every(letter)).map((w) => toTiles(w, abc)))];
  const mine = N(own), theirs = N(others), chosen = new Set(N(approve)), wanted = [...new Set([...mine, ...theirs.filter((w) => approveAll || chosen.has(w))])];
  return { dropped: own.length + others.length - own.filter((w) => N([w]).length).length - others.filter((w) => N([w]).length).length, take: wanted.filter((w) => have.has(w)), unknown: wanted.filter((w) => !have.has(w)), waiting: theirs.filter((w) => have.has(w) && !wanted.includes(w)), stale: theirs.filter((w) => !have.has(w)) };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const arg = (n) => { const i = process.argv.indexOf('--' + n), v = i < 0 ? '' : process.argv[i + 1] || ''; if (i >= 0 && (!v || v.startsWith('--'))) throw new Error(`--${n} mangler en værdi`); return v; }, has = (n) => process.argv.includes('--' + n), list = (n) => arg(n).split(',').filter(Boolean);
  const lang = arg('sprog') || 'da'; if (!Object.hasOwn(LANGS, lang)) throw new Error('Kender ikke sproget');
  const dir = join(arg('ordlister') || join(dirname(fileURLToPath(import.meta.url)), '../dictionaries'), lang), file = join(dir, 'excluded.txt');
  if (!readdirSync(dir).includes('words.txt')) throw new Error('Der er ingen ordliste i ' + dir);
  if (!lstatSync(file).isFile()) throw new Error('excluded.txt skal være en almindelig fil, ikke en genvej');
  let own = [], others = [], rows = [], store = null, net = null;
  if (arg('modtager')) {
    const at = new URL(arg('modtager')).origin, key = readFileSync(arg('noegle') || '', 'utf8').trim(), post = async (ord, more) => (await fetch(at + '/api/meld', { method: 'POST', headers: { origin: at, 'content-type': 'application/json', 'x-ejer': key }, body: JSON.stringify({ ord, sprog: lang, ...more }) })).status;
    const r = await fetch(`${at}/api/meld?sprog=${lang}&ko`, { headers: { 'x-ejer': key } }); if (r.status === 403) throw new Error('Nøglen passer ikke, eller der er prøvet for mange gange i dag'); if (!r.ok) throw new Error('Modtageren svarede ' + r.status);
    rows = (await r.json()).filter((x) => typeof x?.ord === 'string'); net = { remove: (w) => post(w), drop: (w) => post(w, { fortryd: true }) };
  }
  if (arg('fra')) own = readList(arg('fra'));
  if (arg('base')) { lstatSync(arg('base')); const { openStore } = await import('../server/sqlite.mjs'); store = openStore(arg('base')); rows = store.list(lang); }
  if (rows.length) { own.push(...rows.filter((x) => x.ejer).map((x) => x.ord)); others = rows.filter((x) => !x.ejer).map((x) => x.ord); }
  const p = plan({ words: [...readList(join(dir, 'words.txt')), ...readList(join(dir, 'added.txt'))], excluded: readList(file), own, others, approve: list('godkend'), approveAll: has('godkend-alle'), lang });
  const reject = has('afvis-alle') ? p.waiting : plan({ words: p.waiting, excluded: [], own: list('afvis'), lang }).take, left = p.waiting.filter((w) => !reject.includes(w));
  for (const w of left) console.log(`${rows.find((x) => x.ord === w)?.vaek ? 'fjernet' : 'venter '} ${w.padEnd(16)} ${rows.find((x) => x.ord === w)?.antal ?? 1} meldinger  https://ro.dsn.dk/?query=${encodeURIComponent(w.toLocaleLowerCase(lang))}`);
  if (p.dropped) console.log(`${p.dropped} linjer var ikke ord og er smidt væk.`);
  if (p.unknown.length) console.log(`Ikke i ordbogen eller allerede fjernet: ${p.unknown.join(', ')}`);
  if (p.take.length > 50 && !has('mange')) throw new Error(`${p.take.length} ord på én gang ligner en fejl. Kør igen med --mange, hvis det er meningen.`);
  console.log(`${p.take.length} ord fjernes: ${p.take.join(', ') || 'ingen'}. ${reject.length} afvises. ${left.length} fra siden står, som de er.`);
  if (!has('skriv')) console.log('Intet er ændret endnu. Kør igen med --skriv.');
  else {
    if (p.take.length) { const old = readFileSync(file, 'utf8'); appendFileSync(file, (old.endsWith('\n') || !old ? '' : '\n') + p.take.join('\n') + '\n'); console.log(`Skrevet i ${file}. Byg igen med node scripts/build.mjs`); }
    store?.remove(lang, [...p.take, ...reject, ...p.unknown, ...p.stale]);
    // På nettet bliver ordet stående som fjernet, så det også er væk hos dem, der endnu ikke har fået den nye ordbog
    if (net) { const theirs = new Set(others); for (const [words, f] of [[p.take.filter((w) => theirs.has(w)), net.remove], [[...reject, ...p.stale], net.drop]]) for (const w of words) { const c = await f(w); if (c !== 204) throw new Error(`Modtageren svarede ${c} til ${w}.${c === 429 ? ' Dagens loft er nået. Kør igen i morgen.' : ''}`); } }
  }
  store?.close();
}
