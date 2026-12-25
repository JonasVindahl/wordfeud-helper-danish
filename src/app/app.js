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

async function copyText(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch { /* prøv textarea-fallback på http */ }
  try {
    const a = document.createElement('textarea'); a.value = text; a.setAttribute('readonly', ''); a.style.position = 'fixed'; a.style.opacity = '0';
    document.body.append(a); a.select(); const ok = document.execCommand('copy'); a.remove(); return !!ok;
  } catch { return false; }
}

const BLANK = { rack: '', board: '', from: 0, to: 0, sort: 'score' };                         // from og to er 0, når alle længder er med
const S = { ...BLANK };
let undo = null, status = { phase: 'loading', p: 0 }, shown = { total: 0, items: 0 }, labelTimer, copyTimer, listCopyTimer;
const rackIn = $('rack'), boardIn = $('board'), rows = $('rows'), body = document.body, page = document.documentElement.classList;

// ---- søgning ----
// Der søges først, når der står noget i begge felter
const both = () => !!(S.rack && S.board);
// Står der kun bogstaver på bordet, må de stå hvor som helst i ordet. Ellers kunne der aldrig komme et svar.
const pattern = () => (!/[.*]/.test(S.board) ? '*' + S.board + '*' : S.board);
const lens = () => (S.from ? Array.from({ length: S.to - S.from + 1 }, (_, i) => S.from + i) : null);
const client = createClient(CONF.worker, {
  progress: ({ p }) => { status.p = p; paintEmpty(); },
  ready(m) { status = { phase: 'ready', ...m }; paintOffline(); search(); if (m.saved) checkShell(); },
  failed(m) { status = { phase: 'failed', ...m }; paintOffline(); paintEmpty(); },
  result: paintResult,
  more(m) {
    const at = shown.items;
    appendRows(m.items);
    if (m.items.length) {
      rows.children[at]?.firstChild?.focus({ preventScroll: true });
      $('sig').textContent = `${num(shown.items)} / ${num(shown.total)}`;
    }
  },
  missing(m) { gone = gone.filter((x) => !m.words.includes(x.w)); mem.saveReported(CONF.lang, gone); paintGone(); },
});
function search() { if (status.phase === 'ready' && both()) client.search({ rack: S.rack, pattern: pattern(), lens: lens(), sort: S.sort }, FIRST); else { client.drop(); paintEmpty(); } }

function change(part) {
  Object.assign(S, part);
  if (S.rack || S.board) undo = null;
  paintInputs(); search();
  mem.saveLast(S.rack || S.board ? { ...S } : null);
  if (scrollY > $('ordene').offsetTop && matchMedia('(min-width:900px)').matches) scrollTo(0, 0);
}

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
  const c = $('clear'), isUndo = !used() && !!undo;
  c.classList.toggle('fortryd', isUndo); c.disabled = !used() && !undo;
  c.setAttribute('aria-label', isUndo ? T.undo : T.clear);
}
function paintCounts(counts) {
  const all = counts ? Object.values(counts).reduce((x, y) => x + y, 0) : 0; $('alle').lastChild.textContent = all ? num(all) : ''; $('tal').classList.toggle('uden', !all);
  for (const b of $('tal').querySelectorAll('[data-n]')) {
    const n = +b.dataset.n, c = counts ? counts[n] : null, zero = c === 0;
    b.lastChild.textContent = c ? num(c) : ''; b.classList.toggle('nul', zero);
    b.disabled = zero;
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
  const full = clean(raw), v = full.slice(0, max), pos = Math.min(max, clean(raw.slice(0, at)).length);
  input.value = v; input.setSelectionRange(pos, pos);
  const bad = [...raw.toUpperCase()].find((c) => !/[\s?_.*]/.test(c) && !tile(c));
  change({ [key]: v });
  if (bad) note(input.id, say(T.rejected, { c: bad }));
  else if (full.length > max) note(input.id, say(T.truncated, { n: max }));
}
const tile = (c) => { const t = toTiles(c, LANG.alphabet); return t && LANG.alphabet.includes(t) ? t : ''; };                    // É bliver til E, hvis sproget ikke har brikken
const cleanRack = (s) => [...s.normalize('NFC').toUpperCase()].map((c) => (/[\s?_*]/.test(c) ? '?' : tile(c))).join('');
const cleanBoard = (s) => [...s.normalize('NFC').toUpperCase()].map((c) => (/[\s?_.]/.test(c) ? '.' : c === '*' ? c : tile(c))).join('').replace(/\*+/g, '*');
rackIn.addEventListener('input', () => typed(rackIn, cleanRack, MAX_RACK, 'rack'));
boardIn.addEventListener('input', () => typed(boardIn, cleanBoard, MAX_BOARD, 'board'));
for (const i of [rackIn, boardIn]) i.addEventListener('keydown', (e) => {
  if (e.key === 'ArrowDown') { e.preventDefault(); rows.querySelector('.row')?.focus(); }
  else if (e.key === 'Enter') { e.preventDefault(); onSubmit(); }
});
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
  const before = { ...S }; change({ ...BLANK }); undo = before; paintInputs();
});

