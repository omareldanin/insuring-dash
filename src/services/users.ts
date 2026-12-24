import { isAxiosError } from "axios";
import { api } from "../api/api";

export type Role = "ADMIN" | "CLIENT" | "PARTNER" | "SALES";
export type UserStatus = "active" | "disabled" | "deleted";

export interface User {
  id: number;
  phone: string;
  name: string;
  email: string;
  gender: "male" | "female";
  avatar: string | null;
  role: Role;
  deleted: boolean;
  active: boolean;
  deletedAt: Date | null;
  birthDate: string | null;
  createdAt: Date;
  /** The partner (showroom) that created the account, sent by the updated API. */
  createdByPartnerId?: number | null;
  createdByPartner?: { user: { id: number; name: string } } | null;
  /** Detail only. */
  _count?: { insuranceDocuments: number };
}

export type UserResponse = User;

export interface UsersResponse {
  count: number;
  page: number;
  totalPages: number;
  results: User[];
  /** Accounts per role for the current filters, without the role filter. */
  roleCounts?: Partial<Record<Role, number>>;
}

export interface GetUsersParams {
  page?: number;
  size?: number;
  role?: string;
  /** Name, phone or e-mail. */
  search?: string;
  status?: UserStatus;
  name?: string;
  phone?: string;
  vendorId?: string;
  partnerId?: string;
}

export const ROLE_META: Record<
  Role,
  { label: string; plural: string; tone: string; description: string }
> = {
  CLIENT: {
    label: "عميل",
    plural: "العملاء",
    tone: "bg-sky-50 text-sky-700 ring-sky-200",
    description: "يشتري ويجدد وثائقه من التطبيق.",
  },
  PARTNER: {
    label: "شريك نجاح",
    plural: "شركاء النجاح",
    tone: "bg-violet-50 text-violet-700 ring-violet-200",
    description: "معرض يدخل لوحة التحكم، يضيف عملاء وبائعين ويتابع وثائقهم.",
  },
  SALES: {
    label: "بائع",
    plural: "البائعون",
    tone: "bg-amber-50 text-amber-800 ring-amber-200",
    description: "تابع لمعرض، يضيف عملاء ويصدر لهم وثائق.",
  },
  ADMIN: {
    label: "مدير النظام",
    plural: "مديرو النظام",
    tone: "bg-rose-50 text-rose-700 ring-rose-200",
    description: "كل الصلاحيات: الشركات والأسعار والمدفوعات والمستخدمين.",
  },
};

export interface OptionType {
  value: string;
  label: string;
}
export const usersOptions: OptionType[] = [
  {
    value: "ADMIN",
    label: "مشرف",
  },
  {
    value: "CLIENT",
    label: "عميل",
  },
  {
    value: "PARTNER",
    label: "شريك نجاح",
  },
  {
    value: "SALES",
    label: "بائع",
  },
];

export const userPartnerOptions: OptionType[] = [
  {
    value: "CLIENT",
    label: "عميل",
  },
  {
    value: "SALES",
    label: "بائع",
  },
];

export const getUsers = async (
  params: GetUsersParams,
): Promise<UsersResponse> => {
  const response = await api.get("/users/getAll", { params });
  return response.data;
};

export const getUser = async (id: number): Promise<UserResponse> => {
  const response = await api.get("/users/" + id);
  return response.data;
};

export const getProfile = async (): Promise<UserResponse> => {
  const response = await api.get("/users/get-profile");
  return response.data;
};

/** Moves the account to the deleted list and signs it out; its policies stay. */
export const deleteUser = async (id: number | undefined) => {
  const respone = await api.delete("users/delete/" + id);
  return respone.data;
};

export const restoreUser = async (id: number) => {
  const response = await api.post(`users/${id}/restore`);
  return response.data;
};

export const updateUser = async (data: FormData, id: number) => {
  const respone = await api.patch<FormData>("users/" + id, data, {
    headers: {
      "Content-Type": "multipart/form-data",
    },
  });
  return respone.data;
};

