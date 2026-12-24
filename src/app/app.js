import { LANGS } from '../engine/languages.js';
import { toTiles } from '../engine/normalize.js';
import { createClient } from './client.js';
import * as mem from './memory.js';

const $ = (id) => document.getElementById(id);
const CONF = JSON.parse($('conf').textContent), T = CONF.t, LANG = LANGS[CONF.lang];
const MAX_RACK = 15, MAX_BOARD = 20, FIRST = 40, MORE = 100, SORTS = ['score', 'length', 'alpha'];
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const SVG = 'http://www.w3.org/2000/svg';
const icon = (k) => { const s = document.createElementNS(SVG, 'svg'), u = document.createElementNS(SVG, 'use'); s.setAttribute('class', 'i i-' + k); s.setAttribute('aria-hidden', 'true'); u.setAttribute('href', '#i-' + k); s.append(u); return s; };
const say = (s, v) => s.replace(/\{(\w+)\}/g, (_, k) => v[k]);
const num = (n) => n.toLocaleString(CONF.lang);

const BLANK = { rack: '', board: '', from: 0, to: 0, sort: 'score' };                         // from og to er 0, når alle længder er med
const S = { ...BLANK };
let undo = null, status = { phase: 'loading', p: 0 }, shown = { total: 0, items: 0 }, rememberTimer, labelTimer, copyTimer;
const rackIn = $('rack'), boardIn = $('board'), rows = $('rows'), body = document.body, page = document.documentElement.classList;

// ---- søgning ----
// Står der kun bogstaver på bordet, må de stå hvor som helst i ordet. Ellers kunne der aldrig komme et svar.
const pattern = () => (S.board && !/[.*]/.test(S.board) ? '*' + S.board + '*' : S.board);
const lens = () => (S.from ? Array.from({ length: S.to - S.from + 1 }, (_, i) => S.from + i) : null);
const client = createClient(CONF.worker, {
  progress: ({ p }) => { status.p = p; paintEmpty(); },
  ready(m) { status = { phase: 'ready', ...m }; paintOffline(); if (S.rack) search(); else paintEmpty(); if (m.saved) checkShell(); },
  failed(m) { status = { phase: 'failed', ...m }; paintOffline(); paintEmpty(); },
  result: paintResult,
  more(m) { appendRows(m.items); },
  missing(m) { gone = gone.filter((x) => !m.words.includes(x.w)); mem.saveReported(CONF.lang, gone); paintGone(); },
});
function search() { if (status.phase === 'ready' && S.rack) client.search({ rack: S.rack, pattern: pattern(), lens: lens(), sort: S.sort }, FIRST); else { client.drop(); paintEmpty(); } }

function change(part) {
  Object.assign(S, part);
  if (S.rack || S.board) undo = null;
  paintInputs(); search();
  mem.saveLast(S.rack ? { ...S } : null);
  clearTimeout(rememberTimer);
  if (S.rack.length > 1) rememberTimer = setTimeout(keep, 2500);
  if (scrollY > $('ordene').offsetTop && matchMedia('(min-width:900px)').matches) scrollTo(0, 0);
}
function keep() { if (S.rack.length > 1 && shown.total) mem.remember(S.rack, S.board); }