// Enter / Søg på tastaturet lukker tastaturet eller fører til det manglende felt
function onSubmit(e) {
  if (e) e.preventDefault();
  shut();
  if (!both()) return (S.rack ? boardIn : rackIn).focus();
  const touch = matchMedia('(pointer:coarse)').matches, wasTyping = document.activeElement === rackIn || document.activeElement === boardIn;
  if (touch) hideKeyboard();
  if (!shown.total) return;
  const top = $('head').getBoundingClientRect().top;
  if (top > innerHeight - 260 || (touch && !wasTyping && top > 20)) $('ordene').scrollIntoView({ behavior: calm() ? 'auto' : 'smooth' });
  if (!touch) rows.querySelector('.row')?.focus({ preventScroll: true });
}
$('felter').addEventListener('submit', onSubmit);
const calm = () => matchMedia('(prefers-reduced-motion:reduce)').matches;

// ---- det, der svæver: længde, sortering, sprog ----
const POPS = [['length', 'length-valg'], ['sort', 'sort-valg'], ['sprog', 'sprog-valg']];
let byMouse = false;
function shut(back) { byMouse = false; for (const [b, p] of POPS) if (!$(p).hidden) { $(p).hidden = true; $(b).setAttribute('aria-expanded', 'false'); if (back) $(b).focus(); } }
for (const [b, p] of POPS) $(b).addEventListener('click', () => {
  const open = $(p).hidden; shut();
  if (open) { $(p).hidden = false; $(b).setAttribute('aria-expanded', 'true'); if (matchMedia('(pointer:fine)').matches) ($(p).querySelector(':checked') || $(p).querySelector('[aria-pressed=true],[aria-current]'))?.focus({ preventScroll: true }); }
});
document.addEventListener('pointerdown', (e) => { if (!e.target.closest('.svaev') && !POPS.some(([b]) => $(b).contains(e.target))) shut(); });
$('alle').addEventListener('click', () => change({ from: 0, to: 0 }));
$('tal').addEventListener('click', (e) => {
  const btn = e.target.closest('button'); if (!btn || btn.disabled) return;
  const n = +btn.dataset.n; if (!n) return;
  if (!S.from || S.from !== S.to) change({ from: n, to: n });                                  // første tal
  else if (S.from === n) change({ from: 0, to: 0 });                                           // samme tal igen
  else change({ from: Math.min(S.from, n), to: Math.max(S.from, n) });                         // andet tal giver fra og til
});
$('sort-valg').addEventListener('pointerdown', () => { byMouse = true; });
$('sort-valg').addEventListener('keydown', () => { byMouse = false; });
$('sort-valg').addEventListener('click', (e) => { if (byMouse && e.target.closest('label')?.querySelector(':checked')) shut(); });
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
  const boardSet = new Set(x.boardAt || []);
  [...x.word].forEach((c, i) => {
    if (x.jokerAt.includes(i)) t.append(el('span', i ? 'jk' : 'jk foerst', c));
    else if (boardSet.has(i)) t.append(el('span', 'bd', c));
    else t.append(c);
  });
  w.append(t, icon('kopi'));
  const pSpan = el('span', 'p'); pSpan.setAttribute('aria-hidden', 'true');
  if (x.bingo) pSpan.append(el('span', 'b40', '+40'));
  pSpan.append(String(x.score));
  const per = (x.score / x.word.length).toLocaleString(CONF.lang, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const bSpan = el('span', 'b kol-b', per); bSpan.setAttribute('aria-hidden', 'true');
  const lSpan = el('span', 'l', x.word.length); lSpan.setAttribute('aria-hidden', 'true');
  b.append(w, pSpan, bSpan, lSpan);
  const parts = [say(T.rowLabel, { w: x.word.toLocaleLowerCase(CONF.lang), s: x.score, n: x.word.length })];
  if (x.bingo) parts.push(T.rowBingo);
  if (x.jokers) parts.push(say(T.rowJoker, { c: x.jokerAt.map((i) => x.word[i]).join(T.and) }));
  b.setAttribute('aria-label', `${parts.join(', ')}. ${T.rowCopy}`);
  li.append(b); return li;
}
function appendRows(items) {
  const f = document.createDocumentFragment(); for (const x of items) f.append(rowEl(x));
  rows.append(f); shown.items += items.length; $('more').hidden = shown.items >= shown.total;
}
function paintResult(m) {
  dock(); if (barWord && $('meld-fortryd').hidden) bar(''); page.remove('venter', 'kendt'); shown = { total: m.total, items: 0 };
  $('count').textContent = say(m.total === 1 ? T.oneWord : T.words, { n: num(m.total) });
  if (!quiet) $('sig').textContent = $('count').textContent;
  quiet = false;
  $('head').hidden = !m.total; body.classList.toggle('harord', m.total > 0); body.classList.remove('viserproev');
  // Hele listen har samme skriftstørrelse. Den følger det længste ord, så intet bliver klippet på en telefon.
  const long = Object.keys(m.counts).reduce((a, n) => (m.counts[n] && (!S.from || (n >= S.from && n <= S.to)) ? Math.max(a, n) : a), 0);
  rows.className = long > 12 ? 'l3' : long > 10 ? 'l2' : '';
  rows.replaceChildren(); appendRows(m.items); paintCounts(m.counts);
  if (m.total) $('empty').hidden = true; else paintEmpty();
  if (back) { (rows.querySelector(`[data-w="${back}"]`) || rows.querySelector('.row'))?.focus({ preventScroll: true }); back = ''; }
}
$('more').addEventListener('click', () => { client.more(shown.items, MORE); });

