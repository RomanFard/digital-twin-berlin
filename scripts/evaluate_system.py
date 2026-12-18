import json
import requests
import os
import pandas as pd

# تنظیمات
API_URL = "http://127.0.0.1:8001/api/rules/explain"
GOLDEN_DATASET_PATH = "eval/golden_dataset.json"
RESULTS_PATH = "eval/evaluation_results.csv"

def call_api(case):
    """فراخوانی API برای یک نمونه"""
    payload = {
        "feature_id": case.get("feature_id", "N/A"),
        "violation_type": case.get("violation_type", "root_damage"),
        "species": case.get("species", "Unbekannt"),
        "language": "de",
        "standard_section": "4.10"
    }
    try:
        response = requests.post(API_URL, json=payload, timeout=30)
        if response.status_code == 200:
            return response.json()
        return {"error": f"HTTP {response.status_code}", "explanation": ""}
    except Exception as e:
        return {"error": str(e), "explanation": ""}

def evaluate_case(case, api_response):
    """ارزیابی یک نمونه بر اساس معیارهای ساده"""
    answer = api_response.get("explanation", "")
    reference = case.get("reference_answer", "")
    question = case.get("question", "")
    violation_type = case.get("violation_type", "")
    
    scores = {}
    
    # ۱. Faithfulness (وفاداری): آیا پاسخ به DIN 18920 اشاره کرده است؟
    # (برای مواردی که پاسخ rule-based است، این معیار معنی ندارد)
    if "rule-based" in api_response.get("model_version", ""):
        scores["faithfulness"] = None  # N/A
    else:
        has_din = "DIN 18920" in answer or "DIN" in answer
        has_section = "4.10" in answer
        scores["faithfulness"] = 1.0 if (has_din and has_section) else 0.0
    
    # ۲. Answer Relevancy (مرتبط بودن): آیا پاسخ به سوال پاسخ می‌دهد؟
    # بررسی وجود کلمات کلیدی سوال در پاسخ
    question_words = set(question.lower().replace("?", "").replace(".", "").split())
    answer_words = set(answer.lower().replace("?", "").replace(".", "").split())
    
    if len(question_words) == 0:
        scores["answer_relevancy"] = 0.0
    else:
        overlap = len(question_words.intersection(answer_words)) / len(question_words)
        scores["answer_relevancy"] = round(overlap, 2)
    
    # ۳. Context Recall: آیا پاسخ شامل اعداد کلیدی (فاصله یا شعاع) است؟
    # این معیار فقط برای موارد محاسباتی معنی دارد
    if case.get("id", "").startswith("calc_"):
        # بررسی وجود عدد فاصله یا شعاع در پاسخ
        has_number = any(char.isdigit() for char in answer)
        scores["context_recall"] = 1.0 if has_number else 0.0
    else:
        scores["context_recall"] = None  # N/A
    
    # ۴. Context Precision: آیا پاسخ به violation_type اشاره کرده است؟
    if violation_type and violation_type != "unknown":
        if violation_type.lower() in answer.lower():
            scores["context_precision"] = 1.0
        else:
            # بررسی مترادف‌ها
            if "root_damage" == violation_type and ("Wurzel" in answer or "Wurzelbereich" in answer):
                scores["context_precision"] = 1.0
            else:
                scores["context_precision"] = 0.0
    else:
        scores["context_precision"] = None  # N/A
    
    return {
        "id": case.get("id"),
        "question": question,
        "answer": answer,
        "reference_answer": reference,
        "faithfulness": scores["faithfulness"],
        "answer_relevancy": scores["answer_relevancy"],
        "context_recall": scores["context_recall"],
        "context_precision": scores["context_precision"],
        "model_version": api_response.get("model_version", "N/A")
    }

def main():
    # بارگذاری Golden Dataset
    with open(GOLDEN_DATASET_PATH, "r", encoding="utf-8") as f:
        golden = json.load(f)
    
    results = []
    for i, case in enumerate(golden):
        print(f"Processing {i+1}/{len(golden)}: {case.get('id')}")
        api_response = call_api(case)
        result = evaluate_case(case, api_response)
        results.append(result)
    
    # ذخیره در CSV
    df = pd.DataFrame(results)
    df.to_csv(RESULTS_PATH, index=False, encoding='utf-8-sig')
    print(f"\nResults saved to {RESULTS_PATH}")
    
    # محاسبه میانگین‌ها (فقط برای مقادیر غیر None)
    print("\n=== Evaluation Summary ===")
    for metric in ["faithfulness", "answer_relevancy", "context_recall", "context_precision"]:
        values = [r[metric] for r in results if r[metric] is not None]
        if values:
            avg = sum(values) / len(values)
            print(f"{metric}: {avg:.2f} (based on {len(values)} cases)")
        else:
            print(f"{metric}: N/A (no applicable cases)")

if __name__ == "__main__":
    main()