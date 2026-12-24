// Gemmer appens egne filer, så siderne kan åbnes uden net. Ordbogen styres af search.worker.js, ikke herfra.
// Et sprog gemmes, når man har åbnet det, ligesom dets ordbog. Så henter en dansk spiller ikke tolv sider på andre sprog.
// BUILD, FILES og PAGES sættes ind af scripts/build.mjs. FILES er [adresse, kontrolsum eller null, sprog eller null for fælles].
const BUILD = '__BUILD__', FILES = __FILES__, PAGES = __PAGES__;
const CACHE = 'wf-app-' + BUILD, LANGS = [...new Set(FILES.map((f) => f[2]).filter(Boolean))];
const langOf = (url) => LANGS.find((l) => new URL(url).pathname.startsWith('/' + l + '/')) || 'da';
const needed = (langs) => FILES.filter((f) => !f[2] || langs.has(f[2]));

// Sprog, der er åbne nu, og dem, den forrige udgave havde gemt
async function inUse() {
  const s = new Set((await self.clients.matchAll({ type: 'window', includeUncontrolled: true })).map((c) => langOf(c.url)));
  for (const n of await caches.keys()) if (n.startsWith('wf-app-')) for (const r of await (await caches.open(n)).keys()) if (PAGES.includes(new URL(r.url).pathname)) s.add(langOf(r.url));
  return s.size ? s : new Set(['da']);
}

async function hash(buf) { return [...new Uint8Array(await crypto.subtle.digest('SHA-256', buf))].map((b) => b.toString(16).padStart(2, '0')).join(''); }

async function save(c, [url, sum]) {
  // Et led foran serveren kan have en gammel fil liggende på samme adresse. Står summen ikke i navnet, spørges der med den, så det altid er den rigtige, der kommer.
  const from = sum && !url.includes(sum.slice(0, 10)) ? `${url}?v=${sum.slice(0, 10)}` : url;
  const get = async (cache) => { const r = await fetch(from, { cache }); if (!r.ok) throw new Error(url + ' ' + r.status); return [r, await r.clone().arrayBuffer()]; };
  // Filer med kontrolsum må gerne komme fra browserens eget lager, så de ikke hentes to gange. Passer summen ikke, hentes de på ny.
  let [r, body] = await get(sum ? 'default' : 'no-cache');
  if (sum && (await hash(body)) !== sum) { [r, body] = await get('reload'); if ((await hash(body)) !== sum) throw new Error(url + ' passer ikke til udgaven'); }
  // Sider kan få indsat kode af et led foran serveren. Derfor tjekkes de på deres eget mærke og ikke på kontrolsum.
  if (!sum && !new TextDecoder().decode(body).includes('data-build="' + BUILD + '"')) throw new Error(url + ' passer ikke til udgaven');
  // Nogle værter sender /404.html videre til /404. En videresendt side må ikke vises fra lageret, så den gemmes som en almindelig.
  await c.put(url, r.redirected ? new Response(body, { headers: { 'content-type': r.headers.get('content-type') || 'text/html; charset=utf-8' } }) : r);
}
// Alt eller intet: er én fil forkert eller mangler, bliver den forrige udgave ved med at køre.
async function fetchAll() { const list = needed(await inUse()), c = await caches.open(CACHE); await Promise.all(list.map((f) => save(c, f))); }
self.addEventListener('install', (e) => e.waitUntil(fetchAll().then(() => self.skipWaiting(), async (err) => { await caches.delete(CACHE); throw err; })));
self.addEventListener('activate', (e) => e.waitUntil((async () => {
  const names = await caches.keys(), old = names.filter((n) => n.startsWith('wf-app-') && n !== CACHE);
  // Den forrige udgave får lov at blive, til næste gang, fordi en åben fane stadig kan bruge dens filer.
  await Promise.all([...old.slice(0, -1), ...names.filter((n) => n.startsWith('wordfeud-helper'))].map((n) => caches.delete(n)));
  await self.clients.claim();
})()));

const pageFor = (path) => { const p = path.replace(/index\.html$/, ''); return PAGES.includes(p) ? p : PAGES.includes(p + '/') ? p + '/' : null; };
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname === '/version.json' || u.pathname.startsWith('/ordbog/')) return;
  if (e.request.mode === 'navigate') {
    const page = pageFor(u.pathname);
    e.respondWith((async () => {
      const c = await caches.open(CACHE);
      if (page) return (await c.match(page)) || fetch(e.request).catch(async () => (await c.match('/uden-net.html')) || Response.error());
      try { return await fetch(e.request); } catch { return (await c.match('/404.html')) || Response.error(); }
    })());
    return;
  }
  e.respondWith((async () => (await (await caches.open(CACHE)).match(u.pathname)) || (await caches.match(u.pathname)) || fetch(e.request).catch(() => Response.error()))());
});
// Siden spørger, om alt faktisk ligger der. Mangler noget, hentes det: et nyt sprog, eller noget browseren har ryddet.
self.addEventListener('message', (e) => {
  if (e.data?.t !== 'status' || !e.source?.url) return;
  e.waitUntil((async () => {
    const list = needed(new Set([langOf(e.source.url)])), c = await caches.open(CACHE);
    const missing = async () => { const has = await Promise.all(list.map(([u]) => c.match(u))); return list.filter((f, i) => !has[i]); };
    let left = await missing();
    if (left.length) { try { await Promise.all(left.map((f) => save(c, f))); left = await missing(); } catch { /* svarer nej nedenfor */ } }
    e.ports[0]?.postMessage({ ok: !left.length, build: BUILD });
  })());
});
