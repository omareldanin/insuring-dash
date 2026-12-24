import type { Plan } from "../../../services/plans";
import type { CarGroupRule, RangeKind, RulesResponse } from "../../../services/rules";

/* ---------- formatting ---------- */

export const fmt = (n: number) => n.toLocaleString("en-US");
export const fmtValue = (n: number) =>
  n.toLocaleString("en-US", { maximumFractionDigits: 5 });

export const planLabel = (plan: Plan) => plan.arName?.trim() || plan.name;

export function yearsLabel(n: number) {
  if (n === 1) return "سنة واحدة";
  if (n === 2) return "سنتان";
  if (n >= 3 && n <= 10) return `${n} سنوات`;
  return `${n} سنة`;
}

/** Number typed in a field: Arabic digits, thousands commas and units are accepted. */
export function toNumber(text: string): number | undefined {
  const clean = text
    .replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)))
    .replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d)))
    .replace(/٫/g, ".")
    .replace(/[,،\s%]/g, "")
    .replace(/ج\.?م\.?|egp/gi, "");
  if (!clean) return undefined;
  const n = Number(clean);
  return Number.isFinite(n) ? n : undefined;
}

/** Rows of a table copied from Excel or Google Sheets (tab or ; separated). */
export function parseTable(text: string): string[][] {
  return text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) =>
      line
        .split(/\t|;|\s{2,}|\s+[-–—]\s+/)
        .map((cell) => cell.trim())
        .filter(Boolean),
    );
}

/* ---------- kinds and segments ---------- */

export interface KindConfig {
  kind: RangeKind;
  insuranceType: "CAR" | "HEALTH" | "LIFE";
  title: string;
  boundLabel: string;
  boundUnit: string;
  valueLabel: string;
  valueUnit: string;
  /** Percent values allow decimals; prices are whole numbers. */
  percent: boolean;
  maxBound: number;
  help: string;
}

export const KINDS: Record<RangeKind, KindConfig> = {
  CAR: {
    kind: "CAR",
    insuranceType: "CAR",
    title: "شرائح قيمة السيارة",
    boundLabel: "قيمة السيارة",
    boundUnit: "ج.م",
    valueLabel: "النسبة",
    valueUnit: "%",
    percent: true,
    maxBound: 2_000_000_000,
    help: "القسط = قيمة السيارة × النسبة ÷ 100. مثال: سيارة بـ 1,000,000 ج.م بنسبة 2% ← قسط 20,000 ج.م. السيارات الموجودة في مجموعة تأخذ نسبة المجموعة بدلًا من الشرائح.",
  },
  HEALTH: {
    kind: "HEALTH",
    insuranceType: "HEALTH",
    title: "أسعار التأمين الصحي",
    boundLabel: "السن",
    boundUnit: "سنة",
    valueLabel: "السعر",
    valueUnit: "ج.م",
    percent: false,
    maxBound: 150,
    help: "سعر ثابت للفرد حسب السن والنوع. في وثيقة الأسرة يُجمع سعر كل فرد.",
  },
  LIFE: {
    kind: "LIFE",
    insuranceType: "LIFE",
    title: "أسعار تأمين الحياة",
    boundLabel: "السن",
    boundUnit: "سنة",
    valueLabel: "النسبة",
    valueUnit: "%",
    percent: true,
    maxBound: 150,
    help: "القسط = مبلغ التأمين × النسبة ÷ 100، حسب السن والنوع ومدة الوثيقة.",
  },
};

export const GENDERS = [
  { key: "male", label: "ذكور" },
  { key: "female", label: "إناث" },
] as const;

export const CAR_TYPES = [
  { key: "new", label: "سيارات جديدة" },
  { key: "used", label: "سيارات مستعملة" },
] as const;

export function segmentLabel(kind: RangeKind, segment: string) {
  if (kind === "CAR")
    return CAR_TYPES.find((t) => t.key === segment)?.label ?? segment;
  const [gender, years] = segment.split(":");
  const g = GENDERS.find((x) => x.key === gender)?.label ?? gender;
  return kind === "LIFE" && years ? `${g} · ${yearsLabel(Number(years))}` : g;
}

/** The segment that is usually copied from (male ↔ female, new ↔ used). */
export function siblingSegment(kind: RangeKind, segment: string) {
  if (kind === "CAR") return segment === "new" ? "used" : "new";
  const [gender, years] = segment.split(":");
  const other = gender === "male" ? "female" : "male";
  return years ? `${other}:${years}` : other;
}

