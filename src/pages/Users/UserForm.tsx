import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { useForm, type Resolver } from "react-hook-form";
import { yupResolver } from "@hookform/resolvers/yup";
import toast from "react-hot-toast";
import {
  Camera,
  Check,
  Copy,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  MessageCircle,
  Power,
  ShieldCheck,
  Trash2,
  UserRound,
  Wand2,
} from "lucide-react";
import { ROLE_META, userError, type Role, type User } from "../../services/users";
import UserAvatar from "./UserAvatar";
import {
  ageOf,
  assignableRoles,
  generatePassword,
  latinDigits,
  passwordStrength,
  toDateInput,
  userSchema,
  type UserFormValues,
} from "./user-utils";

const input =
  "w-full h-10 px-3 text-sm rounded-lg border bg-white text-gray-800 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-[#1c46a2]/25 focus:border-[#1c46a2] disabled:bg-gray-50 disabled:text-gray-500";
const MAX_AVATAR = 5 * 1024 * 1024;

function Section({
  icon,
  title,
  description,
  children,
}: {
  icon: ReactNode;
  title: string;
  description?: string;
  children: ReactNode;
}) {
  return (
    <section className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
      <div className="flex items-center gap-2">
        <span className="text-[#1c46a2]">{icon}</span>
        <h2 className="text-base font-semibold text-[#121E2C] m-0">{title}</h2>
      </div>
      {description && <p className="text-xs text-gray-500 m-0 mt-1">{description}</p>}
      <div className="mt-4">{children}</div>
    </section>
  );
}

function Field({
  label,
  error,
  hint,
  required,
  htmlFor,
  children,
}: {
  label: string;
  error?: string;
  hint?: ReactNode;
  required?: boolean;
  htmlFor: string;
  children: ReactNode;
}) {
  return (
    <div>
      <label htmlFor={htmlFor} className="block text-xs font-medium text-gray-700 mb-1.5">
        {label}
        {required && <span className="text-red-500"> *</span>}
      </label>
      {children}
      {error ? (
        <p role="alert" className="text-[11px] text-red-600 m-0 mt-1">
          {error}
        </p>
      ) : hint ? (
        <p className="text-[11px] text-gray-500 m-0 mt-1">{hint}</p>
      ) : null}
    </div>
  );
}

export interface UserFormProps {
  mode: "add" | "edit";
  user?: User;
  actor: { id: number; role: string };
  saving: boolean;
  /** Rejects with the API error; field errors are shown under their field. */
  onSubmit: (data: FormData) => Promise<unknown>;
}