// ---- felterne ----
// Bogstaverne bliver kun mindre, når de ellers ville blive klippet. Aldrig under 16 px, for så zoomer Safari ind.
function fit(i, tight = false) {
  i.parentNode.classList.toggle('trang', tight); i.style.fontSize = i.style.letterSpacing = ''; if (!i.value) return;
  for (let s = parseFloat(getComputedStyle(i).fontSize); s > 16 && i.scrollWidth > i.clientWidth;) { s = Math.max(16, s - 1); i.style.fontSize = s + 'px'; if (s < 24) i.style.letterSpacing = '.03em'; }
  if (!tight && i.scrollWidth > i.clientWidth) fit(i, true);                                   // meget lange rækker: knapperne viser kun deres tegn
}
new ResizeObserver(() => { fit(rackIn); fit(boardIn); }).observe($('felter')); document.fonts.ready.then(() => { fit(rackIn); fit(boardIn); });
// Kun et felt slipper markøren. Med et rigtigt tastatur til iPad skal man blive stående på det ord eller den knap, man er ved.
const hideKeyboard = () => { const e = document.activeElement; if (e === rackIn || e === boardIn) e.blur(); };
const used = () => !!(S.rack || S.board || S.from || S.sort !== 'score');
function paintInputs() {
  if (rackIn.value !== S.rack) rackIn.value = S.rack;
  if (boardIn.value !== S.board) boardIn.value = S.board;
  for (const [i, v] of [[rackIn, S.rack], [boardIn, S.board]]) { $(i.id + '-ryd').hidden = !v; fit(i); }
  $('length').querySelector('b').textContent = !S.from ? T.all : S.from === S.to ? S.from : say(T.to, { a: S.from, b: S.to });
  $('sort').querySelector('b').textContent = T.sorts[S.sort];
  for (const r of document.querySelectorAll('[name=sort]')) r.checked = r.value === S.sort;
  for (const b of document.querySelectorAll('#head [data-sort]')) b.setAttribute('aria-pressed', b.dataset.sort === S.sort);
  $('alle').setAttribute('aria-pressed', !S.from);
  for (const b of $('tal').querySelectorAll('[data-n]')) {
    const n = +b.dataset.n, on = S.from && n >= S.from && n <= S.to;
    b.setAttribute('aria-pressed', !!on); b.classList.toggle('i1', on && n === S.from); b.classList.toggle('i2', on && n === S.to); b.classList.toggle('mel', on && n > S.from && n < S.to);
  }
  const c = $('clear'); c.classList.toggle('fortryd', !used() && !!undo); c.disabled = !used() && !undo;
}
function paintCounts(counts) {
  const all = counts ? Object.values(counts).reduce((x, y) => x + y, 0) : 0; $('alle').lastChild.textContent = all ? num(all) : ''; $('tal').classList.toggle('uden', !all);
  for (const b of $('tal').querySelectorAll('[data-n]')) {
    const n = +b.dataset.n, c = counts ? counts[n] : null;
    b.lastChild.textContent = c ? num(c) : ''; b.classList.toggle('nul', c === 0);
    b.setAttribute('aria-label', say(T.lengthOf, { n, c: num(c || 0) }));
  }
}
// En kort besked på feltets egen plads, så intet flytter sig
function note(id, text) {
  const l = $(id + '-navn'); l.dataset.navn ||= l.textContent; l.textContent = text; $('sig').textContent = text;
  clearTimeout(labelTimer); labelTimer = setTimeout(() => { for (const x of [$('rack-navn'), $('board-navn')]) if (x.dataset.navn) x.textContent = x.dataset.navn; }, 2600);
}
function typed(input, clean, max, key) {
  const at = input.selectionStart, raw = input.value.normalize('NFC');
  const v = clean(raw).slice(0, max), pos = Math.min(max, clean(raw.slice(0, at)).length);
  input.value = v; input.setSelectionRange(pos, pos);
  const bad = [...raw.toUpperCase()].find((c) => !/[\s?_.*]/.test(c) && !tile(c));
  change({ [key]: v });
  if (bad) note(input.id, say(T.rejected, { c: bad }));
}
const tile = (c) => { const t = toTiles(c, LANG.alphabet); return t && LANG.alphabet.includes(t) ? t : ''; };                    // É bliver til E, hvis sproget ikke har brikken
const cleanRack = (s) => [...s.normalize('NFC').toUpperCase()].map((c) => (/[\s?_*]/.test(c) ? '?' : tile(c))).join('');
const cleanBoard = (s) => [...s.normalize('NFC').toUpperCase()].map((c) => (/[\s?_.]/.test(c) ? '.' : c === '*' ? c : tile(c))).join('').replace(/\*+/g, '*');
rackIn.addEventListener('input', () => typed(rackIn, cleanRack, MAX_RACK, 'rack'));
boardIn.addEventListener('input', () => typed(boardIn, cleanBoard, MAX_BOARD, 'board'));
for (const i of [rackIn, boardIn]) i.addEventListener('keydown', (e) => { if (e.key === 'ArrowDown') { e.preventDefault(); rows.querySelector('.row')?.focus(); } });
for (const f of document.querySelectorAll('.felt')) f.addEventListener('click', (e) => { if (e.target === f || e.target.className === 'knapper') f.querySelector('input').focus(); });

