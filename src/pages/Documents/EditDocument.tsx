import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  useFieldArray,
  useForm,
  type UseFormRegisterReturn,
} from "react-hook-form";
import { useMutation, useQuery } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { isAxiosError } from "axios";
import {
  AlertTriangle,
  ArrowRight,
  Lock,
  Save,
  Undo2,
} from "lucide-react";
import { getDocumentById, updateDocument } from "../../services/documents";
import { queryClient } from "../../main";
import Loading from "../../components/loading";
import FileInput from "../../components/FileInput";
import { LifecycleBadge, getInsuranceTypeLabel } from "./DocumentBadges";
import {
  daysBetween,
  egp,
  fileUrl,
  formatDate,
  formatDayCount,
} from "./document-status";

type FormValues = {
  documentNumber: string;
  startDate: string;
  endDate: string;
  paidKey: string;
  // car / life
  persitage?: number;
  price?: number;
  finalPrice?: number;
  chassisNumber?: string;
  // health
  groupName?: string;
  totalPrice?: number;
  members: {
    id: number;
    age: number;
    gender: "male" | "female";
    price: number;
  }[];
};

/** Body of PATCH /document/update/:id (`data` field). paid/confirmed are not editable here. */
type UpdatePayload = {
  documentNumber?: string;
  startDate?: string;
  endDate?: string;
  paidKey?: string;
  carInfo?: {
    persitage: number;
    price: number;
    finalPrice: number;
    chassisNumber?: string;
  };
  lifeInfo?: { persitage: number; price: number; finalPrice: number };
  healthInfo?: {
    groupName?: string;
    totalPrice: number;
    members: { id: number; age: number; gender: "male" | "female"; price: number }[];
  };
};

// yyyy-mm-dd for <input type="date">
const toDateInput = (d?: Date | string) =>
  d ? new Date(d).toISOString().slice(0, 10) : "";

const field =
  "w-full mt-1 p-2 border border-gray-300 rounded-lg bg-white text-gray-800 focus:outline-none focus:border-[#1c46a2] aria-[invalid=true]:border-red-400";
const intRule = (label: string, min = 0) => ({
  valueAsNumber: true as const,
  validate: (v: number | undefined) =>
    (typeof v === "number" && Number.isInteger(v) && v >= min) ||
    `${label}: أدخل رقماً صحيحاً ${min > 0 ? `من ${min} فأكثر` : "موجباً"}`,
});

function errorMessage(error: unknown) {
  if (isAxiosError(error)) {
    if (error.response?.status === 409)
      return "لا يمكن تعديل الوثيقة بعد اعتمادها أو دفعها.";
    const message = error.response?.data?.message;
    if (typeof message === "string") return message;
    if (error.response?.status === 400)
      return "بعض البيانات غير صحيحة. راجع الحقول وحاول مرة أخرى.";
  }
  return "تعذر حفظ التعديلات. حاول مرة أخرى.";
}