/** Add and edit share this form: personal data, account type, password, status. */
export default function UserForm({ mode, user, actor, saving, onSubmit }: UserFormProps) {
  const own = mode === "edit" && user?.id === actor.id;
  const admin = actor.role === "ADMIN";
  const roleLocked = mode === "edit" && (!admin || own);
  const canToggleActive = mode === "edit" && !own;
  const roles = assignableRoles(actor.role, user?.role);

  const defaults = useMemo<UserFormValues>(
    () => ({
      name: user?.name ?? "",
      phone: user?.phone ?? "",
      email: user?.email ?? "",
      gender: user?.gender ?? "male",
      birthDate: toDateInput(user?.birthDate),
      role: user?.role ?? "CLIENT",
      active: user?.active ?? true,
      changePassword: mode === "add",
      password: "",
      confirmPassword: "",
    }),
    [user, mode],
  );

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    setError,
    reset,
    formState: { errors, isDirty },
  } = useForm<UserFormValues>({
    resolver: yupResolver(userSchema(mode)) as unknown as Resolver<UserFormValues>,
    defaultValues: defaults,
  });
  useEffect(() => reset(defaults), [defaults, reset]);

  const [avatar, setAvatar] = useState<File | null>(null);
  const preview = useMemo(() => (avatar ? URL.createObjectURL(avatar) : undefined), [avatar]);
  useEffect(() => () => {
    if (preview) URL.revokeObjectURL(preview);
  }, [preview]);
  const [showPassword, setShowPassword] = useState(false);

  const values = watch();
  const age = ageOf(values.birthDate);
  const strength = values.password ? passwordStrength(values.password) : undefined;
  const today = toDateInput(new Date());

  const pickAvatar = (file?: File) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) return toast.error("اختر صورة (JPG أو PNG).");
    if (file.size > MAX_AVATAR) return toast.error("حجم الصورة أكبر من 5 ميجابايت.");
    setAvatar(file);
  };

  const fillPassword = () => {
    const password = generatePassword();
    setValue("password", password, { shouldDirty: true, shouldValidate: true });
    setValue("confirmPassword", password, { shouldDirty: true, shouldValidate: true });
    setShowPassword(true);
  };

  const copyPassword = async () => {
    try {
      await navigator.clipboard.writeText(values.password);
      toast.success("تم نسخ كلمة المرور");
    } catch {
      toast.error("تعذر النسخ، انسخها يدويًا.");
    }
  };

  const submit = handleSubmit(async (v) => {
    const data = new FormData();
    data.append("name", v.name.trim());
    data.append("phone", v.phone);
    data.append("email", v.email.trim().toLowerCase());
    data.append("gender", v.gender);
    if (v.birthDate) data.append("birthDate", v.birthDate);
    if (mode === "add" || (!roleLocked && v.role !== user?.role)) data.append("role", v.role);
    if (canToggleActive && v.active !== user?.active) data.append("active", String(v.active));
    if (v.changePassword && v.password) data.append("password", v.password);
    if (avatar) data.append("avatar", avatar);
    try {
      await onSubmit(data);
      setAvatar(null);
    } catch (error) {
      const { message, field } = userError(error);
      if (field) setError(field, { message }, { shouldFocus: true });
      toast.error(message, { duration: 6000 });
    }
  });

  const summary: { label: string; value: string; ltr?: boolean }[] = [
    { label: "الهاتف", value: values.phone || "—", ltr: true },
    { label: "البريد", value: values.email || "—", ltr: true },
    { label: "العمر", value: age !== undefined ? `${age} سنة` : "—" },
  ];
  if (user) {
    summary.push({ label: "رقم الحساب", value: `#${user.id}`, ltr: true });
    if (user.createdByPartner) summary.push({ label: "تابع لـ", value: user.createdByPartner.user.name });
    if (user._count) summary.push({ label: "الوثائق", value: String(user._count.insuranceDocuments) });
  }

  const phone = register("phone");
  const unchanged = mode === "edit" && !isDirty && !avatar;

  return (
    <form onSubmit={submit} noValidate className="pb-24">
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_300px] gap-5 items-start">
        <div className="space-y-5 min-w-0">
          {/* ---------- personal ---------- */}
          <Section
            icon={<UserRound size={18} />}
            title="البيانات الشخصية"
            description="رقم الهاتف والبريد الإلكتروني يستخدمان لتسجيل الدخول، ولا يتكرران بين حسابين.">
            <div className="flex flex-wrap items-center gap-4 mb-5">
              <UserAvatar
                name={values.name || "?"}
                avatar={user?.avatar}
                id={user?.id}
                src={preview}
                size={72}
              />
              <div className="flex flex-wrap items-center gap-2">
                <label className="inline-flex items-center gap-1.5 px-3 h-9 text-xs font-medium rounded-lg bg-[#1c46a2]/5 text-[#1c46a2] hover:bg-[#1c46a2]/10 cursor-pointer">
                  <Camera size={15} />
                  {preview || user?.avatar ? "تغيير الصورة" : "رفع صورة"}
                  <input
                    type="file"
                    accept="image/*"
                    className="sr-only"
                    onChange={(e) => {
                      pickAvatar(e.target.files?.[0]);
                      e.target.value = "";
                    }}
                  />
                </label>
                {preview && (
                  <button
                    type="button"
                    onClick={() => setAvatar(null)}
                    className="inline-flex items-center gap-1 px-3 h-9 text-xs rounded-lg text-gray-600 hover:bg-gray-100">
                    <Trash2 size={14} />
                    إلغاء الصورة الجديدة
                  </button>
                )}
                <span className="w-full text-[11px] text-gray-500">اختيارية · JPG أو PNG حتى 5 ميجابايت</span>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Field label="الاسم" htmlFor="name" required error={errors.name?.message}>
                <input
                  id="name"
                  autoComplete="off"
                  maxLength={100}
                  {...register("name")}
                  className={`${input} ${errors.name ? "border-red-400" : "border-gray-300"}`}
                />
              </Field>
              <Field label="رقم الهاتف" htmlFor="phone" required error={errors.phone?.message} hint="11 رقمًا">
                <input
                  id="phone"
                  dir="ltr"
                  inputMode="numeric"
                  autoComplete="off"
                  placeholder="01012345678"
                  {...phone}
                  onChange={(e) => {
                    e.target.value = latinDigits(e.target.value).replace(/\D/g, "").slice(0, 11);
                    phone.onChange(e);
                  }}
                  className={`${input} text-right ${errors.phone ? "border-red-400" : "border-gray-300"}`}
                />
              </Field>
              <Field label="البريد الإلكتروني" htmlFor="email" required error={errors.email?.message}>
                <input
                  id="email"
                  dir="ltr"
                  type="email"
                  autoComplete="off"
                  placeholder="name@example.com"
                  {...register("email")}
                  className={`${input} text-right ${errors.email ? "border-red-400" : "border-gray-300"}`}
                />
              </Field>
              <Field
                label="تاريخ الميلاد"
                htmlFor="birthDate"
                required={mode === "add"}
                error={errors.birthDate?.message}
                hint={age !== undefined ? `العمر ${age} سنة` : mode === "edit" ? "غير مسجل" : undefined}>
                <input
                  id="birthDate"
                  type="date"
                  max={today}
                  {...register("birthDate")}
                  className={`${input} ${errors.birthDate ? "border-red-400" : "border-gray-300"}`}
                />
              </Field>
              <div>
                <span className="block text-xs font-medium text-gray-700 mb-1.5">النوع</span>
                <div className="inline-flex rounded-lg border border-gray-200 p-0.5 bg-gray-50" role="radiogroup" aria-label="النوع">
                  {(
                    [
                      ["male", "ذكر"],
                      ["female", "أنثى"],
                    ] as const
                  ).map(([value, label]) => (
                    <label
                      key={value}
                      className={`px-5 h-9 inline-flex items-center text-sm rounded-md cursor-pointer transition ${
                        values.gender === value ? "bg-white shadow-sm text-[#1c46a2] font-medium" : "text-gray-600"
                      }`}>
                      <input type="radio" value={value} {...register("gender")} className="sr-only" />
                      {label}
                    </label>
                  ))}
                </div>
              </div>
            </div>
          </Section>

          {/* ---------- role ---------- */}
          <Section
            icon={<ShieldCheck size={18} />}
            title="نوع الحساب"
            description={
              roleLocked
                ? own
                  ? "لا يمكنك تغيير نوع حسابك."
                  : "تغيير نوع الحساب متاح لمدير النظام فقط."
                : "يحدد ما يستطيع المستخدم فعله في التطبيق ولوحة التحكم."
            }>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3" role="radiogroup" aria-label="نوع الحساب">
              {roles.map((role: Role) => {
                const meta = ROLE_META[role];
                const checked = values.role === role;
                const disabled = roleLocked && !checked;
                return (
                  <label
                    key={role}
                    className={`relative flex gap-3 p-3.5 rounded-xl border transition ${
                      checked
                        ? "border-[#1c46a2] bg-[#1c46a2]/[0.04] ring-1 ring-[#1c46a2]"
                        : "border-gray-200 hover:border-gray-300"
                    } ${disabled ? "opacity-45 cursor-not-allowed" : "cursor-pointer"}`}>
                    <input
                      type="radio"
                      value={role}
                      disabled={disabled}
                      {...register("role")}
                      className="sr-only"
                    />
                    <span
                      className={`mt-0.5 w-4 h-4 shrink-0 rounded-full border-2 flex items-center justify-center ${
                        checked ? "border-[#1c46a2]" : "border-gray-300"
                      }`}>
                      {checked && <span className="w-2 h-2 rounded-full bg-[#1c46a2]" />}
                    </span>
                    <span>
                      <span className="flex items-center gap-2 text-sm font-semibold text-gray-800">
                        {meta.label}
                        {roleLocked && checked && <Lock size={12} className="text-gray-400" />}
                      </span>
                      <span className="block text-xs text-gray-500 mt-0.5">{meta.description}</span>
                    </span>
                  </label>
                );
              })}
            </div>
            {admin && mode === "edit" && !roleLocked && values.role !== user?.role && (
              <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2 m-0 mt-3">
                سيتغير ما يستطيع هذا المستخدم الوصول إليه فور الحفظ.
                {values.role === "ADMIN" && " مدير النظام يرى ويعدّل كل شيء."}
              </p>
            )}
          </Section>

          {/* ---------- password ---------- */}
          <Section
            icon={<KeyRound size={18} />}
            title="كلمة المرور"
            description={
              mode === "add"
                ? "يسجل بها المستخدم دخوله مع رقم الهاتف."
                : "اتركها كما هي، أو عيّن كلمة مرور جديدة إذا نسيها المستخدم."
            }>
            {mode === "edit" && (
              <label className="flex items-center gap-2 text-sm text-gray-700 cursor-pointer mb-4">
                <input type="checkbox" {...register("changePassword")} />
                تعيين كلمة مرور جديدة
              </label>
            )}
            {values.changePassword && (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <Field
                    label="كلمة المرور"
                    htmlFor="password"
                    required
                    error={errors.password?.message}
                    hint="8 أحرف على الأقل">
                    <div className="relative">
                      <input
                        id="password"
                        dir="ltr"
                        type={showPassword ? "text" : "password"}
                        autoComplete="new-password"
                        {...register("password")}
                        className={`${input} pl-20 ${errors.password ? "border-red-400" : "border-gray-300"}`}
                      />
                      <span className="absolute left-1 top-1/2 -translate-y-1/2 flex">
                        {showPassword && values.password && (
                          <button
                            type="button"
                            onClick={copyPassword}
                            aria-label="نسخ كلمة المرور"
                            className="w-8 h-8 inline-flex items-center justify-center rounded-md text-gray-500 hover:bg-gray-100">
                            <Copy size={15} />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setShowPassword((v) => !v)}
                          aria-label={showPassword ? "إخفاء كلمة المرور" : "إظهار كلمة المرور"}
                          className="w-8 h-8 inline-flex items-center justify-center rounded-md text-gray-500 hover:bg-gray-100">
                          {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                        </button>
                      </span>
                    </div>
                    {strength && !errors.password && (
                      <div className="flex items-center gap-2 mt-1.5">
                        <span className="flex-1 h-1 rounded-full bg-gray-100 overflow-hidden">
                          <span className={`block h-full ${strength.tone} ${strength.width}`} />
                        </span>
                        <span className="text-[11px] text-gray-500">{strength.label}</span>
                      </div>
                    )}
                  </Field>
                  <Field
                    label="تأكيد كلمة المرور"
                    htmlFor="confirmPassword"
                    required
                    error={errors.confirmPassword?.message}>
                    <input
                      id="confirmPassword"
                      dir="ltr"
                      type={showPassword ? "text" : "password"}
                      autoComplete="new-password"
                      {...register("confirmPassword")}
                      className={`${input} ${errors.confirmPassword ? "border-red-400" : "border-gray-300"}`}
                    />
                  </Field>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-3 mt-3">
                  <button
                    type="button"
                    onClick={fillPassword}
                    className="inline-flex items-center gap-1.5 px-3 h-8 text-xs font-medium rounded-lg bg-gray-100 text-gray-700 hover:bg-gray-200">
                    <Wand2 size={14} />
                    إنشاء كلمة مرور
                  </button>
                  <span className="flex items-center gap-1.5 text-[11px] text-gray-500">
                    <MessageCircle size={13} className="text-emerald-600" />
                    {mode === "add"
                      ? "تصل للمستخدم رسالة واتساب بها رقم الهاتف وكلمة المرور."
                      : own
                        ? "ستحتاجها في تسجيل الدخول القادم."
                        : "سيتم تسجيل خروجه من كل الأجهزة، ولن تصله رسالة؛ أبلغه بها بنفسك."}
                  </span>
                </div>
              </>
            )}
          </Section>

          {/* ---------- status ---------- */}
          {canToggleActive && (
            <Section icon={<Power size={18} />} title="حالة الحساب">
              <label className="flex items-start justify-between gap-4 cursor-pointer">
                <span>
                  <span className="block text-sm font-medium text-gray-800">
                    {values.active ? "الحساب مفعّل" : "الحساب موقوف"}
                  </span>
                  <span className="block text-xs text-gray-500 mt-0.5">
                    الحساب الموقوف لا يستطيع تسجيل الدخول ويُسجَّل خروجه من كل الأجهزة. وثائقه تبقى كما هي.
                  </span>
                </span>
                <span className="relative shrink-0 mt-0.5">
                  <input type="checkbox" {...register("active")} className="peer sr-only" />
                  <span className="block w-11 h-6 rounded-full bg-gray-300 peer-checked:bg-emerald-500 transition peer-focus-visible:ring-2 peer-focus-visible:ring-[#1c46a2]" />
                  <span className="absolute top-0.5 right-0.5 w-5 h-5 rounded-full bg-white shadow transition peer-checked:-translate-x-5" />
                </span>
              </label>
            </Section>
          )}
        </div>

        {/* ---------- summary ---------- */}
        <aside className="lg:sticky lg:top-20 bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
          <div className="flex flex-col items-center text-center">
            <UserAvatar name={values.name || "?"} avatar={user?.avatar} id={user?.id} src={preview} size={64} />
            <p className="text-base font-bold text-[#121E2C] m-0 mt-3 break-words max-w-full">
              {values.name.trim() || "مستخدم جديد"}
            </p>
            <span
              className={`mt-2 inline-flex px-2 py-0.5 text-[11px] font-medium rounded-md ring-1 ${ROLE_META[values.role]?.tone ?? ""}`}>
              {ROLE_META[values.role]?.label}
            </span>
          </div>
          <dl className="mt-5 space-y-2.5 text-xs m-0">
            {summary.map(({ label, value, ltr }) => (
              <div key={label} className="flex justify-between gap-3">
                <dt className="text-gray-500 shrink-0">{label}</dt>
                <dd className="m-0 text-gray-800 font-medium truncate" dir={ltr ? "ltr" : undefined}>
                  {value}
                </dd>
              </div>
            ))}
          </dl>
        </aside>
      </div>

      {/* ---------- actions ---------- */}
      <div className="fixed bottom-0 left-0 right-0 lg:right-65 z-20 bg-white/95 backdrop-blur border-t border-gray-200">
        <div className="flex items-center justify-between gap-3 px-4 sm:px-6 py-3">
          <span className="text-xs text-gray-500">
            {unchanged ? "لا توجد تغييرات" : mode === "edit" ? "لديك تغييرات لم تُحفظ" : ""}
          </span>
          <div className="flex gap-2">
            <Link
              to="/users"
              className="px-4 h-10 inline-flex items-center text-sm rounded-lg border border-gray-200 text-gray-700 hover:bg-gray-50">
              إلغاء
            </Link>
            <button
              type="submit"
              disabled={saving || unchanged}
              className="inline-flex items-center gap-1.5 px-6 h-10 text-sm font-medium rounded-lg text-white bg-gradient-to-l from-[#1c46a2] to-[#2a8fb0] disabled:opacity-50 disabled:cursor-not-allowed">
              <Check size={16} />
              {saving ? "جارٍ الحفظ…" : mode === "add" ? "إنشاء الحساب" : "حفظ التعديلات"}
            </button>
          </div>
        </div>
      </div>
    </form>
  );
}