// Et tryk på ? . * sætter tegnet ind, hvor man er. Er tastaturet nede, bliver det nede.
// Safari på iPad og iPhone tager markøren ud af feltet ved et tryk på en knap, også når trykket er stoppet. Derfor huskes pladsen, og feltet får markøren tilbage.
function insert(input, ch, spot) {
  const end = input.value.length, [a, b] = spot || [end, end];
  input.value = input.value.slice(0, a) + ch + input.value.slice(b); input.setSelectionRange(a + 1, a + 1);
  input.dispatchEvent(new Event('input'));
  if (spot || matchMedia('(pointer:fine)').matches) { const at = input.selectionStart; input.focus({ preventScroll: true }); input.setSelectionRange(at, at); }
}
for (const [id, input, ch] of [['joker', rackIn, '?'], ['one', boardIn, '.'], ['rest', boardIn, '*']]) {
  let spot = null; const here = () => (document.activeElement === input ? [input.selectionStart, input.selectionEnd] : null);
  $(id).addEventListener('pointerdown', (e) => { spot = here(); e.preventDefault(); });
  $(id).addEventListener('mousedown', (e) => e.preventDefault());
  $(id).addEventListener('click', () => { insert(input, ch, here() || spot); spot = null; });
}
for (const [input, key] of [[rackIn, 'rack'], [boardIn, 'board']]) $(key + '-ryd').addEventListener('click', () => { change({ [key]: '' }); input.focus(); });

$('clear').addEventListener('click', () => {
  if (!used()) { if (undo) { const u = undo; undo = null; change(u); } return; }
  keep(); const before = { ...S }; change({ ...BLANK }); undo = before; paintInputs();
});

// Find ord: listen er der allerede. Knappen lukker tastaturet eller fører ned til ordene.
let typing = false;
$('find').addEventListener('pointerdown', () => { typing = document.activeElement === rackIn || document.activeElement === boardIn; });
$('felter').addEventListener('submit', (e) => {
  e.preventDefault(); shut();
  if (!S.rack) return rackIn.focus();
  const touch = matchMedia('(pointer:coarse)').matches, wasTyping = typing || document.activeElement === rackIn || document.activeElement === boardIn;
  typing = false; keep();
  if (touch) hideKeyboard();
  if (!shown.total) return;
  const top = $('head').getBoundingClientRect().top;
  if (top > innerHeight - 260 || (touch && !wasTyping && top > 20)) $('ordene').scrollIntoView({ behavior: calm() ? 'auto' : 'smooth' });
  if (!touch) rows.querySelector('.row')?.focus({ preventScroll: true });
});
const calm = () => matchMedia('(prefers-reduced-motion:reduce)').matches;

