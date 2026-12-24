import type { InsuranceType, Plan, PlanInput } from "../../services/plans";

/** Health plans split into individual/family and company (group) plans. */
export type PlanKind = "CAR" | "HEALTH" | "HEALTH_GROUP" | "LIFE";

export const KINDS: Record<
  PlanKind,
  { label: string; plural: string; description: string; tone: string; card: string }
> = {
  CAR: {
    label: "سيارات",
    plural: "باقات السيارات",
    description: "تأمين سيارات جديدة ومستعملة، سعره نسبة من قيمة السيارة.",
    tone: "bg-sky-50 text-sky-700 ring-sky-200",
    card: "border-sky-500 text-sky-700",
  },
  HEALTH: {
    label: "صحي",
    plural: "باقات صحي (أفراد وعائلات)",
    description: "للفرد أو الأسرة، سعره حسب سن ونوع كل فرد.",
    tone: "bg-emerald-50 text-emerald-700 ring-emerald-200",
    card: "border-emerald-500 text-emerald-700",
  },
  HEALTH_GROUP: {
    label: "صحي جماعي",
    plural: "باقات صحي جماعي (شركات)",
    description: "تأمين موظفي الشركات، يظهر في تبويب «جماعي» بالتطبيق.",
    tone: "bg-teal-50 text-teal-700 ring-teal-200",
    card: "border-teal-500 text-teal-700",
  },
  LIFE: {
    label: "حياة",
    plural: "باقات الحياة",
    description: "سعره نسبة من مبلغ التأمين حسب السن والنوع ومدة الوثيقة.",
    tone: "bg-violet-50 text-violet-700 ring-violet-200",
    card: "border-violet-500 text-violet-700",
  },
};

export const KIND_ORDER: PlanKind[] = ["CAR", "HEALTH", "HEALTH_GROUP", "LIFE"];

export const kindOf = (p: Pick<Plan, "insuranceType" | "forHealthGroups">): PlanKind =>
  p.insuranceType === "HEALTH" && p.forHealthGroups ? "HEALTH_GROUP" : p.insuranceType;

export const typeOfKind = (kind: PlanKind): { insuranceType: InsuranceType; forHealthGroups: boolean } =>
  kind === "HEALTH_GROUP"
    ? { insuranceType: "HEALTH", forHealthGroups: true }
    : { insuranceType: kind, forHealthGroups: false };

export const priceCount = (p: Plan) =>
  p._count ? p._count.carRules + p._count.healthRules + p._count.lifeRules : undefined;

/* ---------- form ---------- */

export interface Feature {
  key: string;
  ar: string;
  en: string;
}

let seq = 0;
export const newFeature = (ar = "", en = ""): Feature => ({ key: `f${++seq}`, ar, en });

export interface PlanFormState {
  kind: PlanKind;
  arName: string;
  name: string;
  arHint: string;
  hint: string;
  recommend: boolean;
  features: Feature[];
}

export function formFromPlan(plan?: Plan): PlanFormState {
  const en = plan?.description ?? [];
  const ar = plan?.arDescription ?? [];
  const rows = Math.max(en.length, ar.length);
  return {
    kind: plan ? kindOf(plan) : "CAR",
    arName: plan?.arName ?? "",
    name: plan?.name ?? "",
    arHint: plan?.arHint ?? "",
    hint: plan?.hint ?? "",
    recommend: plan?.recommend ?? false,
    features: Array.from({ length: rows }, (_, i) => newFeature(ar[i] ?? "", en[i] ?? "")),
  };
}

/** Comparable snapshot (feature keys are ignored). */
export const snapshot = (f: PlanFormState) =>
  JSON.stringify({ ...f, features: f.features.map(({ ar, en }) => [ar.trim(), en.trim()]) });

export type PlanErrors = Partial<Record<"arName" | "name" | "arHint" | "hint", string>> & {
  features?: Record<string, { ar?: string; en?: string }>;
};

export function validatePlan(f: PlanFormState): PlanErrors {
  const e: PlanErrors = {};
  if (!f.arName.trim()) e.arName = "اسم الباقة بالعربي مطلوب";
  else if (f.arName.trim().length > 100) e.arName = "100 حرف على الأكثر";
  if (!f.name.trim()) e.name = "Plan name is required";
  else if (f.name.trim().length > 100) e.name = "100 characters max";
  if (f.arHint.trim().length > 200) e.arHint = "200 حرف على الأكثر";
  if (f.hint.trim().length > 200) e.hint = "200 characters max";
  const features: NonNullable<PlanErrors["features"]> = {};
  for (const row of f.features) {
    const ar = row.ar.trim();
    const en = row.en.trim();
    if (!ar && !en) continue; // empty rows are dropped
    if (!ar) features[row.key] = { ar: "اكتب الميزة بالعربي" };
    else if (!en) features[row.key] = { en: "Write it in English" };
    else if (ar.length > 300 || en.length > 300) features[row.key] = { ar: "300 حرف على الأكثر" };
  }
  if (Object.keys(features).length) e.features = features;
  return e;
}

export const hasErrors = (e: PlanErrors) => Object.keys(e).length > 0;

export function toInput(f: PlanFormState): PlanInput {
  const rows = f.features.filter((r) => r.ar.trim() || r.en.trim());
  return {
    ...typeOfKind(f.kind),
    arName: f.arName.trim(),
    name: f.name.trim(),
    arHint: f.arHint.trim(),
    hint: f.hint.trim(),
    recommend: f.recommend,
    arDescription: rows.map((r) => r.ar.trim()),
    description: rows.map((r) => r.en.trim()),
  };
}

/** Lines pasted into one feature cell (from a list or a document). */
export const splitLines = (text: string) =>
  text
    .split(/\r?\n/)
    .map((l) => l.replace(/^\s*(?:[-•*–·✓✔]|\d+[.)-])\s*/, "").trim())
    .filter(Boolean);
