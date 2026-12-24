import { isAxiosError } from "axios";
import { api } from "../api/api";

export type PaymentStatus =
  | "CREATING"
  | "PENDING"
  | "SUCCEEDED"
  | "CANCELED"
  | "REVIEW";
export type PaymentProvider = "UPG" | "FLASH" | "PAYMENT_LINK" | "BANK_TRANSFER";
/** Paid directly to the company; the customer sends proof and an admin approves it. */
export const MANUAL_PROVIDERS: PaymentProvider[] = ["PAYMENT_LINK", "BANK_TRANSFER"];
export const isManualProvider = (provider: PaymentProvider) =>
  MANUAL_PROVIDERS.includes(provider);
export interface PaymentMethod {
  provider: PaymentProvider;
  type: "QR" | "PAYMENT_LINK" | "MANUAL";
  requestToPay: boolean;
  paymentLink?: string;
  bankName?: string;
  accountNumber?: string;
}
export interface PaymentView {
  id: string;
  documentId: number;
  renewalId: number | null;
  provider: PaymentProvider;
  status: PaymentStatus;
  amountCents: number;
  currency: string;
  /** Flash only. */
  paymentLink: string | null;
  /** UPG only: ISO QR payload, present while the QR can be paid. */
  qrCode: string | null;
  canRequestToPay: boolean;
  expiresAt: string | null;
  expired: boolean;
  paidAt: string | null;
  cancellationPending: boolean;
  /** Manual methods: what the customer sent and the decision. */
  proofImage: string | null;
  proofReference: string | null;
  submittedAt: string | null;
  reviewedAt: string | null;
  rejectionReason: string | null;
}
export interface AdminPayment extends PaymentView {
  providerStatus: string | null;
  flashOrderId: string | null;
  providerReference: string | null;
  networkReference: string | null;
  paidThrough: string | null;
  lastError: string | null;
  reviewReason: string | null;
  createdAt: string;
  updatedAt: string;
  cancelRequestedAt: string | null;
  canCancel: boolean;
  canSync: boolean;
  /** Manual proof waiting for approve / reject. */
  canReview: boolean;
  document: {
    id: number;
    documentNumber: string | null;
    insuranceType: string;
    user: { id: number; name: string; phone: string };
    company: { id: number; name: string };
  };
}
export interface PaymentDetail extends AdminPayment {
  renewal: {
    id: number;
    approvedStartDate: string | null;
    approvedEndDate: string | null;
  } | null;
  eventCount: number;
  events: Array<{
    id: string;
    transactionId: string;
    status: string;
    state: "RECEIVED" | "PROCESSED" | "REJECTED";
    lastError: string | null;
    receivedAt: string;
    processedAt: string | null;
  }>;
}
export interface PaymentFilters {
  page: number;
  size: number;
  status?: PaymentStatus;
  provider?: PaymentProvider;
  type?: "document" | "renewal";
  search?: string;
  documentId?: number;
  renewalId?: number;
  /** Manual proofs waiting for an admin decision. */
  needsReview?: boolean;
}
export interface PaymentsResponse {
  data: AdminPayment[];
  total: number;
  page: number;
  size: number;
  totalPages: number;
  counts: Record<PaymentStatus, number>;
  /** Manual proofs waiting for a decision (all payments, not only this filter). */
  awaitingReview: number;
  paymentsEnabled: boolean;
  methods: PaymentProvider[];
}
export type PaymentTarget = { documentId: number; renewalId?: number };
export interface TargetPaymentStatus {
  confirmed: boolean;
  paid: boolean;
  amountCents: number | null;
  currency: string;
  payment: PaymentView | null;
  methods: PaymentMethod[];
}
const targetPath = (target: PaymentTarget) =>
  target.renewalId
    ? `/payments/renewals/${target.renewalId}`
    : `/payments/documents/${target.documentId}`;

export const getPayments = async (
  params: PaymentFilters,
): Promise<PaymentsResponse> =>
  (await api.get("/payments/admin", { params })).data;