// ---- det, der svæver: længde, sortering, sprog ----
const POPS = [['length', 'length-valg'], ['sort', 'sort-valg'], ['sprog', 'sprog-valg']];
function shut(back) { for (const [b, p] of POPS) if (!$(p).hidden) { $(p).hidden = true; $(b).setAttribute('aria-expanded', 'false'); if (back) $(b).focus(); } }
for (const [b, p] of POPS) $(b).addEventListener('click', () => {
  const open = $(p).hidden; shut();
  if (open) { $(p).hidden = false; $(b).setAttribute('aria-expanded', 'true'); if (matchMedia('(pointer:fine)').matches) ($(p).querySelector(':checked') || $(p).querySelector('[aria-pressed=true],[aria-current]'))?.focus({ preventScroll: true }); }
});
document.addEventListener('pointerdown', (e) => { if (!e.target.closest('.svaev') && !POPS.some(([b]) => $(b).contains(e.target))) shut(); });
$('alle').addEventListener('click', () => change({ from: 0, to: 0 }));
$('tal').addEventListener('click', (e) => {
  const n = +e.target.closest('button')?.dataset.n; if (!n) return;
  if (!S.from || S.from !== S.to) change({ from: n, to: n });                                  // første tal
  else if (S.from === n) change({ from: 0, to: 0 });                                           // samme tal igen
  else change({ from: Math.min(S.from, n), to: Math.max(S.from, n) });                         // andet tal giver fra og til
});
let byMouse = false;
$('sort-valg').addEventListener('pointerdown', () => { byMouse = true; });
$('sort-valg').addEventListener('change', (e) => { change({ sort: e.target.value }); if (byMouse) shut(); byMouse = false; });
$('head').addEventListener('click', (e) => { const s = e.target.closest('[data-sort]')?.dataset.sort; if (s) change({ sort: s }); });
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') { if (POPS.some(([, p]) => !$(p).hidden)) shut(true); else if (barWord) bar(''); else if (e.target === rackIn || e.target === boardIn) e.target.blur(); return; }
  // Skriver man løs uden at stå i et felt, er det bogstaverne, man mener
  if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey && !/^(INPUT|BUTTON|A|SUMMARY)$/.test(e.target.tagName) && cleanRack(e.key) && e.key !== ' ') rackIn.focus();
});

