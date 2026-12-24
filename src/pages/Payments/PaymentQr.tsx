import { useMemo, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { Copy, Download, Send } from "lucide-react";
import toast from "react-hot-toast";
import { qrMatrix } from "../../vendor/qrcode";
import { paymentError, requestToPay } from "../../services/payments";
import type { PaymentView } from "../../services/payments";
import { copyPaymentLink, dateTime } from "./payment-format";

const QUIET = 4;

/** UPG QR (Tahweel / mVisa) with copy, download and Tahweel request-to-pay actions. */
export default function PaymentQr({ payment }: { payment: PaymentView }) {
  const code = payment.qrCode ?? "";
  const [mobile, setMobile] = useState("");
  const matrix = useMemo(() => {
    try {
      return code ? qrMatrix(code, "M") : null;
    } catch {
      return null;
    }
  }, [code]);
  const r2p = useMutation({
    mutationFn: () => requestToPay(payment.id, mobile.trim() || undefined),
    onSuccess: (result) =>
      toast.success(`تم إرسال طلب الدفع إلى المحفظة ${result.mobileNumber}`),
    onError: (error) => toast.error(paymentError(error)),
  });
  if (!code) return null;
  const size = (matrix?.length ?? 0) + QUIET * 2;
  const path = matrix
    ?.flatMap((row, y) =>
      row.map((dark, x) =>
        dark ? `M${x + QUIET} ${y + QUIET}h1v1h-1z` : "",
      ),
    )
    .join("");

  function download() {
    if (!matrix) return;
    const scale = 10;
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = size * scale;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = "#000";
    matrix.forEach((row, y) =>
      row.forEach((dark, x) => {
        if (dark)
          ctx.fillRect((x + QUIET) * scale, (y + QUIET) * scale, scale, scale);
      }),
    );
    const link = document.createElement("a");
    link.href = canvas.toDataURL("image/png");
    link.download = `payment-${payment.documentId}${payment.renewalId ? `-renewal-${payment.renewalId}` : ""}.png`;
    link.click();
  }

  return (
    <div className="payment-qr">
      {matrix ? (
        <svg
          role="img"
          aria-label="رمز QR للدفع عبر المحفظة"
          viewBox={`0 0 ${size} ${size}`}
          width={220}
          height={220}
          shapeRendering="crispEdges"
        >
          <rect width={size} height={size} fill="#fff" />
          <path d={path} fill="#000" />
        </svg>
      ) : (
        <p className="payment-notice">تعذر عرض رمز QR. انسخ الرمز وأرسله.</p>
      )}
      <div>
        <p className="payments-subtitle">
          امسح الرمز من أي تطبيق محفظة يدعم تحويل/InstaPay (Tahweel).
          {payment.expiresAt && <> صالح حتى {dateTime(payment.expiresAt)}.</>}
        </p>
        <div className="payment-actions">
          {matrix && (
            <button className="payment-btn" onClick={download}>
              <Download size={15} />
              تنزيل الصورة
            </button>
          )}
          <button
            className="payment-btn"
            onClick={() => copyPaymentLink(code, "رمز QR")}
          >
            <Copy size={15} />
            نسخ نص الرمز
          </button>
        </div>
        {payment.canRequestToPay && (
          <form
            className="payment-link mt-3"
            onSubmit={(event) => {
              event.preventDefault();
              r2p.mutate();
            }}
          >
            <input
              aria-label="رقم المحفظة"
              dir="ltr"
              inputMode="tel"
              maxLength={20}
              placeholder="رقم المحفظة (افتراضياً رقم العميل)"
              value={mobile}
              onChange={(event) => setMobile(event.target.value)}
            />
            <button
              className="payment-btn payment-btn-primary"
              type="submit"
              disabled={r2p.isPending}
            >
              <Send size={15} />
              {r2p.isPending ? "جارٍ الإرسال…" : "إرسال طلب دفع للمحفظة"}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
