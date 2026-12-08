# Genera trenes.json (horarios de tren para la app) y actualiza mapa.json (para la recogida de retrasos)
# a partir del GTFS de Renfe. Uso: python trenes.py <carpeta del GTFS descomprimido>
# Copia de app/tools/generar_trenes.py: si se cambian las estaciones allí, cambiarlas aquí también.
import csv, json, collections, os, sys
base = sys.argv[1]
def rd(f):
    for r in csv.DictReader(open(os.path.join(base, f), encoding='utf-8-sig')):
        yield {k.strip(): (v or '').strip() for k, v in r.items() if k}
MONT = '79007'
# estaciones del Vallès donde se puede subir (ida) o bajar (vuelta):
# R2 / R2 Nord / R11: Montmeló, Mollet-Sant Fost, La Llagosta, Montcada i Reixac, Granollers Centre, Les Franqueses-Granollers Nord, Cardedeu, Llinars
# R3: Mollet-Santa Rosa, Parets del Vallès, Granollers-Canovelles, Les Franqueses del Vallès, Montcada-Ripollet
# R4 / R7 (y R3): Montcada i Reixac-Manresa, Montcada i Reixac-Santa Maria, Montcada-Bifurcació
VALLES = ['79007', '77005', '79006', '79011', '79005', '79100', '79109', '79101', '79102',
          '77004', '77006', '77100', '77002', '78708', '78707', '78800']
# estaciones de Barcelona (y del Prat/aeropuerto) donde se puede bajar o subir
BCN = ['79004', '79009', '71802', '71801', '71708', '71707', '72400',
       '78801', '78802', '78806', '78804', '78805', '79400']   # Torre Baró, Fabra i Puig, La Sagrera-Meridiana, Arc de Triomf, Pl. Catalunya, Estació de França
cal = {r['service_id']: r for r in rd('calendar.txt')}
trips = {r['trip_id']: r for r in rd('trips.txt')}
routes = {r['route_id']: r['route_short_name'] for r in rd('routes.txt')}
porCarretera = {r['route_id'] for r in rd('routes.txt') if r['route_type'] == '3'}   # autobús de Renfe que sustituye al tren (obras)
st = {r['stop_id']: r for r in rd('stops.txt')}
nombres = {k: r['stop_name'] for k, r in st.items()}
corto = lambda n: n.replace('Barcelona-', '').replace('Barcelona ', '')
tm = collections.defaultdict(dict)
fin = {}                                      # última parada de cada tren
for r in rd('stop_times.txt'):
    q = int(r['stop_sequence'])
    if r['trip_id'] not in fin or q > fin[r['trip_id']][0]: fin[r['trip_id']] = (q, r['stop_id'])
    if r['stop_id'] in VALLES or r['stop_id'] in BCN:
        tm[r['trip_id']][r['stop_id']] = (q, r['arrival_time'][:5], r['departure_time'][:5])
dias = collections.defaultdict(list)
for t, d in tm.items():
    vs = {k: v for k, v in d.items() if k in VALLES}
    if not vs: continue
    fecha = cal[trips[t]['service_id']]['start_date']
    linea = routes.get(trips[t]['route_id'], '?')
    f = f"{fecha[:4]}-{fecha[4:6]}-{fecha[6:]}"
    q0, q1 = min(v[0] for v in vs.values()), max(v[0] for v in vs.values())
    ida = sorted((v[0], k, v[1]) for k, v in d.items() if k in BCN and v[0] > q1)      # bajadas en Barcelona después del Vallès
    vue = sorted((v[0], k, v[2]) for k, v in d.items() if k in BCN and v[0] < q0)      # subidas en Barcelona antes del Vallès
    if ida:   # o: estaciones del Vallès con la hora de salida
        dias[f].append({'id': t, 'l': linea, **({'bus': 1} if trips[t]['route_id'] in porCarretera else {}), 's': 'ida', 'o': [[k, v[2]] for k, v in sorted(vs.items(), key=lambda x: x[1][0])], 'b': [[k, h] for _, k, h in ida], 'dir': corto(nombres.get(fin[t][1], ''))})
    elif vue:  # o: estaciones del Vallès con la hora de llegada
        dias[f].append({'id': t, 'l': linea, **({'bus': 1} if trips[t]['route_id'] in porCarretera else {}), 's': 'vuelta', 'b': [[k, h] for _, k, h in vue], 'o': [[k, v[1]] for k, v in sorted(vs.items(), key=lambda x: x[1][0])], 'dir': corto(nombres.get(fin[t][1], ''))})
for c in cal.values():                          # días con horario de Renfe pero sin tren directo Montmeló-Barcelona (obras): lista vacía
    d = c['start_date']; dias[f"{d[:4]}-{d[4:6]}-{d[6:]}"]
for f in dias: dias[f].sort(key=lambda x: x['o'][0][1])
est = {k: {'n': corto(st[k]['stop_name']), 'la': round(float(st[k]['stop_lat']), 5), 'lo': round(float(st[k]['stop_lon']), 5)} for k in BCN + VALLES}
with open('trenes.json', 'w', encoding='utf-8') as f:
    json.dump({'trenes': dias, 'est': est}, f, ensure_ascii=False, separators=(',', ':'))
# mapa para la recogida: clave del tren -> [línea, sentido, hora, bus]; se añaden los nuevos y se conservan los viejos
mapa = json.load(open('mapa.json', encoding='utf-8')) if os.path.exists('mapa.json') else {}
import re
for fch in sorted(dias):
    for t in dias[fch]:
        k = re.sub(r'^\d+[A-Z]', '', t['id'])
        if k not in mapa: mapa[k] = [t['l'], t['s'], int((t['o'][0] if t['s'] == 'ida' else t['b'][0])[1][:2]), t.get('bus', 0)]
json.dump(mapa, open('mapa.json', 'w', encoding='utf-8'), separators=(',', ':'))
print(len(dias), 'días, de', min(dias), 'a', max(dias), '·', len(mapa), 'trenes en el mapa')