async function doCopy(word) {
  const ok = await copyText(word.toLocaleLowerCase(CONF.lang));
  const btn = $('kopi');
  btn.replaceChildren(icon(ok ? 'ok' : 'fejl'), el('span', '', ok ? T.copied : T.copyFailed));
  btn.classList.add('kopieret');
  $('sig').textContent = ok ? T.copied : T.copyFailed;
  clearTimeout(copyTimer);
  copyTimer = setTimeout(() => { btn.replaceChildren(icon('kopi'), el('span', '', T.copy)); btn.classList.remove('kopieret'); }, 1800);
}

rows.addEventListener('click', async (e) => {
  const b = e.target.closest('.row'); if (!b) return;
  for (const x of rows.querySelectorAll('.valgt')) x.classList.remove('valgt');
  b.classList.add('valgt');
  if (matchMedia('(pointer:coarse)').matches) hideKeyboard();                                // ordet er valgt, så tastaturet må gerne gå væk
  bar(b.dataset.w, false, b.parentNode);
  if (e.target.closest('.i-kopi')) await doCopy(b.dataset.w);
});
rows.addEventListener('keydown', (e) => {
  if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
  e.preventDefault(); const li = e.target.closest('li'), to = e.key === 'ArrowDown' ? li.nextElementSibling : li.previousElementSibling;
  if (to) to.firstChild.focus(); else if (e.key === 'ArrowUp') rackIn.focus();
});

