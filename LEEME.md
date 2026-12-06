Recogida automática de retrasos de Rodalies (R2, R2 Nord, R3, R4, R7, R11) para la app Salir de Mordor.
Cada 10 minutos guarda el retraso de cada tren desde el directo público de Renfe (gtfsrt.renfe.com)
y calcula resumen.json: retraso medio y % suprimidos de los últimos 30 días por línea, sentido y franja horaria.
mapa.json sale de los horarios de la app; hay que regenerarlo cuando se actualicen los horarios de Renfe.

horarios.yml: cada día descarga los horarios de Renfe y genera trenes.json, que la app descarga para no quedarse sin trenes.

sagales.js: retrasos de los buses de Sagalés (una parada por línea y sentido), en dias_bus/.
