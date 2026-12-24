import { isAxiosError } from "axios";
import { api } from "../api/api";
import type { InsuranceType } from "./plans";

export interface GetRulesParams {
  insuranceCompanyId?: string;
  planId?: string;
}

export type Gender = "male" | "female";
export type CarType = "new" | "used";

export interface Health {
  planId: number | null;
  insuranceCompanyId: number | null;
  id: number;
  from: number;
  to: number;
  gender: Gender;
  insuranceType: InsuranceType;
  price: number;
  createdAt: Date;
}

export interface Life {
  insuranceCompanyId: number | null;
  id: number;
  from: number;
  to: number;
  years: number;
  gender: Gender;
  insuranceType: InsuranceType;
  createdAt: Date;
  planId: number | null;
  persitage: number;
}

export interface CarRange {
  id: number;
  from: number;
  to: number;
  persitage: number;
  createdAt: Date;
  type: string;
  /** Sent by the updated API. */
  planId?: number | null;
}

export interface CarGroupCar {
  makeId: number;
  modelId: number | null;
  year?: number;
  years: number[];
  /** Group rows (one per year), sent by the updated API so a car can be removed. */
  items?: { id: number; year: number | null }[];
  make: { name: string };
  model: { name: string } | null;
}

export interface CarGroupRule {
  id: number;
  persitage: number;
  createdAt: Date;
  type: string;
  planId?: number | null;
  groups: { groupName: string; cars: CarGroupCar[] }[];
}

export interface Car {
  new?: { range: CarRange[]; groups: CarGroupRule[] };
  used?: { range: CarRange[]; groups: CarGroupRule[] };
}

export interface RulesResponse {
  health: Health[];
  life: Life[];
  car: Car;
}

export const getRules = async (params?: GetRulesParams): Promise<RulesResponse> => {
  const res = await api.get("/rules/getRules", { params });
  return res.data;
};

export const deleteHealth = async (ids: number[]) => {
  const res = await api.post("/rules/health/delete", { ids });
  return res.data;
};

export const deleteLife = async (ids: number[]) => {
  const res = await api.post("/rules/life/delete", { ids });
  return res.data;
};

/** Deletes car value ranges or whole car groups. */
export const deleteCar = async (ids: number[]) => {
  const res = await api.post("/rules/car/delete", { ids });
  return res.data;
};

/** Removes cars from a group (ids from CarGroupCar.items). */
export const deleteCarGroupItems = async (ids: number[]) => {
  const res = await api.post("/rules/car/group-items/delete", { ids });
  return res.data;
};

export const upsertHealthRules = async (data: unknown) => {
  const res = await api.post("/rules/health", data);
  return res.data;
};

export const upsertLifeRules = async (data: unknown) => {
  const res = await api.post("/rules/life", data);
  return res.data;
};

/** One car rule: a value range, a new group, or cars added to a group (with id). */
export const upsertCarRules = async (data: unknown) => {
  const res = await api.post("/rules/car", data);
  return res.data;
};

export const updateCarGroup = async (
  id: number,
  data: { groupName?: string; persitage?: number },
) => {
  const res = await api.patch(`/rules/car/groups/${id}`, data);
  return res.data;
};

/* ---------- ranges: car values, health ages, life ages ---------- */

export type RangeKind = "CAR" | "HEALTH" | "LIFE";

export type RangeInput = { id?: number; from: number; to: number; value: number };

/**
 * Saves several ranges of one segment in one request:
 * car → "new" | "used"; health → "male" | "female"; life → "male:10" (gender:years).
 */
export const saveRanges = async (
  kind: RangeKind,
  ctx: { planId: number; insuranceCompanyId: number },
  segment: string,
  rows: RangeInput[],
) => {
  if (kind === "CAR") {
    const res = await api.post("/rules/car/ranges", {
      rules: rows.map((r) => ({
        id: r.id,
        from: r.from,
        to: r.to,
        persitage: r.value,
        type: segment,
        ...ctx,
      })),
    });
    return res.data;
  }
  if (kind === "HEALTH")
    return upsertHealthRules({
      rules: rows.map((r) => ({
        id: r.id,
        from: r.from,
        to: r.to,
        gender: segment,
        price: r.value,
        insuranceType: "HEALTH",
        ...ctx,
      })),
    });
  const [gender, years] = segment.split(":");
  return upsertLifeRules({
    rules: rows.map((r) => ({
      id: r.id,
      from: r.from,
      to: r.to,
      gender,
      years: Number(years),
      persitage: r.value,
      insuranceType: "LIFE",
      ...ctx,
    })),
  });
};

