"""
SQL Queries for Trees API
ظ‡ظ…ظ‡ ع©ظˆط¦ط±غŒâ€Œظ‡ط§ ط§غŒظ†ط¬ط§ ظ…طھظ…ط±ع©ط² ط´ط¯ظ† ع©ظ‡ طھط؛غŒغŒط±ط´ظˆظ† ط±ط§ط­طھ ط¨ط§ط´ظ‡
"""

from core.config import SOURCE_SRID, OUTPUT_SRID

# ============================================
# Base SELECT Fields
# ============================================
# ط§ع¯ظ‡ ط®ظˆط§ط³طھغŒ ظپغŒظ„ط¯ ط§ط¶ط§ظپظ‡/ع©ظ… ع©ظ†غŒطŒ ظپظ‚ط· ط§غŒظ†ط¬ط§ ط±ظˆ ط¹ظˆط¶ ع©ظ†
TREE_FIELDS = """
    tree_id,
    ST_X(ST_Transform(geom, {output_srid})) AS lon,
    ST_Y(ST_Transform(geom, {output_srid})) AS lat,
    art_dtsch,
    art_bot,
    stammumfg,
    baumhoehe,
    kronedurch,
    pflanzjahr,
    bezirk,
    last_updated
""".format(output_srid=OUTPUT_SRID)

# ============================================
# Queries
# ============================================

def get_trees_query(bbox=None):
    """
    ع©ظˆط¦ط±غŒ ظ„غŒط³طھ ط¯ط±ط®طھâ€Œظ‡ط§
    - bbox: ط§ع¯ظ‡ ط¯ط§ط¯ظ‡ ط¨ط´ظ‡طŒ ظپظ‚ط· ط¯ط±ط®طھâ€Œظ‡ط§غŒ طھظˆ ظ…ط­ط¯ظˆط¯ظ‡
    """
    where_clauses = ["deleted_at IS NULL"]
    params = []
    
    if bbox:
        where_clauses.append(f"""
            ST_Within(
                ST_Transform(geom, {OUTPUT_SRID}),
                ST_MakeEnvelope(%s, %s, %s, %s, {OUTPUT_SRID})
            )
        """)
        params.extend([
            bbox["min_lon"],
            bbox["min_lat"],
            bbox["max_lon"],
            bbox["max_lat"]
        ])
    
    where_sql = " AND ".join(where_clauses)
    
    query = f"""
        SELECT {TREE_FIELDS}
        FROM trees_current
        WHERE {where_sql}
        ORDER BY tree_id
        LIMIT %s OFFSET %s
    """
    
    return query, params


def get_tree_by_id_query():
    """ع©ظˆط¦ط±غŒ غŒظ‡ ط¯ط±ط®طھ ط®ط§طµ"""
    return f"""
        SELECT {TREE_FIELDS}
        FROM trees_current
        WHERE tree_id = %s
    """


def get_sync_status_query():
    """ع©ظˆط¦ط±غŒ ط¢ط®ط±غŒظ† sync"""
    return """
        SELECT sync_batch_id, started_at, finished_at,
               records_read, records_inserted, records_updated,
               records_deleted, status
        FROM sync_log
        ORDER BY started_at DESC
        LIMIT 1
    """


def get_trees_count_query():
    """ع©ظˆط¦ط±غŒ طھط¹ط¯ط§ط¯ ط¯ط±ط®طھâ€Œظ‡ط§"""
    return "SELECT COUNT(*) FROM trees_current WHERE deleted_at IS NULL;"
