// Forbindelsen til workeren. Højst én søgning ad gangen. Skriver man hurtigt, springes mellemliggende over,
// og svar på en ældre søgning når aldrig skærmen.
export function createClient(url, on) {
  const w = new Worker(url);
  let id = 0, busy = false, next = null;
  const send = () => { if (busy || !next) return; busy = true; w.postMessage(next); next = null; };
  w.onmessage = ({ data: m }) => {
    if (m.t === 'r') { busy = false; if (m.id === id && !m.waiting) on.result(m); send(); }
    else if (m.t === 'more') { if (m.id === id) on.more(m); }
    else on[m.t]?.(m);
  };
  w.onerror = () => on.failed({ why: 'worker' });
  return {
    init: (lang, meta) => w.postMessage({ t: 'init', lang, meta }),
    update: () => w.postMessage({ t: 'update' }),
    search(q, n) { next = { t: 'q', id: ++id, q, n }; send(); },
    hide: (words) => w.postMessage({ t: 'hide', words }),
    drop() { id++; next = null; },
    more: (from, n) => w.postMessage({ t: 'more', id, from, n }),
  };
}
