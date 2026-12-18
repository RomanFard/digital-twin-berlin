import json
import requests
import os
import pandas as pd

# تنظیمات
API_URL = "http://127.0.0.1:8001/api/rules/explain"  # (فقط برای تست اتصال)
GOLDEN_DATASET_PATH = "eval/golden_dataset.json"
BASELINE_RESULTS_PATH = "eval/baseline_results.csv"

# آدرس Groq (برای ارسال درخواست مستقیم بدون چانک)
GROQ_API_URL = "https://api.groq.com/openai/v1/chat/completions"
GROQ_API_KEY = os.environ.get("GROQ_API_KEY")
GROQ_MODEL = "openai/gpt-oss-120b"

def call_baseline_llm(case):
    """فراخوانی LLM بدون RAG (بدون چانک)"""
    prompt = f"""Du bist ein kommunaler Planungsassistent. Beantworte die folgende Frage basierend auf deinem allgemeinen Wissen über Baumschutz in Berlin.

Frage: {case.get('question')}

Antworte auf Deutsch, maximal 60 Wörter. Struktur: Verstoß → Grund → Maßnahme."""
    
    headers = {
        "Authorization": f"Bearer {GROQ_API_KEY}",
        "Content-Type": "application/json"
    }
    payload = {
        "model": GROQ_MODEL,
        "messages": [{"role": "user", "content": prompt}],
        "max_tokens": 200,
        "temperature": 0.1
    }
    
    try:
        response = requests.post(GROQ_API_URL, headers=headers, json=payload, timeout=30)
        if response.status_code == 200:
            data = response.json()
            return data["choices"][0]["message"]["content"].strip()
        else:
            return f"Error: HTTP {response.status_code}"
    except Exception as e:
        return f"Error: {str(e)}"

def main():
    # بارگذاری Golden Dataset
    with open(GOLDEN_DATASET_PATH, "r", encoding="utf-8") as f:
        golden = json.load(f)
    
    results = []
    for i, case in enumerate(golden):
        print(f"Processing Baseline {i+1}/{len(golden)}: {case.get('id')}")
        
        # فراخوانی LLM بدون RAG
        answer = call_baseline_llm(case)
        
        results.append({
            "id": case.get("id"),
            "question": case.get("question"),
            "baseline_answer": answer,
            "reference_answer": case.get("reference_answer")
        })
    
    # ذخیره در CSV
    df = pd.DataFrame(results)
    df.to_csv(BASELINE_RESULTS_PATH, index=False, encoding='utf-8-sig')
    print(f"\nResults saved to {BASELINE_RESULTS_PATH}")
    
    # محاسبه معیار Faithfulness (ساده) برای Baseline
    # بررسی اینکه آیا پاسخ به DIN 18920 اشاره کرده است یا خیر
    valid_count = 0
    total_count = 0
    for r in results:
        answer = r["baseline_answer"]
        # فقط مواردی را بررسی می‌کنیم که پاسخ خطا نباشد
        if "Error" not in answer:
            total_count += 1
            if "DIN 18920" in answer or "DIN" in answer:
                valid_count += 1
    
    print("\n=== Baseline Evaluation Summary ===")
    print(f"Total cases: {len(results)}")
    print(f"Valid answers (no error): {total_count}")
    print(f"Citations (DIN 18920): {valid_count}")
    if total_count > 0:
        print(f"Faithfulness (simple): {valid_count / total_count:.2f}")

if __name__ == "__main__":
    main()