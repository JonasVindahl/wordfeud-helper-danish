// Reglerne for modtageren til knappen Rapportér. Den ligger på samme adresse som siden, se modtager.mjs.
//
// En melding fra siden skjuler ordet hos alle: siden henter listen over dem (store.removed) og skjuler ordene, indtil de også er ude af ordbogen.
// Misbrug: listen kan kun gemme ord væk, og alt kan hentes tilbage.
//  - Højst 10 ord om dagen pr. afsender og 50 i alt om dagen fjernes for alle, og højst 1.000 kan være væk på én gang. Resten bliver kun forslag og er væk hos afsenderen selv.
//  - Med ordet følger en tilfældig kode, som kun den enhed kender. Med den kan enheden fortryde. Koden er ny for hvert ord, så to ord ikke kan føres til samme person.
//  - Kun ord, der står i den nuværende ordbog, tages imod. Ingen fritekst, så der kan hverken stå kode, kommandoer eller persondata.
//  - Ét ord tæller én gang pr. afsender pr. dag. Højst 30 om dagen pr. afsender. For IPv6 er en afsender hele /48-nettet, for det kan én person have.
//  - Køen har fast størrelse. Er den fuld, ryger det ældste ord med færrest meldinger ud, så ingen kan fylde den og låse andre ude.
//    Der er plads til 100.000 ord og højst 10.000 nye om dagen, så det tager ti dage og over 330 net om dagen at skubbe et enkelt ærligt ord ud. 
//  - Afsenderen gemmes kun som hash med dagens salt. Saltet står aldrig i basen, så en kopi af basen kan ikke regnes tilbage til en adresse.
//    Hashene slettes senest en time efter midnat (UTC). IP-adressen gemmes ikke.
//  - Kun en enhed med ejernøglen kan sende ord mærket som ejerens. Efter 5 forkerte nøgler afvises alt med en nøgle fra den afsender resten af dagen.
import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { LANGS } from '../src/engine/languages.js';

const DAILY = 30, OWNER_DAILY = 50, QUEUE = 100000, ROWS_PER_DAY = 10000, KEEP_DAYS = 90, WRONG_KEYS = 5, FOR_ALL = { afsender: 10, dag: 50, alt: 1000 };
export const MAX_BODY = 200;
export const KEY_SHAPE = /^[A-Za-z0-9_-]{32,100}$/;
const CODE_SHAPE = /^[0-9a-f]{32}$/;
const hash = (s) => createHash('sha256').update(s).digest();
const minus = (day, n) => new Date(Date.parse(day) - n * 864e5).toISOString().slice(0, 10);

