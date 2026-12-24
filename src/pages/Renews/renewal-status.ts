import type { DocumentRenew } from "../../services/documents";
import { localIsoDate } from "../Documents/document-status";

export type RenewalStage =
  | "awaiting_approval"
  | "needs_reapproval"
  | "awaiting_payment"
  | "paid";

export function renewalStage(r: DocumentRenew): RenewalStage {
  if (r.paid) return "paid";
  if (!r.confirmed) return "awaiting_approval";
  return r.approvedAmountCents ? "awaiting_payment" : "needs_reapproval";
}

export const renewalLabels: Record<RenewalStage, string> = {
  awaiting_approval: "بانتظار الاعتماد",
  needs_reapproval: "يحتاج إعادة اعتماد",
  awaiting_payment: "بانتظار الدفع",
  paid: "تم الدفع والتجديد",
};

/** Renewal approval defaults: start at the current end date, one year, last premium. */
export function renewalDefaults(
  r: DocumentRenew & {
    insuranceDocument: NonNullable<DocumentRenew["insuranceDocument"]>;
  },
) {
  const doc = r.insuranceDocument;
  const minStart = doc.endDate ? localIsoDate(new Date(doc.endDate)) : undefined;
  const start = r.approvedStartDate
    ? new Date(r.approvedStartDate)
    : doc.endDate && new Date(doc.endDate) > new Date()
      ? new Date(doc.endDate)
      : new Date();
  let end = r.approvedEndDate ? new Date(r.approvedEndDate) : null;
  if (!end || end <= start) {
    end = new Date(start);
    end.setFullYear(end.getFullYear() + 1);
  }
  const cents = r.approvedAmountCents ?? doc.approvedAmountCents;
  return {
    minStart,
    defaults: {
      documentNumber: "",
      startDate: localIsoDate(start),
      endDate: localIsoDate(end),
      value: cents != null ? (cents / 100).toFixed(2) : "",
    },
  };
}
