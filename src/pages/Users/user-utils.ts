import * as yup from "yup";
import { baseURL } from "../../api/api";
import type { Role, User, UserStatus } from "../../services/users";

export const avatarUrl = (avatar?: string | null) =>
  avatar ? baseURL + avatar.replace(/^\//, "") : undefined;

/** Arabic or Persian digits typed on a phone keyboard → 0-9. */
export const latinDigits = (text: string) =>
  text
    .replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)))
    .replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d)));

/** Stored birth dates are midnight UTC; read them back as the same calendar day. */
export function toDateInput(value?: string | Date | null) {
  if (!value) return "";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "";
  return d.toISOString().slice(0, 10);
}

export function ageOf(birthDate?: string | Date | null) {
  if (!birthDate) return undefined;
  const born = new Date(birthDate);
  if (Number.isNaN(born.getTime())) return undefined;
  const today = new Date();
  let age = today.getUTCFullYear() - born.getUTCFullYear();
  const m = today.getUTCMonth() - born.getUTCMonth();
  if (m < 0 || (m === 0 && today.getUTCDate() < born.getUTCDate())) age--;
  return age >= 0 && age < 130 ? age : undefined;
}

const dateFmt = new Intl.DateTimeFormat("ar-EG", {
  day: "numeric",
  month: "short",
  year: "numeric",
});
const timeFmt = new Intl.DateTimeFormat("ar-EG", { hour: "numeric", minute: "2-digit" });
export const formatDay = (d?: string | Date | null) => (d ? dateFmt.format(new Date(d)) : "—");
export const formatTime = (d?: string | Date | null) => (d ? timeFmt.format(new Date(d)) : "");

export function statusOf(user: Pick<User, "active" | "deleted">): UserStatus {
  if (user.deleted) return "deleted";
  return user.active ? "active" : "disabled";
}

export const STATUS_META: Record<UserStatus, { label: string; tone: string }> = {
  active: { label: "نشط", tone: "bg-emerald-50 text-emerald-700 ring-emerald-200" },
  disabled: { label: "موقوف", tone: "bg-amber-50 text-amber-800 ring-amber-200" },
  deleted: { label: "محذوف", tone: "bg-gray-100 text-gray-600 ring-gray-200" },
};

/** Readable random password without look-alike characters. */
export function generatePassword(length = 12) {
  const chars = "ABCDEFGHJKMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789";
  const bytes = new Uint32Array(length);
  crypto.getRandomValues(bytes);
  const pick = (set: string, n: number) => set[n % set.length];
  const out = Array.from(bytes, (n) => pick(chars, n));
  // At least one capital, one small letter and one digit.
  out[0] = pick("ABCDEFGHJKMNPQRSTUVWXYZ", bytes[0]);
  out[1] = pick("abcdefghjkmnpqrstuvwxyz", bytes[1]);
  out[length - 1] = pick("23456789", bytes[length - 1]);
  return out.join("");
}

export function passwordStrength(password: string) {
  let score = 0;
  if (password.length >= 8) score++;
  if (password.length >= 12) score++;
  if (/[a-z]/.test(password) && /[A-Z]/.test(password)) score++;
  if (/\d/.test(password)) score++;
  if (/[^A-Za-z0-9]/.test(password)) score++;
  if (score <= 2) return { label: "ضعيفة", tone: "bg-red-500", width: "w-1/3" };
  if (score === 3) return { label: "متوسطة", tone: "bg-amber-500", width: "w-2/3" };
  return { label: "قوية", tone: "bg-emerald-500", width: "w-full" };
}

export type UserFormValues = {
  name: string;
  phone: string;
  email: string;
  gender: "male" | "female";
  birthDate: string;
  role: Role;
  active: boolean;
  /** Always true when adding; a toggle when editing. */
  changePassword: boolean;
  password: string;
  confirmPassword: string;
};

export function userSchema(mode: "add" | "edit") {
  const today = toDateInput(new Date());
  const past = (v?: string) => !v || v <= today;
  return yup.object({
    name: yup
      .string()
      .trim()
      .min(2, "الاسم قصير جدًا")
      .max(100, "الاسم طويل جدًا")
      .required("الاسم مطلوب"),
    phone: yup
      .string()
      .matches(/^\d{11}$/, "رقم الهاتف 11 رقمًا، مثل 01012345678")
      .required("رقم الهاتف مطلوب"),
    email: yup
      .string()
      .trim()
      .email("البريد الإلكتروني غير صالح")
      .max(254, "البريد الإلكتروني طويل جدًا")
      .required("البريد الإلكتروني مطلوب"),
    gender: yup.mixed<"male" | "female">().oneOf(["male", "female"]).required(),
    birthDate:
      mode === "add"
        ? yup.string().required("تاريخ الميلاد مطلوب").test("past", "تاريخ الميلاد في المستقبل", past)
        : yup.string().default("").test("past", "تاريخ الميلاد في المستقبل", past),
    role: yup
      .mixed<Role>()
      .oneOf(["ADMIN", "PARTNER", "CLIENT", "SALES"], "اختر نوع الحساب")
      .required("اختر نوع الحساب"),
    active: yup.boolean().default(true),
    changePassword: yup.boolean().default(mode === "add"),
    password: yup
      .string()
      .default("")
      .when("changePassword", {
        is: true,
        then: (s) =>
          s
            .min(8, "كلمة المرور 8 أحرف على الأقل")
            .max(64, "كلمة المرور طويلة جدًا")
            .required("كلمة المرور مطلوبة"),
      }),
    confirmPassword: yup
      .string()
      .default("")
      .when("changePassword", {
        is: true,
        then: (s) =>
          s.oneOf([yup.ref("password")], "كلمتا المرور غير متطابقتين").required("أكد كلمة المرور"),
      }),
  });
}

/** Roles the signed-in account may give. */
export function assignableRoles(actorRole: string, current?: Role): Role[] {
  const roles: Role[] =
    actorRole === "ADMIN" ? ["CLIENT", "PARTNER", "ADMIN"] : ["CLIENT", "SALES"];
  // Keep showing a role the account already has (e.g. a sales person seen by an admin).
  return current && !roles.includes(current) ? [...roles, current] : roles;
}