export const updateProfile = async (data: FormData) => {
  const respone = await api.patch<FormData>("users/update-profile", data, {
    headers: {
      "Content-Type": "multipart/form-data",
    },
  });
  return respone.data;
};

export const createUser = async (data: FormData) => {
  const respone = await api.post<FormData>("users/create-user", data, {
    headers: {
      "Content-Type": "multipart/form-data",
    },
  });
  return respone.data;
};

/* ---------- errors ---------- */

export type UserErrorField = "phone" | "email" | "birthDate";

const knownMessages: Record<string, string> = {
  "You cannot create an account with this role": "لا يمكنك إنشاء حساب من هذا النوع.",
  "You cannot edit this account": "ليس لديك صلاحية تعديل هذا الحساب.",
  "You cannot view this account": "ليس لديك صلاحية عرض هذا الحساب.",
  "You cannot delete this account": "ليس لديك صلاحية حذف هذا الحساب.",
  "You cannot list users": "ليس لديك صلاحية عرض المستخدمين.",
  "Only administrators can change account roles": "تغيير نوع الحساب متاح لمدير النظام فقط.",
  "Only administrators can restore accounts": "استعادة الحسابات متاحة لمدير النظام فقط.",
  "user not found": "المستخدم غير موجود أو تم حذفه.",
};

const codes: Record<string, { message: string; field?: UserErrorField }> = {
  PHONE_TAKEN: { message: "رقم الهاتف مسجل لمستخدم آخر.", field: "phone" },
  EMAIL_TAKEN: { message: "البريد الإلكتروني مسجل لمستخدم آخر.", field: "email" },
  PHONE_TAKEN_DELETED: {
    message: "رقم الهاتف لحساب محذوف. استعده من قائمة المحذوفين بدل إنشاء حساب جديد.",
    field: "phone",
  },
  EMAIL_TAKEN_DELETED: {
    message: "البريد الإلكتروني لحساب محذوف. استعده من قائمة المحذوفين.",
    field: "email",
  },
  BIRTH_DATE_INVALID: { message: "تاريخ الميلاد غير صالح.", field: "birthDate" },
  SELF_DELETE: { message: "لا يمكنك حذف حسابك." },
  SELF_ROLE: { message: "لا يمكنك تغيير نوع حسابك." },
  SELF_DISABLE: { message: "لا يمكنك إيقاف حسابك." },
  USER_DELETED: { message: "هذا الحساب محذوف. استعده أولًا ثم عدّله." },
};

/** Arabic message for a users API error, and the form field it belongs to. */
export function userError(error: unknown): { message: string; field?: UserErrorField } {
  if (!isAxiosError(error)) return { message: "تعذر إتمام الطلب. حاول مرة أخرى." };
  const body = (error.response?.data ?? {}) as { message?: string | string[]; code?: string };
  if (body.code && codes[body.code]) return codes[body.code];
  const message = Array.isArray(body.message) ? body.message[0] : body.message;
  if (message === "رقم الهاتف موجود مسبقا") return codes.PHONE_TAKEN;
  if (message === "البريد الالكتروني موجود مسبقا") return codes.EMAIL_TAKEN;
  if (message && knownMessages[message]) return { message: knownMessages[message] };
  if (message?.startsWith("phone")) return { message: "رقم الهاتف يجب أن يكون 11 رقمًا.", field: "phone" };
  if (message?.startsWith("email")) return { message: "البريد الإلكتروني غير صالح.", field: "email" };
  if (message?.startsWith("birthDate")) return codes.BIRTH_DATE_INVALID;
  const status = error.response?.status;
  if (status === 401) return { message: "انتهت الجلسة. سجّل الدخول مرة أخرى." };
  if (status === 403) return { message: "ليس لديك صلاحية لهذه العملية." };
  if (status === 413) return { message: "حجم الصورة كبير. الحد الأقصى 5 ميجابايت." };
  if (status === 400) return { message: "تحقق من البيانات المدخلة وحاول مرة أخرى." };
  return { message: "تعذر إتمام الطلب. حاول مرة أخرى." };
}
