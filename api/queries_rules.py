from database import get_connection

# مدل موقتاً غیرفعال شد برای تست در Vercel
# from sentence_transformers import SentenceTransformer
# print("Loading embedding model for queries...")
# model = SentenceTransformer('all-MiniLM-L6-v2')
model = None

def get_regulatory_chunks(violation_type: str, query_text: str = None, limit: int = 3, standard_section: str = None):
    """
    قطعات مرتبط را با استفاده از فیلتر قانونی و جستجوی معنایی (Hybrid Search) برمی‌گرداند.
    """
    conn = get_connection()
    try:
        with conn.cursor() as cur:
            # تولید بردار برای query_text (اگر ارائه شده باشد)
            query_embedding = None
            # موقتاً غیرفعال برای تست
            # if query_text:
            #     query_embedding = model.encode(query_text, normalize_embeddings=True).tolist()

            # کوئری پایه با JOIN و فیلتر قانونی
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

            # اعمال فیلتر بند (در صورت ارسال)
            if standard_section:
                query += " AND rc.section = %s"
                params.append(standard_section)

            # مرتب‌سازی: ابتدا بر اساس شباهت معنایی (نزولی)، سپس اولویت قانونی (صعودی)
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