// Kører, før siden tegnes. Vender man tilbage til en søgning, skal eksemplerne ikke nå at blinke frem, og hjælpen skal ikke hoppe.
// app.js fjerner mærkerne igen, så snart den ved, hvad der skal stå.
try {
  const s = JSON.parse(localStorage.getItem('wordfeud_senest')), c = document.documentElement.classList;
  if ((s && s.rack && Date.now() - s.at < 30 * 60e3) || location.hash.startsWith('#prov=')) c.add('venter', 'kendt');
  else if (localStorage.getItem('wordfeud_recent_searches')) c.add('kendt');
} catch { /* intet gemt: eksemplerne bliver stående */ }
