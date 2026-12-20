import getpass, psycopg2, json, gzip, sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "api"))
from routes_protection import classify

ROOT = Path(__file__).resolve().parent.parent
BEZIRKE = ROOT / "web" / "public" / "data" / "bezirke.geojson"
OUT_DIR = ROOT / "web" / "public" / "data" / "trees"

REASON_CODES = {
    "Broadleaf tree with a girth of at least 80 cm.": "B80",
    "Broadleaf tree, but the girth is below 80 cm.": "B00",
    "Waldkiefer with a girth of at least 80 cm.": "W80",
    "Waldkiefer, but the girth is below 80 cm.": "W00",
    "Conifer other than Waldkiefer.": "C00",
    "Fruit tree or shrub group outside the named species.": "F00",
    "Genus may be a fruit tree, which the data cannot tell apart from an ornamental one.": "GF",
    "No tree group recorded (incomplete data).": "NG",
    "No trunk circumference recorded (incomplete data).": "NC",
    "Variety of Pinus sylvestris, not mapped to Waldkiefer.": "PV",
    "Walnuss or Türkische Baumhasel with a girth of at least 80 cm.": "J80",
    "Walnuss or Türkische Baumhasel, but the girth is below 80 cm.": "J00",
}
LABEL_CODE = {"likely_protected": "P", "likely_not_protected": "N", "unclear": "U"}

def point_in_ring(x, y, ring):
    inside = False
    n = len(ring)
    j = n - 1
    for i in range(n):
        xi, yi = ring[i][0], ring[i][1]
        xj, yj = ring[j][0], ring[j][1]
        if ((yi > y) != (yj > y)) and (x < (xj - xi) * (y - yi) / (yj - yi) + xi):
            inside = not inside
        j = i
    return inside

def point_in_polygon(x, y, poly):
    if not point_in_ring(x, y, poly[0]):
        return False
    for hole in poly[1:]:
        if point_in_ring(x, y, hole):
            return False
    return True

def point_in_geometry(x, y, geom):
    if geom["type"] == "Polygon":
        return point_in_polygon(x, y, geom["coordinates"])
    if geom["type"] == "MultiPolygon":
        for poly in geom["coordinates"]:
            if point_in_polygon(x, y, poly):
                return True
    return False

def main():
    target_gem = sys.argv[1] if len(sys.argv) > 1 else None
    if not target_gem:
        print("usage: build_trees_per_bezirk.py <gem>")
        sys.exit(1)

    with open(BEZIRKE, encoding="utf-8") as f:
        gj = json.load(f)
    bez = {}
    for feat in gj["features"]:
        gem = feat["properties"]["gem"]
        namgem = feat["properties"]["namgem"]
        bez[gem] = {"namgem": namgem, "geometry": feat["geometry"]}
    if target_gem not in bez:
        print("unknown gem:", target_gem)
        sys.exit(1)
    namgem = bez[target_gem]["namgem"]

    pw = getpass.getpass("DB password: ")
    conn = psycopg2.connect(host="localhost", dbname="trees_berlin", user="postgres", password=pw)
    cur = conn.cursor()

    base = "pitid, ST_X(ST_Transform(geom,4326)), ST_Y(ST_Transform(geom,4326)), art_gruppe, art_bot, gattung, stammumfg, art_dtsch, baumhoehe, kronedurch, pflanzjahr"
    cur.execute(f"SELECT {base} FROM trees_raw WHERE bezirk = %s", (namgem,))
    rows_t = cur.fetchall()
    cur.execute(f"SELECT {base}, strname, hausnr FROM street_trees_raw WHERE bezirk = %s", (namgem,))
    rows_s = cur.fetchall()
    cur.close()
    conn.close()

    feats = []
    counts_r = {}
    counts_p = {}
    unmatched = 0

    def add_feature(pitid, kind, lon, lat, art_gruppe, art_bot, gattung, stammumfg, art_dtsch, baumhoehe, kronedurch, pflanzjahr, strname=None, hausnr=None):
        nonlocal unmatched
        if not point_in_geometry(lon, lat, bez[target_gem]["geometry"]):
            unmatched += 1
            return
        label, reason = classify(art_gruppe, art_bot, gattung, stammumfg)
        p = LABEL_CODE[label]
        r = REASON_CODES.get(reason)
        if r is None:
            print("UNKNOWN REASON:", reason)
            r = "XX"
        counts_p[p] = counts_p.get(p, 0) + 1
        counts_r[r] = counts_r.get(r, 0) + 1
        attrs = {}
        if art_dtsch: attrs["ad"] = art_dtsch
        if art_bot: attrs["ab"] = art_bot
        if gattung: attrs["g"] = gattung
        if stammumfg is not None: attrs["sm"] = stammumfg
        if baumhoehe is not None: attrs["bh"] = baumhoehe
        if kronedurch is not None: attrs["kd"] = kronedurch
        if pflanzjahr: attrs["pj"] = pflanzjahr
        if strname: attrs["sn"] = strname
        if hausnr: attrs["hn"] = hausnr
        feats.append({
            "i": str(pitid),
            "k": kind,
            "c": [round(lon, 6), round(lat, 6)],
            "a": attrs,
            "p": p,
            "r": r,
        })

    for r in rows_t:
        add_feature(r[0], "t", r[1], r[2], r[3], r[4], r[5], r[6], r[7], r[8], r[9], r[10])
    for r in rows_s:
        add_feature(r[0], "s", r[1], r[2], r[3], r[4], r[5], r[6], r[7], r[8], r[9], r[10], r[11], r[12])

    OUT_DIR.mkdir(parents=True, exist_ok=True)
    out_path = OUT_DIR / f"{target_gem}.json.gz"
    payload = {"type": "FeatureCollection", "features": feats}
    raw = json.dumps(payload, ensure_ascii=False, separators=(",", ":")).encode("utf-8")
    gz = gzip.compress(raw, compresslevel=9)
    with open(out_path, "wb") as f:
        f.write(gz)

    print("bezirk:", target_gem, namgem)
    print("rows from db (trees_raw):", len(rows_t))
    print("rows from db (street_trees_raw):", len(rows_s))
    print("unmatched by point-in-polygon:", unmatched)
    print("features in file:", len(feats))
    print("raw bytes:", len(raw))
    print("gzip bytes:", len(gz))
    print("p counts:", dict(sorted(counts_p.items())))
    print("r counts:", dict(sorted(counts_r.items())))
    print("written:", out_path)

if __name__ == "__main__":
    main()
