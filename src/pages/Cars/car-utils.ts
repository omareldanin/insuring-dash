export const MIN_YEAR = 1900;
export const maxYear = () => new Date().getFullYear() + 2;

export const egp = (n?: number | null) => `${(n ?? 0).toLocaleString("en-US")} ج.م`;
export const hasPrice = (n?: number | null) => !!n && n > 0;

/** Arabic digits and thousands commas typed in a field → a whole number. */
export function toInt(text: string): number | undefined {
  const clean = text
    .replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)))
    .replace(/[,،\s]/g, "");
  if (!clean) return undefined;
  const n = Number(clean);
  return Number.isInteger(n) ? n : Number.NaN;
}

export const yearError = (year?: number) =>
  year === undefined
    ? "السنة مطلوبة"
    : Number.isNaN(year) || year < MIN_YEAR || year > maxYear()
      ? `من ${MIN_YEAR} إلى ${maxYear()}`
      : undefined;

export const priceError = (price?: number) =>
  price !== undefined && (Number.isNaN(price) || price < 0 || price > 1_000_000_000)
    ? "رقم صحيح 0 أو أكثر"
    : undefined;

export interface YearRow {
  key: string;
  year: string;
  price: string;
}

let seq = 0;
export const newYearRow = (year = "", price = ""): YearRow => ({ key: `y${++seq}`, year, price });

/** Years from..to (either order), newest first. */
export function yearSpan(from: number, to: number) {
  const [a, b] = from <= to ? [from, to] : [to, from];
  return Array.from({ length: b - a + 1 }, (_, i) => b - i);
}

export function checkYearRows(rows: YearRow[], existing: Set<number>) {
  const errors: Record<string, { year?: string; price?: string }> = {};
  const seen = new Set<number>();
  const ready: { year: number; minimumPrice: number }[] = [];
  let skipped = 0;
  for (const row of rows) {
    if (!row.year.trim() && !row.price.trim()) continue;
    const year = toInt(row.year);
    const price = toInt(row.price);
    const e: { year?: string; price?: string } = { year: yearError(year), price: priceError(price) };
    if (!e.year && seen.has(year!)) e.year = "مكررة";
    if (e.year || e.price) {
      errors[row.key] = e;
      continue;
    }
    seen.add(year!);
    if (existing.has(year!)) skipped++;
    else ready.push({ year: year!, minimumPrice: price ?? 0 });
  }
  return { errors, ready, skipped, ok: Object.keys(errors).length === 0 && ready.length > 0 };
}

/** "2016–2019، 2022" from a list of years. */
export function yearRanges(years: number[]) {
  const sorted = [...new Set(years)].sort((a, b) => a - b);
  const parts: string[] = [];
  for (let i = 0; i < sorted.length; ) {
    let j = i;
    while (j + 1 < sorted.length && sorted[j + 1] === sorted[j] + 1) j++;
    parts.push(i === j ? `${sorted[i]}` : `${sorted[i]}–${sorted[j]}`);
    i = j + 1;
  }
  return parts.join("، ");
}

/** CSV the import accepts, with a byte-order mark so Excel opens Arabic text correctly. */
export function templateCsv() {
  const rows = [
    ["brand", "carmodel", "year", "price"],
    ["Volkswagen", "Golf", "2024", "1450000"],
    ["Volkswagen", "Golf", "2023", "1300000"],
    ["Kia", "Rio", "2022", "0"],
  ];
  return "\ufeff" + rows.map((r) => r.join(",")).join("\r\n") + "\r\n";
}

const REASONS: [RegExp, string][] = [
  [/^Missing required fields/, "بيانات ناقصة (الماركة أو الموديل أو السنة)"],
  [/^Duplicate row in file/, "صف مكرر في الملف"],
  [/^Year must be between/, "السنة خارج النطاق"],
  [/^Price must be/, "السعر يجب أن يكون رقمًا صحيحًا 0 أو أكثر"],
  [/too long/, "الاسم طويل جدًا"],
];
export const importReason = (reason: string) =>
  REASONS.find(([re]) => re.test(reason))?.[1] ?? reason;
