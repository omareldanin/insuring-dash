import { useState } from "react";
import { Link } from "react-router-dom";
import { Dialog } from "@mui/material";
import { useMutation } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { isAxiosError } from "axios";
import { Car, FileText, MessageSquare, Phone, X } from "lucide-react";
import {
  REFUND_STATUS_LABELS,
  updateRefund,
  type RefundRequest,
  type RefundStatus,
} from "../../services/refunds";
import { queryClient } from "../../main";
import UploadedFiles from "../Documents/DocumentDetails/UploadedFiles";
import { fileUrl, formatDate } from "../Documents/document-status";
import RefundBadge from "./RefundBadge";

const OPTIONS: { value: RefundStatus; hint: string }[] = [
  { value: "processing", hint: "الطلب قيد المراجعة" },
  { value: "confirmed", hint: "تمت الموافقة على التعويض" },
  { value: "canceled", hint: "رفض طلب التعويض" },
];

/** Claim details for everyone; status update + message to the customer for admins. */
export default function RefundDialog({
  refund,
  canManage,
  onClose,
}: {
  refund: RefundRequest;
  canManage: boolean;
  onClose: () => void;
}) {
  const [status, setStatus] = useState<RefundStatus>(refund.status);
  const [note, setNote] = useState("");
  const doc = refund.insuranceDocument;
  const changed = status !== refund.status || note.trim().length > 0;

  const save = useMutation({
    mutationFn: () =>
      updateRefund(refund.id, {
        ...(status !== refund.status ? { status } : {}),
        ...(note.trim() ? { adminNote: note.trim() } : {}),
      }),
    onSuccess: () => {
      toast.success(
        doc ? "تم تحديث طلب التعويض وإبلاغ العميل" : "تم تحديث طلب التعويض",
      );
      queryClient.invalidateQueries({ queryKey: ["refunds"] });
      onClose();
    },
    onError: (error) =>
      toast.error(
        isAxiosError(error) && error.response?.status === 403
          ? "تغيير حالة التعويض متاح للمسؤولين فقط"
          : "تعذر حفظ التحديث. حاول مرة أخرى.",
      ),
  });

  return (
    <Dialog
      open
      onClose={() => !save.isPending && onClose()}
      fullWidth
      maxWidth="md"
      dir="rtl"
      aria-labelledby="refund-title"
    >
      <div className="p-6 text-gray-700" style={{ colorScheme: "light" }}>
        <div className="flex items-start justify-between gap-3 mb-5">
          <div>
            <div className="flex flex-wrap items-center gap-3">
              <h2 id="refund-title" className="m-0 text-lg font-bold text-[#121E2C]">
                طلب تعويض #{refund.id}
              </h2>
              <RefundBadge status={refund.status} />
            </div>
            <p className="m-0 mt-1 text-xs text-gray-500">
              قُدّم في {formatDate(refund.createdAt)}
              {refund.updatedAt && ` · آخر تحديث ${formatDate(refund.updatedAt)}`}
            </p>
          </div>
          <button
            onClick={onClose}
            disabled={save.isPending}
            aria-label="إغلاق"
            className="p-1.5 rounded-lg text-gray-500 hover:bg-gray-100"
          >
            <X size={20} />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-5 text-sm">
          {doc ? (
            <>
              <div className="rounded-xl bg-gray-50 p-3">
                <p className="m-0 text-xs text-gray-500">العميل</p>
                <p className="m-0 mt-1 font-semibold text-gray-800">
                  {doc.user?.name ?? "—"}
                </p>
                {doc.user?.phone && (
                  <a
                    href={`tel:${doc.user.phone}`}
                    className="inline-flex items-center gap-1 mt-1 text-xs text-gray-500 hover:text-[#1c46a2]"
                  >
                    <Phone size={12} />
                    <bdi dir="ltr">{doc.user.phone}</bdi>
                  </a>
                )}
              </div>
              <div className="rounded-xl bg-gray-50 p-3">
                <p className="m-0 text-xs text-gray-500">الوثيقة</p>
                <Link
                  to={`/documents/${doc.id}`}
                  className="inline-flex items-center gap-1.5 mt-1 font-semibold text-gray-800 hover:text-[#1c46a2]"
                >
                  <FileText size={14} className="text-gray-400" />
                  <bdi dir="ltr">{doc.documentNumber || `#${doc.id}`}</bdi>
                </Link>
                <p className="m-0 mt-1 text-xs text-gray-500">
                  {doc.company?.name}
                </p>
              </div>
            </>
          ) : (
            <div className="md:col-span-2 rounded-xl bg-orange-50 p-3 text-orange-800">
              <p className="m-0 font-semibold">غير مرتبط بوثيقة</p>
              <p className="m-0 mt-1 text-xs">
                لا تتوفر بيانات العميل لهذا الطلب، لذلك لن يصله إشعار عند
                تحديث الحالة.
              </p>
            </div>
          )}
          <div className="rounded-xl bg-gray-50 p-3">
            <p className="m-0 text-xs text-gray-500">رقم السيارة</p>
            <p className="m-0 mt-1 inline-flex items-center gap-1.5 font-semibold text-gray-800">
              <Car size={14} className="text-gray-400" />
              <bdi>{refund.carNumber}</bdi>
            </p>
          </div>
        </div>

        <h3 className="m-0 mb-2 text-sm font-semibold text-gray-800">
          وصف الحادث من العميل
        </h3>
        <p className="m-0 mb-5 p-3 rounded-xl border border-gray-100 text-sm leading-relaxed whitespace-pre-wrap">
          {refund.description || "—"}
        </p>

        <h3 className="m-0 mb-2 text-sm font-semibold text-gray-800">المرفقات</h3>
        <div className="mb-5">
          <UploadedFiles
            files={[
              { name: "بطاقة الهوية", url: fileUrl(refund.idImage) },
              { name: "رخصة السيارة", url: fileUrl(refund.carLicence) },
              { name: "رخصة القيادة", url: fileUrl(refund.driveLicence) },
            ]}
          />
        </div>

        {refund.adminNote && (
          <div className="mb-5 flex gap-2 p-3 rounded-xl bg-blue-50 text-sm text-blue-900">
            <MessageSquare size={16} className="shrink-0 mt-0.5" />
            <div>
              <p className="m-0 text-xs font-semibold">آخر رسالة للعميل</p>
              <p className="m-0 mt-1 whitespace-pre-wrap">{refund.adminNote}</p>
            </div>
          </div>
        )}

        {canManage && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (changed) save.mutate();
            }}
            className="pt-5 border-t border-gray-100"
          >
            <fieldset className="m-0 p-0 border-0">
              <legend className="mb-2 text-sm font-semibold text-gray-800">
                حالة الطلب
              </legend>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {OPTIONS.map((option) => (
                  <label
                    key={option.value}
                    className={`flex items-start gap-2 p-3 rounded-xl border-2 cursor-pointer transition ${
                      status === option.value
                        ? "border-[#1c46a2] bg-[#1c46a2]/5"
                        : "border-gray-100 hover:border-gray-200"
                    }`}
                  >
                    <input
                      type="radio"
                      name="refund-status"
                      value={option.value}
                      checked={status === option.value}
                      onChange={() => setStatus(option.value)}
                      className="mt-1"
                    />
                    <span>
                      <span className="block text-sm font-medium text-gray-800">
                        {REFUND_STATUS_LABELS[option.value]}
                      </span>
                      <span className="block text-xs text-gray-500">
                        {option.hint}
                      </span>
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>

            <label className="block mt-4 text-sm font-semibold text-gray-800">
              رسالة للعميل (اختياري)
              <textarea
                value={note}
                onChange={(e) => setNote(e.target.value)}
                maxLength={1000}
                rows={3}
                placeholder="مثال: نرجو إرسال صورة واضحة لرخصة القيادة."
                className="w-full mt-1 p-3 border border-gray-300 rounded-lg bg-white text-sm font-normal text-gray-800 focus:outline-none focus:border-[#1c46a2]"
              />
            </label>
            <p className="m-0 mt-1 text-xs text-gray-400">
              يُبلَّغ العميل بالحالة والرسالة عبر إشعار التطبيق وواتساب. لا يتغير
              وصف العميل.
            </p>

            <div className="flex justify-end gap-2 mt-5">
              <button
                type="button"
                onClick={onClose}
                disabled={save.isPending}
                className="px-4 py-2 text-sm rounded-lg bg-gray-100 text-gray-700 hover:bg-gray-200"
              >
                إغلاق
              </button>
              <button
                type="submit"
                disabled={!changed || save.isPending}
                className="px-4 py-2 text-sm rounded-lg bg-[#1c46a2] text-white disabled:opacity-50"
              >
                {save.isPending
                  ? "جارٍ الحفظ…"
                  : doc
                    ? "حفظ وإبلاغ العميل"
                    : "حفظ"}
              </button>
            </div>
          </form>
        )}
      </div>
    </Dialog>
  );
}