// ---- ordene ----
function rowEl(x) {
  const li = el('li'), b = el('button', 'rk row'); b.type = 'button'; b.dataset.w = x.word;
  const w = el('span', 'w'), t = el('span');
  [...x.word].forEach((c, i) => t.append(x.jokerAt.includes(i) ? el('i', i ? '' : 'foerst', c) : c));
  w.append(t, icon('kopi'));
  const per = (x.score / x.word.length).toLocaleString(CONF.lang, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  b.append(w, ...[['p', x.score], ['b', per], ['l', x.word.length]].map(([c, v]) => { const n = el('span', c, v); n.setAttribute('aria-hidden', 'true'); return n; }));   // læses op i etiketten nedenfor
  b.setAttribute('aria-label', `${say(T.rowLabel, { w: x.word.toLocaleLowerCase(CONF.lang), s: x.score, n: x.word.length })}${x.jokers ? ', ' + say(T.rowJoker, { c: x.jokerAt.map((i) => x.word[i]).join(T.and) }) : ''}. ${T.rowCopy}`);
  li.append(b); return li;
}
function appendRows(items) {
  const f = document.createDocumentFragment(); for (const x of items) f.append(rowEl(x));
  rows.append(f); shown.items += items.length; $('more').hidden = shown.items >= shown.total;
}
function paintResult(m) {
  dock(); page.remove('venter', 'kendt'); shown = { total: m.total, items: 0 };
  $('count').textContent = say(m.total === 1 ? T.oneWord : T.words, { n: num(m.total) });
  if (!quiet) $('sig').textContent = $('count').textContent;
  quiet = false;
  $('head').hidden = !m.total; body.classList.toggle('harord', m.total > 0); body.classList.remove('viserproev');
  // Hele listen har samme skriftstørrelse. Den følger det længste ord, så intet bliver klippet på en telefon.
  const long = Object.keys(m.counts).reduce((a, n) => (m.counts[n] && (!S.from || (n >= S.from && n <= S.to)) ? Math.max(a, n) : a), 0);
  rows.className = long > 11 ? 'l3' : long > 9 ? 'l2' : '';
  rows.replaceChildren(); appendRows(m.items); paintCounts(m.counts);
  if (m.total) $('empty').hidden = true; else paintEmpty();
  if (back) { (rows.querySelector(`[data-w="${back}"]`) || rows.querySelector('.row'))?.focus({ preventScroll: true }); back = ''; }
}
$('more').addEventListener('click', () => { const at = shown.items; client.more(at, MORE); $('more').blur(); });
rows.addEventListener('click', async (e) => {
  const b = e.target.closest('.row'); if (!b) return;
  let ok = true; try { await navigator.clipboard.writeText(b.dataset.w.toLocaleLowerCase(CONF.lang)); } catch { ok = false; }
  for (const x of rows.querySelectorAll('.taget')) x.classList.remove('taget');
  const k = b.querySelector('.kvit') || b.appendChild(el('span', 'kvit'));
  k.replaceChildren(...(ok ? [icon('ok')] : []), ok ? T.copied : T.copyFailed); k.getBoundingClientRect(); b.classList.add('taget'); $('sig').textContent = k.textContent;
  clearTimeout(copyTimer); copyTimer = setTimeout(() => b.classList.remove('taget'), 1400); keep();
  if (matchMedia('(pointer:coarse)').matches) hideKeyboard();                                // ordet er valgt, så tastaturet må gerne gå væk
  bar(b.dataset.w, false, b.parentNode);
});
rows.addEventListener('keydown', (e) => {
  if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
  e.preventDefault(); const li = e.target.closest('li'), to = e.key === 'ArrowDown' ? li.nextElementSibling : li.previousElementSibling;
  if (to) to.firstChild.focus(); else if (e.key === 'ArrowUp') rackIn.focus();
});

// ---- ord, der ikke findes i spillet ----
// Bjælken kommer frem, når et ord er kopieret, og bliver stående, til man rører siden igen. Så er den der, når man kommer tilbage fra spillet.
// Et rapporteret ord skjules straks på enheden. Er der en modtager (CONF.meld), sendes det efter 8 sekunder, og så er det væk hos alle.
let gone = mem.reported(CONF.lang), removed = CONF.meld ? mem.loadRemoved(CONF.lang) : [], undone = CONF.meld ? mem.loadUndone(CONF.lang) : [], barWord = '', sendTimer, quiet = false, back = '';
const barEl = $('bjaelke'), barHome = barEl.parentNode;
const dock = () => { if (rows.contains(barEl)) barHome.append(barEl); };                        // listen skiftes ud, bjælken skal ikke med
function bar(w, done, li) {
  barWord = w; barEl.hidden = !w; if (!w) return;
  barEl.querySelector('b').textContent = w; barEl.querySelector('p span').textContent = done ? T.hiddenNow : ''; $('meld').setAttribute('aria-label', `${T.report} ${w}`);
  $('meld').hidden = done; $('meld-fortryd').hidden = !done;
  (li || barHome).append(barEl);                                                                  // lige efter ordet, så Tab fører derhen
}
const hide = () => client.hide([...new Set([...gone.map((x) => x.w), ...removed.filter((w) => !undone.some((x) => x.w === w))])]);
function setGone(l) {
  // Fortrydes et ord, der er sendt, skal det også tilbage hos alle andre
  const back = gone.filter((x) => x.sent && x.k && !l.some((y) => y.w === x.w)).map(({ w, k }) => ({ w, k, sent: 0 }));
  undone = [...back, ...undone.filter((x) => !l.some((y) => y.w === x.w) && !back.some((y) => y.w === x.w))]; if (CONF.meld) mem.saveUndone(CONF.lang, undone);
  gone = l; mem.saveReported(CONF.lang, gone); hide(); paintGone(); search(); if (back.length) sendGone();
}
function paintGone() {
  $('meldt').hidden = !gone.length; $('meldt-antal').textContent = gone.length ? `(${num(gone.length)})` : '';
  $('meldt-ord').replaceChildren(...gone.map((x) => { const li = el('li'), b = button('stille', T.undo, () => setGone(gone.filter((y) => y.w !== x.w))); b.setAttribute('aria-label', say(T.showAgain, { w: x.w })); li.append(el('b', '', x.w), b); return li; }));
}
$('meld').addEventListener('click', () => {
  const w = barWord; if (!w) return;
  const at = [...rows.children].findIndex((li) => li.contains(barEl)); quiet = true;
  setGone([{ w, at: Date.now(), sent: 0, k: undone.find((x) => x.w === w)?.k || mem.code() }, ...gone.filter((x) => x.w !== w)]); bar(w, true); $('meld-fortryd').focus({ preventScroll: true });
  $('sig').textContent = `${w} ${T.hiddenNow}`; clearTimeout(sendTimer); sendTimer = setTimeout(() => {
    if (barWord === w) { const had = barEl.contains(document.activeElement); bar(''); if (had) rows.children[Math.min(Math.max(at, 0), rows.children.length - 1)]?.firstChild.focus({ preventScroll: true }); }
    sendGone();
  }, 8000);
});
$('meld-fortryd').addEventListener('click', () => { const w = barWord; bar(''); back = w; setGone(gone.filter((x) => x.w !== w)); });
document.addEventListener('pointerdown', (e) => { if (barWord && !barEl.contains(e.target) && !e.target.closest('.row')) bar(''); });
$('meldt-kopi').addEventListener('click', async () => { const b = $('meldt-kopi'); try { await navigator.clipboard.writeText(gone.map((x) => x.w).join('\n') + '\n'); b.textContent = T.copied; } catch { b.textContent = T.copyFailed; } setTimeout(() => { b.textContent = T.copyList; }, 1400); });
// Kun ordet, sproget og ordets egen tilfældige kode sendes. Ingen bogstaver, ingen søgning. Uden net prøves der igen næste gang.
let sending = Promise.resolve(); const sendGone = () => { sending = sending.then(sendNow); };         // ét kald ad gangen, og intet bliver sprunget over
async function sendNow() {
  if (!CONF.meld || navigator.onLine === false) return;
  const post = (x, more) => fetch(CONF.meld, { method: 'POST', credentials: 'omit', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ord: x.w, sprog: CONF.lang, kode: x.k, ...more }) }), done = (r) => [202, 204, 422].includes(r.status);      // 422: ordet er allerede ude af ordbogen. Alt andet prøves igen næste gang
  try {
    for (const x of undone.filter((y) => !y.sent).slice(0, 20)) { const r = await post(x, { fortryd: true });
      if (r.status !== 204 && r.status !== 401) return;                                          // 401: en anden har også fjernet ordet. Så er det kun tilbage på den her enhed
      x.sent = 1; mem.saveUndone(CONF.lang, undone); }
    for (const x of gone.filter((y) => !y.sent && Date.now() - y.at > 7900).slice(0, 20)) { if (!x.k) { x.k = mem.code(); mem.saveReported(CONF.lang, gone); } if (!done(await post(x))) return; x.sent = 1; mem.saveReported(CONF.lang, gone);
      if (!gone.includes(x)) { undone = [{ w: x.w, k: x.k, sent: 0 }, ...undone]; mem.saveUndone(CONF.lang, undone); sendGone(); } }      // fortrudt, mens det blev sendt
  } catch { /* uden net: prøves igen næste gang */ }
}
// Ord, der er fjernet for alle. Kun sproget sendes. Fejler det, bruges listen fra sidst.
async function fetchRemoved() {
  if (!CONF.meld || navigator.onLine === false) return;
  try {
    const r = await fetch(`${CONF.meld}?sprog=${CONF.lang}`, { credentials: 'omit' }), l = r.ok && await r.json(); if (!Array.isArray(l)) return;
    const next = mem.wordList(l), before = gone.length + undone.length, was = removed.join();
    undone = undone.filter((x) => !x.sent || next.includes(x.w));
    gone = gone.filter((x) => x.k || !next.includes(x.w));                                        // et gammelt forslag uden kode er godkendt og kan ikke fortrydes herfra
    removed = next; if (was === next.join() && before === gone.length + undone.length) return;
    mem.saveRemoved(CONF.lang, removed); mem.saveUndone(CONF.lang, undone); mem.saveReported(CONF.lang, gone); hide(); paintGone(); search();
  } catch { /* næste gang */ }
}
addEventListener('online', sendGone);

