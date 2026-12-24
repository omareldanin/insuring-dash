import { useEffect, useMemo, useState, type ClipboardEvent, type ReactNode } from "react";
import { Link } from "react-router-dom";
import toast from "react-hot-toast";
import {
  ArrowDown,
  ArrowUp,
  Check,
  ListChecks,
  Lock,
  Plus,
  Star,
  Tag,
  Trash2,
  Type,
} from "lucide-react";
import { planError, type Plan, type PlanInput, type PlanUsage } from "../../services/plans";
import PlanIcon from "./PlanIcon";
import {
  formFromPlan,
  hasErrors,
  KIND_ORDER,
  KINDS,
  newFeature,
  snapshot,
  splitLines,
  toInput,
  validatePlan,
  type PlanFormState,
  type PlanKind,
} from "./plan-utils";

const input =
  "w-full h-10 px-3 text-sm rounded-lg border bg-white text-gray-800 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-[#1c46a2]/25 focus:border-[#1c46a2]";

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

function Err({ text }: { text?: string }) {
  return text ? (
    <p role="alert" className="text-[11px] text-red-600 m-0 mt-1">
      {text}
    </p>
  ) : null;
}

/** Add and edit share this form: type, bilingual name and hint, features, recommendation. */
export default function PlanForm({
  mode,
  plan,
  usage,
  saving,
  onSubmit,
}: {
  mode: "add" | "edit";
  plan?: Plan;
  /** What already uses the plan (edit), to lock the insurance type. */
  usage?: PlanUsage;
  saving: boolean;
  onSubmit: (input: PlanInput) => Promise<unknown>;
}) {
  const initial = useMemo(() => formFromPlan(plan), [plan]);
  const [form, setForm] = useState<PlanFormState>(initial);
  const [tried, setTried] = useState(false);
  const [nameTaken, setNameTaken] = useState<string>();
  const [focusKey, setFocusKey] = useState<string>();
  const [lang, setLang] = useState<"ar" | "en">("ar");
  useEffect(() => setForm(initial), [initial]);

  const errors = validatePlan(form);
  const shown = tried ? errors : {};
  const dirty = snapshot(form) !== snapshot(initial);
  const set = <K extends keyof PlanFormState>(key: K, value: PlanFormState[K]) =>
    setForm((f) => ({ ...f, [key]: value }));

  const prices = usage ? usage.carRules + usage.healthRules + usage.lifeRules : 0;
  const docs = usage?.insuranceDocuments ?? 0;
  const kindLocked = (k: PlanKind) => {
    if (mode !== "edit" || !plan || k === initial.kind) return undefined;
    const health = (x: PlanKind) => x === "HEALTH" || x === "HEALTH_GROUP";
    if (health(k) && health(initial.kind))
      return docs ? "صدرت عليها وثائق" : undefined;
    return prices || docs ? "عليها أسعار أو وثائق" : undefined;
  };

  /* ---------- features ---------- */
  const updateFeature = (key: string, side: "ar" | "en", value: string) =>
    setForm((f) => ({
      ...f,
      features: f.features.map((r) => (r.key === key ? { ...r, [side]: value } : r)),
    }));
  const addFeature = (after?: string) => {
    const row = newFeature();
    setFocusKey(row.key);
    setForm((f) => {
      const at = after ? f.features.findIndex((r) => r.key === after) + 1 : f.features.length;
      const features = [...f.features];
      features.splice(at, 0, row);
      return { ...f, features };
    });
  };
  const moveFeature = (index: number, by: -1 | 1) =>
    setForm((f) => {
      const features = [...f.features];
      const target = index + by;
      if (target < 0 || target >= features.length) return f;
      [features[index], features[target]] = [features[target], features[index]];
      return { ...f, features };
    });
  const removeFeature = (key: string) =>
    setForm((f) => ({ ...f, features: f.features.filter((r) => r.key !== key) }));
  const onPasteFeature = (index: number, side: "ar" | "en") => (e: ClipboardEvent<HTMLInputElement>) => {
    const lines = splitLines(e.clipboardData.getData("text"));
    if (lines.length < 2) return;
    e.preventDefault();
    setForm((f) => {
      const features = [...f.features];
      lines.forEach((line, i) => {
        const at = index + i;
        features[at] = { ...(features[at] ?? newFeature()), [side]: line };
      });
      return { ...f, features };
    });
    toast.success(`تم لصق ${lines.length} ميزة`);
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setTried(true);
    setNameTaken(undefined);
    if (hasErrors(errors)) {
      toast.error("راجع الحقول المظللة بالأحمر.");
      return;
    }
    try {
      await onSubmit(toInput(form));
      setTried(false);
    } catch (error) {
      const { message, field } = planError(error);
      if (field === "name") setNameTaken(message);
      toast.error(message, { duration: 6000 });
    }
  };

  const filled = form.features.filter((r) => r.ar.trim() || r.en.trim());
  const previewName = (lang === "ar" ? form.arName : form.name).trim() || (lang === "ar" ? "اسم الباقة" : "Plan name");
  const previewHint = (lang === "ar" ? form.arHint : form.hint).trim();

  return (
    <form onSubmit={submit} noValidate className="pb-24">
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_320px] gap-5 items-start">
        <div className="space-y-5 min-w-0">
          {/* ---------- type ---------- */}
          <Section
            icon={<Tag size={18} />}
            title="نوع التأمين"
            description={
              mode === "edit" && (prices || docs)
                ? "الباقة عليها أسعار أو وثائق، لذلك لا يمكن نقلها لنوع تأمين آخر."
                : "يحدد في أي قسم تظهر الباقة في التطبيق، وأي أسعار تضعها الشركات لها."
            }>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3" role="radiogroup" aria-label="نوع التأمين">
              {KIND_ORDER.map((k) => {
                const meta = KINDS[k];
                const checked = form.kind === k;
                const locked = kindLocked(k);
                return (
                  <button
                    key={k}
                    type="button"
                    role="radio"
                    aria-checked={checked}
                    disabled={!!locked}
                    title={locked}
                    onClick={() => set("kind", k)}
                    className={`flex gap-3 p-3.5 rounded-xl border text-right transition ${
                      checked
                        ? "border-[#1c46a2] bg-[#1c46a2]/[0.04] ring-1 ring-[#1c46a2]"
                        : "border-gray-200 hover:border-gray-300"
                    } disabled:opacity-45 disabled:cursor-not-allowed`}>
                    <span className={`w-9 h-9 shrink-0 rounded-lg inline-flex items-center justify-center ring-1 ${meta.tone}`}>
                      <PlanIcon kind={k} />
                    </span>
                    <span>
                      <span className="flex items-center gap-1.5 text-sm font-semibold text-gray-800">
                        {meta.label}
                        {locked && <Lock size={12} className="text-gray-400" />}
                      </span>
                      <span className="block text-xs text-gray-500 mt-0.5">{meta.description}</span>
                    </span>
                  </button>
                );
              })}
            </div>
          </Section>

          {/* ---------- names ---------- */}
          <Section
            icon={<Type size={18} />}
            title="الاسم والوصف"
            description="يظهران في التطبيق حسب لغة العميل، فاكتبهما باللغتين.">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-x-5 gap-y-4">
              <div>
                <label htmlFor="arName" className="block text-xs font-medium text-gray-700 mb-1.5">
                  اسم الباقة بالعربي <span className="text-red-500">*</span>
                </label>
                <input
                  id="arName"
                  maxLength={100}
                  value={form.arName}
                  onChange={(e) => set("arName", e.target.value)}
                  placeholder="بريستيج جارد"
                  className={`${input} ${shown.arName ? "border-red-400" : "border-gray-300"}`}
                />
                <Err text={shown.arName} />
              </div>
              <div dir="ltr">
                <label htmlFor="name" className="block text-xs font-medium text-gray-700 mb-1.5 text-left">
                  Plan name (English) <span className="text-red-500">*</span>
                </label>
                <input
                  id="name"
                  maxLength={100}
                  value={form.name}
                  onChange={(e) => {
                    set("name", e.target.value);
                    setNameTaken(undefined);
                  }}
                  placeholder="Prestige Guard"
                  className={`${input} ${shown.name || nameTaken ? "border-red-400" : "border-gray-300"}`}
                />
                <div dir="rtl">
                  <Err text={nameTaken ?? shown.name} />
                </div>
              </div>
              <div>
                <label htmlFor="arHint" className="block text-xs font-medium text-gray-700 mb-1.5">
                  وصف مختصر بالعربي
                </label>
                <input
                  id="arHint"
                  maxLength={200}
                  value={form.arHint}
                  onChange={(e) => set("arHint", e.target.value)}
                  placeholder="الاختيار الأول، يبدأ من 1200 ج.م سنويًا"
                  className={`${input} ${shown.arHint ? "border-red-400" : "border-gray-300"}`}
                />
                <Err text={shown.arHint} />
              </div>
              <div dir="ltr">
                <label htmlFor="hint" className="block text-xs font-medium text-gray-700 mb-1.5 text-left">
                  Short description (English)
                </label>
                <input
                  id="hint"
                  maxLength={200}
                  value={form.hint}
                  onChange={(e) => set("hint", e.target.value)}
                  placeholder="First choice, from 1200 EGP / year"
                  className={`${input} ${shown.hint ? "border-red-400" : "border-gray-300"}`}
                />
              </div>
            </div>
            {!form.arHint.trim() && !form.hint.trim() && (
              <p className="text-[11px] text-gray-500 m-0 mt-3">
                الوصف اختياري، لكنه يظهر تحت اسم الباقة ويساعد العميل على المقارنة.
              </p>
            )}
          </Section>

          {/* ---------- features ---------- */}
          <Section
            icon={<ListChecks size={18} />}
            title="المميزات"
            description="تظهر بالترتيب نفسه في صفحة الباقة. كل ميزة بالعربي والإنجليزي.">
            {form.features.length > 0 && (
              <div className="hidden md:grid grid-cols-[28px_1fr_1fr_96px] gap-2 px-1 pb-1.5 text-[11px] font-medium text-gray-500">
                <span>#</span>
                <span>بالعربي</span>
                <span dir="ltr" className="text-left">
                  English
                </span>
                <span />
              </div>
            )}
            <ol className="m-0 p-0 list-none space-y-2">
              {form.features.map((row, index) => {
                const e = shown.features?.[row.key];
                return (
                  <li
                    key={row.key}
                    className="grid grid-cols-[28px_1fr_auto] md:grid-cols-[28px_1fr_1fr_96px] gap-2 items-start p-2 rounded-xl bg-gray-50/80">
                    <span className="h-9 inline-flex items-center justify-center text-xs text-gray-400 tabular-nums">
                      {index + 1}
                    </span>
                    <div className="min-w-0">
                      <input
                        aria-label={`الميزة ${index + 1} بالعربي`}
                        autoFocus={row.key === focusKey}
                        value={row.ar}
                        maxLength={300}
                        onChange={(ev) => updateFeature(row.key, "ar", ev.target.value)}
                        onPaste={onPasteFeature(index, "ar")}
                        placeholder="تغطية ضد الغير"
                        className={`${input} h-9 ${e?.ar ? "border-red-400" : "border-gray-200"}`}
                      />
                      <Err text={e?.ar} />
                    </div>
                    <div className="min-w-0 col-start-2 md:col-start-auto" dir="ltr">
                      <input
                        aria-label={`Feature ${index + 1} in English`}
                        value={row.en}
                        maxLength={300}
                        onChange={(ev) => updateFeature(row.key, "en", ev.target.value)}
                        onPaste={onPasteFeature(index, "en")}
                        onKeyDown={(ev) => {
                          if (ev.key === "Enter") {
                            ev.preventDefault();
                            addFeature(row.key);
                          }
                        }}
                        placeholder="Third party liability"
                        className={`${input} h-9 ${e?.en ? "border-red-400" : "border-gray-200"}`}
                      />
                      <div dir="rtl">
                        <Err text={e?.en} />
                      </div>
                    </div>
                    <div className="row-start-1 col-start-3 md:row-start-auto md:col-start-auto flex justify-end gap-0.5">
                      <button
                        type="button"
                        onClick={() => moveFeature(index, -1)}
                        disabled={index === 0}
                        aria-label="تحريك لأعلى"
                        className="w-8 h-9 inline-flex items-center justify-center rounded-md text-gray-400 hover:text-gray-700 hover:bg-white disabled:opacity-30">
                        <ArrowUp size={14} />
                      </button>
                      <button
                        type="button"
                        onClick={() => moveFeature(index, 1)}
                        disabled={index === form.features.length - 1}
                        aria-label="تحريك لأسفل"
                        className="w-8 h-9 inline-flex items-center justify-center rounded-md text-gray-400 hover:text-gray-700 hover:bg-white disabled:opacity-30">
                        <ArrowDown size={14} />
                      </button>
                      <button
                        type="button"
                        onClick={() => removeFeature(row.key)}
                        aria-label={`حذف الميزة ${index + 1}`}
                        className="w-8 h-9 inline-flex items-center justify-center rounded-md text-gray-400 hover:text-red-600 hover:bg-red-50">
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </li>
                );
              })}
            </ol>
            <button
              type="button"
              onClick={() => addFeature()}
              className="mt-3 w-full inline-flex items-center justify-center gap-1.5 h-10 text-xs font-medium rounded-xl border border-dashed border-gray-300 text-[#1c46a2] hover:bg-[#1c46a2]/5">
              <Plus size={14} />
              إضافة ميزة
            </button>
            <p className="text-[11px] text-gray-500 m-0 mt-2">
              لصق قائمة (ميزة في كل سطر) في أي خانة يوزعها على الصفوف. Enter في الخانة الإنجليزية يضيف ميزة بعدها.
            </p>
          </Section>

          {/* ---------- visibility ---------- */}
          <Section icon={<Star size={18} />} title="الظهور في التطبيق">
            <label className="flex items-start justify-between gap-4 cursor-pointer">
              <span>
                <span className="block text-sm font-medium text-gray-800">باقة موصى بها</span>
                <span className="block text-xs text-gray-500 mt-0.5">
                  تظهر عليها علامة «موصى بها» لتلفت نظر العميل.
                </span>
              </span>
              <span className="relative shrink-0 mt-0.5">
                <input
                  type="checkbox"
                  checked={form.recommend}
                  onChange={(e) => set("recommend", e.target.checked)}
                  className="peer sr-only"
                />
                <span className="block w-11 h-6 rounded-full bg-gray-300 peer-checked:bg-amber-500 transition peer-focus-visible:ring-2 peer-focus-visible:ring-[#1c46a2]" />
                <span className="absolute top-0.5 right-0.5 w-5 h-5 rounded-full bg-white shadow transition peer-checked:-translate-x-5" />
              </span>
            </label>
          </Section>
        </div>

        {/* ---------- preview ---------- */}
        <aside className="lg:sticky lg:top-20 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-gray-500">معاينة كما تظهر للعميل</span>
            <div className="inline-flex rounded-lg border border-gray-200 p-0.5 bg-white text-xs">
              {(["ar", "en"] as const).map((l) => (
                <button
                  key={l}
                  type="button"
                  aria-pressed={lang === l}
                  onClick={() => setLang(l)}
                  className={`px-2.5 h-7 rounded-md ${lang === l ? "bg-[#1c46a2] text-white" : "text-gray-600"}`}>
                  {l === "ar" ? "عربي" : "EN"}
                </button>
              ))}
            </div>
          </div>
          <div
            dir={lang === "ar" ? "rtl" : "ltr"}
            className={`relative bg-white rounded-2xl border p-5 shadow-sm ${form.recommend ? "border-amber-300" : "border-gray-100"}`}>
            {form.recommend && (
              <span className="absolute -top-2.5 start-4 inline-flex items-center gap-1 px-2 h-5 text-[10px] font-semibold rounded-full bg-amber-400 text-white">
                <Star size={10} fill="currentColor" />
                {lang === "ar" ? "موصى بها" : "Recommended"}
              </span>
            )}
            <div className="flex items-center gap-3">
              <span className={`w-10 h-10 shrink-0 rounded-xl inline-flex items-center justify-center ring-1 ${KINDS[form.kind].tone}`}>
                <PlanIcon kind={form.kind} size={20} />
              </span>
              <div className="min-w-0">
                <p className="text-base font-bold text-[#121E2C] m-0 break-words">{previewName}</p>
                {previewHint && <p className="text-xs text-gray-500 m-0 mt-0.5">{previewHint}</p>}
              </div>
            </div>
            {filled.length > 0 ? (
              <ul className="m-0 mt-4 p-0 list-none space-y-2">
                {filled.map((r) => (
                  <li key={r.key} className="flex items-start gap-2 text-sm text-gray-700">
                    <Check size={15} className="shrink-0 mt-0.5 text-emerald-600" />
                    <span className="break-words min-w-0">
                      {(lang === "ar" ? r.ar : r.en).trim() || <span className="text-red-500">—</span>}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-xs text-gray-400 m-0 mt-4">
                {lang === "ar" ? "لا توجد مميزات بعد." : "No features yet."}
              </p>
            )}
          </div>
          {usage && (
            <dl className="bg-white rounded-2xl border border-gray-100 p-4 text-xs space-y-2 m-0">
              {[
                ["شركات تقدمها", usage.companyPlan],
                ["أسعار مسجلة", prices],
                ["وثائق صادرة", docs],
              ].map(([label, n]) => (
                <div key={label} className="flex justify-between">
                  <dt className="text-gray-500">{label}</dt>
                  <dd className="m-0 font-semibold text-gray-800">{Number(n).toLocaleString("ar-EG")}</dd>
                </div>
              ))}
            </dl>
          )}
        </aside>
      </div>

      {/* ---------- actions ---------- */}
      <div className="fixed bottom-0 left-0 right-0 lg:right-65 z-20 bg-white/95 backdrop-blur border-t border-gray-200">
        <div className="flex items-center justify-between gap-3 px-4 sm:px-6 py-3">
          <span className="text-xs text-gray-500">
            {mode === "edit" ? (dirty ? "لديك تغييرات لم تُحفظ" : "لا توجد تغييرات") : ""}
          </span>
          <div className="flex gap-2">
            <Link
              to="/plans"
              className="px-4 h-10 inline-flex items-center text-sm rounded-lg border border-gray-200 text-gray-700 hover:bg-gray-50">
              إلغاء
            </Link>
            <button
              type="submit"
              disabled={saving || (mode === "edit" && !dirty)}
              className="inline-flex items-center gap-1.5 px-6 h-10 text-sm font-medium rounded-lg text-white bg-gradient-to-l from-[#1c46a2] to-[#2a8fb0] disabled:opacity-50 disabled:cursor-not-allowed">
              <Check size={16} />
              {saving ? "جارٍ الحفظ…" : mode === "add" ? "إضافة الباقة" : "حفظ التعديلات"}
            </button>
          </div>
        </div>
      </div>
    </form>
  );
}
