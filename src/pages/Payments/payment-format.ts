import toast from "react-hot-toast";
import type {
  PaymentProvider,
  PaymentStatus,
} from "../../services/payments";

export const providerLabels: Record<PaymentProvider, string> = {
  UPG: "UPG (QR / محافظ)",
  FLASH: "Flash",
  PAYMENT_LINK: "رابط دفع الشركة",
  BANK_TRANSFER: "تحويل بنكي",
};
export const eventLabels: Record<string, string> = {
  NOTIFIED: "إشعار من UPG",
  REFUNDED: "استرداد مبلغ (يحتاج مراجعة)",
};

export const statusLabels: Record<PaymentStatus, string> = {
  CREATING: "جارٍ إنشاء الطلب",
  PENDING: "بانتظار الدفع",
  SUCCEEDED: "تم الدفع",
  CANCELED: "ملغي",
  REVIEW: "يحتاج مراجعة",
};
export const money = (cents: number, currency = "EGP") =>
  new Intl.NumberFormat("ar-EG", {
    style: "currency",
    currency,
    minimumFractionDigits: 2,
  }).format(cents / 100);
export const dateTime = (value: string | null) =>
  value
    ? new Date(value).toLocaleString("ar-EG", {
        dateStyle: "medium",
        timeStyle: "short",
        timeZone: "Africa/Cairo",
      })
    : "—";
const reasons: Record<string, string> = {
  FLASH_UNAVAILABLE: "تعذر الاتصال بـ Flash. سيعيد النظام المحاولة تلقائياً.",
  UPG_UNAVAILABLE: "تعذر الاتصال بـ UPG. سيعيد النظام المحاولة تلقائياً.",
  GATEWAY_DISABLED:
    "وسيلة الدفع الخاصة بهذه العملية غير مفعّلة حالياً. لن تتم متابعتها حتى إعادة تفعيلها.",
  HTTP_ERROR: "أعادت بوابة الدفع خطأ. سيعيد النظام المحاولة تلقائياً.",
  INVALID_RESPONSE: "استجابة غير متوقعة من بوابة الدفع. ستتم إعادة المحاولة.",
  QR_REJECTED: "رفضت UPG إنشاء رمز QR. تحقق من بيانات التاجر والطرفية.",
  INVALID_QR_RESPONSE: "لم تُرجع UPG رمز QR صالحاً.",
  QR_REFERENCE_MISMATCH: "مرجع رمز QR المُرجع من UPG لا يطابق العملية.",
  STATUS_REJECTED: "تعذر الاستعلام عن حالة الدفع لدى UPG. ستتم إعادة المحاولة.",
  PAID_AMOUNT_MISMATCH:
    "المبلغ المدفوع لدى UPG لا يطابق المبلغ المعتمد. راجع العملية مع البنك.",
  CONFIGURATION_MISMATCH:
    "إعدادات بوابة الدفع الحالية (رقم التاجر أو رقم الطرفية أو رابط البوابة) تغيّرت بعد إنشاء هذه العملية، فلا يمكن الاستعلام عنها. تواصل مع المسؤول التقني.",
  ORDER_NOT_FOUND_RETRY_SAME_ID:
    "لم يتأكد إنشاء الطلب لدى Flash بعد. ستتم إعادة المحاولة بنفس المرجع.",
  ORDER_DETAILS_MISMATCH: "تفاصيل الطلب لدى بوابة الدفع لا تطابق سجل الدفع.",
  MERCHANT_REFERENCE_MISMATCH:
    "مرجع التاجر الذي أعادته UPG لا يطابق هذه العملية. راجع العملية مع البنك قبل اعتبارها مدفوعة.",
  CURRENCY_REQUIRES_SIGNED_WEBHOOK: "بانتظار إشعار دفع موثّق لتأكيد العملة.",
  REFUND_REQUIRES_REVIEW:
    "أبلغت بوابة الدفع عن استرداد مبلغ. الاسترداد غير مفعّل في النظام؛ راجع العملية مع البنك قبل اتخاذ إجراء على التغطية.",
  CANCELED_ORDER_REPORTED_SUCCESS:
    "ورد دفع ناجح لطلب سبق إلغاؤه أو انتهت صلاحيته. يجب مراجعته مع بوابة الدفع.",
  CANCELED_ORDER_REOPENED:
    "أعيد فتح طلب ملغي لدى بوابة الدفع. يجب مراجعته.",
  DUPLICATE_SUCCESS_REQUIRES_REVIEW:
    "يوجد دفع آخر لنفس الاستحقاق. راجع العملية لتجنب احتساب المبلغ مرتين.",
  APPROVAL_CHANGED: "بيانات الموافقة الحالية لا تطابق طلب الدفع.",
  RENEWAL_DATES_MISSING: "تواريخ التغطية المعتمدة للتجديد غير مكتملة.",
  UNEXPECTED_PAYMENT_LINK: "رابط الدفع الذي أعادته Flash غير صالح.",
};
export const reviewMessage = (code: string | null) =>
  code
    ? (reasons[code] ?? "تحتاج العملية إلى التحقق من حالة الطلب لدى بوابة الدفع.")
    : null;
export async function copyPaymentLink(link: string, label = "رابط الدفع") {
  try {
    await navigator.clipboard.writeText(link);
    toast.success(`تم نسخ ${label}`);
  } catch {
    toast.error("تعذر النسخ. يمكنك نسخ الرابط الظاهر يدوياً.");
  }
}