// ---- når der ikke er en liste ----
const button = (cls, text, fn) => { const b = el('button', cls, text); b.type = 'button'; b.addEventListener('click', fn); return b; };
const tryIt = (rack, board) => { shut(); change({ ...BLANK, rack: cleanRack(rack).slice(0, MAX_RACK), board: cleanBoard(board || '').slice(0, MAX_BOARD) }); };
function line(first, second, fn) { const li = el('li'), b = button('', '', fn); b.append(el('b', '', first), el('span', '', second), icon('frem')); li.append(b); return li; }
// Eksemplerne ligger allerede i siden, og pladsen er sat af i app.css, så hjælpen nedenunder ikke hopper, mens der hentes.
let slow = false; setTimeout(() => { slow = true; if (S.rack && status.phase === 'loading') paintEmpty(); }, 300);
function paintEmpty() {
  const box = $('empty'), waiting = !!S.rack && status.phase === 'loading'; let out;
  page.toggle('venter', waiting); page.remove('kendt');
  if (S.rack && status.phase === 'ready') {
    if (shown.total) return;
    const len = S.from === S.to ? S.from : say(T.to, { a: S.from, b: S.to });
    out = [el('h2', '', S.board ? say(T.noneBoard, { m: S.board }) : S.from ? say(T.noneLength, { n: len }) : T.none)];
    if (S.board) out.push(button('blid', say(T.dropBoard, { m: S.board }), () => change({ board: '' })));
    if (S.from) out.push(button('blid', T.dropLength, () => change({ from: 0, to: 0 })));
    if (!S.board && !S.from) out.push(el('p', '', T.noneHint));
    $('sig').textContent = out[0].textContent;
  } else {
    dock(); rows.replaceChildren(); $('more').hidden = true; $('head').hidden = true; body.classList.remove('harord', 'viserproev'); shown = { total: 0, items: 0 }; paintCounts(null);
    if (waiting && !slow) out = [];                                                               // en gemt ordbog er klar om et øjeblik
    else if (waiting) {
      const bar = el('div', 'load'); bar.style.setProperty('--p', status.p); bar.setAttribute('role', 'progressbar'); bar.setAttribute('aria-valuenow', Math.round(status.p * 100)); bar.setAttribute('aria-label', T.loading);
      out = [el('h2', '', T.loading), el('p', '', T.loadingHint), bar];
    } else if (status.phase === 'failed') {
      const gone = status.why === 'withheld';
      out = [el('h2', '', gone ? T.withheld : T.failed), el('p', '', gone ? T.withheldHint : T.failedHint)];
      if (!gone) out.push(button('blid', T.retry, () => { status = { phase: 'loading', p: 0 }; paintEmpty(); client.init(CONF.lang, CONF.ordbog); }));
    } else {
      const l = mem.recent(), top = el('div', 'top'), ul = el('ul', 'linjer');
      top.append(el('h2', '', l.length ? T.recent : T.try));
      if (l.length) { top.append(button('stille', T.forget, () => { mem.forget(); paintEmpty(); })); ul.append(...l.map((s) => line(cleanRack(s.letters), s.boardPattern, () => tryIt(s.letters, s.boardPattern)))); }
      else ul.append(...CONF.examples.map(([text, rack, p]) => line(p || rack, text, () => tryIt(rack, p)))); body.classList.toggle('viserproev', !l.length);
      out = [top, ul];
    }
  }
  box.replaceChildren(...out); box.hidden = false;
}
$('guide').addEventListener('click', (e) => { const b = e.target.closest('[data-try]'); if (!b) return; tryIt(...b.dataset.try.split('|')); scrollTo({ top: 0, behavior: calm() ? 'auto' : 'smooth' }); });

