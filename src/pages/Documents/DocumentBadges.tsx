import { CheckCircle2, XCircle, FileText, Clock } from "lucide-react";
import type { InsuranceType } from "../../services/plans";
import {
  daysUntil,
  documentLifecycle,
  lifecycleLabels,
  relativeDays,
  formatDate,
  formatDayCount,
  daysBetween,
  coverageProgress,
  egp,
  requestedPrice,
  EXPIRING_DAYS,
  type LifecycleDoc,
  type LifecycleKey,
} from "./document-status";

// نوع التأمين كنص
export function getInsuranceTypeLabel(document: {
  insuranceType: InsuranceType;
  healthInfo?: { groupName?: string } | null;
}) {
  if (document.insuranceType === "HEALTH") {
    return document.healthInfo?.groupName ? "صحي جماعي" : "صحي";
  }
  if (document.insuranceType === "CAR") return "سيارات";
  return "حياه";
}

// شارة حالة التأكيد
export function ConfirmBadge({ confirmed }: { confirmed: boolean }) {
  return (
    <span
      className={`inline-flex items-center gap-1 px-3 py-1 text-xs font-medium rounded-full w-fit ${
        confirmed ? "text-green-700 bg-green-50" : "text-red-700 bg-red-50"
      }`}>
      {confirmed ? <CheckCircle2 size={14} /> : <XCircle size={14} />}
      {confirmed ? "تم التأكيد" : "لم يتم التأكيد"}
    </span>
  );
}

