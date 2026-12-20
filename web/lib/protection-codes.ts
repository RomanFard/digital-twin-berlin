export const PROTECTION_LABELS: Record<string, { en: string; de: string; fa: string }> = {
  P: { en: "Likely protected", de: "Voraussichtlich geschützt", fa: "احتمالاً محفوظ" },
  N: { en: "Likely not protected", de: "Voraussichtlich nicht geschützt", fa: "احتمالاً غیرمحفوظ" },
  U: { en: "Unclear", de: "Unklar", fa: "نامشخص" },
};

export const REASON_TEXTS: Record<string, { en: string; de: string; fa: string }> = {
  B80: {
    en: "Broadleaf tree with a girth of at least 80 cm.",
    de: "Laubbaum mit einem Stammumfang von mindestens 80 cm.",
    fa: "درخت پهن‌برگ با دور تنه‌ی حداقل ۸۰ سانتی‌متر.",
  },
  B00: {
    en: "Broadleaf tree, but the girth is below 80 cm.",
    de: "Laubbaum, aber der Stammumfang beträgt weniger als 80 cm.",
    fa: "درخت پهن‌برگ، اما دور تنه کمتر از ۸۰ سانتی‌متر است.",
  },
  W80: {
    en: "Waldkiefer with a girth of at least 80 cm.",
    de: "Waldkiefer mit einem Stammumfang von mindestens 80 cm.",
    fa: "کاج جنگلی با دور تنه‌ی حداقل ۸۰ سانتی‌متر.",
  },
  W00: {
    en: "Waldkiefer, but the girth is below 80 cm.",
    de: "Waldkiefer, aber der Stammumfang beträgt weniger als 80 cm.",
    fa: "کاج جنگلی، اما دور تنه کمتر از ۸۰ سانتی‌متر است.",
  },
  C00: {
    en: "Conifer other than Waldkiefer.",
    de: "Anderes Nadelgehölz als Waldkiefer.",
    fa: "سوزنی‌برگ غیر از کاج جنگلی.",
  },
  F00: {
    en: "Fruit tree or shrub group outside the named species.",
    de: "Obstbaum- oder Strauchgruppe außerhalb der genannten Arten.",
    fa: "گروه درخت میوه یا درختچه خارج از گونه‌های نام‌برده.",
  },
  GF: {
    en: "Genus may be a fruit tree, which the data cannot tell apart from an ornamental one.",
    de: "Die Gattung könnte ein Obstbaum sein; die Daten können sie nicht von einem Zierbaum unterscheiden.",
    fa: "این سرده ممکن است درخت میوه باشد؛ داده‌ها نمی‌توانند آن را از درخت زینتی تشخیص دهند.",
  },
  NG: {
    en: "No tree group recorded (incomplete data).",
    de: "Keine Baumgruppe erfasst (unvollständige Daten).",
    fa: "گروه درختی ثبت نشده است (داده‌ی ناقص).",
  },
  NC: {
    en: "No trunk circumference recorded (incomplete data).",
    de: "Kein Stammumfang erfasst (unvollständige Daten).",
    fa: "دور تنه ثبت نشده است (داده‌ی ناقص).",
  },
  PV: {
    en: "Variety of Pinus sylvestris, not mapped to Waldkiefer.",
    de: "Varietät von Pinus sylvestris, nicht der Waldkiefer zugeordnet.",
    fa: "واریته‌ای از Pinus sylvestris که به کاج جنگلی نگاشت نشده است.",
  },
  J80: {
    en: "Walnuss or Türkische Baumhasel with a girth of at least 80 cm.",
    de: "Walnuss oder Türkische Baumhasel mit einem Stammumfang von mindestens 80 cm.",
    fa: "گردو یا فندق ترکیه‌ای با دور تنه‌ی حداقل ۸۰ سانتی‌متر.",
  },
  J00: {
    en: "Walnuss or Türkische Baumhasel, but the girth is below 80 cm.",
    de: "Walnuss oder Türkische Baumhasel, aber der Stammumfang beträgt weniger als 80 cm.",
    fa: "گردو یا فندق ترکیه‌ای، اما دور تنه کمتر از ۸۰ سانتی‌متر است.",
  },
};

export const CAVEAT: { en: string; de: string; fa: string } = {
  en: "Not a legal statement. The exceptions of section 2 paragraphs 3 and 4, multi-stem trees and the cases of section 2 paragraph 2 are not in the data.",
  de: "Keine Rechtsauskunft. Die Ausnahmen des § 2 Abs. 3 und 4, mehrstämmige Bäume und die Fälle des § 2 Abs. 2 sind nicht in den Daten enthalten.",
  fa: "این یک نظر حقوقی نیست. استثناهای بند ۲ بندهای ۳ و ۴، درختان چندتنه و موارد بند ۲ بند ۲ در داده‌ها موجود نیست.",
};
