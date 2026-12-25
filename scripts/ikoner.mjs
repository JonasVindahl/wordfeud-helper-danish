// Laver app-ikonerne og lokaliserede delebilleder ud fra logoet.
// Kør: PW=/sti/til/node_modules/playwright/index.mjs node scripts/ikoner.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { ALL } from '../src/pages/index.mjs';
const { chromium } = await import(process.env.PW || 'playwright'), at = (p) => new URL('../' + p, import.meta.url);
const W = 'M22 31l8.5 38h9.5l5.5-22.5L51 69h9.5L69 31h-9.5l-4.5 24-5.5-24h-8l-5.5 24-4.5-24H22z';
const Q = 'M75.5 31.6a1.8 1.8 0 1 1 0 3.6 1.8 1.8 0 0 1 0-3.6zm0-13.2c3.2 0 5.3 1.7 5.3 4.3 0 1.9-1 3.1-2.6 4-.9.5-1.3 1-1.3 1.9v.7h-2.9v-.9c0-1.6.7-2.6 2.1-3.4 1.1-.6 1.6-1.2 1.6-2.1 0-1.1-.9-1.9-2.2-1.9-1.4 0-2.3.8-2.6 2.1l-2.8-.6c.5-2.6 2.5-4.1 5.4-4.1z';
const logo = readFileSync(at('static/favicon.svg'), 'utf8');
const full = (k) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" fill="#1C5FA8"/><g transform="translate(50 50) scale(${k}) translate(-50 -50)"><path transform="translate(-4 9) scale(.86)" d="${W}" fill="#fff"/><rect x="65" y="13" width="21" height="25" rx="6" fill="#FBDF73"/><path d="${Q}" fill="#3A2A08"/></g></svg>`;
const b = await chromium.launch(), p = await b.newPage();
const shot = async (file, w, h, html, clear) => { await p.setViewportSize({ width: w, height: h }); await p.setContent(`<style>*{margin:0;box-sizing:border-box}html,body{width:${w}px;height:${h}px;overflow:hidden;${clear ? 'background:transparent' : ''}}svg{display:block;width:100%;height:100%}</style>${html}`); await p.evaluate(() => document.fonts.ready); writeFileSync(at('static/' + file), await p.screenshot({ omitBackground: !!clear })); };
await shot('ikon-192.png', 192, 192, logo, true);
await shot('ikon-512.png', 512, 512, logo, true);
await shot('ikon-maske-512.png', 512, 512, full(0.84));
await shot('apple-touch-icon.png', 180, 180, full(1.04));
await shot('favicon.ico', 32, 32, logo, true);
{ const png = readFileSync(at('static/favicon.ico')), h = Buffer.alloc(22); h.writeUInt16LE(1, 2); h.writeUInt16LE(1, 4); h[6] = 32; h[7] = 32; h.writeUInt16LE(1, 10); h.writeUInt16LE(32, 12); h.writeUInt32LE(png.length, 14); h.writeUInt32LE(22, 18); writeFileSync(at('static/favicon.ico'), Buffer.concat([h, png])); }

