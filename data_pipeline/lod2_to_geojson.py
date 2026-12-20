import os
import sys
import json
import xml.etree.ElementTree as ET

os.environ.setdefault("PROJ_DATA", r"C:\Program Files\QGIS 4.2.1\share\proj")
from pyproj import Transformer

NS = {
    "core": "http://www.opengis.net/citygml/1.0",
    "bldg": "http://www.opengis.net/citygml/building/1.0",
    "gml": "http://www.opengis.net/gml",
}

SRC = sys.argv[1]
DST = sys.argv[2]

tr = Transformer.from_crs(25833, 4326, always_xy=True)


def ring_to_lonlat(pos_list):
    vals = [float(v) for v in pos_list.split()]
    pts = []
    for i in range(0, len(vals), 3):
        lon, lat = tr.transform(vals[i], vals[i + 1])
        pts.append([round(lon, 7), round(lat, 7)])
    return pts


def process(elem, gml_id, features):
    height_el = elem.find("bldg:measuredHeight", NS)
    ground = elem.find("bldg:boundedBy/bldg:GroundSurface", NS)
    if height_el is None or ground is None:
        return
    pos = ground.find(".//gml:exterior//gml:posList", NS)
    if pos is None or not pos.text:
        return
    features.append({
        "type": "Feature",
        "properties": {
            "id": gml_id,
            "height": float(height_el.text),
            "base": float(pos.text.split()[2]),
            "roof_type": (elem.findtext("bldg:roofType", default="", namespaces=NS) or ""),
        },
        "geometry": {"type": "Polygon", "coordinates": [ring_to_lonlat(pos.text)]},
    })


features = []
for event, elem in ET.iterparse(SRC, events=("end",)):
    if elem.tag == "{%s}Building" % NS["bldg"]:
        gml_id = elem.get("{%s}id" % NS["gml"])
        process(elem, gml_id, features)
        for part in elem.findall("bldg:consistsOfBuildingPart/bldg:BuildingPart", NS):
            process(part, part.get("{%s}id" % NS["gml"]), features)
        elem.clear()

with open(DST, "w", encoding="utf-8") as f:
    json.dump({"type": "FeatureCollection", "features": features}, f)

print("features written:", len(features))