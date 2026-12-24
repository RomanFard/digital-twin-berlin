def validate_explanation(explanation: str, language: str) -> tuple[bool, str]:
    """
    بررسی می‌کند که آیا پاسخ AI معیارهای لازم را دارد یا نه.
    خروجی: (آیا معتبر است، پیام خطا)
    """
    word_count = len(explanation.split())
    if word_count > 80:
        return False, f"Response too long ({word_count} words, max 80)."

    if word_count < 10:
        return False, "Response too short (min 10 words)."

    has_citation = any(
        phrase in explanation
        for phrase in ["DIN 18920", "DIN", "Norm", "Vorschrift", "Regelwerk"]
    )
    if not has_citation:
        return False, "Response does not cite a regulatory standard (DIN, Norm, etc.)."

    if language == "de":
        german_words = ["der", "die", "das", "und", "ist", "nicht", "sind"]
        if not any(word in explanation.lower() for word in german_words):
            return False, "Response does not appear to be in German."

    return True, ""