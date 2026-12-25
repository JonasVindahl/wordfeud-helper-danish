import { icon, sprite } from './ikoner.mjs';
export const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
// `M*` i en tekst er noget, man selv skriver, og står med fed
export const mark = (s) => esc(s).replace(/`([^`]+)`/g, '<b class="tast">$1</b>'), plain = (s) => s.replace(/`/g, '');
// Det, der kun er sandt, når siden kan sende rapporter
export const fill = (s, t, meld) => t.replace('{alle}', meld ? s.meldt.alle : s.meldt.lokal).replace(' {sendt}', meld ? ' ' + s.meldt.sendt : '');
export const ORIGIN = 'https://wordfeud.jonasvindahl.dev';
export const CSP = "default-src 'none'; script-src 'self'; style-src 'self'; font-src 'self'; img-src 'self'; connect-src 'self'; worker-src 'self'; manifest-src 'self'; base-uri 'none'; form-action 'none'";

export const tilesHtml = (rack, p) => {
  const out = [];
  for (const c of p || '') {
    if (c === '.') out.push('<span class="t t-one"></span>');
    else if (c === '*') out.push(`<span class="t t-any">${icon('flere')}</span>`);
    else out.push(`<span class="t">${esc(c)}</span>`);
  }
  if (p === '*' && rack && rack.includes('?')) out.push('<span class="t t-jk">?</span>');
  return `<span class="brikker" aria-hidden="true">${out.join('')}</span><span class="sr">${esc(p || rack)}</span>`;
};

export function head({ s, route, title, desc, all, a, ld = [], early = false }) {
  const alt = all.map((l) => `<link rel="alternate" hreflang="${l.lang}" href="${ORIGIN}${l.base}${route}">`).join('');
  const file = (u) => a.ikoner?.[u] || u;
  const ogImg = file(`/og-${s.lang}.png`);
  return `<!doctype html>
<html lang="${s.lang}" data-build="${a.build}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta http-equiv="Content-Security-Policy" content="${CSP}">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${ORIGIN}${s.base}${route}">
${alt}<link rel="alternate" hreflang="x-default" href="${ORIGIN}/${route}">
<link rel="stylesheet" href="${a.css}">
${early ? `<script src="${a.foer}"></script>\n` : ''}<link rel="preload" href="${a.tekst}" as="font" type="font/woff2" crossorigin>
<link rel="manifest" href="${s.base}manifest.webmanifest">
<link rel="icon" href="${file('/favicon.svg')}" type="image/svg+xml"><link rel="icon" href="${file('/favicon.ico')}" sizes="32x32">
<link rel="apple-touch-icon" href="${file('/apple-touch-icon.png')}">
<meta name="theme-color" media="(prefers-color-scheme:light)" content="${a.light}"><meta name="theme-color" media="(prefers-color-scheme:dark)" content="${a.dark}">
<meta name="apple-mobile-web-app-title" content="${esc(s.shortName)}">
<meta name="twitter:card" content="summary_large_image">
<meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:type" content="website"><meta property="og:url" content="${ORIGIN}${s.base}${route}"><meta property="og:image" content="${ORIGIN}${ogImg}"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:image:alt" content="${esc(title)}"><meta property="og:locale" content="${s.ogLocale}">
${ld.map((x) => `<script type="application/ld+json">${JSON.stringify(x).replace(/</g, '\\u003c')}</script>`).join('\n')}
</head>`;
}

const APP_ICONS = ['flag', 'x', 'globe', 'guide', 'pil', 'brik', 'faq', 'app', 'ok', 'kopi', 'fortryd', 'net', 'henter', 'fejl', 'frem', 'ryd', 'en', 'flere'];

