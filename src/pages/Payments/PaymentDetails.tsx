import { Dialog } from "@mui/material";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { Copy, RefreshCw, X } from "lucide-react";
import { useState } from "react";
import toast from "react-hot-toast";
import {
  approvePayment,
  cancelPayment,
  getPayment,
  isManualProvider,
  paymentError,
  rejectPayment,
  syncPayment,
} from "../../services/payments";
import { fileUrl } from "../Documents/document-status";
import {
  copyPaymentLink,
  dateTime,
  eventLabels,
  money,
  providerLabels,
  reviewMessage,
  statusLabels,
} from "./payment-format";
import PaymentBadge from "./PaymentBadge";
import PaymentQr from "./PaymentQr";
import type { PaymentStatus } from "../../services/payments";

export default function PaymentDetails({
  id,
  onClose,
}: {
  id: string;
  onClose: () => void;
}) {
  const client = useQueryClient();
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [confirmApprove, setConfirmApprove] = useState(false);
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState("");
  const detail = useQuery({
    queryKey: ["payments", "detail", id],
    queryFn: () => getPayment(id),
    refetchInterval: 15000,
    retry: 1,
  });
  const payment = detail.data;
  const action = useMutation({
    mutationFn: (kind: "sync" | "cancel") =>
      kind === "sync" ? syncPayment(id) : cancelPayment(id),
    onSuccess: (updated, kind) => {
      setConfirmCancel(false);
      if (kind === "cancel")
        toast.success(
          updated.status === "CANCELED"
            ? "تم إلغاء طلب الدفع"
            : updated.paidAt
              ? "تم تأكيد الدفع؛ لا يمكن إلغاء الطلب المدفوع"
              : updated.provider === "UPG"
                ? "تم إيقاف رمز QR. يُلغى نهائياً بعد انتهاء صلاحيته والتأكد من عدم الدفع."
                : "تم تسجيل طلب الإلغاء. بانتظار تأكيد Flash.",
        );
      else
        toast.success(
          "تم التحقق من بوابة الدفع. راجع الحالة الحالية وأي تنبيه ظاهر.",
        );
    },
    onError: (error) => toast.error(paymentError(error)),
    onSettled: async () => {
      await Promise.all(
        ["payments", "payment-target", "documents", "document", "renews"].map(
          (key) => client.invalidateQueries({ queryKey: [key] }),
        ),
      );
    },
  });
  // Bank transfer / payment link: the admin checks the proof against the company's account.
  const review = useMutation({
    mutationFn: (
      input: { kind: "approve" } | { kind: "reject"; reason: string },
    ) =>
      input.kind === "approve"
        ? approvePayment(id)
        : rejectPayment(id, input.reason),
    onSuccess: (_updated, input) => {
      setConfirmApprove(false);
      setRejecting(false);
      setReason("");
      toast.success(
        input.kind === "approve"
          ? "تم قبول الدفع وتفعيل الوثيقة"
          : "تم رفض الإثبات وإبلاغ العميل بالسبب",
      );
    },
    onError: (error) => toast.error(paymentError(error)),
    onSettled: async () => {
      await Promise.all(
        ["payments", "payment-target", "documents", "document", "renews"].map(
          (key) => client.invalidateQueries({ queryKey: [key] }),
        ),
      );
    },
  });
  const busy = action.isPending || review.isPending;
  const manual = !!payment && isManualProvider(payment.provider);
  return (
    <Dialog
      open
      onClose={() => {
        if (!busy) onClose();
      }}
      fullWidth
      maxWidth="md"
      aria-labelledby="payment-detail-title"
      dir="rtl"
    >
      <div className="payment-detail">
        <div className="payments-header">
          <h2 id="payment-detail-title">تفاصيل عملية الدفع</h2>
          <button
            className="payment-btn"
            aria-label="إغلاق التفاصيل"
            disabled={busy}
            onClick={onClose}
          >
            <X size={18} />
          </button>
        </div>
        {detail.isPending && (
          <div className="payment-state" role="status">
            جارٍ تحميل تفاصيل العملية…
          </div>
        )}
        {detail.isError && (
          <div className="payment-notice payment-error" role="alert">
            {paymentError(detail.error)}{" "}
            <button className="payment-btn" onClick={() => detail.refetch()}>
              إعادة المحاولة
            </button>
          </div>
        )}
        {payment && (
          <>
            <p className="payment-ref" dir="ltr">
              {payment.id}
            </p>
            <div className="payments-header">
              <strong className="text-2xl">
                {money(payment.amountCents, payment.currency)}
              </strong>
              <PaymentBadge payment={payment} />
            </div>
            {(payment.reviewReason || payment.lastError) && (
              <div className="payment-notice" role="status">
                {reviewMessage(payment.reviewReason || payment.lastError)}
                {payment.reviewReason && (
                  <p>
                    أوقف النظام المعالجة التلقائية لهذه العملية. استخدم مراجع
                    الدفع أدناه عند التواصل مع {providerLabels[payment.provider]}.
                  </p>
                )}
                <div className="payment-ref" dir="ltr">
                  {payment.reviewReason || payment.lastError}
                </div>
              </div>
            )}
            {payment.cancellationPending && (
              <div className="payment-notice">
                {payment.provider === "UPG"
                  ? "تم إيقاف رمز QR. لا يمكن إلغاؤه لدى UPG؛ ستصبح العملية «ملغي» بعد انتهاء صلاحيته والتأكد من عدم الدفع."
                  : "طلب الإلغاء قيد التنفيذ. لن تتغير حالة الدفع إلى «ملغي» قبل تأكيد Flash."}
              </div>
            )}
            {manual && (
              <section className="payment-proof" aria-label="إثبات الدفع">
                <h3>إثبات الدفع من العميل</h3>
                <div className="payment-proof-body">
                  {payment.proofImage ? (
                    <a
                      className="payment-proof-image"
                      href={fileUrl(payment.proofImage)}
                      target="_blank"
                      rel="noreferrer"
                      title="فتح الصورة بالحجم الكامل"
                    >
                      <img
                        src={fileUrl(payment.proofImage)}
                        alt="صورة إيصال الدفع"
                      />
                    </a>
                  ) : (
                    <div className="payment-proof-empty">لم يرفع العميل صورة</div>
                  )}
                  <dl>
                    <div>
                      <dt>رقم العملية</dt>
                      <dd dir="ltr">{payment.proofReference || "—"}</dd>
                    </div>
                    <div>
                      <dt>تاريخ الإرسال</dt>
                      <dd>{dateTime(payment.submittedAt)}</dd>
                    </div>
                    <div>
                      <dt>تاريخ المراجعة</dt>
                      <dd>{dateTime(payment.reviewedAt)}</dd>
                    </div>
                  </dl>
                </div>
                {payment.rejectionReason && (
                  <p className="payment-notice">
                    سبب الرفض (ظهر للعميل): {payment.rejectionReason}
                  </p>
                )}
                {payment.canReview && (
                  <p className="payments-subtitle">
                    تأكد أن مبلغ {money(payment.amountCents, payment.currency)}{" "}
                    وصل إلى حساب {payment.document.company.name} قبل القبول.
                    القبول يفعّل {payment.renewalId ? "التجديد" : "الوثيقة"}{" "}
                    فورًا.
                  </p>
                )}
              </section>
            )}
            <dl className="payment-detail-grid">
              <div>
                <dt>العميل</dt>
                <dd>{payment.document.user.name}</dd>
              </div>
              <div>
                <dt>الهاتف</dt>
                <dd>
                  <bdi>{payment.document.user.phone}</bdi>
                </dd>
              </div>
              <div>
                <dt>الوثيقة</dt>
                <dd>
                  <Link to={`/documents/${payment.documentId}`}>
                    {payment.document.documentNumber ||
                      `#${payment.documentId}`}
                  </Link>
                </dd>
              </div>
              <div>
                <dt>شركة التأمين</dt>
                <dd>{payment.document.company.name}</dd>
              </div>
              <div>
                <dt>نوع الاستحقاق</dt>
                <dd>
                  {payment.renewalId
                    ? `تجديد #${payment.renewalId}`
                    : "إصدار وثيقة"}
                </dd>
              </div>
              <div>
                <dt>وسيلة الدفع</dt>
                <dd>{providerLabels[payment.provider]}</dd>
              </div>
              {!manual && (
                <div>
                  <dt>مرجع {payment.provider === "UPG" ? "UPG" : "Flash"}</dt>
                  <dd dir="ltr">
                    {(payment.provider === "UPG"
                      ? payment.providerReference
                      : payment.flashOrderId) || "لم يصدر بعد"}
                  </dd>
                </div>
              )}
              {payment.provider === "UPG" && payment.paidThrough && (
                <div>
                  <dt>تم الدفع عبر</dt>
                  <dd dir="ltr">{payment.paidThrough}</dd>
                </div>
              )}
              {payment.provider === "UPG" && payment.networkReference && (
                <div>
                  <dt>مرجع الشبكة</dt>
                  <dd dir="ltr">{payment.networkReference}</dd>
                </div>
              )}
              <div>
                <dt>تاريخ إنشاء الطلب</dt>
                <dd>{dateTime(payment.createdAt)}</dd>
              </div>
              <div>
                <dt>تاريخ تأكيد الدفع</dt>
                <dd>{dateTime(payment.paidAt)}</dd>
              </div>
              {!manual && (
                <div>
                  <dt>
                    {payment.provider === "UPG"
                      ? "انتهاء صلاحية رمز QR"
                      : "انتهاء صلاحية الرابط"}
                  </dt>
                  <dd>{dateTime(payment.expiresAt)}</dd>
                </div>
              )}
              <div>
                <dt>آخر تحديث</dt>
                <dd>{dateTime(payment.updatedAt)}</dd>
              </div>
              {payment.renewal && (
                <>
                  <div>
                    <dt>بداية التغطية المعتمدة</dt>
                    <dd>{dateTime(payment.renewal.approvedStartDate)}</dd>
                  </div>
                  <div>
                    <dt>نهاية التغطية المعتمدة</dt>
                    <dd>{dateTime(payment.renewal.approvedEndDate)}</dd>
                  </div>
                </>
              )}
            </dl>
            {payment.paymentLink && !detail.isError && (
              <div className="payment-link">
                <input
                  readOnly
                  aria-label="رابط الدفع"
                  dir="ltr"
                  value={payment.paymentLink}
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
            {payment.qrCode && !detail.isError && (
              <PaymentQr payment={payment} />
            )}
            {manual ? (
              payment.canReview && (
                <div className="payment-actions">
                  <button
                    className="payment-btn payment-btn-primary"
                    disabled={busy || detail.isError}
                    onClick={() => setConfirmApprove(true)}
                  >
                    قبول الدفع وتفعيل {payment.renewalId ? "التجديد" : "الوثيقة"}
                  </button>
                  <button
                    className="payment-btn payment-btn-danger"
                    disabled={busy || detail.isError}
                    onClick={() => setRejecting(true)}
                  >
                    رفض الإثبات
                  </button>
                </div>
              )
            ) : (
            <div className="payment-actions">
              <button
                className="payment-btn payment-btn-primary"
                disabled={busy || !payment.canSync || detail.isError}
                onClick={() => action.mutate("sync")}
              >
                <RefreshCw size={15} />
                {busy && action.variables === "sync"
                  ? "جارٍ التحقق…"
                  : `التحقق من ${payment.provider === "UPG" ? "UPG" : "Flash"}`}
              </button>
              {payment.canCancel && (
                <button
                  className="payment-btn payment-btn-danger"
                  disabled={busy || detail.isError}
                  onClick={() => setConfirmCancel(true)}
                >
                  إلغاء طلب الدفع
                </button>
              )}
            </div>
            )}
            {!manual && (
            <>
            <h3>
              إشعارات الدفع{" "}
              <span className="payment-ref">({payment.eventCount})</span>
            </h3>
            <p className="payments-subtitle">
              جميع الأوقات بتوقيت القاهرة. الإشعارات الأحدث أولاً.
            </p>
            {payment.events.length === 0 ? (
              <p className="payments-subtitle">
                لم تصل إشعارات لهذه العملية بعد. يمكن تأكيد الدفع أيضاً عبر
                التحقق المباشر من بوابة الدفع.
              </p>
            ) : (
              <ul className="payment-events">
                {payment.events.map((event) => (
                  <li key={event.id}>
                    <div className="payments-header">
                      <strong>
                        {statusLabels[
                          event.status.toUpperCase() as PaymentStatus
                        ] ||
                          eventLabels[event.status.toUpperCase()] ||
                          event.status}{" "}
                        ·{" "}
                        {
                          {
                            RECEIVED: "بانتظار المعالجة",
                            PROCESSED: "تمت المعالجة",
                            REJECTED: "مرفوض",
                          }[event.state]
                        }
                      </strong>
                      <time>{dateTime(event.receivedAt)}</time>
                    </div>
                    <p className="payment-ref" dir="ltr">
                      {event.transactionId}
                    </p>
                    {event.lastError && (
                      <p>
                        {reviewMessage(event.lastError)}{" "}
                        <bdi className="payment-ref">{event.lastError}</bdi>
                      </p>
                    )}
                  </li>
                ))}
              </ul>
            )}
            {payment.eventCount > payment.events.length && (
              <p className="payments-subtitle">
                يتم عرض أحدث {payment.events.length} إشعاراً من أصل{" "}
                {payment.eventCount}.
              </p>
            )}
            </>
            )}
          </>
        )}
      </div>
      <Dialog
        open={confirmApprove}
        onClose={() => {
          if (!busy) setConfirmApprove(false);
        }}
        maxWidth="xs"
        fullWidth
        dir="rtl"
        aria-labelledby="approve-payment-title"
      >
        <div className="payment-detail">
          <h2 id="approve-payment-title">قبول الدفع؟</h2>
          <p className="payments-subtitle">
            سيتم تسجيل {payment ? money(payment.amountCents, payment.currency) : ""}{" "}
            كمدفوع وتفعيل {payment?.renewalId ? "التجديد" : "الوثيقة"} للعميل.
            لا يمكن التراجع عن هذه الخطوة.
          </p>
          <div className="payment-actions mt-5">
            <button
              className="payment-btn payment-btn-primary"
              disabled={busy}
              onClick={() => review.mutate({ kind: "approve" })}
            >
              {review.isPending ? "جارٍ القبول…" : "تأكيد القبول"}
            </button>
            <button
              className="payment-btn"
              disabled={busy}
              onClick={() => setConfirmApprove(false)}
            >
              رجوع
            </button>
          </div>
        </div>
      </Dialog>
      <Dialog
        open={rejecting}
        onClose={() => {
          if (!busy) setRejecting(false);
        }}
        maxWidth="xs"
        fullWidth
        dir="rtl"
        aria-labelledby="reject-payment-title"
      >
        <form
          className="payment-detail"
          onSubmit={(event) => {
            event.preventDefault();
            if (reason.trim())
              review.mutate({ kind: "reject", reason: reason.trim() });
          }}
        >
          <h2 id="reject-payment-title">رفض إثبات الدفع</h2>
          <p className="payments-subtitle">
            سيظهر السبب للعميل في التطبيق، ويمكنه إرسال إثبات جديد.
          </p>
          <label className="payment-reason">
            سبب الرفض
            <textarea
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              maxLength={500}
              rows={3}
              required
              autoFocus
              placeholder="مثال: لم يصل تحويل بهذا الرقم، أو الصورة غير واضحة"
            />
          </label>
          <div className="payment-actions mt-5">
            <button
              className="payment-btn payment-btn-danger"
              type="submit"
              disabled={busy || !reason.trim()}
            >
              {review.isPending ? "جارٍ الرفض…" : "رفض وإبلاغ العميل"}
            </button>
            <button
              className="payment-btn"
              type="button"
              disabled={busy}
              onClick={() => setRejecting(false)}
            >
              رجوع
            </button>
          </div>
        </form>
      </Dialog>
      <Dialog
        open={confirmCancel}
        onClose={() => {
          if (!busy) setConfirmCancel(false);
        }}
        maxWidth="xs"
        fullWidth
        dir="rtl"
        aria-labelledby="cancel-payment-title"
      >
        <div className="payment-detail">
          <h2 id="cancel-payment-title">إلغاء طلب الدفع؟</h2>
          <p className="payments-subtitle">
            {payment?.provider === "UPG"
              ? "سيتم إيقاف عرض رمز QR. لا تدعم UPG إلغاء الرمز، لذا يبقى قابلاً للدفع حتى انتهاء صلاحيته؛ إذا دُفع خلال ذلك سيُسجَّل الدفع. يمكن إنشاء رمز جديد بعد انتهاء الصلاحية والتأكد من عدم الدفع."
              : "سيتم طلب إلغاء هذه العملية من Flash وإيقاف استخدام رابطها. تظل الوثيقة معتمدة ويمكن إنشاء طلب دفع جديد بعد تأكيد الإلغاء."}
          </p>
          <div className="payment-actions mt-5">
            <button
              className="payment-btn payment-btn-danger"
              disabled={busy}
              onClick={() => action.mutate("cancel")}
            >
              {busy ? "جارٍ طلب الإلغاء…" : "تأكيد إلغاء الدفع"}
            </button>
            <button
              className="payment-btn"
              disabled={busy}
              onClick={() => setConfirmCancel(false)}
            >
              رجوع
            </button>
          </div>
        </div>
      </Dialog>
    </Dialog>
  );
}
