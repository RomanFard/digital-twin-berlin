def get_tree_metrics(cur, feature_id: str, fallback_crown: float | None = None):
    """
    محاسبه radius_m، distance_m و encroachment_m برای یک درخت.
    اول در trees_current، اگر نبود در features.
    """
    cur.execute(
        "SELECT kronedurch FROM trees_current WHERE tree_id = %s AND deleted_at IS NULL",
        (feature_id,)
    )
    row = cur.fetchone()
    crown_val = None
    if row and row[0] is not None:
        crown_val = float(row[0])
    elif fallback_crown is not None:
        crown_val = float(fallback_crown)

    if crown_val is None:
        return {
            "error": "Die Informationen sind unzureichend. Der Kronendurchmesser fehlt, daher kann keine belastbare Aussage getroffen werden.",
            "radius_m": None,
            "distance_m": None,
            "encroachment_m": None,
            "is_inside": False
        }

    crown_diameter = crown_val
    radius_m = (crown_diameter / 2.0) + 1.5

    geom = None
    cur.execute(
        "SELECT geom FROM trees_current WHERE tree_id = %s AND deleted_at IS NULL",
        (feature_id,)
    )
    row = cur.fetchone()
    if row and row[0] is not None:
        geom = row[0]

    if geom is None:
        for prefix in ("tree:", "street_tree:"):
            cur.execute(
                "SELECT geom FROM features WHERE feature_id = %s AND deleted_at IS NULL",
                (prefix + feature_id,)
            )
            row = cur.fetchone()
            if row and row[0] is not None:
                geom = row[0]
                break

    if geom is None:
        return {
            "error": "Die Informationen sind unzureichend. Kein nahegelegenes Gebäude gefunden.",
            "radius_m": radius_m,
            "distance_m": None,
            "encroachment_m": None,
            "is_inside": False
        }

    cur.execute("""
        SELECT 
            ST_Distance(%s::geometry, b.geom) AS distance_m,
            ST_Contains(b.geom, %s::geometry) AS is_inside
        FROM (
          SELECT geom FROM buildings ORDER BY geom <-> %s::geometry LIMIT 1
        ) b
    """, (geom, geom, geom))
    row = cur.fetchone()
    if not row:
        return {
            "error": "Die Informationen sind unzureichend. Kein nahegelegenes Gebäude gefunden.",
            "radius_m": radius_m,
            "distance_m": None,
            "encroachment_m": None,
            "is_inside": False
        }

    distance_m = float(row[0]) if row[0] is not None else 999.0
    is_inside = bool(row[1])
    encroachment_m = max(0.0, radius_m - distance_m)

    return {
        "error": None,
        "radius_m": radius_m,
        "distance_m": distance_m,
        "encroachment_m": encroachment_m,
        "is_inside": is_inside
    }