export function appPage({ s, all, a, meta }) {
  const u = s.ui, conf = { lang: s.lang, worker: a.worker, ordbog: meta || null, t: u, meld: a.meld || null, examples: s.examples };
  const key = (id, inner, word, long) => `<button type="button" class="tegn" id="${id}" aria-label="${esc(long)}" title="${esc(long)}">${inner}${word ? `<span>${word}</span>` : ''}</button>`;
  const field = (id, label, ex, max, keys, clear) => `<div class="felt" id="${id}-felt"><label for="${id}" id="${id}-navn">${label}</label><input id="${id}" type="text" maxlength="${max}" placeholder="${ex}" autocomplete="off" autocapitalize="characters" autocorrect="off" spellcheck="false" enterkeyhint="search"><div class="knapper"><button type="button" class="kryds" id="${id}-ryd" aria-label="${esc(clear)}" hidden>${icon('x')}</button>${keys}</div></div>`;
  const pill = (id, label, value) => `<button type="button" class="pille" id="${id}" aria-expanded="false" aria-controls="${id}-valg"><span>${label}</span> <b>${value}</b>${icon('pil')}</button>`;
  const num = Array.from({ length: 14 }, (_, i) => i + 2);
  const lines = (l) => l.map(([t, r, p]) => `<li><button type="button" data-try="${esc(r + '|' + p)}">${tilesHtml(r, p)}<span class="d">${esc(t)}</span>${icon('frem')}</button></li>`).join('');
  const signBadge = (g) => (g === '?' ? '<span class="m-joker">?</span>' : `<span class="m-tegn" aria-hidden="true">${icon(g === '.' ? 'en' : 'flere')}</span>`);
  return `<body class="viserproev">${sprite(APP_ICONS)}
<div id="side">
<div id="top">
<header><h1>${esc(s.h1)}</h1><div class="menu"><button type="button" id="sprog" aria-expanded="false" aria-controls="sprog-valg" aria-label="${s.name} (${s.lang.toUpperCase()}), ${u.langs.toLowerCase()}">${icon('globe')}<span class="lang">${s.name}</span><span class="kort">${s.lang.toUpperCase()}</span></button><nav class="svaev" id="sprog-valg" aria-label="${u.langs}" hidden>${all.map((x) => `<a href="${x.base}" lang="${x.lang}" hreflang="${x.lang}"${x === s ? ' aria-current="page"' : ''}>${x.name}${x === s ? icon('ok') : ''}</a>`).join('')}</nav></div><a href="#hjaelp" id="til-hjaelp">${icon('guide')}<span>${u.help}</span></a></header>
<form id="felter" role="search" autocomplete="off" aria-label="${u.find}">
${field('rack', u.rack, u.rackEx, 40, key('joker', '<b>?</b>', u.joker, u.jokerLong), u.clearRack)}
${field('board', u.board, u.boardEx, 20, key('one', icon('en'), '', u.oneLong) + key('rest', icon('flere'), '', u.restLong), u.clearBoard)}
<p class="tegn-hint" aria-hidden="true"><span><span class="h-k">${icon('en')}</span>${esc(u.oneShort)}</span><span><span class="h-k">${icon('flere')}</span>${esc(u.restShort)}</span></p>
<div class="valg">
  <div class="valg-r">
    ${pill('length', u.length, u.all)}${pill('sort', u.sort, u.sorts.score)}
    <button type="button" id="clear" aria-label="${esc(u.clear)}"><span class="a">${icon('ryd')}<span class="ryd-t">${u.clearShort}</span></span><span class="b">${icon('fortryd')}<span class="ryd-t">${u.undo}</span></span></button>
  </div>
  <div class="svaev" id="length-valg" role="group" aria-label="${u.length}" hidden><span class="titel">${u.length}</span><div id="tal" class="uden"><button type="button" id="alle" aria-pressed="true" aria-label="${u.allLong}"><b>${u.all}</b><span aria-hidden="true"></span></button>${num.map((n) => `<button type="button" data-n="${n}" aria-pressed="false"><b>${n}</b><span aria-hidden="true"></span></button>`).join('')}</div><p>${u.lengthHint}</p></div>
  <div class="svaev" id="sort-valg" role="radiogroup" aria-label="${u.sort}" hidden><span class="titel">${u.sort}</span>${Object.entries(u.sortsLong).map(([k, t], i) => `<label><input type="radio" name="sort" value="${k}"${i ? '' : ' checked'}><span class="langt">${t}</span><span class="smaat">${u.sorts[k]}</span>${icon('ok')}</label>`).join('')}</div>
</div>
</form>
<nav id="genveje" aria-label="${u.shortcuts}"><a href="#guide">${icon('guide')}${u.how}</a><a href="#faq">${icon('faq')}${u.faq}</a><a href="${s.base}joker/">${icon('brik')}${u.guide}</a><a href="${s.base}download/">${icon('app')}${u.app}</a></nav>
</div>
<div id="bund">
<main id="ordene"><p id="sig" class="sr" role="status"></p>
<div id="head" class="rk" role="group" aria-label="${u.sort}" hidden><span><b id="count"></b></span><button type="button" data-sort="score">${u.points}</button><span class="kol-b"><span class="lang">${u.per}</span><span class="kort">${u.perShort}</span></span><button type="button" data-sort="length">${u.length}</button></div>
<ul id="rows"></ul><button type="button" id="more" hidden>${u.more}</button><div id="empty"><h2>${u.try}</h2><ul class="linjer">${lines(conf.examples)}</ul></div>
<div id="bjaelke" class="svaev" role="region" aria-label="${esc(u.copy + ', ' + u.report)}" hidden><p><b></b> <span></span></p><div class="bjaelke-k"><button type="button" class="tegn" id="kopi">${icon('kopi')}<span>${u.copy}</span></button><button type="button" class="tegn" id="meld">${icon('flag')}<span>${u.report}</span></button><button type="button" class="tegn" id="meld-fortryd" hidden>${icon('fortryd')}<span>${u.undo}</span></button></div></div>
</main>
<details id="meldt" hidden><summary><span>${u.reported} <span id="meldt-antal"></span></span>${icon('pil')}</summary><ul id="meldt-ord"></ul><button type="button" class="blid" id="meldt-kopi">${u.copyList}</button></details>
<section id="hjaelp" aria-label="${u.help}">
<div id="guide" tabindex="-1"><h2>${u.how}</h2><p>${mark(s.intro)}</p><ul class="tegnliste">${s.signs.map(([g, t]) => `<li>${signBadge(g)}<span>${g === '?' ? '' : `<b class="sr">${g}&#160;</b>`}${esc(t)}</span></li>`).join('')}</ul><p>${mark(fill(s, s.outro, a.meld))}</p></div>
<div id="faq" tabindex="-1"><h2>${u.faq}</h2>${s.qa.map(([q, t]) => `<details><summary>${esc(q)}${icon('pil')}</summary><p>${mark(fill(s, t, a.meld)).replace('{count}', `<span id="dictcount">${meta ? meta.spilbare.toLocaleString(s.lang) : ''}</span>`)}</p></details>`).join('')}
<h3>${u.moreGuides}</h3>
<ul class="linjer"><li><a href="${s.base}joker/">${icon('brik')}<span>${u.guide}</span>${icon('frem')}</a></li><li><a href="${s.base}download/">${icon('app')}<span>${u.app}</span>${icon('frem')}</a></li></ul>
</div>
</section>
<footer><p id="offline">${icon('henter')}<span>${u.offLoading}</span></p><p>${s.by} <a href="https://jonasvindahl.dev/" rel="author">Jonas Vindahl Bang</a> · <a href="https://github.com/JonasVindahl/wordfeud-helper-danish">${s.code}</a>${meta?.kilde ? `<br>${s.dict}: ${esc(meta.kilde)}` : ''}</p></footer>
</div>
</div>
<script type="application/json" id="conf">${JSON.stringify(conf).replace(/</g, '\\u003c')}</script>
<script src="${a.app}"></script>
</body></html>`;
}
