from fastapi import APIRouter, HTTPException
from core.database import get_connection, return_connection
from analyses.protection.classify import classify, CAVEAT

router = APIRouter()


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
