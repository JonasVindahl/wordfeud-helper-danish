// Kører, før siden tegnes. Vender man tilbage til en søgning, skal eksemplerne ikke nå at blinke frem, og hjælpen skal ikke hoppe.
// app.js fjerner mærkerne igen, så snart den ved, hvad der skal stå.
try {
  const s = JSON.parse(localStorage.getItem('wordfeud_senest')), c = document.documentElement.classList, prov = location.hash.startsWith('#prov=');
  let hashBoard = ''; try { if (prov) hashBoard = decodeURIComponent(location.hash.slice(6)).split('|')[1] || ''; } catch { /* ødelagt link */ }
  const last = !prov && s && (s.rack || s.board) && Date.now() - s.at < 30 * 60e3;
  if (last || prov) c.add('kendt');
  if (last ? (s.rack && s.board) : hashBoard) c.add('venter');                                       // begge felter er udfyldt, så der kommer en liste
} catch { /* intet gemt: eksemplerne bliver stående */ }