// ---- ord, der ikke findes i spillet ----
// Bjælken kommer frem, når et ord er valgt, og har både Kopiér og Rapportér side om side.
// Et rapporteret ord skjules straks på enheden. Er der en modtager (CONF.meld), sendes det efter 8 sekunder, og så er det væk hos alle.
let gone = mem.reported(CONF.lang), removed = CONF.meld ? mem.loadRemoved(CONF.lang) : [], undone = CONF.meld ? mem.loadUndone(CONF.lang) : [], barWord = '', sendTimer, quiet = false, back = '';
const barEl = $('bjaelke'), barHome = barEl.parentNode;
const dock = () => { if (rows.contains(barEl)) barHome.append(barEl); };                        // listen skiftes ud, bjælken skal ikke med
function bar(w, done, li) {
  barWord = w; barEl.hidden = !w;
  body.classList.toggle('harbjaelke', !!w);
  if (!w) { for (const x of rows.querySelectorAll('.valgt')) x.classList.remove('valgt'); return; }
  clearTimeout(copyTimer);
  const kBtn = $('kopi'); kBtn.replaceChildren(icon('kopi'), el('span', '', T.copy)); kBtn.classList.remove('kopieret'); kBtn.hidden = !!done;
  kBtn.setAttribute('aria-label', `${T.copy} ${w}`);
  barEl.querySelector('b').textContent = w; barEl.querySelector('p span').textContent = done ? T.hiddenNow : ''; $('meld').setAttribute('aria-label', `${T.report} ${w}`);
  $('meld').hidden = !!done; $('meld-fortryd').hidden = !done;
  (li || barHome).append(barEl);                                                                  // lige efter ordet, så Tab fører derhen
}
$('kopi').addEventListener('click', () => { if (barWord) doCopy(barWord); });

