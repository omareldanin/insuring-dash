import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useMutation } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { CalendarRange, Car, Check, Plus, Trash2 } from "lucide-react";
import { queryClient } from "../../../main";
import { useMakes, useModels, useModelYears } from "../../../hooks/useCars";
import { carError, createCarYears } from "../../../services/cars";
import NameCombo, { type NameOption } from "../NameCombo";
import {
  checkYearRows,
  egp,
  maxYear,
  MIN_YEAR,
  newYearRow,
  toInt,
  yearRanges,
  yearSpan,
  type YearRow,
} from "../car-utils";

const input =
  "w-full h-9 px-3 text-sm rounded-lg border bg-white text-gray-800 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-[#1c46a2]/25 focus:border-[#1c46a2]";
const THIS_YEAR = new Date().getFullYear();

/** One make and model, with as many years (and suggested prices) as needed. */
export default function CreateCar() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [make, setMake] = useState<NameOption | null>(null);
  const [model, setModel] = useState<NameOption | null>(null);
  const [rows, setRows] = useState<YearRow[]>([newYearRow(String(THIS_YEAR))]);
  const [from, setFrom] = useState(String(THIS_YEAR - 4));
  const [to, setTo] = useState(String(THIS_YEAR));
  const [samePrice, setSamePrice] = useState("");
  const [tried, setTried] = useState(false);

  const makes = useMakes();
  const models = useModels(make && make.id > 0 ? make.id : null);
  const existingYears = useModelYears(model && model.id > 0 ? model.id : null);

  // "سنوات أخرى" from the list opens this page with ?make=&model=.
  const wantMake = params.get("make");
  const wantModel = params.get("model");
  useEffect(() => {
    if (!wantMake || make || !makes.data) return;
    const found = makes.data.find((m) => m.name.toLowerCase() === wantMake.toLowerCase());
    setMake(found ? { id: found.id, label: found.name } : { id: -1, label: wantMake, isNew: true });
  }, [wantMake, make, makes.data]);
  useEffect(() => {
    if (!wantModel || model || !make || (make.id > 0 && !models.data)) return;
    const found = models.data?.find((m) => m.name.toLowerCase() === wantModel.toLowerCase());
    setModel(found ? { id: found.id, label: found.name } : { id: -1, label: wantModel, isNew: true });
  }, [wantModel, model, make, models.data]);

  const existing = useMemo(
    () => new Map((existingYears.data ?? []).map((y) => [y.year, y.minimumPrice ?? 0])),
    [existingYears.data],
  );
  const check = checkYearRows(rows, new Set(existing.keys()));
  const shown = tried ? check.errors : {};

  const addSpan = () => {
    const a = toInt(from);
    const b = toInt(to);
    if (a === undefined || b === undefined || Number.isNaN(a) || Number.isNaN(b)) return;
    const lo = Math.max(MIN_YEAR, Math.min(a, b));
    const hi = Math.min(maxYear(), Math.max(a, b));
    if (hi - lo > 60) return toast.error("المدى أكبر من 60 سنة.");
    const have = new Set(rows.map((r) => toInt(r.year)));
    const fresh = yearSpan(lo, hi).filter((y) => !have.has(y) && !existing.has(y));
    const skipped = yearSpan(lo, hi).filter((y) => existing.has(y)).length;
    if (!fresh.length) return toast(skipped ? "كل هذه السنين موجودة بالفعل." : "السنين مضافة بالفعل.");
    setRows((r) => [
      ...r.filter((x) => x.year.trim() || x.price.trim()),
      ...fresh.map((y) => newYearRow(String(y), samePrice)),
    ]);
    if (skipped) toast(`تم تخطي ${skipped} سنة موجودة بالفعل.`);
  };

  const update = (key: string, field: "year" | "price", value: string) =>
    setRows((r) => r.map((x) => (x.key === key ? { ...x, [field]: value } : x)));
  const addRow = () => {
    const years = rows.map((r) => toInt(r.year)).filter((y): y is number => !!y && !Number.isNaN(y));
    const next = years.length ? Math.min(...years) - 1 : THIS_YEAR;
    setRows((r) => [...r, newYearRow(next >= MIN_YEAR ? String(next) : "", samePrice)]);
  };
  const applySamePrice = () => setRows((r) => r.map((x) => ({ ...x, price: samePrice })));

  const save = useMutation({
    mutationFn: () =>
      createCarYears({
        make: make!.label,
        model: model!.label,
        years: check.ready,
      }),
    onSuccess: (res) => {
      toast.success(
        `تمت إضافة ${res.created.length.toLocaleString("ar-EG")} سنة لـ ${res.make.name} ${res.model.name}` +
          (res.skipped.length ? ` (تم تخطي ${res.skipped.length.toLocaleString("ar-EG")} موجودة)` : ""),
        { duration: 6000 },
      );
      queryClient.invalidateQueries({ queryKey: ["cars"] });
      queryClient.invalidateQueries({ queryKey: ["makes"] });
      queryClient.invalidateQueries({ queryKey: ["models"] });
      queryClient.invalidateQueries({ queryKey: ["model-years"] });
      navigate(`/cars?search=${encodeURIComponent(res.model.name)}`);
    },
    onError: (e) => toast.error(carError(e).message, { duration: 6000 }),
  });

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setTried(true);
    if (!make || !model) return toast.error("اختر الماركة والموديل.");
    if (!check.ok) return toast.error(check.ready.length ? "راجع الصفوف المظللة بالأحمر." : "أضف سنة جديدة واحدة على الأقل.");
    save.mutate();
  };

  const newYears = check.ready.map((y) => y.year);

  return (
    <form onSubmit={submit} noValidate className="max-w-6xl mx-auto pb-24">
      <div className="mb-5">
        <h1 className="text-2xl font-bold text-[#121E2C] m-0">إضافة سيارات</h1>
        <p className="text-sm text-gray-500 m-0 mt-1">
          اختر الماركة والموديل (أو اكتب اسمًا جديدًا)، ثم أضف كل السنين مرة واحدة.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_300px] gap-5 items-start">
        <div className="space-y-5 min-w-0">
          <section className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
            <div className="flex items-center gap-2 mb-4">
              <Car size={18} className="text-[#1c46a2]" />
              <h2 className="text-base font-semibold text-[#121E2C] m-0">الماركة والموديل</h2>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <NameCombo
                id="make"
                label="الماركة"
                placeholder="Volkswagen"
                options={makes.data ?? []}
                loading={makes.isLoading}
                value={make}
                error={tried && !make ? "اختر الماركة" : undefined}
                onChange={(v) => {
                  setMake(v);
                  setModel(null);
                }}
              />
              <NameCombo
                id="model"
                label="الموديل"
                placeholder={make ? "Golf" : "اختر الماركة أولًا"}
                options={make && make.id > 0 ? (models.data ?? []) : []}
                loading={models.isLoading && !!make && make.id > 0}
                disabled={!make}
                value={model}
                error={tried && make && !model ? "اختر الموديل" : undefined}
                onChange={setModel}
              />
            </div>
            {model && model.id > 0 && existing.size > 0 && (
              <p className="text-xs text-gray-600 bg-gray-50 rounded-lg px-3 py-2 m-0 mt-4">
                موجودة بالفعل: <span dir="ltr">{yearRanges([...existing.keys()])}</span>. لن تُضاف مرة أخرى؛ عدّل سعرها من قائمة السيارات.
              </p>
            )}
          </section>

          <section className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
            <div className="flex items-center gap-2">
              <CalendarRange size={18} className="text-[#1c46a2]" />
              <h2 className="text-base font-semibold text-[#121E2C] m-0">السنوات والأسعار</h2>
            </div>
            <p className="text-xs text-gray-500 m-0 mt-1">
              السعر المقترح يظهر للعميل جاهزًا ويستطيع تغييره. اتركه فارغًا أو 0 ليكتب العميل قيمة سيارته.
            </p>

            <div className="flex flex-wrap items-end gap-2 mt-4 p-3 rounded-xl bg-gray-50">
              <label className="text-xs text-gray-600">
                من سنة
                <input
                  dir="ltr"
                  inputMode="numeric"
                  value={from}
                  onChange={(e) => setFrom(e.target.value)}
                  className={`${input} w-24 mt-1 border-gray-300`}
                />
              </label>
              <label className="text-xs text-gray-600">
                إلى سنة
                <input
                  dir="ltr"
                  inputMode="numeric"
                  value={to}
                  onChange={(e) => setTo(e.target.value)}
                  className={`${input} w-24 mt-1 border-gray-300`}
                />
              </label>
              <button
                type="button"
                onClick={addSpan}
                className="inline-flex items-center gap-1.5 px-3 h-9 text-xs font-medium rounded-lg bg-[#1c46a2] text-white">
                <Plus size={14} />
                إضافة المدى
              </button>
              <span className="w-px h-9 bg-gray-200 mx-1 hidden sm:block" />
              <label className="text-xs text-gray-600">
                نفس السعر للكل
                <input
                  dir="ltr"
                  inputMode="numeric"
                  value={samePrice}
                  onChange={(e) => setSamePrice(e.target.value)}
                  placeholder="0"
                  className={`${input} w-36 mt-1 border-gray-300`}
                />
              </label>
              <button
                type="button"
                onClick={applySamePrice}
                disabled={!rows.length}
                className="px-3 h-9 text-xs font-medium rounded-lg border border-gray-300 bg-white text-gray-700 hover:bg-gray-50 disabled:opacity-50">
                تطبيق
              </button>
            </div>

            <div className="mt-4 rounded-xl border border-gray-200 overflow-hidden">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-gray-50 text-xs text-gray-500">
                    <th className="p-2 text-right font-medium w-36">السنة</th>
                    <th className="p-2 text-right font-medium">السعر المقترح (ج.م)</th>
                    <th className="p-2 w-10" />
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row) => {
                    const e = shown[row.key] ?? {};
                    const y = toInt(row.year);
                    const exists = y !== undefined && existing.has(y);
                    const p = toInt(row.price);
                    return (
                      <tr key={row.key} className="border-t border-gray-100 align-top">
                        <td className="p-2">
                          <input
                            aria-label="السنة"
                            dir="ltr"
                            inputMode="numeric"
                            value={row.year}
                            onChange={(ev) => update(row.key, "year", ev.target.value)}
                            className={`${input} ${e.year ? "border-red-400" : "border-gray-300"}`}
                          />
                          {e.year ? (
                            <span className="block text-[11px] text-red-600 mt-0.5">{e.year}</span>
                          ) : exists ? (
                            <span className="block text-[11px] text-amber-700 mt-0.5">موجودة، ستُتخطى</span>
                          ) : null}
                        </td>
                        <td className="p-2">
                          <input
                            aria-label="السعر المقترح"
                            dir="ltr"
                            inputMode="numeric"
                            value={row.price}
                            placeholder="0 = يكتبه العميل"
                            onChange={(ev) => update(row.key, "price", ev.target.value)}
                            className={`${input} ${e.price ? "border-red-400" : "border-gray-300"}`}
                          />
                          {e.price ? (
                            <span className="block text-[11px] text-red-600 mt-0.5">{e.price}</span>
                          ) : p ? (
                            <span className="block text-[11px] text-gray-400 mt-0.5">{egp(p)}</span>
                          ) : null}
                        </td>
                        <td className="p-2">
                          <button
                            type="button"
                            onClick={() => setRows((r) => r.filter((x) => x.key !== row.key))}
                            aria-label="حذف الصف"
                            className="w-8 h-9 inline-flex items-center justify-center rounded-lg text-gray-400 hover:text-red-600 hover:bg-red-50">
                            <Trash2 size={15} />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              <button
                type="button"
                onClick={addRow}
                className="w-full flex items-center justify-center gap-1.5 h-10 text-xs font-medium text-[#1c46a2] border-t border-dashed border-gray-200 hover:bg-[#1c46a2]/5">
                <Plus size={14} />
                سنة أخرى
              </button>
            </div>
          </section>
        </div>

        <aside className="lg:sticky lg:top-20 bg-white rounded-2xl border border-gray-100 shadow-sm p-5 space-y-4">
          <div>
            <span className="text-xs text-gray-500">السيارة</span>
            <p className="text-base font-bold text-[#121E2C] m-0 mt-1">
              {make?.label || "—"} <span className="text-gray-300">/</span> {model?.label || "—"}
            </p>
            <div className="flex flex-wrap gap-1.5 mt-2">
              {make?.isNew && (
                <span className="px-2 py-0.5 text-[11px] rounded-md bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200">
                  ماركة جديدة
                </span>
              )}
              {model?.isNew && (
                <span className="px-2 py-0.5 text-[11px] rounded-md bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200">
                  موديل جديد
                </span>
              )}
            </div>
          </div>
          <dl className="text-xs space-y-2 m-0">
            <div className="flex justify-between gap-3">
              <dt className="text-gray-500">سنوات ستُضاف</dt>
              <dd className="m-0 font-semibold text-gray-800">{newYears.length.toLocaleString("ar-EG")}</dd>
            </div>
            {newYears.length > 0 && (
              <div className="flex justify-between gap-3">
                <dt className="text-gray-500">السنوات</dt>
                <dd className="m-0 text-gray-800 text-left" dir="ltr">
                  {yearRanges(newYears)}
                </dd>
              </div>
            )}
            {check.skipped > 0 && (
              <div className="flex justify-between gap-3">
                <dt className="text-gray-500">موجودة (تُتخطى)</dt>
                <dd className="m-0 text-amber-700 font-medium">{check.skipped.toLocaleString("ar-EG")}</dd>
              </div>
            )}
            <div className="flex justify-between gap-3">
              <dt className="text-gray-500">بدون سعر مقترح</dt>
              <dd className="m-0 text-gray-800">
                {check.ready.filter((y) => !y.minimumPrice).length.toLocaleString("ar-EG")}
              </dd>
            </div>
          </dl>
        </aside>
      </div>

      <div className="fixed bottom-0 left-0 right-0 lg:right-65 z-20 bg-white/95 backdrop-blur border-t border-gray-200">
        <div className="flex items-center justify-end gap-2 px-4 sm:px-6 py-3">
          <Link
            to="/cars"
            className="px-4 h-10 inline-flex items-center text-sm rounded-lg border border-gray-200 text-gray-700 hover:bg-gray-50">
            إلغاء
          </Link>
          <button
            type="submit"
            disabled={save.isPending}
            className="inline-flex items-center gap-1.5 px-6 h-10 text-sm font-medium rounded-lg text-white bg-gradient-to-l from-[#1c46a2] to-[#2a8fb0] disabled:opacity-50">
            <Check size={16} />
            {save.isPending
              ? "جارٍ الحفظ…"
              : newYears.length > 1
                ? `إضافة ${newYears.length.toLocaleString("ar-EG")} سنوات`
                : "إضافة السيارة"}
          </button>
        </div>
      </div>
    </form>
  );
}
