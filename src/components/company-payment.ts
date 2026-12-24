// Company payment methods form state, shared by Add / Edit company.

export type CompanyPaymentState = {
  // The company's own UPG account: QR and wallet payments settle there, confirmed automatically.
  upgEnabled: boolean;
  upgMerchantId: string;
  upgTerminalId: string;
  /** Write-only. Empty = keep the stored key. */
  upgSecretKey: string;
  upgNotificationKey: string;
  upgHasSecretKey: boolean;
  upgHasNotificationKey: boolean;
  // Manual methods: the customer pays, then sends a screenshot or transaction number for review.
  linkEnabled: boolean;
  paymentLink: string;
  bankEnabled: boolean;
  bankName: string;
  accountNumber: string;
};

export const EMPTY_COMPANY_PAYMENT: CompanyPaymentState = {
  upgEnabled: false,
  upgMerchantId: "",
  upgTerminalId: "",
  upgSecretKey: "",
  upgNotificationKey: "",
  upgHasSecretKey: false,
  upgHasNotificationKey: false,
  linkEnabled: false,
  paymentLink: "",
  bankEnabled: false,
  bankName: "",
  accountNumber: "",
};

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function companyPaymentFromApi(c: any): CompanyPaymentState {
  return {
    upgEnabled: !!c?.upgEnabled,
    upgMerchantId: c?.upgMerchantId || "",
    upgTerminalId: c?.upgTerminalId || "",
    upgSecretKey: "",
    upgNotificationKey: "",
    upgHasSecretKey: !!c?.upgHasSecretKey,
    upgHasNotificationKey: !!c?.upgHasNotificationKey,
    linkEnabled: !!c?.paymentLink,
    paymentLink: c?.paymentLink || "",
    bankEnabled: !!(c?.bankName && c?.accountNumber),
    bankName: c?.bankName || "",
    accountNumber: c?.accountNumber || "",
  };
}

const isHexKey = (value: string) =>
  /^[0-9a-f]+$/i.test(value) && value.length % 2 === 0 && value.length >= 32;

/** First problem in the payment settings, in Arabic, or null. */
export function companyPaymentError(s: CompanyPaymentState): string | null {
  const merchantId = s.upgMerchantId.trim();
  const terminalId = s.upgTerminalId.trim();
  const secret = s.upgSecretKey.trim();
  const notification = s.upgNotificationKey.trim();
  if (s.upgEnabled || merchantId || terminalId) {
    if (merchantId.length < 11 || merchantId.length > 18)
      return "رقم التاجر (Merchant ID) في UPG يجب أن يكون من 11 إلى 18 حرفًا.";
    if (terminalId.length < 6 || terminalId.length > 8)
      return "رقم الطرفية (Terminal ID) في UPG يجب أن يكون من 6 إلى 8 أحرف.";
  }
  if (s.upgEnabled && !secret && !s.upgHasSecretKey)
    return "أدخل المفتاح السري (Secret Key) الخاص بحساب الشركة في UPG.";
  if (secret && !isHexKey(secret))
    return "المفتاح السري يجب أن يكون بصيغة hex كما أرسله البنك.";
  if (notification && !isHexKey(notification))
    return "مفتاح الإشعارات يجب أن يكون بصيغة hex كما أرسله البنك.";
  if (s.linkEnabled && !/^https?:\/\/\S+$/i.test(s.paymentLink.trim()))
    return "رابط الدفع يجب أن يبدأ بـ https://";
  if (s.bankEnabled && (!s.bankName.trim() || !s.accountNumber.trim()))
    return "أدخل اسم البنك ورقم الحساب.";
  return null;
}

/** Sends every payment field, so turning a method off clears it on the server. */
export function appendCompanyPayment(form: FormData, s: CompanyPaymentState) {
  form.append("paymentLink", s.linkEnabled ? s.paymentLink.trim() : "");
  form.append("bankName", s.bankEnabled ? s.bankName.trim() : "");
  form.append("accountNumber", s.bankEnabled ? s.accountNumber.trim() : "");
  form.append("upgEnabled", String(s.upgEnabled));
  form.append("upgMerchantId", s.upgMerchantId.trim());
  form.append("upgTerminalId", s.upgTerminalId.trim());
  if (s.upgSecretKey.trim()) form.append("upgSecretKey", s.upgSecretKey.trim());
  if (s.upgNotificationKey.trim())
    form.append("upgNotificationKey", s.upgNotificationKey.trim());
}