export const deleteRanges = (kind: RangeKind, ids: number[]) =>
  kind === "CAR" ? deleteCar(ids) : kind === "HEALTH" ? deleteHealth(ids) : deleteLife(ids);

/* ---------- errors ---------- */

const num = (n: unknown) =>
  typeof n === "number" ? n.toLocaleString("en-US") : String(n ?? "");

type ErrorBody = {
  message?: string | string[];
  code?: string;
  count?: number;
  kind?: string;
  from?: number;
  to?: number;
  conflicts?: {
    from?: number;
    to?: number;
    withFrom?: number;
    withTo?: number;
    make?: string;
    model?: string | null;
    year?: number;
    groupName?: string;
  }[];
};

/** Arabic message for a pricing API error. */
export function rulesError(error: unknown) {
  if (!isAxiosError(error)) return "تعذر إتمام الطلب. حاول مرة أخرى.";
  const status = error.response?.status;
  const body = (error.response?.data ?? {}) as ErrorBody;
  const first = body.conflicts?.[0];

  switch (body.code) {
    case "RULE_OVERLAP":
      return first
        ? `الشريحة ${num(first.from)} – ${num(first.to)} متداخلة مع الشريحة ${num(first.withFrom)} – ${num(first.withTo)}.`
        : "بعض الشرائح متداخلة مع شرائح موجودة.";
    case "RULE_RANGE_INVALID":
      return "نهاية الشريحة يجب أن تكون أكبر من أو تساوي بدايتها، والبداية 0 أو أكثر.";
    case "RULE_VALUE_INVALID":
      return body.kind === "price"
        ? "السعر يجب أن يكون رقمًا صحيحًا أكبر من 0."
        : "النسبة يجب أن تكون أكبر من 0 ولا تزيد عن 100.";
    case "RULE_IN_USE":
      return `هذه الأسعار مستخدمة في ${num(body.count)} وثيقة صادرة، لذلك لا يمكن حذفها. عدّل القيمة بدلًا من الحذف.`;
    case "RULE_NOT_FOUND":
      return "بعض هذه الأسعار لم تعد موجودة. حدّث الصفحة.";
    case "GROUP_CAR_CONFLICT":
      return first
        ? `${first.make} ${first.model ?? ""} موديل ${first.year} موجودة بالفعل في مجموعة «${first.groupName}»${(body.count ?? 1) > 1 ? ` (و${num((body.count ?? 1) - 1)} غيرها)` : ""}.`
        : "بعض السيارات موجودة بالفعل في مجموعة أخرى.";
    case "GROUP_NAME_TAKEN":
      return "يوجد مجموعة أخرى بنفس الاسم.";
    case "GROUP_EMPTY":
      return "المجموعة لازم يكون فيها سيارة واحدة على الأقل. احذف المجموعة بدلًا من ذلك.";
    case "GROUP_NO_CARS":
      return "اختر سيارة واحدة على الأقل بسنواتها.";
    case "FORBIDDEN":
      return "تعديل الأسعار متاح لمدير النظام فقط.";
  }
  if (status === 401) return "انتهت الجلسة. سجّل الدخول مرة أخرى.";
  if (status === 403) return "ليس لديك صلاحية لتعديل الأسعار.";
  if (status === 404)
    return "الخادم لا يدعم هذه العملية بعد. انشر آخر تحديث للـ API ثم حاول مرة أخرى.";
  if (status === 400) {
    const message = Array.isArray(body.message) ? body.message[0] : body.message;
    if (message?.includes("persitage must be an integer"))
      return "الخادم الحالي لا يقبل نسبة بكسور عشرية. انشر آخر تحديث للـ API.";
    return "تحقق من البيانات المدخلة وحاول مرة أخرى.";
  }
  if (status === 409) return "لا يمكن إتمام العملية. حدّث الصفحة وحاول مرة أخرى.";
  return "تعذر إتمام الطلب. حاول مرة أخرى.";
}