/* ---------- rows ---------- */

export interface RangeRule {
  id: number;
  from: number;
  to: number;
  value: number;
  segment: string;
  planId?: number | null;
}

export function rangeRows(kind: RangeKind, data?: RulesResponse): RangeRule[] {
  if (!data) return [];
  if (kind === "CAR")
    return [...(data.car?.new?.range ?? []), ...(data.car?.used?.range ?? [])].map(
      (r) => ({
        id: r.id,
        from: r.from,
        to: r.to,
        value: r.persitage,
        segment: r.type,
        planId: r.planId,
      }),
    );
  if (kind === "HEALTH")
    return (data.health ?? []).map((r) => ({
      id: r.id,
      from: r.from,
      to: r.to,
      value: r.price,
      segment: r.gender,
      planId: r.planId,
    }));
  return (data.life ?? []).map((r) => ({
    id: r.id,
    from: r.from,
    to: r.to,
    value: r.persitage,
    segment: `${r.gender}:${r.years}`,
    planId: r.planId,
  }));
}

export const byRange = (a: { from: number; to: number }, b: { from: number; to: number }) =>
  a.from - b.from || a.to - b.to;

export interface SegmentAnalysis {
  rows: RangeRule[];
  /** Missing values just before a row: no price for these values. */
  gapBefore: Map<number, { from: number; to: number }>;
  /** Rows that overlap an earlier row: the app would show two prices. */
  overlaps: Map<number, RangeRule>;
  min?: number;
  max?: number;
}

export function analyse(rows: RangeRule[]): SegmentAnalysis {
  const sorted = [...rows].sort(byRange);
  const gapBefore = new Map<number, { from: number; to: number }>();
  const overlaps = new Map<number, RangeRule>();
  let reach: RangeRule | undefined;
  for (const row of sorted) {
    if (reach) {
      if (row.from <= reach.to) overlaps.set(row.id, reach);
      else if (row.from > reach.to + 1)
        gapBefore.set(row.id, { from: reach.to + 1, to: row.from - 1 });
    }
    if (!reach || row.to > reach.to) reach = row;
  }
  return {
    rows: sorted,
    gapBefore,
    overlaps,
    min: sorted[0]?.from,
    max: reach?.to,
  };
}

/* ---------- drafts (rows being typed) ---------- */

export interface Draft {
  key: string;
  from: string;
  to: string;
  value: string;
}

let draftSeq = 0;
export const newDraft = (from = "", to = "", value = ""): Draft => ({
  key: `d${++draftSeq}`,
  from,
  to,
  value,
});

export const isBlank = (d: Draft) => !d.from.trim() && !d.to.trim() && !d.value.trim();

export interface DraftCheck {
  errors: Record<string, { from?: string; to?: string; value?: string }>;
  rows: { key: string; from: number; to: number; value: number }[];
  ok: boolean;
}

/**
 * Checks typed rows against each other and the saved rows of the target segment
 * (`exclude`: the saved row being edited).
 */
export function checkDrafts(
  drafts: Draft[],
  saved: RangeRule[],
  cfg: KindConfig,
  exclude?: number,
): DraftCheck {
  const errors: DraftCheck["errors"] = {};
  const rows: DraftCheck["rows"] = [];
  const others = saved.filter((r) => r.id !== exclude);

  for (const d of drafts) {
    if (isBlank(d)) continue;
    const e: { from?: string; to?: string; value?: string } = {};
    const from = toNumber(d.from);
    const to = toNumber(d.to);
    const value = toNumber(d.value);

    if (from === undefined) e.from = "مطلوب";
    else if (!Number.isInteger(from) || from < 0) e.from = "رقم صحيح 0 أو أكثر";
    else if (from > cfg.maxBound) e.from = "رقم كبير جدًا";
    if (to === undefined) e.to = "مطلوب";
    else if (!Number.isInteger(to) || to < 0) e.to = "رقم صحيح 0 أو أكثر";
    else if (to > cfg.maxBound) e.to = "رقم كبير جدًا";
    else if (from !== undefined && to < from) e.to = "أصغر من البداية";

    if (value === undefined) e.value = "مطلوب";
    else if (cfg.percent && (value <= 0 || value > 100)) e.value = "من 0 إلى 100";
    else if (!cfg.percent && (!Number.isInteger(value) || value <= 0))
      e.value = "رقم صحيح أكبر من 0";

    if (!e.from && !e.to && from !== undefined && to !== undefined) {
      const hit =
        others.find((o) => from <= o.to && o.from <= to) ??
        rows.find((o) => from <= o.to && o.from <= to);
      if (hit) e.from = `متداخلة مع ${fmt(hit.from)} – ${fmt(hit.to)}`;
    }

    if (e.from || e.to || e.value) errors[d.key] = e;
    else rows.push({ key: d.key, from: from!, to: to!, value: value! });
  }
  return {
    errors,
    rows,
    ok: Object.keys(errors).length === 0 && rows.length > 0,
  };
}

