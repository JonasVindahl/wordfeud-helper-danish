// Ordbogen på enheden. Kører i workeren og er den eneste, der læser og skriver ordbogscachen.
// Rækkefølge ved opdatering: hent, kontrollér, pak ud, gem ny fil, flyt pegepind, slet gammel fil.
// Afbrydes det undervejs, peger pegepinden stadig på den gamle, komplette fil.
import { decodeDictionary } from '../engine/format.js';

const CACHE = 'wf-ordbog';
const pointerUrl = (lang) => `/ordbog/${lang}.aktuel`;
const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');

async function unpack(bytes) {
  // Nogle servere pakker selv ud undervejs. Derfor ses der på indholdet og ikke på headeren.
  if (bytes[0] !== 0x1f || bytes[1] !== 0x8b) return bytes;
  const s = new Response(bytes).body.pipeThrough(new DecompressionStream('gzip'));
  return new Uint8Array(await new Response(s).arrayBuffer());
}

// Kaster, hvis indholdet ikke er præcis den ordbog, versionen lover.
export async function openDictionary(bytes, meta, lang) {
  const text = await unpack(bytes);
  // Browseren har kun kontrolsummen på https og localhost. Åbnes siden over almindelig http, fx for at se den på en iPad på samme net, fanger udpakningen, versionen og antallet en ødelagt fil.
  if (crypto.subtle && hex(await crypto.subtle.digest('SHA-256', text)) !== meta.sha256) throw new Error('kontrolsum');
  const dict = decodeDictionary(new TextDecoder('utf-8', { fatal: true }).decode(text));
  if (dict.lang !== lang || dict.version !== meta.version || dict.count !== meta.count) throw new Error('version');
  return dict;
}

export async function readStored(lang) {
  const c = await caches.open(CACHE);
  const p = await c.match(pointerUrl(lang));
  if (!p) return null;
  const meta = await p.json();
  const r = await c.match(meta.url);
  if (!r) return null;
  return { meta, dict: await openDictionary(new Uint8Array(await r.arrayBuffer()), meta, lang) };
}

export async function download(meta, onProgress) {
  const r = await fetch(meta.url, { cache: 'no-cache' });
  if (!r.ok) throw new Error('http ' + r.status);
  if (!r.body) return new Uint8Array(await r.arrayBuffer());
  const reader = r.body.getReader(), parts = [];
  let n = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    parts.push(value); n += value.length;
    onProgress?.(Math.min(1, n / meta.bytes));
  }
  const out = new Uint8Array(n);
  let at = 0;
  for (const p of parts) { out.set(p, at); at += p.length; }
  return out;
}

export async function store(lang, meta, bytes) {
  const c = await caches.open(CACHE);
  const before = await c.match(pointerUrl(lang)).then((r) => r?.json()).catch(() => null);
  await c.put(meta.url, new Response(bytes, { headers: { 'content-type': 'application/octet-stream' } }));
  const back = await c.match(meta.url);
  if (!back || (await back.arrayBuffer()).byteLength !== bytes.length) throw new Error('gemt fil er ufuldstændig');
  await c.put(pointerUrl(lang), new Response(JSON.stringify(meta), { headers: { 'content-type': 'application/json' } }));
  if (before && before.url !== meta.url) await c.delete(before.url);
}
