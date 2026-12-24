import { isManualProvider } from "../../services/payments";
import type { PaymentView } from "../../services/payments";
import { statusLabels } from "./payment-format";

function label(payment: PaymentView) {
  if (isManualProvider(payment.provider)) {
    if (payment.status === "PENDING") return "بانتظار مراجعة الإثبات";
    if (payment.status === "CANCELED")
      return payment.rejectionReason ? "مرفوض" : "سحبه العميل";
  }
  return statusLabels[payment.status];
}

export default function PaymentBadge({ payment }: { payment: PaymentView }) {
  const awaitingReview =
    isManualProvider(payment.provider) && payment.status === "PENDING";
  return (
    <span
      className={`payment-badge payment-badge-${awaitingReview ? "review" : payment.status.toLowerCase()}`}
    >
      <span aria-hidden="true">●</span> {label(payment)}
      {payment.cancellationPending
        ? " · جارٍ الإلغاء"
        : payment.expired && payment.status === "PENDING"
          ? payment.provider === "UPG"
            ? " · انتهت صلاحية رمز QR"
            : " · انتهت صلاحية الرابط"
          : ""}
    </span>
  );
}
