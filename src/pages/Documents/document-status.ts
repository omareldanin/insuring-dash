import { baseURL } from "../../api/api";

// Document lifecycle helpers shared by the documents list and details pages.

export type LifecycleKey =
  | "awaiting_approval"
  | "needs_reapproval"
  | "awaiting_payment"
  | "active"
  | "expiring"
  | "expired";

export type LifecycleDoc = {
  confirmed: boolean;
  paid: boolean;
  approvedAmountCents?: number | null;
  endDate?: string | Date | null;
};

export const EXPIRING_DAYS = 30;
const DAY = 86400000;

export function daysUntil(date?: string | Date | null) {
  if (!date) return null;
  return Math.ceil((new Date(date).getTime() - Date.now()) / DAY);
}

export function documentLifecycle(doc: LifecycleDoc): LifecycleKey {
  if (!doc.paid) {
    if (!doc.confirmed) return "awaiting_approval";
    return doc.approvedAmountCents ? "awaiting_payment" : "needs_reapproval";
  }
  const days = daysUntil(doc.endDate);
  if (days === null) return "active";
  if (days < 0) return "expired";
  return days <= EXPIRING_DAYS ? "expiring" : "active";
}

export const lifecycleLabels: Record<LifecycleKey, string> = {
  awaiting_approval: "بانتظار الاعتماد",
  needs_reapproval: "يحتاج إعادة اعتماد",
  awaiting_payment: "بانتظار الدفع",
  active: "سارية",
  expiring: "تنتهي قريباً",
  expired: "منتهية",
};

/** Price calculated when the customer requested the document (EGP), before admin approval. */
export function requestedPrice(doc: {
  carInfo?: { finalPrice?: number } | null;
  lifeInfo?: { finalPrice?: number } | null;
  healthInfo?: { totalPrice?: number } | null;
}): number | null {
  const value =
    doc.carInfo?.finalPrice ??
    doc.lifeInfo?.finalPrice ??
    doc.healthInfo?.totalPrice;
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

export const egp = (value: number) =>
  new Intl.NumberFormat("ar-EG", {
    style: "currency",
    currency: "EGP",
    maximumFractionDigits: 2,
  }).format(value);

// ── Dates ────────────────────────────────────────────────────────────────

const TZ = "Africa/Cairo";
const dateFmt = new Intl.DateTimeFormat("ar-EG", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: TZ,
});
const relative = new Intl.RelativeTimeFormat("ar-EG", { numeric: "auto" });
const dayUnits = new Intl.NumberFormat("ar-EG", {
  style: "unit",
  unit: "day",
  unitDisplay: "long",
});

/** "١١ نوفمبر ٢٠٢٦" — readable instead of "١١‏/١١‏/٢٠٢٦". */
export function formatDate(date?: string | Date | null) {
  return date ? dateFmt.format(new Date(date)) : "—";
}

/** "خلال ٥ أيام" / "غدًا" / "قبل ٣ أيام" / "خلال ٤ أشهر" (Arabic plural rules via Intl). */
export function relativeDays(days: number) {
  return Math.abs(days) >= 60
    ? relative.format(Math.round(days / 30), "month")
    : relative.format(days, "day");
}

export function formatDayCount(days: number) {
  return dayUnits.format(days);
}

/** Whole days between two dates (end - start). */
export function daysBetween(start: string | Date, end: string | Date) {
  return Math.round(
    (new Date(end).getTime() - new Date(start).getTime()) / DAY,
  );
}

/** Share of the coverage period already elapsed, 0–100. */
export function coverageProgress(
  start?: string | Date | null,
  end?: string | Date | null,
) {
  if (!start || !end) return null;
  const s = new Date(start).getTime();
  const e = new Date(end).getTime();
  if (!(e > s)) return null;
  return Math.min(100, Math.max(0, ((Date.now() - s) / (e - s)) * 100));
}

/** yyyy-mm-dd in local time (toISOString would give yesterday's date after midnight in Cairo). */
export function localIsoDate(date: Date) {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}


/** Absolute URL for a stored upload path, or undefined when the file is missing. */
export function fileUrl(path?: string | null) {
  if (!path) return undefined;
  return baseURL.replace(/\/$/, "") + "/" + path.replace(/^\//, "");
}

/** Approval form defaults: existing dates (else today → +1 year), and the approved or requested price. */
export function approvalDefaults(doc: {
  documentNumber?: string | null;
  approvedAmountCents?: number | null;
  startDate?: string | Date | null;
  endDate?: string | Date | null;
  carInfo?: { finalPrice?: number } | null;
  lifeInfo?: { finalPrice?: number } | null;
  healthInfo?: { totalPrice?: number } | null;
}) {
  const start = doc.startDate ? new Date(doc.startDate) : new Date();
  let end = doc.endDate ? new Date(doc.endDate) : null;
  if (!end || end <= start) {
    end = new Date(start);
    end.setFullYear(end.getFullYear() + 1);
  }
  const price = requestedPrice(doc);
  return {
    documentNumber: doc.documentNumber ?? "",
    startDate: localIsoDate(start),
    endDate: localIsoDate(end),
    value:
      doc.approvedAmountCents != null
        ? (doc.approvedAmountCents / 100).toFixed(2)
        : price && price >= 5
          ? price.toFixed(2)
          : "",
  };
}
