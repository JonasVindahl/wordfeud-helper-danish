// node scripts/build.mjs           -> dist/        til udgivelse. Ordlister uden afklarede rettigheder udelades.
// node scripts/build.mjs --lokal   -> dist-lokal/  kun til brug på egen maskine. Alle ordlister er med.
import { mkdirSync, rmSync, readFileSync, writeFileSync, cpSync, existsSync, readdirSync, statSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Script } from 'node:vm';
import { buildDictionary, sha256 } from './dictionary.mjs';
import { bundle } from './bundle.mjs';
import { makeSieve } from '../server/sigte.mjs';
import { LANGS } from '../src/engine/languages.js';
import { pages } from '../src/pages/index.mjs';
import { ORIGIN } from '../src/pages/template.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const arg = (n) => { const i = process.argv.indexOf(n); return i < 0 ? null : process.argv[i + 1]; };
const local = process.argv.includes('--lokal');
const out = arg('--ud') || join(root, local ? 'dist-lokal' : 'dist'), dicts = arg('--ordlister') || join(root, 'dictionaries');
rmSync(out, { recursive: true, force: true });
const files = [];                                   // [adresse, sha256 eller null for sider, sprog eller null for det, alle sprog bruger]
const langOf = (u) => (/\/$|manifest\.webmanifest$/.test(u) ? /^\/(\w\w)\//.exec(u)?.[1] || 'da' : null);
const put = (url, body, precache = true) => { const f = join(out, url.endsWith('/') ? url + 'index.html' : url); mkdirSync(dirname(f), { recursive: true }); writeFileSync(f, body); if (precache) files.push([url, /\.html$|\/$/.test(url) ? null : sha256(body), langOf(url)]); return url; };
const hashed = (name, ext, body) => { if (ext === 'js') new Script(body, { filename: name }); return put(`/app/${name}.${sha256(body).slice(0, 10)}.${ext}`, body); };   // et script, der ikke kan læses, stopper bygningen
const src = (p) => readFileSync(join(root, 'src', p));

// --meld=/api/meld slår afsendelse af meldte ord til. Uden den skjules ord kun på enheden, og siden sender intet.
const meld = process.argv.find((x) => x.startsWith('--meld='))?.slice(7) || null;
// afklaret: licensen er fundet og læst. ejerens valg: licensen er ikke bekræftet, men ejeren har besluttet at bruge listen. Alt andet udelades.
const CLEARED = ['afklaret', 'ejerens valg'];
const ordbog = {}, withheld = [];
for (const lang of Object.keys(LANGS)) {
  const dir = join(dicts, lang); if (!existsSync(join(dir, 'words.txt'))) continue;
  const info = JSON.parse(readFileSync(join(dir, 'kilde.json'), 'utf8'));
  if (!local && !CLEARED.includes(info.rettigheder)) { withheld.push(lang); continue; }
  const d = buildDictionary(dir, lang, LANGS[lang].alphabet), r = d.report;
  put(d.meta.url, d.bytes, false); if (meld) put(d.meta.url.replace(/\.wfd$/, '.sigte'), makeSieve(d.words), false);   // sigten hentes kun af modtageren
  ordbog[lang] = { ...d.meta, kilde: info.kreditering };
  console.log(`${lang}: ${r.base} ord ind, ${r.tilføjet.length} tilføjet, ${r.fjernet.length} fjernet, ${r.total} ud (${d.meta.spilbare} kan ligge på et bræt${r.sammeBrikker ? `, ${r.sammeBrikker} faldt sammen uden accent` : ''}), ${d.bytes.length} byte` + ['konflikt', 'fandtesAllerede', 'fandtesIkke', 'mistænkelige'].filter((k) => r[k].length).map((k) => `\n   ${k}: ${r[k].slice(0, 20).join(', ')}`).join(''));
}
const a = { meld, keys: Object.fromEntries(Object.entries(LANGS).map(([l, x]) => [l, x.keys])) };
a.tekst = hashed('tekst', 'woff2', src('fonts/' + JSON.parse(src('fonts/valgt.json')).fil)); 
const css = src('app/app.css').toString().replace('TEKST', a.tekst);
a.css = hashed('app', 'css', css); [a.light, a.dark] = [...css.matchAll(/--zone:(#\w+)/g)].map((m) => m[1]);
a.worker = hashed('ordsoegning', 'js', bundle(join(root, 'src/app/search.worker.js')));
a.foer = hashed('foer', 'js', bundle(join(root, 'src/app/foer.js')));
a.app = hashed('app', 'js', bundle(join(root, 'src/app/app.js')));
a.site = hashed('side', 'js', bundle(join(root, 'src/app/site.js')));
a.ikoner = {};                                       // ikonerne har faste navne, så summen står i adressen. Så kan et led foran serveren ikke blive ved med at vise et gammelt
for (const f of readdirSync(join(root, 'static'), { recursive: true }).sort()) { const p = join(root, 'static', f); if (!statSync(p).isFile()) continue; const body = readFileSync(p); put('/' + f, body, /\.svg$/.test(f)); if (/\.(png|svg|ico)$/.test(f)) a.ikoner['/' + f] = `/${f}?v=${sha256(body).slice(0, 10)}`; }  // alle billeder og ikoner får kontrolsum i adressen, så et led foran serveren ikke viser gamle filer
// Mærket skifter, når noget i appen skifter, men ikke når kun en ordbog gør.
const draft = pages({ a: { ...a, build: '-' }, ordbog: {}, withheld }); a.build = sha256(JSON.stringify([a, draft, files, src('sw.js').toString()])).slice(0, 12);
const html = pages({ a, ordbog, withheld });
for (const [url, body] of Object.entries(html)) put(url, body);
const routes = Object.keys(html).filter((u) => u.endsWith('/'));
put('/sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${routes.map((u) => { const [, l, rest] = /^\/(?:(en|sv|nl|pt)\/)?(.*)$/.exec(u); return `<url><loc>${ORIGIN + u}</loc>${Object.keys(LANGS).map((x) => `<xhtml:link rel="alternate" hreflang="${x}" href="${ORIGIN}/${x === 'da' ? '' : x + '/'}${rest}"/>`).join('')}<xhtml:link rel="alternate" hreflang="x-default" href="${ORIGIN}/${rest}"/></url>`; }).join('\n')}\n</urlset>\n`, false);
put('/version.json', JSON.stringify({ app: a.build, ordbog }, null, 1), false);
const PAGES = routes;
put('/sw.js', src('sw.js').toString().replace('__BUILD__', a.build).replace('__FILES__', JSON.stringify(files)).replace('__PAGES__', JSON.stringify(PAGES)), false);
const size = files.reduce((n, [u]) => n + statSync(join(out, u.endsWith('/') ? u + 'index.html' : u)).size, 0);
console.log(`${local ? 'LOKAL udgave, må ikke lægges ud' : 'Udgivelse'}: ${out}\nudgave ${a.build}, ${PAGES.length} sider, ${files.length} filer i appen, ${Math.round(size / 1000)} kB ukomprimeret` + (withheld.length ? `\nUdeladt, rettigheder ikke afklaret: ${withheld.join(', ')}` : ''));
