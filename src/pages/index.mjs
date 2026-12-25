// Samler alle sider for alle sprog. Returnerer { adresse: html }.
import { head, appPage, esc, mark, fill, plain as bare, ORIGIN } from './template.mjs';
import { icon, sprite } from './ikoner.mjs';
import da from './da.mjs';
import en from './en.mjs';
import sv from './sv.mjs';
import nl from './nl.mjs';
import pt from './pt.mjs';
export const ALL = [da, en, sv, nl, pt];

const DOC_ICONS = ['frem', 'del', 'prikker', 'app', 'net', 'henter', 'fejl'];
const num = (n, l) => n.toLocaleString(l);

const rackHtml = (rack) => [...rack].map((c) => (c === '?' ? '<span class="j-q">?</span>' : esc(c))).join('');
const tryLink = (s, [text, rack, pattern]) => `<li><a href="${s.base}#prov=${encodeURIComponent(rack + '|' + pattern)}"><span class="j-ex"><b class="j-r">${rackHtml(rack)}</b>${pattern ? `<span class="j-p">${esc(pattern)}</span>` : ''}</span><span class="d">${esc(text)}</span>${icon('frem')}</a></li>`;
const stepHtml = (t) => esc(t).replace(/\{(del|prikker|app)\}/g, (_, k) => `<span class="mini-i">${icon(k)}</span>`);

function docPage(s, a, d, all, route, ordbog, size) {
  const tileDemo = d.tileDemo ? `<div class="tile-demo"><div class="td-row"><span class="td-brik">${esc(d.tileDemo.normal[0])}<sub>${d.tileDemo.normal[1]}</sub></span><p>${esc(d.tileDemo.normal[2])}</p></div><div class="td-row"><span class="td-brik td-jk">${esc(d.tileDemo.joker[0])}<sub>${d.tileDemo.joker[1]}</sub></span><p>${esc(d.tileDemo.joker[2])}</p></div></div>` : '';
  const block = ([t, x, y]) => {
    if (t === 'h2') return `<h2${y ? ` data-os="${y}"` : ''}>${esc(x)}</h2>`;
    if (t === 'p') return `<p>${mark(x)}</p>`;
    if (t === 'ol') return `<ol>${x.map((i) => `<li>${stepHtml(i)}</li>`).join('')}</ol>`;
    if (t === 'q') return `<h3>${esc(x)}</h3><p>${esc(y).replace('{size}', size[s.lang] || '')}</p>`;
    if (t === 'try') return `<ul class="linjer">${x.map((i) => tryLink(s, i)).join('')}</ul>`;
    return '';
  };
  const docStatus = route === 'download/' ? `<p id="doc-offline" class="doc-status" hidden data-ready="${esc(s.ui.offReady)}" data-open="${esc(s.ui.offOpenFirst)}" data-no="${esc(s.ui.offNo)}" data-device="${esc(s.ui.currentDevice)}">${icon('net')}<span></span></p>` : '';
  return `<body class="doc">${sprite(DOC_ICONS)}<div class="zone"><header><a href="${s.base}">${icon('frem')}${esc(s.h1)}</a></header></div><main><div class="zone"><h1>${esc(d.h1)}</h1><p class="intro">${esc(d.intro)}</p></div>${d.install ? `<button type="button" id="installer" class="staerk" hidden>${esc(d.install)}</button>` : ''}${docStatus}${tileDemo}${d.body.map(block).join('\n')}<p><a class="staerk" href="${s.base}">${esc(s.ui.find)}</a></p></main>
<footer><nav class="langs" aria-label="${s.ui.langs}">${all.map((x) => `<a href="${x.base}${route}" lang="${x.lang}" hreflang="${x.lang}"${x === s ? ' aria-current="page"' : ''}>${x.name}</a>`).join('')}</nav><p>${s.by} <a href="https://jonasvindahl.dev/" rel="author">Jonas Vindahl Bang</a> · <a href="https://github.com/JonasVindahl/wordfeud-helper-danish">${s.code}</a></p></footer>
<script src="${a.site}"></script></body></html>`;
}

