import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Dialog } from "@mui/material";
import toast from "react-hot-toast";
import { isAxiosError } from "axios";
import { ArrowRight, Car, Check, FileText, PencilLine, Plus, Tag } from "lucide-react";
import Loading from "../../../components/loading";
import { queryClient } from "../../../main";
import { useMakes, useModels, useModelYears } from "../../../hooks/useCars";
import {
  carError,
  getCarById,
  renameMake,
  renameModel,
  updateCar,
  type CarResponse,
} from "../../../services/cars";
import NameCombo, { type NameOption } from "../NameCombo";
import { egp, hasPrice, priceError, toInt, yearError } from "../car-utils";

const input =
  "w-full h-10 px-3 text-sm rounded-lg border bg-white text-gray-800 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-[#1c46a2]/25 focus:border-[#1c46a2]";

const refresh = () =>
  ["cars", "car", "makes", "models", "model-years"].forEach((key) =>
    queryClient.invalidateQueries({ queryKey: [key] }),
  );

export default function EditCar() {
  const { id } = useParams();
  const carId = Number(id);
  const car = useQuery({
    queryKey: ["car", carId],
    queryFn: () => getCarById(carId),
    enabled: Number.isSafeInteger(carId) && carId > 0,
    refetchOnWindowFocus: false,
  });

  if (car.isLoading) return <Loading />;
  if (car.isError || !car.data) {
    const status = isAxiosError(car.error) ? car.error.response?.status : undefined;
    return (
      <div className="max-w-xl mx-auto bg-white rounded-2xl border border-gray-100 p-8 text-center">
        <p className="text-sm text-gray-700 m-0">
          {status === 404 ? "هذه السيارة غير موجودة؛ ربما حُذفت." : "تعذر تحميل السيارة."}
        </p>
        <Link to="/cars" className="inline-block mt-4 text-sm text-[#1c46a2] hover:underline">
          العودة للسيارات
        </Link>
      </div>
    );
  }
  return <EditCarForm key={car.data.id + ":" + car.dataUpdatedAt} car={car.data} />;
}

