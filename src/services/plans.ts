import { isAxiosError } from "axios";
import { api } from "../api/api";

export type InsuranceType = "CAR" | "HEALTH" | "LIFE";

export interface PlanUsage {
  /** Companies that offer the plan. */
  companyPlan: number;
  carRules: number;
  healthRules: number;
  lifeRules: number;
  insuranceDocuments: number;
}

export interface Plan {
  id: number;
  name: string;
  arName?: string | null;
  createdAt: Date;
  updatedAt: Date;
  hint: string | null;
  arHint?: string | null;
  description: string[];
  arDescription?: string[];
  recommend: boolean;
  forHealthGroups: boolean;
  insuranceType: InsuranceType;
  /** Dashboard list only (updated API). */
  _count?: PlanUsage;
}

export interface PlansResponse {
  results: Plan[];
}

export const getPlans = async (params?: {
  type: InsuranceType;
}): Promise<PlansResponse> => {
  const response = await api.get("/insurance-plans/getAll", { params });
  return response.data;
};

/** Every plan with the companies, prices and policies that use it; older APIs give the plans alone. */
export const getPlansAdmin = async (): Promise<PlansResponse> => {
  try {
    const response = await api.get("/insurance-plans/admin/all");
    return response.data;
  } catch (error) {
    if (isAxiosError(error) && error.response?.status === 404) return getPlans();
    throw error;
  }
};

export const deletePlan = async (id: number | undefined) => {
  const respone = await api.delete("/insurance-plans/" + id);
  return respone.data;
};

export interface PlanInput {
  name: string;
  arName: string;
  hint: string;
  arHint: string;
  recommend: boolean;
  forHealthGroups: boolean;
  insuranceType: InsuranceType;
  description: string[];
  arDescription: string[];
}

export const createPlan = (data: PlanInput) => {
  return api.post("/insurance-plans/create", data);
};

export const getPlanById = (id: number) => {
  return api.get(`/insurance-plans/${id}`);
};

export const updatePlan = (id: number, data: Partial<PlanInput>) => {
  return api.patch(`/insurance-plans/${id}`, data);
};

/* ---------- errors ---------- */

const messages: Record<string, string> = {
  "Plan already exists with the same name and insurance type":
    "يوجد باقة بنفس الاسم الإنجليزي لنفس نوع التأمين.",
  "Insurance plan not found": "الباقة غير موجودة. حدّث الصفحة.",
};

/** Arabic message for a plans API error; `field` when it belongs to one input. */
export function planError(error: unknown): { message: string; field?: "name" } {
  if (!isAxiosError(error)) return { message: "تعذر إتمام الطلب. حاول مرة أخرى." };
  const body = (error.response?.data ?? {}) as {
    message?: string | string[];
    code?: string;
    count?: number;
  };
  switch (body.code) {
    case "PLAN_NAME_TAKEN":
      return { message: messages[body.message as string], field: "name" };
    case "PLAN_IN_USE":
      return {
        message: `صدرت ${body.count?.toLocaleString("ar-EG") ?? ""} وثيقة على هذه الباقة، لذلك لا يمكن حذفها؛ حذفها كان سيحذف الوثائق.`,
      };
    case "PLAN_TYPE_LOCKED":
      return { message: "الباقة عليها أسعار أو وثائق، فلا يمكن تغيير نوع التأمين." };
    case "PLAN_FEATURES_MISMATCH":
      return { message: "كل ميزة تحتاج نصًا بالعربي والإنجليزي." };
    case "FORBIDDEN":
      return { message: "إدارة الباقات متاحة لمدير النظام فقط." };
  }
  const message = Array.isArray(body.message) ? body.message[0] : body.message;
  if (message && messages[message])
    return { message: messages[message], field: message.startsWith("Plan already") ? "name" : undefined };
  const status = error.response?.status;
  if (status === 401) return { message: "انتهت الجلسة. سجّل الدخول مرة أخرى." };
  if (status === 403) return { message: "ليس لديك صلاحية لهذه العملية." };
  if (status === 400) return { message: "تحقق من البيانات المدخلة وحاول مرة أخرى." };
  if (status === 500) return { message: "تعذر الحفظ على الخادم. إن كانت الباقة مستخدمة، فقد تكون مرتبطة بوثائق." };
  return { message: "تعذر إتمام الطلب. حاول مرة أخرى." };
}
