#!/usr/bin/env python3
"""Regenera src/data/osmBuenaventura.ts desde OpenStreetMap (C.C. Buenaventura, Araure).

Uso: python3 scripts/osm-import.py
Solo usa datos de OSM: huella del edificio, contexto (hotel, HiperLider, estacionamientos, vías)
y los comercios mapeados. Nada se inventa: lo que OSM no trae (pisos, horarios, locales) queda vacío.
"""
import json, math, os, re, urllib.request

MALL_WAY = 793631265
BBOX = "-69.2200,9.5785,-69.2155,9.5832"
UPM = 3.5  # unidades de lienzo por metro (debe coincidir con UNITS_PER_METER)
CX, CY = 360, 560  # centro del lienzo = centro GPS del edificio
OUT = os.path.join(os.path.dirname(__file__), "..", "src", "data", "osmBuenaventura.ts")
WEB_OUT = os.path.join(os.path.dirname(__file__), "..", "..", "osm-data.js")  # para la web (index.html)

req = urllib.request.Request(
    f"https://api.openstreetmap.org/api/0.6/map.json?bbox={BBOX}",
    headers={"User-Agent": "buenaventura-indoor-import"},
)
els = json.load(urllib.request.urlopen(req, timeout=60))["elements"]
N = {e["id"]: e for e in els if e["type"] == "node"}
W = {e["id"]: e for e in els if e["type"] == "way"}

ring = [(N[i]["lon"], N[i]["lat"]) for i in W[MALL_WAY]["nodes"]]
lon0 = (min(p[0] for p in ring) + max(p[0] for p in ring)) / 2
lat0 = (min(p[1] for p in ring) + max(p[1] for p in ring)) / 2
M_LAT = 111132
M_LNG = 111320 * math.cos(math.radians(lat0))

def proj(lon, lat):
    return (round(CX + (lon - lon0) * M_LNG * UPM, 1), round(CY - (lat - lat0) * M_LAT * UPM, 1))

def way_pts(w):
    return [proj(N[i]["lon"], N[i]["lat"]) for i in w["nodes"] if i in N]

hull = way_pts(W[MALL_WAY])
if hull[0] == hull[-1]:
    hull = hull[:-1]

def inside(x, y, poly):
    c = False
    for (x1, y1), (x2, y2) in zip(poly, poly[1:] + poly[:1]):
        if (y1 > y) != (y2 > y) and x < (x2 - x1) * (y - y1) / (y2 - y1) + x1:
            c = not c
    return c

# ---- Comercios (solo nodos con nombre de OSM) ----
SUB = {
    "bank": "Banco", "atm": "Cajero automático", "pharmacy": "Farmacia", "post_office": "Envíos y encomiendas",
    "restaurant": "Restaurante", "cafe": "Café", "fast_food": "Comida rápida", "cinema": "Cine", "taxi": "Línea de taxis",
    "cosmetics": "Cosméticos", "electronics": "Electrónica", "craft": "Manualidades", "hardware": "Ferretería",
    "jewelry": "Joyería", "beauty": "Belleza", "confectionery": "Dulcería", "mobile_phone": "Telefonía celular",
    "hairdresser": "Barbería", "clothes": "Ropa", "gift": "Regalos", "bakery": "Panadería y pastelería",
    "watches": "Relojería", "yes": "Tienda",
}
FOOD = {"restaurant", "cafe", "fast_food", "bakery", "confectionery"}
FASHION = {"clothes", "jewelry", "watches", "cosmetics", "beauty"}
TECH = {"electronics", "mobile_phone"}

def kind(t):
    return t.get("amenity") or t.get("shop") or "yes"

stores = []
for e in els:
    t = e.get("tags", {})
    if e["type"] != "node" or "name" not in t or not (t.get("amenity") or t.get("shop")):
        continue
    x, y = proj(e["lon"], e["lat"])
    k = kind(t)
    cat = "Comida" if k in FOOD else "Moda y accesorios" if k in FASHION else "Tecnología" if k in TECH else "Servicios"
    name = t["name"]
    stores.append({
        "osmId": e["id"], "id": f"osm-{e['id']}", "name": name,
        "shortName": name if len(name) <= 16 else name[:15].rstrip() + "…",
        "category": cat, "subtitle": SUB.get(k, k.replace("_", " ").capitalize()),
        "x": x, "y": y, "outside": not inside(x, y, hull),
        "lat": round(e["lat"], 7), "lon": round(e["lon"], 7),
        "cuisine": t.get("cuisine", ""),
    })
stores.sort(key=lambda s: s["y"])

# ---- Eje de circulación aproximado: puntos medios de cortes horizontales de la huella ----
ys = [p[1] for p in hull]
spine = []
y = min(ys) + 18
while y < max(ys) - 10:
    xs = []
    for (x1, y1), (x2, y2) in zip(hull, hull[1:] + hull[:1]):
        if (y1 > y) != (y2 > y):
            xs.append(x1 + (y - y1) * (x2 - x1) / (y2 - y1))
    xs.sort()
    segs = [(xs[i], xs[i + 1]) for i in range(0, len(xs) - 1, 2)]
    if segs:
        a, b = max(segs, key=lambda s: s[1] - s[0])
        spine.append((round((a + b) / 2, 1), round(y, 1)))
    y += 36