function EditCarForm({ car }: { car: CarResponse }) {
  const original = {
    make: { id: car.model.make.id, label: car.model.make.name },
    model: { id: car.model.id, label: car.model.name },
    year: String(car.year),
    price: String(car.minimumPrice ?? 0),
  };
  const [make, setMake] = useState<NameOption | null>(original.make);
  const [model, setModel] = useState<NameOption | null>(original.model);
  const [year, setYear] = useState(original.year);
  const [price, setPrice] = useState(original.price);
  const [rename, setRename] = useState<"make" | "model" | null>(null);
  const [existingId, setExistingId] = useState<number>();

  const makes = useMakes();
  const models = useModels(make && make.id > 0 ? make.id : null);
  const siblings = useModelYears(car.model.id);
  useEffect(() => setExistingId(undefined), [make, model, year]);

  const yearN = toInt(year);
  const priceN = toInt(price) ?? 0;
  const errors = { year: yearError(yearN), price: priceError(priceN) };
  const moved =
    make?.label !== original.make.label || model?.label !== original.model.label;
  const dirty = moved || year.trim() !== original.year || priceN !== (car.minimumPrice ?? 0);
  const docs = car._count?.insuranceDocumentCarInfos ?? 0;

  const save = useMutation({
    mutationFn: () =>
      updateCar(
        {
          ...(make?.label !== original.make.label && { make: make!.label }),
          ...(model?.label !== original.model.label || make?.label !== original.make.label
            ? { model: model!.label }
            : {}),
          ...(yearN !== car.year && { year: yearN }),
          minimumPrice: priceN,
        },
        car.id,
      ),
    onSuccess: () => {
      toast.success("تم حفظ التعديلات");
      refresh();
    },
    onError: (e) => {
      const { message, existingId: other } = carError(e);
      setExistingId(other);
      toast.error(message, { duration: 6000 });
    },
  });

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!make || !model) return toast.error("اختر الماركة والموديل.");
    if (errors.year || errors.price) return toast.error("راجع الحقول المظللة بالأحمر.");
    save.mutate();
  };

  return (
    <form onSubmit={submit} noValidate className="max-w-6xl mx-auto pb-24">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <div className="flex items-center gap-3">
          <span className="w-12 h-12 rounded-xl bg-gradient-to-br from-[#1c46a2]/10 to-[#31e5b7]/20 text-[#1c46a2] inline-flex items-center justify-center">
            <Car size={22} />
          </span>
          <div>
            <h1 className="text-xl font-bold text-[#121E2C] m-0">
              {car.model.make.name} {car.model.name}{" "}
              <span className="text-gray-400 font-medium">{car.year}</span>
            </h1>
            <p className="text-xs text-gray-500 m-0 mt-1">
              {hasPrice(car.minimumPrice) ? `السعر المقترح ${egp(car.minimumPrice)}` : "بدون سعر مقترح"} · #{car.id}
            </p>
          </div>
        </div>
        <Link
          to="/cars"
          className="inline-flex items-center gap-1.5 px-3 h-9 text-xs font-medium rounded-lg border border-gray-200 bg-white text-gray-700 hover:bg-gray-50">
          <ArrowRight size={14} />
          كل السيارات
        </Link>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_300px] gap-5 items-start">
        <div className="space-y-5 min-w-0">
          <section className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
            <div className="flex items-center gap-2">
              <Tag size={18} className="text-[#1c46a2]" />
              <h2 className="text-base font-semibold text-[#121E2C] m-0">السنة والسعر</h2>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-4">
              <label className="block">
                <span className="block text-xs font-medium text-gray-700 mb-1.5">سنة الصنع</span>
                <input
                  dir="ltr"
                  inputMode="numeric"
                  value={year}
                  onChange={(e) => setYear(e.target.value)}
                  className={`${input} ${errors.year ? "border-red-400" : "border-gray-300"}`}
                />
                {errors.year && <span className="block text-[11px] text-red-600 mt-1">{errors.year}</span>}
              </label>
              <label className="block">
                <span className="block text-xs font-medium text-gray-700 mb-1.5">السعر المقترح (ج.م)</span>
                <input
                  dir="ltr"
                  inputMode="numeric"
                  value={price}
                  placeholder="0"
                  onChange={(e) => setPrice(e.target.value)}
                  className={`${input} ${errors.price ? "border-red-400" : "border-gray-300"}`}
                />
                <span className={`block text-[11px] mt-1 ${errors.price ? "text-red-600" : "text-gray-500"}`}>
                  {errors.price ?? (priceN ? egp(priceN) : "0 يعني أن العميل يكتب قيمة سيارته")}
                </span>
              </label>
            </div>
            {docs > 0 && (
              <p className="flex items-center gap-1.5 text-xs text-gray-600 bg-gray-50 rounded-lg px-3 py-2 m-0 mt-4">
                <FileText size={13} />
                صدرت لهذه السيارة {docs.toLocaleString("ar-EG")} وثيقة؛ تغيير السعر لا يغيّر الوثائق الصادرة.
              </p>
            )}
          </section>

          <section className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
            <div className="flex items-center gap-2">
              <Car size={18} className="text-[#1c46a2]" />
              <h2 className="text-base font-semibold text-[#121E2C] m-0">الماركة والموديل</h2>
            </div>
            <p className="text-xs text-gray-500 m-0 mt-1">
              اختيار ماركة أو موديل آخر هنا ينقل هذه السنة وحدها. لتصحيح اسم مكتوب خطأ في كل السنين استخدم «تصحيح الاسم».
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-4">
              <div>
                <NameCombo
                  id="make"
                  label="الماركة"
                  options={makes.data ?? []}
                  loading={makes.isLoading}
                  value={make}
                  onChange={(v) => {
                    setMake(v);
                    setModel(null);
                  }}
                />
                <button
                  type="button"
                  onClick={() => setRename("make")}
                  className="inline-flex items-center gap-1 mt-1.5 text-[11px] text-[#1c46a2] hover:underline">
                  <PencilLine size={12} />
                  تصحيح اسم «{car.model.make.name}» في كل الموديلات
                </button>
              </div>
              <div>
                <NameCombo
                  id="model"
                  label="الموديل"
                  options={make && make.id > 0 ? (models.data ?? []) : []}
                  loading={models.isLoading && !!make && make.id > 0}
                  disabled={!make}
                  value={model}
                  onChange={setModel}
                />
                <button
                  type="button"
                  onClick={() => setRename("model")}
                  className="inline-flex items-center gap-1 mt-1.5 text-[11px] text-[#1c46a2] hover:underline">
                  <PencilLine size={12} />
                  تصحيح اسم «{car.model.name}» في كل السنين
                </button>
              </div>
            </div>
            {moved && make && model && (
              <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2 m-0 mt-4">
                سيتم نقل سنة {year || car.year} إلى {make.label} {model.label}
                {make.isNew || model.isNew ? " (اسم جديد سيُضاف للقائمة)" : ""}.
              </p>
            )}
            {existingId && (
              <Link
                to={`/cars/edit/${existingId}`}
                className="inline-block mt-3 text-xs text-[#1c46a2] hover:underline">
                فتح السيارة الموجودة بنفس البيانات
              </Link>
            )}
          </section>
        </div>

        <aside className="lg:sticky lg:top-20 bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-gray-500">
              سنوات {car.model.make.name} {car.model.name}
            </span>
            <Link
              to={`/cars/add?make=${encodeURIComponent(car.model.make.name)}&model=${encodeURIComponent(car.model.name)}`}
              className="inline-flex items-center gap-1 text-[11px] text-[#1c46a2] hover:underline">
              <Plus size={12} />
              إضافة
            </Link>
          </div>
          <ul className="m-0 mt-3 p-0 list-none space-y-1 max-h-96 overflow-y-auto">
            {(siblings.data ?? []).map((y) => {
              const current = y.id === car.id;
              return (
                <li key={y.id}>
                  <Link
                    to={`/cars/edit/${y.id}`}
                    aria-current={current ? "page" : undefined}
                    className={`flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-sm ${
                      current ? "bg-[#1c46a2]/10 text-[#1c46a2] font-semibold" : "text-gray-700 hover:bg-gray-50"
                    }`}>
                    <span className="tabular-nums">{y.year}</span>
                    <span className={`text-xs ${hasPrice(y.minimumPrice) ? "text-gray-600" : "text-amber-700"}`}>
                      {hasPrice(y.minimumPrice) ? egp(y.minimumPrice) : "بدون سعر"}
                    </span>
                  </Link>
                </li>
              );
            })}
            {siblings.isLoading && <li className="text-xs text-gray-400">جارٍ التحميل…</li>}
          </ul>
        </aside>
      </div>

      <div className="fixed bottom-0 left-0 right-0 lg:right-65 z-20 bg-white/95 backdrop-blur border-t border-gray-200">
        <div className="flex items-center justify-between gap-3 px-4 sm:px-6 py-3">
          <span className="text-xs text-gray-500">{dirty ? "لديك تغييرات لم تُحفظ" : "لا توجد تغييرات"}</span>
          <div className="flex gap-2">
            <Link
              to="/cars"
              className="px-4 h-10 inline-flex items-center text-sm rounded-lg border border-gray-200 text-gray-700 hover:bg-gray-50">
              إلغاء
            </Link>
            <button
              type="submit"
              disabled={!dirty || save.isPending}
              className="inline-flex items-center gap-1.5 px-6 h-10 text-sm font-medium rounded-lg text-white bg-gradient-to-l from-[#1c46a2] to-[#2a8fb0] disabled:opacity-50 disabled:cursor-not-allowed">
              <Check size={16} />
              {save.isPending ? "جارٍ الحفظ…" : "حفظ التعديلات"}
            </button>
          </div>
        </div>
      </div>

      {rename && (
        <RenameDialog
          kind={rename}
          id={rename === "make" ? car.model.make.id : car.model.id}
          current={rename === "make" ? car.model.make.name : car.model.name}
          onClose={() => setRename(null)}
        />
      )}
    </form>
  );
}

