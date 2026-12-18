import os
from getpass import getpass
import psycopg2
from sentence_transformers import SentenceTransformer
from pgvector.psycopg2 import register_vector

DB_CONFIG = {
    "dbname": "trees_berlin",
    "user": "postgres",
    "password": os.environ.get("DB_PASSWORD") or getpass("DB password: "),
    "host": "127.0.0.1",
    "port": "5432"
}

def fill_embedding_ml():
    print("Connecting to database...")
    conn = psycopg2.connect(**DB_CONFIG)
    register_vector(conn)
    cur = conn.cursor()

    print("Loading model paraphrase-multilingual-MiniLM-L12-v2...")
    model = SentenceTransformer('paraphrase-multilingual-MiniLM-L12-v2')

    cur.execute("SELECT id, text FROM regulatory_chunks WHERE embedding_ml IS NULL")
    rows = cur.fetchall()
    print(f"Found {len(rows)} chunks without embedding_ml.")

    if len(rows) == 0:
        print("All chunks already have embedding_ml. Done!")
        return

    for row_id, text in rows:
        embedding = model.encode(text, normalize_embeddings=True).tolist()
        cur.execute(
            "UPDATE regulatory_chunks SET embedding_ml = %s WHERE id = %s",
            (embedding, row_id)
        )
        print(f"Updated chunk ID: {row_id}")

    conn.commit()
    cur.close()
    conn.close()
    print("Done!")

if __name__ == "__main__":
    fill_embedding_ml()