// Resume los últimos 30 días: retraso medio y % suprimidos por línea, sentido y franja horaria -> resumen.json
// La app lo lee para ordenar mejor (p. ej. la R2N hacia Barcelona a primera hora frente a la de vuelta por la noche).
const fs = require('fs');
const mapa = JSON.parse(fs.readFileSync('mapa.json', 'utf8'));
const FRANJAS = [[0, 7, '0-7'], [7, 10, '7-10'], [10, 14, '10-14'], [14, 17, '14-17'], [17, 20, '17-20'], [20, 24, '20-24']];
const franja = h => FRANJAS.find(([a, b]) => h >= a && h < b)[2];
const lim = new Date(Date.now() - 30 * 864e5).toISOString().slice(0, 10);
const g = {};
for (const f of fs.readdirSync('dias').filter(f => f.slice(0, 10) >= lim)) {
  const dia = JSON.parse(fs.readFileSync('dias/' + f, 'utf8'));
  for (const [k, v] of Object.entries(dia)) {
    if (!mapa[k]) continue;                                      // _lluvia y otros apuntes
    const [ult, , canc] = v;
    if (!mapa[k]) continue;                                      // _lluvia y otros apuntes
    const [l, s, h, bus] = mapa[k]; if (bus) continue;           // los buses de Renfe (R3 por carretera) no cuentan
    for (const key of [`${l}|${s}|${franja(h)}`, `${l}|${s}`, l]) {
      const x = g[key] || (g[key] = { n: 0, sum: 0, canc: 0, tarde: 0 });
      x.n++; if (canc) { x.canc++; continue; }
      x.sum += Math.max(0, ult) / 60; if (ult >= 300) x.tarde++;
    }
  }
}
// buses de Sagalés (dias_bus/, de sagales.js): retraso al llegar a la parada de medida
if (fs.existsSync('dias_bus')) for (const f of fs.readdirSync('dias_bus').filter(f => f.slice(0, 10) >= lim)) {
  const dia = JSON.parse(fs.readFileSync('dias_bus/' + f, 'utf8'));
  for (const [k, [del, hora]] of Object.entries(dia)) {
    const [l, s] = k.split('|'), fr = franja(+hora.slice(0, 2));
    for (const key of [`bus|${l}|${s}|${fr}`, `bus|${l}|${s}`, `bus|${l}`]) {
      const x = g[key] || (g[key] = { n: 0, sum: 0, canc: 0, tarde: 0 });
      x.n++; x.sum += Math.max(0, del) / 60; if (del >= 300) x.tarde++;
    }
  }
}
const res = { hecho: new Date().toISOString(), dias: fs.readdirSync('dias').filter(f => f.slice(0, 10) >= lim).length, g: {} };
for (const [k, x] of Object.entries(g)) {
  const ok = x.n - x.canc;
  res.g[k] = { n: x.n, r: ok ? +(x.sum / ok).toFixed(1) : null, s: +(100 * x.canc / x.n).toFixed(1), p: ok ? Math.round(100 * (ok - x.tarde) / x.n) : 0 };
}
fs.writeFileSync('resumen.json', JSON.stringify(res, null, 1));
console.log('grupos', Object.keys(res.g).length, 'días', res.dias);
