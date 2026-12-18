import json
import os

def load_json(filepath):
    if not os.path.exists(filepath):
        print(f"Warning: {filepath} not found.")
        return []
    with open(filepath, 'r', encoding='utf-8') as f:
        return json.load(f)

def main():
    # ۱. بارگذاری فایل‌ها
    calc_cases = load_json("eval/golden_dataset_calc.json")
    neg_cases = load_json("eval/golden_dataset_negatives.json")
    
    # ۲. نمونه‌های متنی (کدهایی که در پیام فرستادید)
    text_cases = [
        {"id":"text_001","question":"Was gilt in Berlin als geschützter Wurzelbereich eines Baumes?","reference_answer":"Die Bodenfläche unter der Krone (Kronentraufe) zuzüglich 1,50 m nach allen Seiten.","source_url":"https://www.berlin.de/ba-treptow-koepenick/politik-und-verwaltung/aemter/umwelt-und-naturschutzamt/artikel.1176290.php"},
        {"id":"text_002","question":"Wie groß ist der Wurzelbereich bei Bäumen in Säulenform?","reference_answer":"Kronentraufe zuzüglich 5 m statt 1,50 m.","source_url":"https://www.berlin.de/ba-charlottenburg-wilmersdorf/verwaltung/aemter/strassen-und-gruenflaechen/gruenflaechen/artikel.1185649.php"},
        {"id":"text_003","question":"Ab welchem Stammumfang ist ein Baum nach der Berliner Baumschutzverordnung geschützt?","reference_answer":"Einstämmige Bäume ab 80 cm Umfang in 1,30 m Höhe; mehrstämmige Bäume, wenn mindestens ein Stamm 50 cm erreicht.","source_url":"https://www.berlin.de/ba-treptow-koepenick/politik-und-verwaltung/aemter/umwelt-und-naturschutzamt/artikel.117838.php"},
        {"id":"text_004","question":"Welche Baumarten sind nach der Baumschutzverordnung geschützt?","reference_answer":"Alle Laubbäume, die Waldkiefer sowie Walnuss und Türkischer Baumhasel; alte Obstbaumarten sind ausgenommen.","source_url":"https://berlin.de/ba-marzahn-hellersdorf/_assets/umwelt-und-naturschutzamt/flyer_arten_biotop_baumschutz.pdf"},
        {"id":"text_005","question":"Wo wird der Stammumfang gemessen, wenn der Kronenansatz tiefer liegt?","reference_answer":"Gemessen wird in 1,30 m Höhe; liegt der Kronenansatz tiefer, zählt der Umfang unmittelbar unter dem Kronenansatz.","source_url":"https://www.berlin.de/ba-treptow-koepenick/politik-und-verwaltung/aemter/umwelt-und-naturschutzamt/artikel.117838.php"},
        {"id":"text_006","question":"Wann ist bei Bauvorhaben ein Antrag nach § 5 BaumSchVO nötig und wo wird er gestellt?","reference_answer":"Bei Fällung, Kronenschnitt oder Eingriff im Wurzelbereich; bei genehmigungspflichtigen Bauvorhaben wird er mit dem Bauantrag eingereicht.","source_url":"https://www.berlin.de/ba-treptow-koepenick/politik-und-verwaltung/aemter/umwelt-und-naturschutzamt/artikel.1176290.php"},
        {"id":"text_007","question":"Wer darf den Antrag für einen Baum auf dem Nachbargrundstück stellen?","reference_answer":"Nur der Baumeigentümer selbst oder der Bauherr mit dessen Vollmacht.","source_url":"https://www.berlin.de/ba-treptow-koepenick/politik-und-verwaltung/aemter/umwelt-und-naturschutzamt/artikel.1176290.php"},
        {"id":"text_008","question":"Wie ist im Wurzelbereich zu graben?","reference_answer":"Mit dem schonendsten Verfahren, also Handarbeit oder Absaugen.","source_url":"https://www.berlin.de/ba-charlottenburg-wilmersdorf/verwaltung/aemter/strassen-und-gruenflaechen/gruenflaechen/artikel.1185649.php"},
        {"id":"text_009","question":"Darf der Wurzelbereich befahren oder belastet werden?","reference_answer":"Er darf nicht beschwert oder verdichtet werden; ist Befahren unvermeidbar, ist er durch Lastverteilungsplatten zu schützen.","source_url":"https://www.berlin.de/ba-charlottenburg-wilmersdorf/verwaltung/aemter/strassen-und-gruenflaechen/gruenflaechen/artikel.1185649.php"},
        {"id":"text_010","question":"Sind Gründungen und Baugruben im Wurzelbereich nach DIN 18920 zulässig?","reference_answer":"Nach DIN 18920:2014-07 dürfen im Wurzelbereich keine Gründungen vorgenommen und keine Gräben, Mulden oder Baugruben hergestellt werden.","source_url":"https://www.nenndorf.de/assets/Uploads/VTA-Gutachten-Saeuleneichen-Anlage-DIN-18920.pdf","verification":"Sekundärquelle (Auszug in einem Gutachten): Wortlaut gegen die Norm prüfen"}
    ]

    # ۳. ادغام
    all_cases = calc_cases + neg_cases + text_cases
    
    # ۴. ذخیره در فایل نهایی
    with open("eval/golden_dataset.json", "w", encoding="utf-8") as f:
        json.dump(all_cases, f, indent=2, ensure_ascii=False)
        
    print(f"Total cases merged: {len(all_cases)}")
    print(f"  - Calculation cases: {len(calc_cases)}")
    print(f"  - Negative cases: {len(neg_cases)}")
    print(f"  - Text cases: {len(text_cases)}")

if __name__ == "__main__":
    main()