// Rigtige, verificerede ord pr. sprog til delebillederne (begge felter + joker + domæne)
const OG = {
  da: { rack: 'TRÆNOE?', board: '*', rows: [['MONETÆR', 0, 51, true], ['OPTRÆNE', 1, 51, true], ['NÆRET', -1, 9, false]] },
  en: { rack: 'TRAINE?', board: '*', rows: [['ANESTRI', 3, 46, true], ['ANTIRED', 6, 46, true], ['RATINE', -1, 6, false]] },
  sv: { rack: 'TRÄNAE?', board: '*', rows: [['ANTRÄDE', 5, 49, true], ['ARTÄREN', 4, 49, true], ['NÄTAR', -1, 8, false]] },
  nl: { rack: 'STRANE?', board: '*', rows: [['AARTSEN', 1, 49, true], ['AERTSEN', 5, 49, true], ['ARENTS', -1, 9, false]] },
  pt: { rack: 'RASTEI?', board: '*', rows: [['ABRISTE', 1, 48, true], ['ARIETES', 5, 48, true], ['ATIRES', -1, 8, false]] },
};
const font = readFileSync(at('src/fonts/figtree.woff2')).toString('base64');
const fmtWord = (w, idx) => [...w].map((c, i) => (i === idx ? `<i${i === 0 ? ' class="foerst"' : ''}>${c}</i>` : c)).join('');
for (const s of ALL) {
  const o = OG[s.lang];
  const html = `<style>
    @font-face{font-family:T;src:url(data:font/woff2;base64,${font});font-weight:300 900}
    body{font-family:T;background:#d8e8fa;color:#17202d;padding:34px;display:flex;flex-direction:column}
    .card{flex:1;background:#fcfdfe;border-radius:34px;overflow:hidden;box-shadow:0 13px 34px rgb(13 52 103/.14),0 0 0 1px rgb(13 52 103/.08);display:flex;flex-direction:column}
    .z{background:#d8e8fa;padding:34px 55px 34px}
    .top{display:flex;align-items:center;justify-content:space-between;margin-bottom:21px}
    .brand{display:flex;align-items:center;gap:16px}
    .mark{width:48px;height:48px;flex:none}
    h1{font-size:40px;font-weight:700;letter-spacing:-.01em}
    .url{font-size:22px;font-weight:600;color:#46586d}
    .grid{display:grid;grid-template-columns:1.618fr 1fr;gap:13px}
    .fld{height:98px;border-radius:21px;background:#fff;display:flex;align-items:center;justify-content:space-between;padding:0 13px 0 27px}
    .fl{font-size:18px;font-weight:600;color:#46586d;margin-bottom:2px}
    .fv{font-size:40px;font-weight:700;letter-spacing:.08em;line-height:1.1}
    .j{height:70px;border-radius:13px;background:#d0e1f6;color:#46586d;font-size:24px;display:flex;align-items:center;gap:10px;padding:0 18px 0 12px;font-weight:600}
    .j b{display:grid;place-items:center;width:40px;height:48px;border-radius:8px;background:#fbdf73;color:#3a2a08;font-size:30px}
    .ks{display:flex;gap:8px}
    .k{width:64px;height:70px;border-radius:13px;background:#d0e1f6;display:grid;place-items:center;color:#17202d}.k svg{width:38px;height:38px;display:block}
    .rows{padding:21px 55px;display:flex;flex-direction:column;gap:8px;flex:1;justify-content:center}
    .r{display:flex;align-items:center;justify-content:space-between;font-size:42px;font-weight:600;letter-spacing:.03em;line-height:66px;font-variant-numeric:tabular-nums}
    .r i{font-style:normal;background:#fbdf73;color:#3a2a08;border-radius:10px;padding:0 9px;margin:0 3px;font-weight:700}.r i.foerst{margin-left:0}
    .pts{display:flex;align-items:baseline;gap:13px}.p40{font-size:22px;font-weight:600;color:#46586d;background:#d8e8fa;padding:3px 10px;border-radius:8px;line-height:1.2}
    .r b{font-weight:700}
  </style>
  <div class="card">
    <div class="z">
      <div class="top">
        <div class="brand"><div class="mark">${logo}</div><h1>${s.h1}</h1></div>
        <div class="url">wordfeud.jonasvindahl.dev</div>
      </div>
      <div class="grid">
        <div class="fld"><div><div class="fl">${s.ui.rack}</div><div class="fv">${o.rack}</div></div><span class="j"><b>?</b>${s.ui.joker}</span></div>
        <div class="fld"><div><div class="fl">${s.ui.board}</div><div class="fv">${o.board}</div></div><span class="ks"><span class="k"><svg viewBox="0 0 256 256"><rect x="44" y="34" width="168" height="188" rx="40" fill="none" stroke="currentColor" stroke-width="16" stroke-dasharray="26 24" opacity=".55"/><circle cx="128" cy="128" r="24" fill="currentColor"/></svg></span><span class="k"><svg viewBox="0 0 256 256"><path d="M128,54V202M64,91,192,165M192,91,64,165" fill="none" stroke="currentColor" stroke-width="22" stroke-linecap="round"/></svg></span></span></div>
      </div>
    </div>
    <div class="rows">${o.rows.map(([w, idx, sc, bg]) => `<div class="r"><span>${fmtWord(w, idx)}</span><span class="pts">${bg ? '<span class="p40">+40</span>' : ''}<b>${sc}</b></span></div>`).join('')}</div>
  </div>`;
  await shot(`og-${s.lang}.png`, 1200, 630, html);
  if (s.lang === 'da') writeFileSync(at('static/og.png'), readFileSync(at('static/og-da.png')));
}
await b.close();
