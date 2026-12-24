import type { DocumentRenew } from "../../services/documents";
import { formatDate } from "../Documents/document-status";
import { renewalLabels, renewalStage, type RenewalStage } from "./renewal-status";

const tones: Record<RenewalStage, string> = {
  awaiting_approval: "text-amber-800 bg-amber-50 ring-amber-200",
  needs_reapproval: "text-orange-800 bg-orange-50 ring-orange-200",
  awaiting_payment: "text-blue-800 bg-blue-50 ring-blue-200",
  paid: "text-green-800 bg-green-50 ring-green-200",
};

export default function RenewalBadge({ renewal }: { renewal: DocumentRenew }) {
  const stage = renewalStage(renewal);
  return (
    <span className="inline-flex flex-col gap-0.5">
      <span
        className={`inline-flex items-center px-3 py-1 text-xs font-medium rounded-full ring-1 ring-inset whitespace-nowrap w-fit ${tones[stage]}`}
        title={
          stage === "needs_reapproval"
            ? "اعتُمد التجديد بدون مبلغ قسط؛ أعد اعتماده ليتمكن العميل من الدفع"
            : undefined
        }
      >
        {renewalLabels[stage]}
      </span>
      {stage === "paid" && renewal.paidAt && (
        <span className="text-[11px] text-gray-400">
          {formatDate(renewal.paidAt)}
        </span>
      )}
    </span>
  );
}