def nearest(pt, pts):
    return min(range(len(pts)), key=lambda i: (pts[i][0] - pt[0]) ** 2 + (pts[i][1] - pt[1]) ** 2)

# ---- Accesos: punto de la huella más cercano a cada estacionamiento de OSM ----
def closest_on_hull(p):
    best = None
    for (x1, y1), (x2, y2) in zip(hull, hull[1:] + hull[:1]):
        dx, dy = x2 - x1, y2 - y1
        u = max(0, min(1, ((p[0] - x1) * dx + (p[1] - y1) * dy) / (dx * dx + dy * dy or 1)))
        q = (x1 + u * dx, y1 + u * dy)
        d = (q[0] - p[0]) ** 2 + (q[1] - p[1]) ** 2
        if best is None or d < best[0]:
            best = (d, q)
    return round(best[1][0], 1), round(best[1][1], 1)

context = []
entrances = []
for w in W.values():
    t = w.get("tags", {})
    pts = way_pts(w)
    if len(pts) < 2 or w["id"] == MALL_WAY:
        continue
    if "highway" in t and t["highway"] in ("primary", "tertiary", "tertiary_link", "residential", "service"):
        width = {"primary": 12, "tertiary": 9, "tertiary_link": 7, "residential": 7}.get(t["highway"], 5)
        context.append({"kind": "road", "name": t.get("name"), "width": width * UPM, "points": pts})
    elif t.get("amenity") == "parking":
        context.append({"kind": "parking", "name": "Estacionamiento", "points": pts})
        c = (sum(p[0] for p in pts) / len(pts), sum(p[1] for p in pts) / len(pts))
        entrances.append(closest_on_hull(c))
    elif "building" in t:
        context.append({"kind": "building", "name": t.get("name"), "points": pts})
    elif t.get("landuse") == "grass" or t.get("leisure") in ("pitch", "stadium"):
        context.append({"kind": "green", "name": t.get("name"), "points": pts})

# ---- Grafo de navegación ----
nodes, edges = [], []
for i, (x, y) in enumerate(spine):
    nodes.append({"id": f"sp-{i}", "floor": 1, "x": x, "y": y, "label": "Pasillo", "kind": "corridor"})
    if i:
        edges.append({"from": f"sp-{i-1}", "to": f"sp-{i}"})
for s in stores:
    j = nearest((s["x"], s["y"]), spine)
    nodes.append({"id": f"door-{s['osmId']}", "floor": 1, "x": s["x"], "y": s["y"], "label": s["name"], "kind": "store"})
    edges.append({"from": f"sp-{j}", "to": f"door-{s['osmId']}"})
ent_ids = []
for i, (x, y) in enumerate(entrances):
    nid = f"ent-{i}"
    ent_ids.append(nid)
    nodes.append({"id": nid, "floor": 1, "x": x, "y": y, "label": "Acceso desde estacionamiento", "kind": "entrance"})
    edges.append({"from": f"sp-{nearest((x, y), spine)}", "to": nid})

meta = {"lat": round(lat0, 7), "lng": round(lon0, 7), "upm": UPM, "mallWayId": MALL_WAY}
data = {
    "OSM_META": meta, "OSM_HULL": hull, "OSM_STORES": stores, "OSM_CONTEXT": context,
    "OSM_NAV_NODES": nodes, "OSM_NAV_EDGES": edges, "OSM_ENTRANCES": ent_ids,
}
with open(OUT, "w") as f:
    f.write("// GENERADO por scripts/osm-import.py desde OpenStreetMap (© colaboradores de OSM, ODbL). No editar a mano.\n")
    for k, v in data.items():
        f.write(f"export const {k} = {json.dumps(v, ensure_ascii=False)} as const;\n")
def ll(w):
    return [[round(N[i]["lat"], 7), round(N[i]["lon"], 7)] for i in w["nodes"] if i in N]

web = {
    "center": [meta["lat"], meta["lng"]],
    "hull": ll(W[MALL_WAY]),
    "parkings": [ll(w) for w in W.values() if w.get("tags", {}).get("amenity") == "parking"],
    "stores": [{"id": s["id"], "n": s["name"], "c": s["category"], "t": s["subtitle"],
                "lat": s["lat"], "lon": s["lon"], "out": s["outside"], "k": s["cuisine"]} for s in stores],
}
with open(WEB_OUT, "w") as f:
    f.write("// GENERADO por buenaventura-mobile/scripts/osm-import.py desde OpenStreetMap (© colaboradores de OSM, ODbL). No editar a mano.\n")
    f.write("window.BV_OSM = " + json.dumps(web, ensure_ascii=False) + ";\n")

print(f"{len(stores)} comercios, {len(spine)} nodos de pasillo, {len(entrances)} accesos, {len(context)} elementos de contexto")
