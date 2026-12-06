// Cada 10 minutos: lee el retraso de cada tren de Renfe en directo y guarda el de nuestras líneas en dias/AAAA-MM-DD.json
// { clave del tren: [último retraso en s, mayor retraso en s, suprimido 0/1, última vez visto] }
const fs = require('fs');
const mapa = JSON.parse(fs.readFileSync('mapa.json', 'utf8'));
const clave = id => id.replace(/^\d+[A-Z]/, '');
(async () => {
  const d = await (await fetch('https://gtfsrt.renfe.com/trip_updates.json')).json();
  const hoy = new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Madrid' });
  const f = `dias/${hoy}.json`, dia = fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : {};
  const ahora = Math.round(Date.now() / 1000);
  let n = 0;
  for (const e of d.entity || []) {
    const t = e.tripUpdate; if (!t) continue;
    const k = clave(t.trip.tripId); if (!mapa[k]) continue;
    const sts = t.stopTimeUpdate || [];
    let r = t.delay; if (r === undefined && sts.length) r = ((sts[0].arrival || sts[0].departure) || {}).delay;
    const canc = t.trip.scheduleRelationship === 'CANCELED' ? 1 : 0;
    const a = dia[k] || [0, 0, 0, 0];
    dia[k] = [r ?? a[0], Math.max(a[1], r ?? 0), a[2] || canc, ahora]; n++;
  }
  // lluvia de ahora en la zona (mm en la última hora), para saber luego cuánto empeora la Renfe cuando llueve
  try {
    const w = await (await fetch('https://api.open-meteo.com/v1/forecast?latitude=41.5&longitude=2.25&current=precipitation&timezone=Europe%2FMadrid')).json();
    const h = w.current.time.slice(11, 13); dia._lluvia = dia._lluvia || {};
    dia._lluvia[h] = Math.max(dia._lluvia[h] || 0, w.current.precipitation);
  } catch (e) { }
  fs.writeFileSync(f, JSON.stringify(dia));
  console.log(hoy, 'trenes nuestros en el directo:', n, 'en el día:', Object.keys(dia).length);
})();
