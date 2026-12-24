// Modtageren til knappen Rapportér. Kører i sin egen container bag nginx, se compose.yaml og docs/MELDINGER.md.
//   POST /api/meld              meld eller fortryd et ord. Reglerne står i meld.mjs
//   GET  /api/meld?sprog=da     ord, ejeren har fjernet. Alle må læse den, og siden skjuler ordene
//   GET  /api/meld?sprog=da&ko  hele køen med andres forslag. Kræver ejernøglen
// Den starter ingen programmer, og containeren har ingen skal, intet net ud og må kun skrive i basens mappe.
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createReceiver, MAX_BODY } from './meld.mjs';
import { openStore } from './sqlite.mjs';
import { inSieve } from './sigte.mjs';
import { LANGS } from '../src/engine/languages.js';

const { SIDE, BASE, EJER_HASH_FIL, ORIGINS = '', PORT = '8080' } = process.env, HEAD = { 'x-content-type-options': 'nosniff', 'cache-control': 'no-store' };
const ownerHash = readFileSync(EJER_HASH_FIL, 'utf8').trim(); if (!/^[0-9a-f]{64}$/.test(ownerHash)) throw new Error('ejerens kode mangler eller er ikke gyldig');
const store = openStore(BASE);                          // dagens salt findes kun i hukommelsen
const receiver = createReceiver({ store, origin: ORIGINS.split(/\s+/).filter(Boolean), ownerHash, known: (lang, word) => inSieve(sieves.get(lang)?.bytes, word) });

// Sigten til den ordbog, siden bruger nu. Kan den ikke læses, bruges den gamle, og er der ingen, må enheden prøve igen senere.
const sieves = new Map();
function sieve(lang) {
  try {
    const url = JSON.parse(readFileSync(join(SIDE, 'version.json'), 'utf8')).ordbog[lang].url;
    if (!/^\/ordbog\/[a-z]{2}\.[0-9a-f]{12}\.wfd$/.test(url)) throw new Error('ukendt navn');
    if (sieves.get(lang)?.url !== url) sieves.set(lang, { url, bytes: readFileSync(join(SIDE, url.replace(/wfd$/, 'sigte'))) });
    return true;
  } catch { return sieves.has(lang); }
}
// Læser højst det, en melding må fylde, så ingen kan sende en stor fil
async function limited(req) {
  const parts = []; let n = 0;
  for await (const p of req) { n += p.length; if (n > MAX_BODY * 4) return null; parts.push(p); }
  return Buffer.concat(parts).toString('utf8');
}
async function answer(req) {
  const u = new URL(req.url, 'http://x'), ip = String(req.headers['x-afsender'] || '');   // sættes af nginx, aldrig af browseren
  if (u.pathname !== '/api/meld') return [404];
  if (req.method === 'POST') {
    const body = await limited(req); if (body === null) return [413];
    const m = receiver.check({ method: 'POST', headers: req.headers, body, ip }); if (typeof m === 'number') return [m];
    return [m.undo || sieve(m.lang) ? receiver.accept(m) : 503];
  }
  if (req.method !== 'GET') return [405];
  const lang = u.searchParams.get('sprog') || ''; if (!Object.hasOwn(LANGS, lang)) return [400];
  if (!u.searchParams.has('ko')) return [200, store.removed(lang)];
  const list = receiver.queue({ lang, key: String(req.headers['x-ejer'] || ''), ip }); return list ? [200, list] : [403];
}
// Node ser kun efter langsomme kald hvert 30. sekund, hvis man ikke beder om andet. Så ville de 10 sekunder ikke gælde
const server = createServer({ requestTimeout: 10e3, headersTimeout: 5e3, connectionsCheckingInterval: 2e3, maxHeaderSize: 8192 }, async (req, res) => {
  let code = 500, data; try { [code, data] = await answer(req); } catch (e) { console.error('fejl:', e.code || e.name); }   // aldrig indholdet
  if (res.destroyed) return;
  if (!req.complete) res.setHeader('connection', 'close');
  res.writeHead(code, data ? { ...HEAD, 'content-type': 'application/json' } : HEAD); res.end(data && JSON.stringify(data));
});
server.maxConnections = 200;
server.listen(+PORT, () => console.log('modtageren er klar'));
for (const s of ['SIGTERM', 'SIGINT']) process.once(s, () => { server.close(() => { store.close(); process.exit(0); }); server.closeAllConnections(); });
