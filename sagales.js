// Cada 10 minutos: retraso de los buses de Sagalés de nuestras líneas, medido en una parada por línea y sentido
// (al ir, al entrar en Barcelona; al volver, la última cerca de Montornès). Guarda en dias_bus/AAAA-MM-DD.json
// { 'línea|sentido|viaje': [retraso en s, hora prevista en la parada (HH:MM), parada, vehículo] }
// El vehículo sirve para comprobar si el bus que llega a Clot es el mismo que hace la vuelta siguiente.
const fs = require('fs');
const MIDE = {"320|ida":"2352","320|vuelta":"332","332|ida":"113","332|vuelta":"5645","400|ida":"113","400|vuelta":"8939","500|ida":"5562","500|vuelta":"5537","501|ida":"113","501|vuelta":"5605","502|ida":"113","502|vuelta":"8939","E19|ida":"3119","E19|vuelta":"1977","N71|ida":"114","N71|vuelta":"2575","N72|ida":"114","N72|vuelta":"5605","e21|ida":"114","e21|vuelta":"2863","e26|ida":"114","e26|vuelta":"6050","e7|ida":"114","e7|vuelta":"2576"};
// número interno de Sagalés -> nombre de la línea
const NOMBRE = { '320': '320', '321': 'e21', '501': '501', '642': 'E19', '640': 'E19', '480': 'N72', '324': 'e26', '332': '332', '326': 'e7', '400': '400', '500': '500', '502': '502', '380': 'N71', '381': 'N71' };
const UA = { headers: { 'User-Agent': 'Mozilla/5.0' } };
const madrid = () => new Date(new Date().toLocaleString('en-US', { timeZone: 'Europe/Madrid' }));
const pad = n => String(n).padStart(2, '0');
(async () => {
  const ahora = madrid(), hoy = `${ahora.getFullYear()}-${pad(ahora.getMonth() + 1)}-${pad(ahora.getDate())}`;
  const f = `dias_bus/${hoy}.json`, dia = fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : {};
  let n = 0;
  for (const parada of [...new Set(Object.values(MIDE))]) {
    let html; try { html = await (await fetch('https://www.sagales.com/es/next-bus/' + parada, UA)).text(); } catch (e) { continue; }
    for (const tr of html.split('class="trTr"').slice(1)) {
      if (!/iconMin\.svg/.test(tr)) continue;                       // solo los buses localizados
      const m = tr.match(/mapBusRealTime\('([^']*)','([^']*)','([^']*)','([^']*)'/); if (!m) continue;
      const l = NOMBRE[m[1]]; if (!l) continue;
      const sent = Object.keys(MIDE).find(k => k.startsWith(l + '|') && MIDE[k] === parada); if (!sent) continue;
      try {
        const d = await (await fetch(`https://www.sagales.com/real-time-bus/${m[1]}/${m[4]}/${m[3]}`, UA)).json();
        const e = ((d && d.bus && d.bus.entities) || []).find(x => x.tripUpdate); if (!e) continue;
        const st = (e.tripUpdate.stopTimeUpdate || []).find(x => String(x.stopId) === parada); if (!st) continue;
        const a = st.arrival || st.departure || {}, del = Number(a.delay), t = Number(a.time); if (isNaN(del) || !t) continue;
        const falta = (t - Date.now()) / 60000; if (falta < -3 || falta > 20) continue;   // solo si está llegando a la parada: retraso casi definitivo
        const prev = new Date(new Date(t - del * 1000).toLocaleString('en-US', { timeZone: 'Europe/Madrid' }));
        dia[`${sent}|${m[3]}`] = [del, `${pad(prev.getHours())}:${pad(prev.getMinutes())}`, parada, e.id || '']; n++;   // e.id = número del vehículo
      } catch (e) { }
    }
  }
  fs.writeFileSync(f, JSON.stringify(dia));
  console.log(hoy, 'buses medidos ahora:', n, 'en el día:', Object.keys(dia).length);
})();