/** Where the next range should start: one after the highest end. */
export function nextStart(rows: { to: number }[]) {
  if (!rows.length) return 0;
  return Math.max(...rows.map((r) => r.to)) + 1;
}

/* ---------- car groups ---------- */

export interface GroupView {
  id: number;
  name: string;
  persitage: number;
  type: string;
  planId?: number | null;
  cars: {
    key: string;
    makeId: number;
    modelId: number | null;
    make: string;
    model: string;
    years: number[];
    itemIds?: number[];
  }[];
}

export function groupViews(rules: CarGroupRule[] = []): GroupView[] {
  return rules.map((rule) => {
    const cars = rule.groups.flatMap((g) =>
      g.cars.map((c) => ({
        key: `${c.makeId}-${c.modelId ?? "any"}`,
        makeId: c.makeId,
        modelId: c.modelId,
        make: c.make?.name ?? "",
        model: c.model?.name ?? "كل الموديلات",
        years: [...c.years].filter((y) => y != null).sort((a, b) => a - b),
        itemIds: c.items?.map((i) => i.id),
      })),
    );
    cars.sort((a, b) => a.make.localeCompare(b.make) || a.model.localeCompare(b.model));
    return {
      id: rule.id,
      name: rule.groups[0]?.groupName ?? "بدون اسم",
      persitage: rule.persitage,
      type: rule.type,
      planId: rule.planId,
      cars,
    };
  });
}

/** 2016, 2017, 2018, 2021 → "2016–2018، 2021". */
export function yearRanges(years: number[]) {
  const sorted = [...new Set(years)].sort((a, b) => a - b);
  const parts: string[] = [];
  let start = sorted[0];
  let prev = sorted[0];
  for (const y of sorted.slice(1).concat(Number.NaN)) {
    if (y === prev + 1) {
      prev = y;
      continue;
    }
    if (start !== undefined) parts.push(start === prev ? `${start}` : `${start}–${prev}`);
    start = y;
    prev = y;
  }
  return parts;
}

/** make-model-year → names of the groups that price it, to spot duplicates. */
export function groupIndex(groups: GroupView[]) {
  const index = new Map<string, string[]>();
  for (const g of groups)
    for (const c of g.cars)
      for (const y of c.years) {
        const key = `${c.key}-${y}`;
        index.set(key, [...(index.get(key) ?? []), g.name]);
      }
  return index;
}

/** Rules per plan for the plan pills; undefined when the API does not send plan ids. */
export function countRanges(kind: RangeKind, data: RulesResponse, planId: number) {
  const rows = rangeRows(kind, data);
  if (rows.some((r) => r.planId === undefined)) return undefined;
  return rows.filter((r) => r.planId === planId).length;
}

export function countGroups(data: RulesResponse, planId: number) {
  const groups = [...(data.car?.new?.groups ?? []), ...(data.car?.used?.groups ?? [])];
  if (groups.some((g) => g.planId === undefined)) return undefined;
  return groups.filter((g) => g.planId === planId).length;
}

/** Segments shown on the page, in order. */
export function segmentsFor(kind: RangeKind, rows: RangeRule[]) {
  if (kind === "CAR") return CAR_TYPES.map((t) => t.key as string);
  if (kind === "HEALTH") return GENDERS.map((g) => g.key as string);
  return lifeYearsOf(rows).flatMap((y) => GENDERS.map((g) => `${g.key}:${y}`));
}

export function lifeYearsOf(rows: RangeRule[]) {
  return [...new Set(rows.map((r) => Number(r.segment.split(":")[1])))]
    .filter((y) => Number.isFinite(y))
    .sort((a, b) => a - b);
}
