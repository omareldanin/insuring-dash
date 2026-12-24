import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link, Navigate, useSearchParams } from "react-router-dom";
import { CreditCard, RefreshCw, Search } from "lucide-react";
import { useAuth } from "../../store/authStore";
import { getPayments, paymentError } from "../../services/payments";
import type { PaymentFilters, PaymentStatus } from "../../services/payments";
import PaymentDetails from "./PaymentDetails";
import {
  dateTime,
  money,
  providerLabels,
  statusLabels,
} from "./payment-format";
import PaymentBadge from "./PaymentBadge";
import "./Payments.css";

function positive(value: string | null) {
  const n = Number(value);
  return Number.isSafeInteger(n) && n > 0 && n <= 2147483647 ? n : undefined;
}
export default function Payments() {
  const { role } = useAuth();
  return role === "ADMIN" ? <PaymentsPage /> : <Navigate to="/home" replace />;
}
function PaymentsPage() {
  const [params, setParams] = useSearchParams();
  const [selected, setSelected] = useState<string | null>(null);
  const status = params.get("status") as PaymentStatus | null;
  const type = params.get("type");
  const provider = params.get("provider");
  const needsReview = params.get("review") === "1";
  const filters: PaymentFilters = {
    page: Math.min(positive(params.get("page")) || 1, 1000000),
    size: 20,
    status: status && Object.hasOwn(statusLabels, status) ? status : undefined,
    type: type === "document" || type === "renewal" ? type : undefined,
    provider:
      provider && Object.hasOwn(providerLabels, provider)
        ? (provider as PaymentFilters["provider"])
        : undefined,
    needsReview: needsReview || undefined,
    search: params.get("search")?.slice(0, 120) || undefined,
    documentId: positive(params.get("documentId")),
    renewalId: positive(params.get("renewalId")),
  };
  const query = useQuery({
    queryKey: ["payments", "list", filters],
    queryFn: () => getPayments(filters),
    refetchInterval: 30000,
    retry: 1,
  });
  const data = query.data;
  function change(key: string, value: string) {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    if (key !== "page") next.delete("page");
    setParams(next);
  }
  const cards = [
    { label: "إجمالي العمليات", count: data?.total, className: "" },
    {
      label: "عمليات مدفوعة",
      count: data?.counts.SUCCEEDED,
      className: "success",
    },
    {
      label: "بانتظار الدفع أو الإنشاء",
      count: data ? data.counts.PENDING + data.counts.CREATING : undefined,
      className: "",
    },
    { label: "تحتاج مراجعة", count: data?.counts.REVIEW, className: "review" },
  ];
  const awaiting = data?.awaitingReview ?? 0;
  return (
    <div className="payments-page" dir="rtl">
      <div className="payments-header">
        <div>
          <h1>إدارة المدفوعات</h1>
          <p className="payments-subtitle">
            متابعة أقساط الوثائق والتجديدات: UPG، وإثباتات التحويل البنكي وروابط الشركات
            {data?.methods?.length
              ? ` · المفعّل حالياً: ${data.methods.map((m) => providerLabels[m]).join("، ")}`
              : ""}
          </p>
        </div>
        <button
          className="payment-btn"
          disabled={query.isFetching}
          onClick={() => query.refetch()}
        >
          <RefreshCw size={16} />
          {query.isFetching ? "جارٍ التحديث…" : "تحديث القائمة"}
        </button>
      </div>
      <div className="payments-stats">
        {cards.map((card) => (
          <div key={card.label} className={`payments-stat ${card.className}`}>
            <span>{card.label}</span>
            <strong>
              {query.isError
                ? "—"
                : (card.count?.toLocaleString("ar-EG") ?? "—")}
            </strong>
          </div>
        ))}
      </div>
      {awaiting > 0 && !needsReview && (
        <button
          type="button"
          className="payment-notice payment-review-banner"
          onClick={() => {
            const next = new URLSearchParams();
            next.set("review", "1");
            setParams(next);
          }}
        >
          {awaiting.toLocaleString("ar-EG")}{" "}
          {awaiting === 1 ? "إثبات دفع ينتظر" : "إثباتات دفع تنتظر"} مراجعتك
          (تحويل بنكي / رابط الشركة) · عرض
        </button>
      )}
      {needsReview && (
        <p className="payment-notice">
          تعرض القائمة إثباتات الدفع التي تنتظر القبول أو الرفض. افتح التفاصيل
          لمراجعة الصورة ورقم العملية.
        </p>
      )}
      <p className="payments-subtitle mb-4">
        الأعداد حسب الفلاتر الحالية وتشمل محاولات الدفع الملغاة. تبدأ العملية
        بعد إنشاء رابط أو رمز QR للدفع لوثيقة أو تجديد معتمد.
      </p>
      {data && !data.paymentsEnabled && (
        <div className="payment-notice">
          الدفع الإلكتروني (UPG / Flash) غير مفعّل على الخادم حالياً. يستطيع
          العملاء الدفع بالتحويل البنكي أو رابط الشركة إن وُجد، وتراجع
          إثباتاتهم من هنا.
        </div>
      )}
      <div className="payments-card">
        <form
          className="payments-filters"
          onSubmit={(event) => {
            event.preventDefault();
            change(
              "search",
              String(
                new FormData(event.currentTarget).get("search") || "",
              ).trim(),
            );
          }}
        >
          <label className="payments-search">
            البحث
            <input
              key={filters.search || ""}
              name="search"
              defaultValue={filters.search || ""}
              maxLength={120}
              placeholder="اسم العميل، الهاتف، رقم الوثيقة أو مرجع الدفع"
            />
          </label>
          <label>
            حالة الدفع
            <select
              value={filters.status || ""}
              onChange={(event) => change("status", event.target.value)}
            >
              <option value="">جميع الحالات</option>
              {Object.entries(statusLabels).map(([key, label]) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <label>
            وسيلة الدفع
            <select
              value={filters.provider || ""}
              onChange={(event) => change("provider", event.target.value)}
            >
              <option value="">جميع الوسائل</option>
              {Object.entries(providerLabels).map(([key, label]) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <label>
            نوع الاستحقاق
            <select
              value={filters.type || ""}
              onChange={(event) => change("type", event.target.value)}
            >
              <option value="">الوثائق والتجديدات</option>
              <option value="document">إصدار وثيقة</option>
              <option value="renewal">تجديد</option>
            </select>
          </label>
          <button className="payment-btn payment-btn-primary" type="submit">
            <Search size={15} />
            بحث
          </button>
          {params.size > 0 && (
            <button
              className="payment-btn"
              type="button"
              onClick={() => {
                setParams({});
              }}
            >
              مسح الفلاتر
            </button>
          )}
        </form>
        {(filters.documentId || filters.renewalId) && (
          <p className="payments-subtitle px-5">
            سجل{" "}
            {filters.renewalId
              ? `التجديد #${filters.renewalId}`
              : `الوثيقة #${filters.documentId}`}
          </p>
        )}
        {query.isError ? (
          <div className="payment-state" role="alert">
            <p>{paymentError(query.error)}</p>
            <button
              className="payment-btn mt-3"
              onClick={() => query.refetch()}
            >
              إعادة المحاولة
            </button>
          </div>
        ) : query.isPending ? (
          <div className="payment-state" role="status">
            جارٍ تحميل المدفوعات…
          </div>
        ) : data?.data.length ? (
          <div className="payments-table-wrap">
            <table className="payments-table">
              <thead>
                <tr>
                  <th>العميل</th>
                  <th>الوثيقة / الاستحقاق</th>
                  <th>المبلغ</th>
                  <th>حالة الدفع</th>
                  <th>تاريخ الإنشاء</th>
                  <th>الإجراء</th>
                </tr>
              </thead>
              <tbody>
                {data.data.map((payment) => (
                  <tr key={payment.id}>
                    <td>
                      <strong>{payment.document.user.name}</strong>
                      <small>
                        <bdi>{payment.document.user.phone}</bdi>
                      </small>
                    </td>
                    <td>
                      <Link to={`/documents/${payment.documentId}`}>
                        {payment.document.documentNumber ||
                          `#${payment.documentId}`}
                      </Link>
                      <small>
                        {payment.renewalId
                          ? `تجديد #${payment.renewalId}`
                          : "إصدار وثيقة"}{" "}
                        · {payment.document.company.name}
                      </small>
                    </td>
                    <td className="whitespace-nowrap font-semibold">
                      {money(payment.amountCents, payment.currency)}
                      <small className="block">
                        {providerLabels[payment.provider] ?? payment.provider}
                      </small>
                    </td>
                    <td>
                      <PaymentBadge payment={payment} />
                      {payment.lastError && payment.status !== "REVIEW" && (
                        <small>يوجد تنبيه في تفاصيل العملية</small>
                      )}
                    </td>
                    <td>{dateTime(payment.createdAt)}</td>
                    <td>
                      <button
                        className="payment-btn"
                        onClick={() => setSelected(payment.id)}
                        aria-label={`تفاصيل دفع ${payment.document.documentNumber || payment.documentId}`}
                      >
                        التفاصيل
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="payment-state">
            <CreditCard size={38} />
            <h2>لا توجد عمليات دفع</h2>
            <p>
              {params.size
                ? "جرّب تغيير الفلاتر أو البحث بكلمات أخرى."
                : "ستظهر العمليات هنا بعد إنشاء روابط الدفع للوثائق المعتمدة."}
            </p>
            <Link className="payment-btn mt-4" to="/documents">
              الانتقال إلى الوثائق
            </Link>
          </div>
        )}
        <div className="payments-pagination">
          <span>
            {data
              ? `${data.total.toLocaleString("ar-EG")} عملية · صفحة ${filters.page} من ${Math.max(data.totalPages, 1)}`
              : "—"}
          </span>
          <div className="payment-actions">
            <button
              className="payment-btn"
              disabled={filters.page <= 1 || query.isFetching}
              onClick={() => change("page", String(filters.page - 1))}
            >
              السابق
            </button>
            <button
              className="payment-btn"
              disabled={
                !data ||
                filters.page >= data.totalPages ||
                query.isFetching ||
                query.isError
              }
              onClick={() => change("page", String(filters.page + 1))}
            >
              التالي
            </button>
          </div>
        </div>
      </div>
      {selected && (
        <PaymentDetails
          key={selected}
          id={selected}
          onClose={() => setSelected(null)}
        />
      )}
    </div>
  );
}
