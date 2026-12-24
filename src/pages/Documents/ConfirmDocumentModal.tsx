import { useState, type ReactNode } from "react";
import { Dialog } from "@mui/material";
import { PolicyFilePicker } from "./PolicyFile";
import { useForm } from "react-hook-form";
import {
  daysBetween,
  formatDate,
  formatDayCount,
} from "./document-status";

export type ConfirmDocumentForm = {
  documentNumber: string;
  startDate: string;
  endDate: string;
  value: string;
};
type Props = {
  open: boolean;
  onClose: () => void;
  /** `policyFile`: the optional policy PDF chosen in the dialog. */
  onSubmit: (data: ConfirmDocumentForm, policyFile: File | null) => void;
  loading?: boolean;
  renewal?: boolean;
  /** Prefilled values (e.g. today, +1 year, requested price). */
  defaults?: Partial<ConfirmDocumentForm>;
  /** Context shown above the form (customer, company, requested price). */
  summary?: ReactNode;
  /** Changing an existing approval (document approved, not yet paid). */
  editing?: boolean;
  /** Earliest allowed start (yyyy-mm-dd), e.g. a renewal cannot start before the current end date. */
  minStartDate?: string;
  /** Name of the policy PDF already stored, if any. */
  currentPolicyFile?: string | null;
};
export default function ConfirmDocumentModal({
  open,
  onClose,
  onSubmit,
  loading,
  renewal,
  defaults,
  summary,
  editing,
  minStartDate,
  currentPolicyFile,
}: Props) {
  const [policyFile, setPolicyFile] = useState<File | null>(null);
  const {
    register,
    handleSubmit,
    getValues,
    watch,
    formState: { errors },
  } = useForm<ConfirmDocumentForm>({ defaultValues: defaults });
  const startDate = watch("startDate");
  const endDate = watch("endDate");
  const duration =
    startDate && endDate && endDate > startDate
      ? daysBetween(startDate, endDate)
      : null;
  const field =
    "w-full mt-1 p-2 border border-gray-300 rounded-lg bg-white text-gray-800";
  return (
    <Dialog
      open={open}
      onClose={() => {
        if (!loading) onClose();
      }}
      maxWidth="xs"
      fullWidth
      dir="rtl"
      aria-labelledby="approve-title"
    >
      <div className="p-6 text-gray-700" style={{ colorScheme: "light" }}>
        <h2 id="approve-title" className="text-lg font-semibold mb-2">
          {editing
            ? "تعديل الاعتماد"
            : renewal
              ? "اعتماد التجديد وقيمة القسط"
              : "اعتماد الوثيقة وقيمة القسط"}
        </h2>
        <p className="text-xs text-gray-500 mb-5">
          {!editing && "بعد الاعتماد يستطيع العميل الدفع من التطبيق. "}
          {editing
            ? "إذا كان للعميل طلب دفع مفتوح (رابط أو رمز QR)، ألغه أولاً وانتظر انتهاءه قبل تغيير القسط."
            : renewal
              ? "لا تتغير مدة التغطية إلا بعد تأكيد الدفع."
              : "لا تعني الموافقة أن القسط قد تم دفعه."}
        </p>
        {summary && (
          <div className="mb-5 rounded-lg bg-gray-50 p-3 text-sm">{summary}</div>
        )}
        <form
          onSubmit={handleSubmit((data) => onSubmit(data, policyFile))}
          className="space-y-4"
        >
          {!renewal && (
            <label className="block text-sm">
              رقم الوثيقة
              <input
                {...register("documentNumber", {
                  required: "رقم الوثيقة مطلوب",
                })}
                required
                className={field}
                placeholder="DOC-12345"
              />
            </label>
          )}
          <label className="block text-sm">
            {renewal ? "بداية تغطية التجديد" : "تاريخ الإصدار"}
            <input
              type="date"
              required
              min={minStartDate}
              {...register("startDate", {
                required: "تاريخ البداية مطلوب",
                validate: (value) =>
                  !minStartDate ||
                  value >= minStartDate ||
                  `يجب أن يبدأ في ${formatDate(minStartDate)} أو بعده`,
              })}
              className={field}
            />
          </label>
          {errors.startDate && (
            <p className="text-xs text-red-600 -mt-2" role="alert">
              {errors.startDate.message}
            </p>
          )}
          <label className="block text-sm">
            تاريخ الانتهاء
            <input
              type="date"
              required
              min={startDate || undefined}
              {...register("endDate", {
                required: "تاريخ الانتهاء مطلوب",
                validate: (value) =>
                  value > getValues("startDate") ||
                  "يجب أن يكون تاريخ الانتهاء بعد تاريخ البداية",
              })}
              className={field}
            />
          </label>
          {errors.endDate ? (
            <p className="text-xs text-red-600" role="alert">
              {errors.endDate.message}
            </p>
          ) : (
            duration !== null && (
              <p className="text-xs text-gray-500 -mt-2">
                مدة التغطية {formatDayCount(duration)}: من{" "}
                {formatDate(startDate)} إلى {formatDate(endDate)}
              </p>
            )
          )}
          <label className="block text-sm">
            قيمة القسط بالجنيه المصري
            <input
              type="text"
              inputMode="decimal"
              required
              {...register("value", {
                required: "قيمة القسط مطلوبة",
                validate: (value) =>
                  (/^\d+(\.\d{1,2})?$/.test(value) &&
                    Number(value) >= 5 &&
                    Number(value) <= 21474836.47) ||
                  "أدخل مبلغاً من 5 إلى 21,474,836.47 جنيه بمنزلتين عشريتين كحد أقصى",
              })}
              className={field}
              placeholder="1250.50"
              dir="ltr"
            />
          </label>
          {errors.value && (
            <p className="text-xs text-red-600" role="alert">
              {errors.value.message}
            </p>
          )}
          <PolicyFilePicker
            file={policyFile}
            onChange={setPolicyFile}
            currentName={currentPolicyFile}
            renewal={renewal}
          />
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              disabled={loading}
              className="px-4 py-2 rounded-lg bg-gray-100"
            >
              رجوع
            </button>
            <button
              type="submit"
              disabled={loading}
              className="px-4 py-2 rounded-lg bg-[#1c46a2] text-white disabled:opacity-50"
            >
              {loading
                ? "جارٍ الحفظ…"
                : editing
                  ? "حفظ الاعتماد"
                  : "اعتماد وإتاحة الدفع"}
            </button>
          </div>
        </form>
      </div>
    </Dialog>
  );
}
