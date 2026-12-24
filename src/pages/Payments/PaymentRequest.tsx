import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { Copy, RefreshCw } from "lucide-react";
import toast from "react-hot-toast";
import {
  createCheckout,
  getTargetPayment,
  isManualProvider,
  paymentError,
} from "../../services/payments";
import { fileUrl } from "../Documents/document-status";
import type {
  PaymentProvider,
  PaymentTarget,
} from "../../services/payments";
import { copyPaymentLink, money, providerLabels } from "./payment-format";
import PaymentBadge from "./PaymentBadge";
import PaymentQr from "./PaymentQr";
import "./Payments.css";

export default function PaymentRequest({ target }: { target: PaymentTarget }) {
  const client = useQueryClient();
  const [chosen, setChosen] = useState<PaymentProvider | null>(null);
  const query = useQuery({
    queryKey: ["payment-target", target],
    queryFn: () => getTargetPayment(target),
    refetchInterval: 15000,
    retry: 1,
  });
  const checkout = useMutation({
    mutationFn: (provider?: PaymentProvider) =>
      createCheckout(target, provider),
    onSuccess: (payment) =>
      toast.success(
        payment.qrCode
          ? "رمز QR للدفع جاهز"
          : payment.paymentLink
            ? "رابط الدفع جاهز"
            : "تم تحديث طلب الدفع. تابع حالته أدناه.",
      ),
    onError: (error) => toast.error(paymentError(error)),
    onSettled: async () => {
      await Promise.all([
        client.invalidateQueries({ queryKey: ["payment-target", target] }),
        client.invalidateQueries({ queryKey: ["payments"] }),
      ]);
    },
  });
  const status = query.data;
  const payment = status?.payment;
  const allMethods = status?.methods ?? [];
  // Staff can start an online checkout; manual methods are paid by the customer, who sends proof.
  const methods = allMethods.filter((m) => !isManualProvider(m.provider));
  const manualMethods = allMethods.filter((m) => isManualProvider(m.provider));
  const manualPayment = !!payment && isManualProvider(payment.provider);
  const provider =
    (chosen && methods.some((m) => m.provider === chosen) ? chosen : null) ??
    (payment?.status === "CREATING" ? payment.provider : null) ??
    methods[0]?.provider;
  const canCreate =
    status?.confirmed &&
    status.amountCents &&
    !status.paid &&
    (!payment ||
      payment.status === "CANCELED" ||
      payment.status === "CREATING");
  return (
    <div className="payment-request" dir="rtl">
      {query.isPending && <p role="status">جارٍ تحميل حالة الدفع…</p>}
      {query.isError && (
        <p className="payment-notice payment-error" role="alert">
          {paymentError(query.error)}
        </p>
      )}
      {status && (
        <>
          <div className="payments-header">
            <strong>
              {status.amountCents
                ? money(status.amountCents, status.currency)
                : "لم يعتمد مبلغ الدفع بعد"}
            </strong>
            {payment ? (
              <PaymentBadge payment={payment} />
            ) : (
              <span className="payments-subtitle">
                {status.paid ? "تم الدفع" : "لا يوجد طلب دفع"}
              </span>
            )}
          </div>
          {!status.confirmed && (
            <p className="payments-subtitle">
              اعتمد الوثيقة أو التجديد وحدد قيمة القسط قبل إنشاء رابط الدفع.
            </p>
          )}
          {status.confirmed && !status.amountCents && !status.paid && (
            <p className="payment-notice">
              هذا الطلب معتمد بدون مبلغ دفع. أعد اعتماده من قائمة الوثائق أو
              التجديدات مع تحديد قيمة القسط.
            </p>
          )}
          {payment?.expired &&
            !status.paid &&
            payment.status !== "CANCELED" &&
            (payment.provider === "UPG" ? (
              <p className="payment-notice">
                انتهت صلاحية رمز QR. سيُتاح إنشاء رمز جديد تلقائياً خلال دقائق
                بعد التأكد من عدم الدفع.
              </p>
            ) : (
              <p className="payment-notice">
                انتهت صلاحية الرابط. راجع العملية وألغِ الطلب لدى Flash قبل
                إنشاء رابط جديد.
              </p>
            ))}
          {manualPayment && payment.status === "PENDING" && (
            <div className="payment-notice">
              أرسل العميل إثبات دفع ({providerLabels[payment.provider]})
              {payment.proofReference ? ` برقم عملية ${payment.proofReference}` : ""}.
              راجعه واقبله أو ارفضه من سجل المدفوعات.
              {payment.proofImage && (
                <>
                  {" "}
                  <a
                    href={fileUrl(payment.proofImage)}
                    target="_blank"
                    rel="noreferrer"
                  >
                    عرض الصورة
                  </a>
                </>
              )}
            </div>
          )}
          {manualPayment &&
            payment.status === "CANCELED" &&
            payment.rejectionReason &&
            !status.paid && (
              <p className="payment-notice">
                تم رفض آخر إثبات أرسله العميل: {payment.rejectionReason}
              </p>
            )}
          {payment?.status === "REVIEW" && (
            <p className="payment-notice">
              تحتاج العملية إلى مراجعة. افتح سجل المدفوعات للاطلاع على التفاصيل.
            </p>
          )}
          {payment?.paymentLink && !query.isError && (
            <div className="payment-link">
              <input
                aria-label="رابط الدفع"
                value={payment.paymentLink}
                dir="ltr"
                readOnly
              />
              <button
                className="payment-btn"
                onClick={() => copyPaymentLink(payment.paymentLink!)}
              >
                <Copy size={15} />
                نسخ الرابط
              </button>
            </div>
          )}
          {payment?.qrCode && !query.isError && (
            <PaymentQr payment={payment} />
          )}
          {!!canCreate && !allMethods.length && (
            <p className="payment-notice">
              لم تُضبط أي طريقة دفع لشركة هذه الوثيقة. أضفها من صفحة تعديل
              الشركة.
            </p>
          )}
          {!!canCreate && !methods.length && manualMethods.length > 0 && (
            <p className="payments-subtitle">
              هذه الشركة تقبل{" "}
              {manualMethods.map((m) => providerLabels[m.provider]).join(" أو ")}{" "}
              فقط. يرسل العميل إثبات الدفع من التطبيق وتراجعه من سجل المدفوعات.
            </p>
          )}
          {!!canCreate && methods.length > 1 && (
            <fieldset className="payment-methods">
              <legend className="payments-subtitle">وسيلة الدفع</legend>
              {methods.map((method) => (
                <label key={method.provider}>
                  <input
                    type="radio"
                    name={`provider-${target.documentId}-${target.renewalId ?? 0}`}
                    checked={provider === method.provider}
                    onChange={() => setChosen(method.provider)}
                  />
                  {providerLabels[method.provider]}
                </label>
              ))}
            </fieldset>
          )}
          <div className="payment-actions mt-4">
            {!!canCreate && !!provider && (
              <button
                className="payment-btn payment-btn-primary"
                disabled={checkout.isPending || query.isError}
                onClick={() => checkout.mutate(provider)}
              >
                {checkout.isPending
                  ? "جارٍ الإنشاء…"
                  : payment?.status === "CREATING"
                    ? "إعادة محاولة الإنشاء"
                    : provider === "UPG"
                      ? "إنشاء رمز QR للدفع"
                      : "إنشاء رابط دفع"}
              </button>
            )}
            <Link
              className="payment-btn"
              to={`/payments?${target.renewalId ? `renewalId=${target.renewalId}` : `documentId=${target.documentId}`}`}
            >
              سجل المدفوعات
            </Link>
          </div>
          <p className="payments-subtitle">
            {methods.length
              ? "يُسجّل دفع UPG تلقائياً بعد تأكيد البنك. "
              : ""}
            {manualMethods.length
              ? "التحويل البنكي والرابط يُسجّلان بعد قبولك للإثبات. "
              : ""}
            {target.renewalId ? "تبدأ تغطية التجديد بعد تأكيد الدفع." : ""}
          </p>
        </>
      )}
      <button
        className="payment-btn mt-3"
        disabled={query.isFetching}
        onClick={() => query.refetch()}
      >
        <RefreshCw size={14} />
        تحديث الحالة
      </button>
    </div>
  );
}
