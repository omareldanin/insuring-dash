import TextField from "@mui/material/TextField";
import Switch from "@mui/material/Switch";
import QrCodeIcon from "@mui/icons-material/QrCode2Outlined";
import LinkIcon from "@mui/icons-material/LinkOutlined";
import AccountBalanceIcon from "@mui/icons-material/AccountBalanceOutlined";
import LockIcon from "@mui/icons-material/LockOutlined";
import type { CompanyPaymentState } from "./company-payment";

/* ==================== UI ==================== */
function MethodCard({
  icon,
  title,
  description,
  enabled,
  onToggle,
  children,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
  enabled: boolean;
  onToggle: (value: boolean) => void;
  children: React.ReactNode;
}) {
  return (
    <div
      className={`rounded-xl border transition ${
        enabled
          ? "border-blue-500 bg-blue-50/40 ring-1 ring-blue-500"
          : "border-gray-200 bg-white"
      }`}>
      <label className="flex items-start gap-3 p-4 cursor-pointer">
        <span className={enabled ? "text-blue-600 mt-0.5" : "text-gray-500 mt-0.5"}>
          {icon}
        </span>
        <span className="flex-1">
          <span
            className={`block font-semibold text-sm ${
              enabled ? "text-blue-800" : "text-gray-800"
            }`}>
            {title}
          </span>
          <span className="block text-xs text-gray-500 mt-0.5">
            {description}
          </span>
        </span>
        <Switch
          checked={enabled}
          onChange={(e) => onToggle(e.target.checked)}
          inputProps={{ "aria-label": title }}
        />
      </label>
      {enabled && <div className="px-4 pb-4">{children}</div>}
    </div>
  );
}

export default function CompanyPaymentMethods({
  value,
  onChange,
}: {
  value: CompanyPaymentState;
  onChange: (next: CompanyPaymentState) => void;
}) {
  const set = <K extends keyof CompanyPaymentState>(
    key: K,
    v: CompanyPaymentState[K],
  ) => onChange({ ...value, [key]: v });
  const none = !value.upgEnabled && !value.linkEnabled && !value.bankEnabled;

  return (
    <div className="space-y-3">
      <MethodCard
        icon={<QrCodeIcon />}
        title="محفظة الشركة على UPG"
        description="QR وطلب دفع على محفظة العميل. الفلوس تتحول على حساب الشركة مباشرة ويتأكد الدفع تلقائيًا."
        enabled={value.upgEnabled}
        onToggle={(v) => set("upgEnabled", v)}>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <TextField
            label="رقم التاجر (Merchant ID)"
            fullWidth
            value={value.upgMerchantId}
            onChange={(e) => set("upgMerchantId", e.target.value)}
            slotProps={{ htmlInput: { dir: "ltr", maxLength: 18 } }}
          />
          <TextField
            label="رقم الطرفية (Terminal ID)"
            fullWidth
            value={value.upgTerminalId}
            onChange={(e) => set("upgTerminalId", e.target.value)}
            slotProps={{ htmlInput: { dir: "ltr", maxLength: 8 } }}
          />
          <TextField
            label="المفتاح السري (Secret Key)"
            type="password"
            autoComplete="new-password"
            fullWidth
            value={value.upgSecretKey}
            onChange={(e) => set("upgSecretKey", e.target.value)}
            placeholder={value.upgHasSecretKey ? "••••••••" : undefined}
            helperText={
              value.upgHasSecretKey
                ? "محفوظ ومشفّر. اتركه فارغًا للإبقاء عليه."
                : "المفتاح بصيغة hex كما أرسله البنك."
            }
            slotProps={{ htmlInput: { dir: "ltr" } }}
          />
          <TextField
            label="مفتاح الإشعارات (اختياري)"
            type="password"
            autoComplete="new-password"
            fullWidth
            value={value.upgNotificationKey}
            onChange={(e) => set("upgNotificationKey", e.target.value)}
            placeholder={value.upgHasNotificationKey ? "••••••••" : undefined}
            helperText={
              value.upgHasNotificationKey
                ? "محفوظ. اتركه فارغًا للإبقاء عليه."
                : "إن لم يُرسل البنك مفتاحًا منفصلًا يُستخدم المفتاح السري."
            }
            slotProps={{ htmlInput: { dir: "ltr" } }}
          />
        </div>
        <p className="flex items-center gap-1.5 text-[11px] text-gray-500 mt-3">
          <LockIcon sx={{ fontSize: 14 }} />
          المفاتيح تُحفظ مشفّرة ولا تُعرض مرة أخرى.
        </p>
      </MethodCard>

      <MethodCard
        icon={<LinkIcon />}
        title="رابط دفع الشركة"
        description="العميل يدفع من الرابط ثم يرسل صورة الإيصال أو رقم العملية، وتراجعه أنت من صفحة المدفوعات."
        enabled={value.linkEnabled}
        onToggle={(v) => set("linkEnabled", v)}>
        <TextField
          label="رابط الدفع"
          placeholder="https://..."
          fullWidth
          value={value.paymentLink}
          onChange={(e) => set("paymentLink", e.target.value)}
          slotProps={{ htmlInput: { dir: "ltr" } }}
        />
      </MethodCard>

      <MethodCard
        icon={<AccountBalanceIcon />}
        title="تحويل بنكي"
        description="العميل يحوّل على حساب الشركة ثم يرسل صورة التحويل أو رقم العملية، وتراجعه أنت من صفحة المدفوعات."
        enabled={value.bankEnabled}
        onToggle={(v) => set("bankEnabled", v)}>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <TextField
            label="اسم البنك"
            fullWidth
            value={value.bankName}
            onChange={(e) => set("bankName", e.target.value)}
          />
          <TextField
            label="رقم الحساب / IBAN"
            fullWidth
            value={value.accountNumber}
            onChange={(e) => set("accountNumber", e.target.value)}
            slotProps={{ htmlInput: { dir: "ltr" } }}
          />
        </div>
      </MethodCard>

      {none && (
        <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
          لم تفعّل أي طريقة دفع. لن يتمكن العميل من دفع وثائق هذه الشركة من
          التطبيق.
        </p>
      )}
    </div>
  );
}
