// Fælles for guide- og installationssiderne: gem siden til brug uden net, og vis installationsknappen, hvor den virker.
for (const k of ['wordfeud_ejer', 'wordfeud_recent_searches']) { try { localStorage.removeItem(k); } catch { /* privat vindue eller fuldt lager */ } }
if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js', { scope: '/', updateViaCache: 'none' }).then(() => navigator.serviceWorker.ready).then((r) => r.active.postMessage({ t: 'status' })).catch(() => {});
let ask = null;
const knap = document.getElementById('installer');
addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); ask = e; if (knap) knap.hidden = false; });
knap?.addEventListener('click', async () => { if (!ask) return; ask.prompt(); await ask.userChoice; ask = null; knap.hidden = true; });
addEventListener('appinstalled', () => { if (knap) knap.hidden = true; });
