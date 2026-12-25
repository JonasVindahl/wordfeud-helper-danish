// Fælles for guide- og installationssiderne: gem siden til brug uden net, vis installationsknap, fremhæv brugerens platform og vis offline-status.
for (const k of ['wordfeud_ejer', 'wordfeud_recent_searches']) { try { localStorage.removeItem(k); } catch { /* privat vindue eller fuldt lager */ } }

const statusEl = document.getElementById('doc-offline');
const setStatus = (state, iconId, text) => {
  if (!statusEl) return;
  statusEl.hidden = false;
  statusEl.dataset.state = state;
  statusEl.querySelector('use')?.setAttribute('href', '#i-' + iconId);
  const sp = statusEl.querySelector('span'); if (sp) sp.textContent = text;
};
async function hasDict(lang) {
  if (!('caches' in self)) return false;
  try {
    const c = await caches.open('wf-ordbog');
    const p = await c.match(`/ordbog/${lang}.aktuel`);
    if (!p) return false;
    const meta = await p.json();
    return !!(meta?.url && await c.match(meta.url));
  } catch { return false; }
}

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('/sw.js', { scope: '/', updateViaCache: 'none' }).then((reg) => {
    const w = reg.installing;
    if (w) w.addEventListener('statechange', () => { if (w.state === 'redundant' && !reg.active) setStatus('no', 'fejl', statusEl?.dataset.no || ''); });
    if (w?.state === 'redundant' && !reg.active) { setStatus('no', 'fejl', statusEl?.dataset.no || ''); return null; }
    return navigator.serviceWorker.ready;
  }).then((r) => {
    if (!r) return;
    if (!statusEl) { r.active?.postMessage({ t: 'status' }); return; }
    const ch = new MessageChannel();
    ch.port1.onmessage = async ({ data }) => {
      if (!data.ok) return setStatus('no', 'fejl', statusEl.dataset.no);
      const dictOk = await hasDict(document.documentElement.lang);
      if (dictOk) setStatus('ready', 'net', statusEl.dataset.ready);
      else setStatus('open', 'henter', statusEl.dataset.open);
    };
    r.active?.postMessage({ t: 'status' }, [ch.port2]);
  }).catch(() => { if (statusEl) setStatus('no', 'fejl', statusEl.dataset.no); });
} else if (statusEl) {
  setStatus('no', 'fejl', statusEl.dataset.no);
}

// Fremhæv brugerens egen platform på /download/ uden at skjule de andre
if (statusEl) {
  const ua = navigator.userAgent || '';
  const os = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1) ? 'ios' : /Android/.test(ua) ? 'android' : 'desktop';
  const h2 = document.querySelector(`h2[data-os="${os}"]`);
  if (h2 && statusEl.dataset.device) {
    const tag = document.createElement('span');
    tag.className = 'enhed-m';
    tag.textContent = statusEl.dataset.device;
    h2.append(' ', tag);
  }
}

let ask = null;
const knap = document.getElementById('installer');
addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); ask = e; if (knap) knap.hidden = false; });
knap?.addEventListener('click', async () => { if (!ask) return; ask.prompt(); await ask.userChoice; ask = null; knap.hidden = true; });
addEventListener('appinstalled', () => { if (knap) knap.hidden = true; });