export default function EditDocument() {
  const { id } = useParams();
  const navigate = useNavigate();
  const detailsUrl = `/documents/${id}`;

  // New files, keyed by the backend field name.
  const [files, setFiles] = useState<Record<string, File>>({});
  // Bumped on undo so file pickers drop their previews.
  const [fileGen, setFileGen] = useState(0);
  const setFile = (key: string, file: File | null) =>
    setFiles((prev) => {
      const next = { ...prev };
      if (file) next[key] = file;
      else delete next[key];
      return next;
    });

  const { data: document, isLoading, isError, refetch } = useQuery({
    queryKey: ["document", id],
    queryFn: () => getDocumentById(Number(id)),
    enabled: !!id,
  });

  const {
    register,
    handleSubmit,
    reset,
    control,
    watch,
    setValue,
    getValues,
    formState: { errors, isDirty },
  } = useForm<FormValues>({ defaultValues: { members: [] } });
  const { fields: memberFields } = useFieldArray({ control, name: "members" });

  useEffect(() => {
    if (!document) return;
    const info =
      document.insuranceType === "CAR"
        ? document.carInfo
        : document.insuranceType === "LIFE"
          ? document.lifeInfo
          : undefined;
    reset({
      documentNumber: document.documentNumber ?? "",
      startDate: toDateInput(document.startDate),
      endDate: toDateInput(document.endDate),
      paidKey: document.paidKey ?? "",
      persitage: info?.persitage,
      price: info?.price,
      finalPrice: info?.finalPrice,
      chassisNumber: document.carInfo?.chassisNumber ?? "",
      groupName: document.healthInfo?.groupName ?? "",
      totalPrice: document.healthInfo?.totalPrice,
      members:
        document.healthInfo?.members.map((m) => ({
          id: m.id,
          age: m.age,
          gender: m.gender,
          price: m.price,
        })) ?? [],
    });
    setFiles({});
  }, [document, reset]);

  const hasChanges = isDirty || Object.keys(files).length > 0;

  // Warn before closing the tab with unsaved changes.
  useEffect(() => {
    if (!hasChanges) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [hasChanges]);

  const { mutate, isPending } = useMutation({
    mutationFn: (fd: FormData) => updateDocument(Number(id), fd),
    onSuccess: () => {
      toast.success("تم حفظ التعديلات");
      queryClient.invalidateQueries({ queryKey: ["documents"] });
      queryClient.invalidateQueries({ queryKey: ["document", id] });
      navigate(detailsUrl);
    },
    onError: (error) => toast.error(errorMessage(error)),
  });

  const leave = () => {
    if (
      !hasChanges ||
      window.confirm("لديك تعديلات غير محفوظة. هل تريد الخروج بدون حفظ؟")
    )
      navigate(detailsUrl);
  };

  const onSubmit = (values: FormValues) => {
    if (!document) return;
    const dto: UpdatePayload = {
      documentNumber: values.documentNumber.trim() || undefined,
      startDate: values.startDate || undefined,
      endDate: values.endDate || undefined,
      paidKey: values.paidKey.trim() || undefined,
    };
    if (document.insuranceType === "CAR" || document.insuranceType === "LIFE") {
      const info = {
        persitage: Number(values.persitage),
        price: Number(values.price),
        finalPrice: Number(values.finalPrice),
      };
      if (document.insuranceType === "CAR") {
        const chassis = (values.chassisNumber ?? "")
          .replace(/\s+/g, "")
          .toUpperCase();
        dto.carInfo = { ...info, ...(chassis && { chassisNumber: chassis }) };
      }
      else dto.lifeInfo = info;
    } else if (document.insuranceType === "HEALTH") {
      dto.healthInfo = {
        groupName: values.groupName?.trim() || undefined,
        totalPrice: Number(values.totalPrice),
        members: values.members.map((m) => ({
          id: Number(m.id),
          age: Number(m.age),
          gender: m.gender,
          price: Number(m.price),
        })),
      };
    }
    const fd = new FormData();
    fd.append("data", JSON.stringify(dto));
    Object.entries(files).forEach(([key, file]) => fd.append(key, file));
    mutate(fd);
  };

  if (isLoading) return <Loading />;
  if (isError || !document)
    return (
      <div className="flex flex-col items-center justify-center py-20 text-gray-400">
        <AlertTriangle size={44} strokeWidth={1.5} />
        <p className="mt-3">
          {isError ? "تعذر تحميل الوثيقة" : "لم يتم العثور على الوثيقة"}
        </p>
        <div className="flex gap-2 mt-4">
          {isError && (
            <button
              onClick={() => refetch()}
              className="px-4 py-2 text-sm rounded-lg bg-gray-100 text-gray-700"
            >
              إعادة المحاولة
            </button>
          )}
          <Link
            to="/documents"
            className="px-4 py-2 text-sm rounded-lg bg-[#1c46a2] text-white"
          >
            قائمة الوثائق
          </Link>
        </div>
      </div>
    );

  const title = document.documentNumber || `#${document.id}`;

  // The backend refuses edits once a document is approved or paid.
  if (document.confirmed || document.paid)
    return (
      <div className="max-w-xl mx-auto mt-10 bg-white rounded-2xl shadow-sm p-8 text-center text-gray-700">
        <Lock size={40} className="mx-auto text-gray-400" />
        <h1 className="text-xl font-bold text-[#121E2C] mt-4 mb-2">
          لا يمكن تعديل الوثيقة {title}
        </h1>
        <p className="text-sm text-gray-500 m-0">
          {document.paid
            ? "الوثيقة مدفوعة بالفعل، لذلك أصبحت بياناتها مقفلة."
            : "الوثيقة معتمدة بالفعل، لذلك أصبحت بياناتها مقفلة. لتغيير القسط أو رقم الوثيقة أو التواريخ قبل الدفع، استخدم «تعديل الاعتماد» في صفحة التفاصيل (بعد إلغاء أي طلب دفع مفتوح)."}
        </p>
        <Link
          to={detailsUrl}
          className="inline-flex items-center gap-1.5 mt-6 px-4 py-2 text-sm rounded-lg bg-[#1c46a2] text-white"
        >
          <ArrowRight size={16} /> العودة إلى التفاصيل
        </Link>
      </div>
    );

  const [startDate, endDate, price, persitage, finalPrice, totalPrice, members] =
    watch([
      "startDate",
      "endDate",
      "price",
      "persitage",
      "finalPrice",
      "totalPrice",
      "members",
    ]);
  const duration =
    startDate && endDate && endDate > startDate
      ? daysBetween(startDate, endDate)
      : null;
  const calculated =
    Number.isFinite(price) && Number.isFinite(persitage)
      ? Math.round(((price as number) * (persitage as number)) / 100)
      : null;
  const membersTotal = members.reduce(
    (sum, m) => sum + (Number.isFinite(m.price) ? Number(m.price) : 0),
    0,
  );
  const isGroup =
    document.healthInfo?.type === "GROUP" || !!document.healthInfo?.groupName;

  const FieldError = ({ message }: { message?: string }) =>
    message ? (
      <p className="text-xs text-red-600 mt-1 mb-0" role="alert">
        {message}
      </p>
    ) : null;

  return (
    <form
      onSubmit={handleSubmit(onSubmit)}
      className="space-y-6 pb-24"
      dir="rtl"
      noValidate
    >
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-start gap-3">
          <button
            type="button"
            onClick={leave}
            aria-label="رجوع"
            className="mt-1 text-gray-500 hover:text-[#1c46a2]"
          >
            <ArrowRight size={22} />
          </button>
          <div>
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="text-2xl font-bold text-[#121E2C] m-0">
                تعديل الوثيقة <bdi dir="ltr">{title}</bdi>
              </h1>
              <LifecycleBadge doc={document} />
            </div>
            <p className="text-sm text-gray-500 mt-1 m-0">
              {document.user.name} · {getInsuranceTypeLabel(document)} ·{" "}
              {document.company.name}
            </p>
          </div>
        </div>
      </div>

      <p className="text-sm text-blue-800 bg-blue-50 rounded-lg p-3 m-0">
        يمكن تعديل الوثيقة قبل اعتمادها فقط. القسط النهائي ورقم الوثيقة
        وتواريخ التغطية تُثبَّت عند الاعتماد.
      </p>

      {/* Document */}
      <section className="bg-white p-5 rounded-xl shadow-sm text-gray-700">
        <h2 className="text-base font-semibold text-gray-800 mt-0 mb-4">
          بيانات الوثيقة
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <label className="block text-sm">
            رقم الوثيقة
            <input
              {...register("documentNumber", { maxLength: 100 })}
              dir="ltr"
              placeholder="يُحدَّد عند الاعتماد"
              className={field}
            />
          </label>
          <label className="block text-sm">
            بداية التغطية
            <input type="date" {...register("startDate")} className={field} />
          </label>
          <label className="block text-sm">
            نهاية التغطية
            <input
              type="date"
              min={startDate || undefined}
              aria-invalid={!!errors.endDate}
              {...register("endDate", {
                validate: (v) =>
                  !v ||
                  !getValues("startDate") ||
                  v > getValues("startDate") ||
                  "يجب أن تكون النهاية بعد البداية",
              })}
              className={field}
            />
            <FieldError message={errors.endDate?.message} />
          </label>
          <label className="block text-sm">
            رقم عملية الدفع (إيصال العميل)
            <input
              {...register("paidKey", { maxLength: 100 })}
              dir="ltr"
              className={field}
            />
          </label>
        </div>
        {duration !== null && (
          <p className="text-xs text-gray-500 mt-3 mb-0">
            مدة التغطية {formatDayCount(duration)}: من {formatDate(startDate)}{" "}
            إلى {formatDate(endDate)}
          </p>
        )}
      </section>

      {/* CAR / LIFE */}
      {(document.insuranceType === "CAR" && document.carInfo) ||
      (document.insuranceType === "LIFE" && document.lifeInfo) ? (
        <section className="bg-white p-5 rounded-xl shadow-sm text-gray-700">
          <h2 className="text-base font-semibold text-gray-800 mt-0 mb-1">
            {document.insuranceType === "CAR"
              ? "تفاصيل السيارة"
              : "تفاصيل تأمين الحياة"}
          </h2>
          {document.insuranceType === "CAR" && document.carInfo && (
            <p className="text-sm text-gray-500 mt-0 mb-4">
              {document.carInfo.carYear.model.make.name}{" "}
              {document.carInfo.carYear.model.name}{" "}
              {document.carInfo.carYear.year}
            </p>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-5 mt-4">
            <NumberField
              label={
                document.insuranceType === "CAR"
                  ? "قيمة السيارة (ج.م)"
                  : "مبلغ التأمين (ج.م)"
              }
              reg={register("price", intRule("القيمة"))}
              error={errors.price?.message}
            />
            <NumberField
              label="النسبة %"
              step="0.01"
              reg={register("persitage", {
                valueAsNumber: true,
                validate: (v) =>
                  (typeof v === "number" && v >= 0 && v <= 100) ||
                  "النسبة بين 0 و 100",
              })}
              error={errors.persitage?.message}
            />
            <div>
              <NumberField
                label="القسط المحسوب (ج.م)"
                reg={register("finalPrice", intRule("القسط"))}
                error={errors.finalPrice?.message}
              />
              {calculated !== null && calculated !== finalPrice && (
                <p className="text-xs text-amber-700 mt-1 mb-0">
                  القيمة × النسبة = {egp(calculated)}{" "}
                  <button
                    type="button"
                    className="underline font-medium"
                    onClick={() =>
                      setValue("finalPrice", calculated, {
                        shouldDirty: true,
                        shouldValidate: true,
                      })
                    }
                  >
                    استخدامها
                  </button>
                </p>
              )}
            </div>
          </div>
          <div key={fileGen} className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {document.insuranceType === "CAR" && document.carInfo ? (
              <>
                <FileInput
                  label="بطاقة الهوية"
                  current={fileUrl(document.carInfo.idImage)}
                  onChange={(f) => setFile("idImage", f)}
                />
                <FileInput
                  label="رخصة السيارة"
                  current={fileUrl(document.carInfo.carLicence)}
                  onChange={(f) => setFile("carLicence", f)}
                />
                <FileInput
                  label="رخصة القيادة"
                  current={fileUrl(document.carInfo.driveLicence)}
                  onChange={(f) => setFile("driveLicence", f)}
                />
                <FileInput
                  label="فاتورة الشراء"
                  current={fileUrl(document.carInfo.purchaseInvoice)}
                  onChange={(f) => setFile("purchaseInvoice", f)}
                />
                <label className="block text-sm">
                  رقم الشاسيه
                  <input
                    {...register("chassisNumber", {
                      validate: (v) =>
                        !v ||
                        /^[A-Z0-9]{17}$/.test(v.replace(/\s+/g, "").toUpperCase()) ||
                        "رقم الشاسيه 17 حرفًا أو رقمًا",
                    })}
                    dir="ltr"
                    maxLength={20}
                    placeholder="17 حرفًا أو رقمًا"
                    aria-invalid={!!errors.chassisNumber}
                    className={`${field} font-mono uppercase`}
                  />
                  <FieldError message={errors.chassisNumber?.message} />
                </label>
              </>
            ) : (
              <FileInput
                label="بطاقة الهوية"
                current={fileUrl(document.lifeInfo?.idImage)}
                onChange={(f) => setFile("idImage", f)}
              />
            )}
          </div>
        </section>
      ) : null}

      {/* HEALTH */}
      {document.insuranceType === "HEALTH" && document.healthInfo && (
        <section className="bg-white p-5 rounded-xl shadow-sm text-gray-700">
          <h2 className="text-base font-semibold text-gray-800 mt-0 mb-4">
            تفاصيل التأمين الصحي
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-5">
            {isGroup && (
              <label className="block text-sm">
                اسم الشركة
                <input
                  {...register("groupName", { maxLength: 200 })}
                  className={field}
                />
              </label>
            )}
            <div>
              <NumberField
                label="الإجمالي (ج.م)"
                reg={register("totalPrice", intRule("الإجمالي"))}
                error={errors.totalPrice?.message}
              />
              {members.length > 0 && membersTotal !== totalPrice && (
                <p className="text-xs text-amber-700 mt-1 mb-0">
                  مجموع أسعار الأعضاء = {egp(membersTotal)}{" "}
                  <button
                    type="button"
                    className="underline font-medium"
                    onClick={() =>
                      setValue("totalPrice", membersTotal, {
                        shouldDirty: true,
                        shouldValidate: true,
                      })
                    }
                  >
                    استخدامه
                  </button>
                </p>
              )}
            </div>
          </div>

          {isGroup && (
            <div
              key={fileGen}
              className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-6"
            >
              <FileInput
                label="السجل التجاري"
                current={fileUrl(document.healthInfo.companyCommercialRegister)}
                onChange={(f) => setFile("companyCommercialRegister", f)}
              />
              <FileInput
                label="البطاقة الضريبية"
                current={fileUrl(document.healthInfo.companyTaxRegister)}
                onChange={(f) => setFile("companyTaxRegister", f)}
              />
            </div>
          )}

          {memberFields.length > 0 && (
            <div>
              <h3 className="font-semibold text-gray-800 mt-0 mb-3">
                الأعضاء ({memberFields.length.toLocaleString("ar-EG")})
              </h3>
              <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
                {memberFields.map((m, i) => (
                  <fieldset
                    key={m.id}
                    className="border border-gray-100 rounded-lg p-4 bg-gray-50/60 m-0"
                  >
                    <legend className="px-1 text-xs font-semibold text-gray-500">
                      عضو {(i + 1).toLocaleString("ar-EG")}
                    </legend>
                    <input
                      type="hidden"
                      {...register(`members.${i}.id`, { valueAsNumber: true })}
                    />
                    <div className="grid grid-cols-3 gap-3 mb-3">
                      <NumberField
                        label="العمر"
                        reg={register(`members.${i}.age`, intRule("العمر"))}
                        error={errors.members?.[i]?.age?.message}
                      />
                      <label className="block text-sm">
                        الجنس
                        <select
                          {...register(`members.${i}.gender`)}
                          className={field}
                        >
                          <option value="male">ذكر</option>
                          <option value="female">أنثى</option>
                        </select>
                      </label>
                      <NumberField
                        label="السعر (ج.م)"
                        reg={register(`members.${i}.price`, intRule("السعر"))}
                        error={errors.members?.[i]?.price?.message}
                      />
                    </div>
                    <div key={fileGen} className="grid grid-cols-2 gap-3">
                      <FileInput
                        label="صورة شخصية"
                        current={fileUrl(document.healthInfo?.members[i]?.image)}
                        onChange={(f) => setFile(`memberImage_${i}`, f)}
                      />
                      <FileInput
                        label="بطاقة الهوية"
                        current={fileUrl(
                          document.healthInfo?.members[i]?.idImage,
                        )}
                        onChange={(f) => setFile(`memberIdImage_${i}`, f)}
                      />
                    </div>
                  </fieldset>
                ))}
              </div>
            </div>
          )}
        </section>
      )}

      {/* Sticky actions */}
      <div className="sticky bottom-0 z-10 -mx-1 px-4 py-3 bg-white/95 backdrop-blur border-t border-gray-200 rounded-t-xl shadow-[0_-4px_12px_rgba(0,0,0,0.04)] flex flex-wrap items-center justify-between gap-3">
        <span className="text-sm text-gray-500">
          {hasChanges
            ? `لديك تعديلات غير محفوظة${
                Object.keys(files).length
                  ? ` · ${Object.keys(files).length.toLocaleString("ar-EG")} ملف جديد`
                  : ""
              }`
            : "لا توجد تعديلات"}
        </span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={leave}
            disabled={isPending}
            className="px-4 py-2 text-sm rounded-lg bg-gray-100 text-gray-700 hover:bg-gray-200"
          >
            إلغاء
          </button>
          {hasChanges && (
            <button
              type="button"
              onClick={() => {
                reset();
                setFiles({});
                setFileGen((n) => n + 1);
              }}
              disabled={isPending}
              title="التراجع عن تعديلات النموذج"
              className="inline-flex items-center gap-1.5 px-4 py-2 text-sm rounded-lg bg-gray-100 text-gray-700 hover:bg-gray-200"
            >
              <Undo2 size={15} /> تراجع
            </button>
          )}
          <button
            type="submit"
            disabled={isPending || !hasChanges}
            className="inline-flex items-center gap-2 bg-gradient-to-r from-[#1c46a2] to-[#31e5b7] text-white px-5 py-2 rounded-lg text-sm disabled:opacity-50"
          >
            <Save size={16} />
            {isPending ? "جاري الحفظ…" : "حفظ التعديلات"}
          </button>
        </div>
      </div>
    </form>
  );
}

function NumberField({
  label,
  reg,
  error,
  step = "1",
}: {
  label: string;
  reg: UseFormRegisterReturn;
  error?: string;
  step?: string;
}) {
  return (
    <label className="block text-sm">
      {label}
      <input
        type="number"
        inputMode="decimal"
        step={step}
        min={0}
        dir="ltr"
        aria-invalid={!!error}
        {...reg}
        className={field}
      />
      {error && (
        <p className="text-xs text-red-600 mt-1 mb-0" role="alert">
          {error}
        </p>
      )}
    </label>
  );
}