// شارة رقم الوثيقة
export function DocumentNumberBadge({ number }: { number?: string | null }) {
  if (!number) {
    return (
      <span className="inline-flex items-center gap-1 px-3 py-1 text-xs font-medium text-amber-700 bg-amber-50 rounded-full w-fit">
        <Clock size={14} /> قيد الانتظار
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 px-3 py-1 text-xs font-medium text-indigo-700 bg-indigo-50 rounded-full w-fit">
      <FileText size={14} /> {number}
    </span>
  );
}

// شارة التواريخ
export function DateBadge({
  date,
  tone,
}: {
  date?: string | Date | null;
  tone: "blue" | "purple";
}) {
  if (!date) {
    return (
      <span className="px-3 py-1 text-xs font-medium text-gray-500 bg-gray-100 rounded-full">
        قيد الانتظار
      </span>
    );
  }
  const tones = {
    blue: "text-blue-700 bg-blue-50",
    purple: "text-purple-700 bg-purple-50",
  };
  return (
    <span
      className={`px-3 py-1 text-xs font-medium rounded-full ${tones[tone]}`}>
      {new Date(date).toLocaleDateString("ar-EG")}
    </span>
  );
}

// ── Lifecycle badge (helpers in ./document-status) ───────────────────────
const lifecycleTones: Record<LifecycleKey, string> = {
  awaiting_approval: "text-amber-800 bg-amber-50 ring-amber-200",
  needs_reapproval: "text-orange-800 bg-orange-50 ring-orange-200",
  awaiting_payment: "text-blue-800 bg-blue-50 ring-blue-200",
  active: "text-green-800 bg-green-50 ring-green-200",
  expiring: "text-yellow-800 bg-yellow-50 ring-yellow-300",
  expired: "text-red-800 bg-red-50 ring-red-200",
};

export function LifecycleBadge({ doc }: { doc: LifecycleDoc }) {
  const key = documentLifecycle(doc);
  const days = daysUntil(doc.endDate);
  return (
    <span
      className={`inline-flex items-center gap-1 px-3 py-1 text-xs font-medium rounded-full ring-1 ring-inset whitespace-nowrap w-fit ${lifecycleTones[key]}`}
      title={
        key === "needs_reapproval"
          ? "اعتُمدت الوثيقة بدون مبلغ قسط؛ أعد اعتمادها مع تحديد القسط ليتمكن العميل من الدفع"
          : undefined
      }
    >
      {lifecycleLabels[key]}
      {key === "expiring" && days !== null && (
        <span className="opacity-80">· {relativeDays(days)}</span>
      )}
    </span>
  );
}


// ── Coverage period: from/to dates, elapsed bar and remaining time ───────
export function CoverageDates({ doc }: { doc: LifecycleDoc & {
  startDate?: string | Date | null;
} }) {
  const { startDate, endDate } = doc;
  if (!startDate && !endDate)
    return <span className="text-xs text-gray-400">تُحدَّد عند الاعتماد</span>;

  const toEnd = daysUntil(endDate);
  const toStart = daysUntil(startDate);
  const progress = doc.paid ? coverageProgress(startDate, endDate) : null;
  const total =
    startDate && endDate ? daysBetween(startDate, endDate) : null;

  let note: string;
  let tone = "text-gray-500";
  let bar = "bg-green-500";
  if (!doc.paid) {
    note = "تبدأ التغطية بعد الدفع";
    tone = "text-gray-400";
  } else if (toStart !== null && toStart > 0) {
    note = `تبدأ ${relativeDays(toStart)}`;
  } else if (toEnd === null) {
    note = "سارية";
  } else if (toEnd < 0) {
    note = `انتهت ${relativeDays(toEnd)}`;
    tone = "text-red-600";
    bar = "bg-red-500";
  } else if (toEnd <= EXPIRING_DAYS) {
    note = `تنتهي ${relativeDays(toEnd)}`;
    tone = "text-yellow-700 font-medium";
    bar = "bg-yellow-500";
  } else {
    note = `تنتهي ${relativeDays(toEnd)}`;
  }

  return (
    <div
      className="min-w-[170px] text-xs"
      title={total !== null ? `مدة التغطية: ${formatDayCount(total)}` : undefined}
    >
      <dl
        className={`grid grid-cols-[auto_1fr] gap-x-2 gap-y-0.5 m-0 ${
          doc.paid ? "text-gray-700" : "text-gray-500"
        }`}
      >
        <dt className="text-gray-400">من</dt>
        <dd className="m-0 whitespace-nowrap">{formatDate(startDate)}</dd>
        <dt className="text-gray-400">إلى</dt>
        <dd className="m-0 whitespace-nowrap">{formatDate(endDate)}</dd>
      </dl>
      {progress !== null && (
        <div
          className="mt-1.5 h-1.5 rounded-full bg-gray-100 overflow-hidden"
          role="progressbar"
          aria-label="المنقضي من مدة التغطية"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(progress)}
        >
          <div className={`h-full rounded-full ${bar}`} style={{ width: `${progress}%` }} />
        </div>
      )}
      <span className={`block mt-1 ${tone}`}>{note}</span>
    </div>
  );
}

// ── Context shown in the approval dialog ─────────────────────────────────
export function ApprovalSummary({
  doc,
}: {
  doc: {
    insuranceType: InsuranceType;
    user: { name: string };
    company: { name: string };
    healthInfo?: { groupName?: string; totalPrice?: number } | null;
    carInfo?: { finalPrice?: number } | null;
    lifeInfo?: { finalPrice?: number } | null;
  };
}) {
  const price = requestedPrice(doc);
  return (
    <dl className="grid grid-cols-2 gap-2 m-0">
      <div>
        <dt className="text-xs text-gray-500">العميل</dt>
        <dd className="m-0 font-medium">{doc.user.name}</dd>
      </div>
      <div>
        <dt className="text-xs text-gray-500">الشركة</dt>
        <dd className="m-0">{doc.company.name}</dd>
      </div>
      <div>
        <dt className="text-xs text-gray-500">النوع</dt>
        <dd className="m-0">{getInsuranceTypeLabel(doc)}</dd>
      </div>
      <div>
        <dt className="text-xs text-gray-500">السعر المطلوب</dt>
        <dd className="m-0">{price != null ? egp(price) : "—"}</dd>
      </div>
    </dl>
  );
}