// db: { exec(sql), prepare(sql) -> { run, get, all }, one(f) } hvor one kører f som én samlet handling.
// pepper: en hemmelighed, der ligger uden for basen. Med den kan modtageren sove og vågne uden at glemme, hvem der har sendt i dag. Uden den laves et nyt salt ved hver start.
// Antallene står i tabellen tal, så en melding aldrig skal tælle hele køen igennem.
export function createStore(db, { queue = QUEUE, rows = ROWS_PER_DAY, forAll = FOR_ALL, pepper = '' } = {}) {
  db.exec(`CREATE TABLE IF NOT EXISTS ko(sprog TEXT, ord TEXT, antal INTEGER, ejer INTEGER, sidst TEXT, PRIMARY KEY(sprog, ord)) WITHOUT ROWID;
    CREATE INDEX IF NOT EXISTS ko_svagest ON ko(ejer, antal, sidst);
    CREATE INDEX IF NOT EXISTS ko_ejer ON ko(sprog, ord) WHERE ejer = 1;
    CREATE TABLE IF NOT EXISTS vaek(sprog TEXT, ord TEXT, kode TEXT, dag TEXT, PRIMARY KEY(sprog, ord)) WITHOUT ROWID;
    CREATE TABLE IF NOT EXISTS idag(afsender TEXT, sprog TEXT, ord TEXT, PRIMARY KEY(afsender, sprog, ord)) WITHOUT ROWID;
    CREATE TABLE IF NOT EXISTS afsender(id TEXT PRIMARY KEY, sendt INTEGER, forkerte INTEGER) WITHOUT ROWID;
    CREATE TABLE IF NOT EXISTS tal(navn TEXT PRIMARY KEY, n) WITHOUT ROWID;
    INSERT INTO tal VALUES('ko', 0), ('idag', 0), ('dag', '') ON CONFLICT DO NOTHING;
    CREATE TRIGGER IF NOT EXISTS ko_ind AFTER INSERT ON ko WHEN new.ejer = 0 BEGIN UPDATE tal SET n = n + 1 WHERE navn = 'ko'; END;
    CREATE TRIGGER IF NOT EXISTS ko_ud AFTER DELETE ON ko WHEN old.ejer = 0 BEGIN UPDATE tal SET n = n - 1 WHERE navn = 'ko'; END;
    CREATE TRIGGER IF NOT EXISTS ko_skift AFTER UPDATE OF ejer ON ko WHEN old.ejer = 0 AND new.ejer = 1 BEGIN UPDATE tal SET n = n - 1 WHERE navn = 'ko'; END;
    CREATE TRIGGER IF NOT EXISTS idag_ind AFTER INSERT ON idag BEGIN UPDATE tal SET n = n + 1 WHERE navn = 'idag'; END;
    CREATE TRIGGER IF NOT EXISTS idag_ud AFTER DELETE ON idag WHEN old.afsender = 'ejer' BEGIN UPDATE tal SET n = n - 1 WHERE navn = 'idag'; END;`);
  const q = Object.fromEntries(Object.entries({
    who: 'SELECT sendt, forkerte FROM afsender WHERE id = ?', tal: 'SELECT n FROM tal WHERE navn = ?', dag: "UPDATE tal SET n = ? WHERE navn = 'dag'",
    sent: 'INSERT INTO afsender VALUES(?, 1, 0) ON CONFLICT DO UPDATE SET sendt = sendt + 1', wrong: 'INSERT INTO afsender VALUES(?, 0, 1) ON CONFLICT DO UPDATE SET forkerte = forkerte + 1',
    seen: 'SELECT 1 FROM idag WHERE afsender = ? AND sprog = ? AND ord = ?', once: 'INSERT INTO idag VALUES(?, ?, ?)', again: 'DELETE FROM idag WHERE afsender = ? AND sprog = ? AND ord = ?', has: 'SELECT 1 FROM ko WHERE sprog = ? AND ord = ?',
    evict: 'DELETE FROM ko WHERE (sprog, ord) IN (SELECT sprog, ord FROM ko WHERE ejer = 0 AND (sprog, ord) NOT IN (SELECT sprog, ord FROM vaek) ORDER BY antal, sidst LIMIT 1)', old: 'DELETE FROM ko WHERE ejer = 0 AND sidst < ? AND (sprog, ord) NOT IN (SELECT sprog, ord FROM vaek)',
    gone: 'SELECT kode FROM vaek WHERE sprog = ? AND ord = ?', counts: 'SELECT count(*) AS alt, count(CASE WHEN dag = ? THEN 1 END) AS dag FROM vaek', hide: 'INSERT INTO vaek VALUES(?, ?, ?, ?) ON CONFLICT DO NOTHING', show: 'DELETE FROM vaek WHERE sprog = ? AND ord = ?', own: 'SELECT ejer FROM ko WHERE sprog = ? AND ord = ?',
    add: 'INSERT INTO ko VALUES(?, ?, 1, ?, ?) ON CONFLICT DO UPDATE SET antal = antal + 1, ejer = max(ejer, excluded.ejer), sidst = excluded.sidst',
    list: 'SELECT ord, ejer, antal, (sprog, ord) IN (SELECT sprog, ord FROM vaek) AS vaek FROM ko WHERE sprog = ? ORDER BY ejer DESC, antal DESC, ord', removed: 'SELECT ord FROM ko WHERE sprog = ? AND ejer = 1 UNION SELECT ord FROM vaek WHERE sprog = ? ORDER BY ord', remove: 'DELETE FROM ko WHERE sprog = ? AND ord = ?',
  }).map(([k, v]) => [k, db.prepare(v)]));
  // Ny dag: gårsdagens afsendere og fremmedes gamle ord ryddes. Ejerens ord bliver, til ejeren selv fortryder.
  const clear = (day) => { db.exec("DELETE FROM idag; DELETE FROM afsender; UPDATE tal SET n = 0 WHERE navn = 'idag'"); q.old.run(minus(day, KEEP_DAYS)); q.dag.run(day); };
  const last = () => q.tal.get('dag').n, drop = (lang, w, who = 'ejer') => { q.remove.run(lang, w); q.show.run(lang, w); q.again.run(who, lang, w); };
  let today = null;
  return {
    inOne: db.one, drop,
    tidy(day) { if (last() && last() !== day) { today = null; clear(day); } },
    salt(day) {
      if (today?.day === day) return today.salt;
      if (!pepper || last() !== day) clear(day);
      today = { day, salt: pepper ? createHmac('sha256', pepper).update(day).digest('hex') : randomBytes(16).toString('hex') }; return today.salt;
    },
    who: (id) => q.who.get(id) || { sendt: 0, forkerte: 0 }, wrong: (id) => { q.wrong.run(id); }, full: () => q.tal.get('idag').n >= rows,
    add(lang, word, who, day, owner, code) {
      if (q.seen.get(who, lang, word)) return; const before = q.who.get(who)?.sendt || 0; q.sent.run(who); q.once.run(who, lang, word);
      if (!owner && !q.has.get(lang, word) && q.tal.get('ko').n >= queue) q.evict.run();
      q.add.run(lang, word, owner ? 1 : 0, day);
      if (owner) { q.show.run(lang, word); return; }                                              // nu er det ejerens, og så kan kun ejeren fortryde
      const now = q.counts.get(day); if (code && !q.own.get(lang, word).ejer && before < forAll.afsender && now.dag < forAll.dag && now.alt < forAll.alt) q.hide.run(lang, word, hash(code).toString('hex'), day);
    },
    // En enhed kan kun fortryde det, den selv har fjernet. Er ordet ikke fjernet, er der intet at gøre
    undo(lang, word, who, code) {
      const row = q.gone.get(lang, word); if (!row) return !q.own.get(lang, word)?.ejer;
      if (!code || row.kode !== hash(code).toString('hex')) return false; drop(lang, word, who); return true;
    },
    list: (lang) => q.list.all(lang).map((r) => ({ ...r })),
    removed: (lang) => q.removed.all(lang, lang).map((r) => r.ord),
    remove: (lang, words) => db.one(() => { for (const w of words) drop(lang, w); }),
  };
}

