from core.database import get_connection

# ظ…ط¯ظ„ ظ…ظˆظ‚طھط§ظ‹ ط؛غŒط±ظپط¹ط§ظ„ ط´ط¯ ط¨ط±ط§غŒ طھط³طھ ط¯ط± Vercel
# from sentence_transformers import SentenceTransformer
# print("Loading embedding model for queries...")
# model = SentenceTransformer('all-MiniLM-L6-v2')
model = None

def get_regulatory_chunks(violation_type: str, query_text: str = None, limit: int = 3, standard_section: str = None):
    """
    ظ‚ط·ط¹ط§طھ ظ…ط±طھط¨ط· ط±ط§ ط¨ط§ ط§ط³طھظپط§ط¯ظ‡ ط§ط² ظپغŒظ„طھط± ظ‚ط§ظ†ظˆظ†غŒ ظˆ ط¬ط³طھط¬ظˆغŒ ظ…ط¹ظ†ط§غŒغŒ (Hybrid Search) ط¨ط±ظ…غŒâ€Œع¯ط±ط¯ط§ظ†ط¯.
    """
    conn = get_connection()
    try:
        with conn.cursor() as cur:
            # طھظˆظ„غŒط¯ ط¨ط±ط¯ط§ط± ط¨ط±ط§غŒ query_text (ط§ع¯ط± ط§ط±ط§ط¦ظ‡ ط´ط¯ظ‡ ط¨ط§ط´ط¯)
            query_embedding = None
            # ظ…ظˆظ‚طھط§ظ‹ ط؛غŒط±ظپط¹ط§ظ„ ط¨ط±ط§غŒ طھط³طھ
            # if query_text:
            #     query_embedding = model.encode(query_text, normalize_embeddings=True).tolist()

            # ع©ظˆط¦ط±غŒ ظ¾ط§غŒظ‡ ط¨ط§ JOIN ظˆ ظپغŒظ„طھط± ظ‚ط§ظ†ظˆظ†غŒ
            query = """
                SELECT rc.standard_id, rc.version, rc.section, rc.text,
                       CASE WHEN rc.embedding IS NOT NULL AND %s::text IS NOT NULL 
                            THEN 1 - (rc.embedding <=> %s::vector) 
                            ELSE 0.0 END AS similarity
                FROM regulatory_chunks rc
                JOIN violation_mapping vm ON rc.section = vm.section AND rc.standard_id = vm.standard_id
                WHERE vm.violation_type = %s
            """
            params = [query_text, query_embedding, violation_type]

            # ط§ط¹ظ…ط§ظ„ ظپغŒظ„طھط± ط¨ظ†ط¯ (ط¯ط± طµظˆط±طھ ط§ط±ط³ط§ظ„)
            if standard_section:
                query += " AND rc.section = %s"
                params.append(standard_section)

            # ظ…ط±طھط¨â€Œط³ط§ط²غŒ: ط§ط¨طھط¯ط§ ط¨ط± ط§ط³ط§ط³ ط´ط¨ط§ظ‡طھ ظ…ط¹ظ†ط§غŒغŒ (ظ†ط²ظˆظ„غŒ)طŒ ط³ظ¾ط³ ط§ظˆظ„ظˆغŒطھ ظ‚ط§ظ†ظˆظ†غŒ (طµط¹ظˆط¯غŒ)
            query += " ORDER BY similarity DESC, vm.priority ASC, rc.id ASC LIMIT %s"
            params.append(limit)

            cur.execute(query, tuple(params))
            rows = cur.fetchall()
            
            return [
                {
                    "standard_id": row[0],
                    "version": row[1],
                    "section": row[2],
                    "text": row[3],
                    "similarity": float(row[4]) if row[4] else 0.0
                }
                for row in rows
            ]
    finally:
        conn.close()
