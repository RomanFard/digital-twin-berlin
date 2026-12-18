from fastapi import APIRouter, HTTPException
from database import get_connection, return_connection

router = APIRouter()

THRESHOLD_CM = 80
FRUIT_GENERA = ("malus", "prunus", "pyrus")

CAVEAT = (
    "Not a legal statement. The exceptions of section 2 paragraphs 3 and 4, "
    "multi-stem trees and the cases of section 2 paragraph 2 are not in the data."
)


def classify(art_gruppe, art_bot, gattung, stammumfg):
    group = (art_gruppe or "").strip()
    species = (art_bot or "").strip().lower()
    genus = (gattung or "").strip().lower()

    if not group:
        return "unclear", "No tree group recorded (incomplete data)."
    if stammumfg is None or stammumfg <= 0:
        return "unclear", "No trunk circumference recorded (incomplete data)."

    big = stammumfg >= THRESHOLD_CM

    if group == "Nadelbäume":
        if species == "pinus sylvestris":
            if big:
                return "likely_protected", "Waldkiefer with a girth of at least 80 cm."
            return "likely_not_protected", "Waldkiefer, but the girth is below 80 cm."
        if species.startswith("pinus sylvestris"):
            return "unclear", "Variety of Pinus sylvestris, not mapped to Waldkiefer."
        return "likely_not_protected", "Conifer other than Waldkiefer."

    if group in ("Obstbäume", "Großsträucher", "Sträucher"):
        if species in ("juglans regia", "corylus colurna"):
            if big:
                return "likely_protected", "Walnuss or Türkische Baumhasel with a girth of at least 80 cm."
            return "likely_not_protected", "Walnuss or Türkische Baumhasel, but the girth is below 80 cm."
        return "likely_not_protected", "Fruit tree or shrub group outside the named species."

    if group == "Laubbäume":
        if genus in FRUIT_GENERA:
            return "unclear", "Genus may be a fruit tree, which the data cannot tell apart from an ornamental one."
        if big:
            return "likely_protected", "Broadleaf tree with a girth of at least 80 cm."
        return "likely_not_protected", "Broadleaf tree, but the girth is below 80 cm."

    return "unclear", "Unknown tree group: " + group


@router.get("/api/protection/{feature_id}")
def get_protection(feature_id: str):
    if feature_id.startswith("street_tree:"):
        table, pitid, kind = "street_trees_raw", feature_id[len("street_tree:"):], "street_tree"
    elif feature_id.startswith("tree:"):
        table, pitid, kind = "trees_raw", feature_id[len("tree:"):], "tree"
    else:
        raise HTTPException(status_code=404, detail="Unknown feature id")

    conn = get_connection()
    try:
        cur = conn.cursor()
        cur.execute(
            "SELECT art_gruppe, art_bot, gattung, stammumfg FROM " + table + " WHERE pitid = %s",
            (pitid,),
        )
        r = cur.fetchone()
        cur.close()
    finally:
        return_connection(conn)

    if not r:
        label, reason = "unclear", "No matching record in the official data (incomplete data)."
    else:
        label, reason = classify(r[0], r[1], r[2], r[3])

    caveat = CAVEAT
    if kind == "tree":
        caveat += " Trees in parks may fall under the Grünanlagengesetz (section 2 paragraph 4)."

    return {"feature_id": feature_id, "label": label, "reason": reason, "caveat": caveat}