// ---- klar uden net ----
let shell = null;
function paintOffline() {
  const s = $('offline'), ok = status.phase === 'ready' && status.saved && shell === true;
  body.dataset.offline = ok ? 'ready' : 'no';
  s.lastElementChild.textContent = ok ? T.offReady : status.phase === 'loading' ? T.offLoading : status.why === 'quota' ? T.offQuota : shell === false || status.phase === 'failed' || status.why ? T.offNo : T.offLoading;
  s.firstElementChild.firstElementChild.setAttribute('href', ok ? '#i-net' : '#i-henter');
  if (status.count) $('dictcount').textContent = num(status.count);
}
async function checkShell() {
  if (!('serviceWorker' in navigator)) { shell = false; return paintOffline(); }
  const reg = await navigator.serviceWorker.ready;
  const ch = new MessageChannel();
  ch.port1.onmessage = ({ data }) => { shell = data.ok; paintOffline(); };
  reg.active.postMessage({ t: 'status' }, [ch.port2]);
}
async function register() {
  if (!('serviceWorker' in navigator)) return checkShell();
  try {
    // Den gamle udgave kunne have registreret en worker, der kun dækkede sin egen mappe.
    for (const r of await navigator.serviceWorker.getRegistrations()) if (r.scope.includes('/src/workers/')) await r.unregister();
    const reg = await navigator.serviceWorker.register('/sw.js', { scope: '/', updateViaCache: 'none' }), w = reg.installing;
    // Kan en fil ikke hentes, bliver der aldrig en at vente på. Så siges det, og der prøves igen, når nettet er tilbage.
    w?.addEventListener('statechange', () => { if (w.state === 'redundant' && !reg.active) { shell = false; paintOffline(); } });
    if (w?.state === 'redundant' && !reg.active) { shell = false; return paintOffline(); }
    await checkShell();
  } catch { shell = false; paintOffline(); }
}

