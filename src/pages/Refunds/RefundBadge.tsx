import { CheckCircle2, Clock, XCircle } from "lucide-react";
import {
  REFUND_STATUS_LABELS,
  type RefundStatus,
} from "../../services/refunds";

const STYLE: Record<RefundStatus, { tone: string; icon: typeof Clock }> = {
  processing: { tone: "text-amber-800 bg-amber-50 ring-amber-200", icon: Clock },
  confirmed: { tone: "text-green-800 bg-green-50 ring-green-200", icon: CheckCircle2 },
  canceled: { tone: "text-red-800 bg-red-50 ring-red-200", icon: XCircle },
};

export default function RefundBadge({ status }: { status: RefundStatus }) {
  const { tone, icon: Icon } = STYLE[status] ?? STYLE.processing;
  return (
    <span
      className={`inline-flex items-center gap-1 px-3 py-1 text-xs font-medium rounded-full ring-1 ring-inset whitespace-nowrap w-fit ${tone}`}
    >
      <Icon size={13} />
      {REFUND_STATUS_LABELS[status] ?? status}
    </span>
  );
}