const hide = () => client.hide([...new Set([...gone.map((x) => x.w), ...removed.filter((w) => !undone.some((x) => x.w === w))])]);
function setGone(l) {
  // Fortrydes et ord, der er sendt, skal det også tilbage hos alle andre
  const restored = gone.filter((x) => x.sent && x.k && !l.some((y) => y.w === x.w)).map(({ w, k }) => ({ w, k, sent: 0 }));
  undone = [...restored, ...undone.filter((x) => !l.some((y) => y.w === x.w) && !restored.some((y) => y.w === x.w))]; if (CONF.meld) mem.saveUndone(CONF.lang, undone);
  gone = l; mem.saveReported(CONF.lang, gone); hide(); paintGone(); search(); if (restored.length) sendGone();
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
$('meldt-kopi').addEventListener('click', async () => {
  const b = $('meldt-kopi'), ok = await copyText(gone.map((x) => x.w).join('\n') + '\n');
  b.textContent = ok ? T.copied : T.copyFailed; $('sig').textContent = b.textContent;
  clearTimeout(listCopyTimer); listCopyTimer = setTimeout(() => { b.textContent = T.copyList; }, 1800);
});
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
// Knappen forsvinder, når den er brugt. Med tastatur og mus skal man ikke miste sin plads på siden.
const wayOut = (text, part, focus, primary = false) => button(primary ? 'staerk' : 'blid', text, () => { change(part); if (matchMedia('(pointer:coarse)').matches) hideKeyboard(); else (focus || boardIn).focus({ preventScroll: true }); });
function tilesNode(rack, p) {
  const wrap = el('span', 'brikker'); wrap.setAttribute('aria-hidden', 'true');
  for (const c of p || '') {
    if (c === '.') wrap.append(el('span', 't t-one'));
    else if (c === '*') { const s = el('span', 't t-any'); s.append(icon('flere')); wrap.append(s); }
    else wrap.append(el('span', 't', c));
  }
  if (p === '*' && rack && rack.includes('?')) wrap.append(el('span', 't t-jk', '?'));
  return [wrap, el('span', 'sr', p || rack)];
}
function line(rack, p, text, fn) { const li = el('li'), b = button('', '', fn); b.dataset.try = `${rack}|${p}`; b.append(...tilesNode(rack, p), el('span', 'd', text), icon('frem')); li.append(b); return li; }
// Eksemplerne ligger allerede i siden, og pladsen er sat af i app.css, så hjælpen nedenunder ikke hopper, mens der hentes.
let slow = false; setTimeout(() => { slow = true; if (both() && status.phase === 'loading') paintEmpty(); }, 300);
function paintEmpty() {
  const box = $('empty'), waiting = both() && status.phase === 'loading'; let out;
  page.toggle('venter', waiting); page.remove('kendt');
  if (both() && status.phase === 'ready') {
    if (shown.total) return;
    out = [el('h2', '', T.none), el('p', '', T.noneHint)];
    if (S.board !== '*') out.push(wayOut(T.dropBoard, { board: '*' }));
    if (S.from) out.push(wayOut(T.dropLength, { from: 0, to: 0 }, $('length')));
    $('sig').textContent = out[0].textContent;
  } else {
    dock(); if (barWord && $('meld-fortryd').hidden) bar(''); rows.replaceChildren(); $('more').hidden = true; $('head').hidden = true; body.classList.remove('harord', 'viserproev'); shown = { total: 0, items: 0 }; paintCounts(null);
    if (waiting && !slow) out = [];                                                               // en gemt ordbog er klar om et øjeblik
    else if (waiting) {
      const barElLoad = el('div', 'load'); barElLoad.style.setProperty('--p', status.p); barElLoad.setAttribute('role', 'progressbar'); barElLoad.setAttribute('aria-valuemin', '0'); barElLoad.setAttribute('aria-valuemax', '100'); barElLoad.setAttribute('aria-valuenow', Math.round(status.p * 100)); barElLoad.setAttribute('aria-label', T.loading);
      out = [el('h2', '', T.loading), el('p', '', T.loadingHint), barElLoad];
    } else if (status.phase === 'failed') {
      const goneDict = status.why === 'withheld';
      out = [el('h2', '', goneDict ? T.withheld : T.failed), el('p', '', goneDict ? T.withheldHint : T.failedHint)];
      if (!goneDict) out.push(button('blid', T.retry, () => { status = { phase: 'loading', p: 0 }; paintEmpty(); client.init(CONF.lang, CONF.ordbog); }));
    } else if (S.rack || S.board) {                                                               // det ene felt mangler
      out = [el('h2', '', S.rack ? T.askBoard : T.askRack), el('p', '', S.rack ? T.askBoardHint : T.askRackHint)];
      if (S.rack) out.push(wayOut(T.boardEmpty, { board: '*' }, null, true));
      $('sig').textContent = out[0].textContent;
    } else {
      const ul = el('ul', 'linjer'); ul.append(...CONF.examples.map(([text, rack, p]) => line(rack, p, text, () => tryIt(rack, p))));
      out = [el('h2', '', T.try), ul]; body.classList.add('viserproev');
    }
  }
  box.replaceChildren(...out); box.hidden = false;
}

// ---- klar uden net ----
let shell = null;
function paintOffline() {
  const s = $('offline'), ok = status.phase === 'ready' && status.saved && shell === true;
  const err = status.phase === 'failed' || status.why === 'quota' || shell === false || !!status.why;
  body.dataset.offline = ok ? 'ready' : 'no';
  s.lastElementChild.textContent = ok ? T.offReady : status.phase === 'loading' ? T.offLoading : status.why === 'quota' ? T.offQuota : err ? T.offNo : T.offLoading;
  s.firstElementChild.firstElementChild.setAttribute('href', ok ? '#i-net' : err ? '#i-fejl' : '#i-henter');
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
const saved = linked ? null : mem.loadLast(30 * 60e3), begun = !!(early.rack || early.board) && !(saved && (saved.rack || '') === early.rack && (saved.board || '') === early.board), last = begun ? null : saved;
if (begun && !linked) Object.assign(S, early);
if (last) {
  const f = +last.from, t = +last.to, ok = f >= 2 && t >= f && t <= 15;
  Object.assign(S, { rack: typeof last.rack === 'string' ? cleanRack(last.rack).slice(0, MAX_RACK) : '', board: typeof last.board === 'string' ? cleanBoard(last.board).slice(0, MAX_BOARD) : '', from: ok ? f : 0, to: ok ? t : 0, sort: SORTS.includes(last.sort) ? last.sort : 'score' });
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
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { sendGone(); if (!barWord) fetchRemoved(); } });   // tilbage fra spillet. Er et ord valgt, må listen ikke flytte sig