export const getPayment = async (id: string): Promise<PaymentDetail> =>
  (await api.get(`/payments/admin/${id}`)).data;
export const syncPayment = async (id: string): Promise<PaymentDetail> =>
  (await api.post(`/payments/admin/${id}/sync`)).data;
export const cancelPayment = async (id: string): Promise<PaymentView> =>
  (await api.post(`/payments/${id}/cancel`)).data;
/** Manual proof: the money arrived in the company's account. Activates the policy / renewal. */
export const approvePayment = async (id: string): Promise<PaymentDetail> =>
  (await api.post(`/payments/admin/${id}/approve`)).data;
/** Manual proof does not match a transfer. The reason is shown to the customer. */
export const rejectPayment = async (
  id: string,
  reason: string,
): Promise<PaymentDetail> =>
  (await api.post(`/payments/admin/${id}/reject`, { reason })).data;
export const getTargetPayment = async (
  target: PaymentTarget,
): Promise<TargetPaymentStatus> =>
  (await api.get(`${targetPath(target)}/status`)).data;
export const createCheckout = async (
  target: PaymentTarget,
  provider?: PaymentProvider,
): Promise<PaymentView> =>
  (await api.post(`${targetPath(target)}/checkout`, provider ? { provider } : {}))
    .data;
/** UPG: send a Tahweel push request for the open QR. */
export const requestToPay = async (
  id: string,
  mobileNumber?: string,
): Promise<{ sent: true; mobileNumber: string }> =>
  (
    await api.post(
      `/payments/${id}/request-to-pay`,
      mobileNumber ? { mobileNumber } : {},
    )
  ).data;

const knownMessages: Record<string, string> = {
  "This proof was already reviewed": "تمت مراجعة هذا الإثبات بالفعل.",
  "This policy is already paid": "هذه الوثيقة مدفوعة بالفعل.",
  "The approved amount changed after this proof was sent; reject it and ask for a new one":
    "تغيّر المبلغ المعتمد بعد إرسال هذا الإثبات. ارفضه واطلب من العميل إثباتًا جديدًا.",
  "A reason is required": "اكتب سبب الرفض.",
  "PAYMENT_SECRETS_KEY must be set to 64 hex characters before saving payment keys":
    "مفتاح تشفير المدفوعات (PAYMENT_SECRETS_KEY) غير مضبوط على الخادم، فلا يمكن حفظ مفتاح UPG.",
};

export function paymentError(error: unknown) {
  if (isAxiosError(error)) {
    const message = error.response?.data?.message;
    if (typeof message === "string" && knownMessages[message])
      return knownMessages[message];
    if (error.response?.status === 403)
      return "ليس لديك صلاحية لإدارة المدفوعات.";
    if (error.response?.status === 401)
      return "انتهت الجلسة. يرجى تسجيل الدخول مرة أخرى.";
    if (error.response?.status === 503)
      return "وسيلة الدفع غير متاحة حالياً. يرجى التحقق من إعدادات بوابة الدفع أو المحاولة لاحقاً.";
    if (error.response?.status === 429)
      return "تم إرسال طلب دفع مؤخراً. انتظر دقيقة ثم حاول مرة أخرى.";
    if (error.response?.status === 502)
      return "رفضت بوابة الدفع الطلب أو تعذر الوصول إليها. حاول مرة أخرى لاحقاً.";
    if (error.response?.status === 409)
      return "تغيرت حالة الطلب أو يحتاج إلى مراجعة. حدّث البيانات وتحقق من حالة الدفع والموافقة.";
    if (error.response?.status === 404)
      return "تعذر العثور على بيانات الدفع. تحقق من نشر تحديثات خدمة الدفع.";
    if (error.response?.status === 400)
      return "تحقق من البيانات المدخلة وحاول مرة أخرى.";
  }
  return "تعذر إتمام الطلب. يرجى المحاولة مرة أخرى.";
}