// ---- start ----
function fromLink() {
  if (!location.hash.startsWith('#prov=')) return false;
  let v = ''; try { v = decodeURIComponent(location.hash.slice(6)); } catch { /* ødelagt link */ }
  history.replaceState(null, '', location.pathname);
  const [rack, board] = v.split('|'); if (!cleanRack(rack)) return false;
  Object.assign(S, BLANK, { rack: cleanRack(rack).slice(0, MAX_RACK), board: cleanBoard(board || '').slice(0, MAX_BOARD) }); return true;
}
// På langsomt net kan man nå at skrive, før denne fil er hentet. Det, der allerede står i felterne, vinder over det gemte.
const early = { rack: cleanRack(rackIn.value).slice(0, MAX_RACK), board: cleanBoard(boardIn.value).slice(0, MAX_BOARD) }, linked = fromLink();
const saved = linked ? null : mem.loadLast(30 * 60e3), begun = !!(early.rack || early.board) && !(saved && saved.rack === early.rack && (saved.board || '') === early.board), last = begun ? null : saved;
if (begun && !linked) Object.assign(S, early);
if (last) {
  const f = +last.from, t = +last.to, ok = f >= 2 && t >= f && t <= 15;
  Object.assign(S, { rack: cleanRack(last.rack).slice(0, MAX_RACK), board: typeof last.board === 'string' ? cleanBoard(last.board).slice(0, MAX_BOARD) : '', from: ok ? f : 0, to: ok ? t : 0, sort: SORTS.includes(last.sort) ? last.sort : 'score' });
}
addEventListener('hashchange', () => { if (fromLink()) change({}); });
paintInputs(); paintOffline(); paintEmpty();
paintGone(); if (gone.length || removed.length) hide();
setTimeout(sendGone, gone.some((x) => !x.sent && Date.now() - x.at < 8000) ? 8100 : 4000);      // et ord meldt lige før en genindlæsning skal også med
client.init(CONF.lang, CONF.ordbog);
if (matchMedia('(pointer:fine)').matches && !matchMedia('(any-pointer:coarse)').matches && !location.hash) rackIn.focus({ preventScroll: true });
register();
addEventListener('load', () => setTimeout(() => { client.update(); fetchRemoved(); }, 1500));
addEventListener('online', () => { if (status.phase === 'failed') client.init(CONF.lang, CONF.ordbog); else client.update(); if (shell === false) register(); });
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') keep(); else { sendGone(); if (!barWord) fetchRemoved(); } });   // tilbage fra spillet. Er et ord valgt, må listen ikke flytte sig