// En IPv6-bruger har mellem et /64- og et /48-net. Der tælles pr. /48, så ingen kan skifte adresse for at tælle flere gange. Uden en adresse kan ingen kendes fra hinanden, og så tages der ikke imod.
// En IPv4-adresse pakket ind i IPv6 er den samme afsender, uanset om den er skrevet med punktummer eller som hex.
function network(ip) {
  if (!ip.includes(':')) return ip;
  const dotted = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/i.exec(ip); if (dotted) return dotted[1];
  const [a, b = ''] = ip.split('::'), l = a.split(':').filter(Boolean), r = b.split(':').filter(Boolean);
  const all = (ip.includes('::') ? [...l, ...Array(Math.max(0, 8 - l.length - r.length)).fill('0'), ...r] : l).map((x) => x.replace(/^0+(?=.)/, '').toLowerCase());
  if (all.length === 8 && all.slice(0, 6).join() === '0,0,0,0,0,ffff') return all.slice(6).flatMap((x) => [parseInt(x, 16) >> 8, parseInt(x, 16) & 255]).join('.');
  return all.slice(0, 3).join(':');
}

// origin: sidens egen faste adresse eller en liste, hvis den har flere. known(sprog, ord): står ordet i den ordbog, siden bruger nu. ownerHash: sha256 af ejernøglen som hex, aldrig selve nøglen.
// receive(q) svarer med en statuskode. 202 i stedet for 204 betyder, at ordet er taget imod, men at nøglen er forkert, så enheden kan glemme den. 429 betyder prøv igen senere.
// { ord, sprog, fortryd: true, kode } tager et ord ud igen. Det kan ejeren og den enhed, der har koden. Alle andre får 401.
// check og accept er de to halvdele: check ser kun på indholdet, accept rører basen. Imellem dem kan ordbogen hentes.
// headers er et almindeligt objekt med små bogstaver, som i node:http. ip skal komme fra forbindelsen eller en betroet proxy.
export function createReceiver({ store, origin, known, ownerHash = '', now = () => new Date() }) {
  const origins = [origin].flat(); if (!origins.length || origins.some((o) => URL.parse(o)?.origin !== o)) throw new Error('origin skal være en ren adresse, fx https://eksempel.dk');
  const text = (v) => (typeof v === 'string' ? v : ''), right = (key) => /^[0-9a-f]{64}$/.test(ownerHash) && KEY_SHAPE.test(key) && timingSafeEqual(hash(key), Buffer.from(ownerHash, 'hex'));
  const today = () => now().toISOString().slice(0, 10), sender = (day, ip) => hash(`${store.salt(day)}|${network(ip)}`).toString('hex').slice(0, 24);
  const who = (me, key) => { if (!key) return { owner: false }; if (store.who(me).forkerte >= WRONG_KEYS) return { owner: false, locked: true }; const owner = right(key); if (!owner) store.wrong(me); return { owner, wrong: !owner }; };
  function check({ method, headers, body, ip } = {}) {
    const h = headers && typeof headers === 'object' ? headers : {};
    if (method !== 'POST') return 405;
    if (!origins.includes(text(h.origin))) return 403;                                          // kun siden selv
    if (!/^application\/json\s*(;|$)/i.test(text(h['content-type']))) return 415;
    if (typeof body !== 'string' || body.length > MAX_BODY) return 413;
    let m; try { m = JSON.parse(body); } catch { return 400; }
    const lang = m?.sprog, word = m?.ord, undo = m?.fortryd, code = m?.kode;
    if (typeof lang !== 'string' || typeof word !== 'string' || !Object.hasOwn(LANGS, lang) || !text(ip) || (undo !== undefined && undo !== true) || (code !== undefined && !(typeof code === 'string' && CODE_SHAPE.test(code)))) return 400;
    if (word.length < 2 || word.length > 15 || [...word].some((c) => !LANGS[lang].alphabet.includes(c))) return 400;
    return { lang, word, code, undo: undo === true, key: text(h['x-ejer']), ip };
  }
  function accept({ lang, word, code, undo, key, ip }) {
    if (!undo && known(lang, word) !== true) return 422;
    return store.inOne(() => {
      const day = today(), me = sender(day, ip), { owner, wrong, locked } = who(me, key), id = owner ? 'ejer' : me;
      if (locked) return 429;                                                                   // prøv igen i morgen. Så glemmer enheden ikke en rigtig nøgle
      if (undo) { if (owner) store.drop(lang, word); return owner || (!key && store.undo(lang, word, me, code)) ? 204 : 401; }
      if (store.who(id).sendt >= (owner ? OWNER_DAILY : DAILY)) return 429;
      if (!owner && store.full()) return 503;
      store.add(lang, word, id, day, owner, code); return wrong ? 202 : 204;
    });
  }
  // Hele køen med andres forslag. Kun til ejeren. null betyder nej.
  const queue = ({ lang, key, ip } = {}) => (!Object.hasOwn(LANGS, text(lang)) || !text(ip) ? null : store.inOne(() => (who(sender(today(), ip), text(key)).owner ? store.list(lang) : null)));
  const receive = (q) => { const m = check(q); return typeof m === 'number' ? m : accept(m); };
  return Object.assign(receive, { check, accept, queue });
}