function RenameDialog({
  kind,
  id,
  current,
  onClose,
}: {
  kind: "make" | "model";
  id: number;
  current: string;
  onClose: () => void;
}) {
  const [name, setName] = useState(current);
  const clean = name.trim().replace(/\s+/g, " ");
  const save = useMutation({
    mutationFn: () => (kind === "make" ? renameMake(id, clean) : renameModel(id, clean)),
    onSuccess: () => {
      toast.success("تم تصحيح الاسم");
      refresh();
      onClose();
    },
    onError: (e) => toast.error(carError(e).message, { duration: 6000 }),
  });
  const invalid = !clean || clean.length > 80;

  return (
    <Dialog open onClose={save.isPending ? undefined : onClose} fullWidth maxWidth="xs">
      <div dir="rtl" className="p-6 space-y-4">
        <h2 className="text-lg font-bold text-[#121E2C] m-0">
          تصحيح اسم {kind === "make" ? "الماركة" : "الموديل"}
        </h2>
        <p className="text-xs text-gray-500 m-0">
          {kind === "make"
            ? "يتغير الاسم في كل موديلات وسنين هذه الماركة، وفي التطبيق ومجموعات التسعير."
            : "يتغير الاسم في كل سنين هذا الموديل، وفي التطبيق ومجموعات التسعير."}
        </p>
        <input
          autoFocus
          dir="ltr"
          value={name}
          maxLength={80}
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              if (!invalid && clean !== current) save.mutate();
            }
          }}
          className={`${input} border-gray-300`}
        />
        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 h-9 text-sm rounded-lg border border-gray-200 text-gray-700 hover:bg-gray-50">
            إلغاء
          </button>
          <button
            type="button"
            onClick={() => save.mutate()}
            disabled={invalid || clean === current || save.isPending}
            className="px-5 h-9 text-sm font-medium rounded-lg text-white bg-[#1c46a2] disabled:opacity-50">
            {save.isPending ? "جارٍ الحفظ…" : "حفظ الاسم"}
          </button>
        </div>
      </div>
    </Dialog>
  );
}