const faq = (pairs, l) => ({ '@context': 'https://schema.org', '@type': 'FAQPage', inLanguage: l, mainEntity: pairs.map(([q, t]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: t } })) });

export function pages({ a, ordbog }) {
  const out = {}, size = {}, file = (u) => a.ikoner?.[u] || u;
  for (const s of ALL) { const m = ordbog[s.lang]; if (m) size[s.lang] = s.size(num(Math.ceil((m.bytes + 100000) / 100000) / 10, s.lang)); }
  for (const s of ALL) {
    const meta = ordbog[s.lang] && ordbog[s.lang];
    const url = ORIGIN + s.base;
    const app = { '@context': 'https://schema.org', '@type': 'WebApplication', name: s.h1, url, inLanguage: s.lang, applicationCategory: 'GameApplication', operatingSystem: 'Any', description: s.desc, isAccessibleForFree: true, offers: { '@type': 'Offer', price: '0', priceCurrency: s.currency }, author: { '@type': 'Person', name: 'Jonas Vindahl Bang', url: 'https://jonasvindahl.dev/' } };
    const crumb = (name, r) => ({ '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 1, name: s.h1, item: url }, { '@type': 'ListItem', position: 2, name, item: url + r }] });
    const count = meta ? num(meta.spilbare, s.lang) : '';
    out[s.base] = head({ s, route: '', title: s.title, desc: s.desc, all: ALL, a, early: true, ld: [app, faq(s.qa.map(([q, t]) => [q, bare(fill(s, t, a.meld)).replace('{count}', count)]), s.lang)] }) + appPage({ s, all: ALL, a, meta });
    for (const r of ['joker', 'download']) out[`${s.base}${r}/`] = head({ s, route: r + '/', title: s[r].title, desc: s[r].desc, all: ALL, a, ld: [crumb(s[r].h1, r + '/'), ...(s[r].body.some((b) => b[0] === 'q') ? [faq(s[r].body.filter((b) => b[0] === 'q').map(([, q, t]) => [q, t.replace('{size}', size[s.lang] || '')]), s.lang)] : [])] }) + docPage(s, a, s[r], ALL, r + '/', ordbog, size);
    out[`${s.base}manifest.webmanifest`] = JSON.stringify({ id: s.base, name: s.h1, short_name: s.shortName, lang: s.lang, start_url: s.base, scope: '/', display: 'standalone', background_color: a.light, theme_color: a.light, icons: [{ src: file('/ikon-192.png'), sizes: '192x192', type: 'image/png' }, { src: file('/ikon-512.png'), sizes: '512x512', type: 'image/png' }, { src: file('/ikon-maske-512.png'), sizes: '512x512', type: 'image/png', purpose: 'maskable' }] }, null, 1);
  }
  const s = ALL[0];
  const langNav = `<footer><nav class="langs" aria-label="${s.ui.langs}">${ALL.map((x) => `<a href="${x.base}" lang="${x.lang}" hreflang="${x.lang}">${x.name}</a>`).join('')}</nav></footer>`;
  const plain = (t, extra = '') => head({ s, route: '', title: t.title, desc: t.body, all: [], a }).replace(/<link rel="canonical"[^>]*>|<link rel="alternate"[^>]*>|<meta property="og:url"[^>]*>/g, '').replace('<meta charset', '<meta name="robots" content="noindex"><meta charset') + `<body class="doc">${sprite(['frem'])}<div class="zone"><header><a href="/">${icon('frem')}${s.h1}</a></header></div><main><div class="zone"><h1>${t.title}</h1><p class="intro">${t.body}</p>${extra}</div><p><a class="staerk" href="/">${t.back}</a></p></main>${langNav}</body></html>`;
  out['/404.html'] = plain(s.notfound);
  // Vises kun uden net, når man åbner et sprog, der aldrig har været åbnet på enheden
  out['/uden-net.html'] = plain(s.notsaved, `<p class="intro" lang="en">${ALL[1].notsaved.body}</p>`);
  return out;
}
