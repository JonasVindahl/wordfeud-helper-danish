// Laver ejernøglen og den kode, modtageren kender den på, én gang. Intet vises på skærmen.
//   node scripts/noegle.mjs ~/.config/wordfeud
// noegle: til scripts/meldinger.mjs. link: åbnes én gang på din egen telefon og iPad. EJER_HASH: til modtageren.
import { mkdirSync, writeFileSync } from 'node:fs'; import { join, resolve, dirname } from 'node:path'; import { fileURLToPath } from 'node:url'; import { createHash, randomBytes } from 'node:crypto'; import { ORIGIN } from '../src/pages/template.mjs';
const dir = process.argv[2] && resolve(process.argv[2]), repo = join(dirname(fileURLToPath(import.meta.url)), '..'); if (!dir) throw new Error('Skriv en mappe uden for projektet');
if ((dir + '/').startsWith(resolve(repo) + '/')) throw new Error('Mappen skal ligge uden for projektet, så nøglen aldrig kommer med i git');
const key = randomBytes(32).toString('base64url'); mkdirSync(dir, { recursive: true, mode: 0o700 });
for (const [name, text] of [['noegle', key], ['link', `${ORIGIN}/#ejer=${key}`], ['EJER_HASH', createHash('sha256').update(key).digest('hex')]]) writeFileSync(join(dir, name), text, { mode: 0o600, flag: 'wx' });   // wx: overskriver aldrig en nøgle, der er i brug
console.log(`Skrevet i ${dir}: noegle, link og EJER_HASH.`);
