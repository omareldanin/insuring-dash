import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Dialog } from "@mui/material";
import { useMutation } from "@tanstack/react-query";
import toast from "react-hot-toast";
import {
  CheckCircle2,
  CreditCard,
  Edit,
  Eye,
  FileText,
  Phone,
  Receipt,
  Unlink,
} from "lucide-react";
import Loading from "../../components/loading";
import { useDocumentsRenews } from "../../hooks/useDocuments";
import {
  confirmRenew,
  isPolicyFileError,
  policyFileError,
  type DocumentRenew,
  type RenewalStatus,
} from "../../services/documents";
import { queryClient } from "../../main";
import ConfirmDocumentModal, {
  type ConfirmDocumentForm,
} from "../Documents/ConfirmDocumentModal";
import PaymentRequest from "../Payments/PaymentRequest";
import { paymentError } from "../../services/payments";
import type { PaymentTarget } from "../../services/payments";
import { useAuth } from "../../store/authStore";
import { PolicyFileButton } from "../Documents/PolicyFile";
import { getInsuranceTypeLabel } from "../Documents/DocumentBadges";
import {
  daysUntil,
  egp,
  fileUrl,
  formatDate,
  relativeDays,
} from "../Documents/document-status";
import {
  ListFooter,
  ListHeader,
  ListState,
  SearchInput,
  StatusCards,
  type StatusCard,
} from "../../components/list/ListParts";
import { iconBtn, tableHeadRow, textBtn } from "../../components/list/styles";
import { useListParams } from "../../components/list/useListParams";
import RenewalBadge from "./RenewalBadge";
import { renewalDefaults, renewalStage } from "./renewal-status";

const STATUS_CARDS: StatusCard<RenewalStatus>[] = [
  {
    key: "awaiting_approval",
    label: "بانتظار الاعتماد",
    hint: "حدّد القسط ومدة التجديد",
    tone: "border-amber-300 text-amber-800",
  },
  {
    key: "awaiting_payment",
    label: "بانتظار الدفع",
    hint: "معتمدة ولم تُدفع",
    tone: "border-blue-300 text-blue-800",
  },
  {
    key: "paid",
    label: "تم التجديد",
    hint: "مدفوعة وطُبقت المدة الجديدة",
    tone: "border-green-300 text-green-800",
  },
];
const STATUS_KEYS = STATUS_CARDS.map((c) => c.key);

export default function DocumentsRenews() {
  const navigate = useNavigate();
  const { role } = useAuth();
  const isAdmin = role === "ADMIN";
  const list = useListParams();
  const statusParam = list.params.get("status") as RenewalStatus | null;
  const status =
    statusParam && STATUS_KEYS.includes(statusParam) ? statusParam : undefined;

  const { data, isLoading, isError, isFetching, refetch } = useDocumentsRenews({
    page: list.page,
    size: list.size,
    search: list.search,
    status,
  });
  const renewals = data?.data.data ?? [];
  const total = data?.data.total ?? 0;

  const [approving, setApproving] = useState<DocumentRenew | null>(null);
  const [paymentTarget, setPaymentTarget] = useState<PaymentTarget | null>(
    null,
  );

  const approve = useMutation({
    mutationFn: ({
      id,
      data,
      file,
    }: {
      id: number;
      data: ConfirmDocumentForm;
      file: File | null;
    }) => confirmRenew(id, data, file),
    onSuccess: (_, { file }) => {
      toast.success(
        file
          ? "تم اعتماد التجديد ورفع ملفه. تُطبَّق المدة الجديدة بعد تأكيد الدفع."
          : "تم اعتماد التجديد. تُطبَّق المدة الجديدة بعد تأكيد الدفع.",
      );
      setApproving(null);
      ["renews", "payment-target", "documents", "document"].forEach((key) =>
        queryClient.invalidateQueries({ queryKey: [key] }),
      );
    },
    onError: (error) =>
      toast.error(
        isPolicyFileError(error) ? policyFileError(error) : paymentError(error),
        { duration: 6000 },
      ),
  });

  const approvingDoc = approving?.insuranceDocument;
  const approval =
    approving && approvingDoc
      ? renewalDefaults({ ...approving, insuranceDocument: approvingDoc })
      : null;

  return (
    <div className="relative pb-10">
      <ListHeader
        title="طلبات التجديد"
        subtitle="اعتماد تجديد الوثائق ومتابعة دفع أقساطها"
        total={total}
        fetching={isFetching}
        onRefresh={() => refetch()}
      />

      <StatusCards
        cards={STATUS_CARDS}
        counts={data?.data.counts}
        active={status}
        allLabel="جميع الطلبات"
        onChange={(key) => list.change({ status: key })}
      />

      <div className="bg-white shadow-sm rounded-2xl overflow-hidden">
        <div className="border-b border-gray-100 p-4 flex flex-wrap items-center gap-3">
          <div className="w-full sm:w-80">
            <SearchInput
              value={list.search}
              onSearch={(search) => list.change({ search })}
              placeholder="اسم العميل، الهاتف، رقم الوثيقة أو # الطلب"
            />
          </div>
          {list.hasFilters && (
            <button
              onClick={list.reset}
              className="text-xs text-gray-500 hover:text-[#1c46a2]"
            >
              مسح الفلاتر
            </button>
          )}
        </div>

        {isLoading ? (
          <div className="py-16">
            <Loading />
          </div>
        ) : isError ? (
          <ListState kind="error" onRetry={() => refetch()} />
        ) : renewals.length === 0 ? (
          <ListState
            kind="empty"
            onClear={list.hasFilters ? list.reset : undefined}
          />
        ) : (
          <>
            <div
              className={`w-full overflow-auto px-2 transition-opacity ${isFetching ? "opacity-60" : ""}`}
            >
              <table className="min-w-[1050px] w-full text-sm text-right border-separate border-spacing-y-2">
                <thead>
                  <tr className={tableHeadRow}>
                    <th scope="col" className="px-4 py-3 font-medium rounded-r-lg">الطلب</th>
                    <th scope="col" className="px-4 py-3 font-medium">العميل</th>
                    <th scope="col" className="px-4 py-3 font-medium">الوثيقة</th>
                    <th scope="col" className="px-4 py-3 font-medium">التغطية الحالية</th>
                    <th scope="col" className="px-4 py-3 font-medium">التجديد</th>
                    <th scope="col" className="px-4 py-3 font-medium">الحالة</th>
                    <th scope="col" className="px-4 py-3 font-medium rounded-l-lg">
                      <span className="sr-only">الإجراءات</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {renewals.map((renewal) => {
                    const doc = renewal.insuranceDocument;
                    if (!doc)
                      return (
                        <tr
                          key={renewal.id}
                          className="bg-white text-gray-700 shadow-sm"
                        >
                          <td className="px-4 py-3 rounded-r-lg">
                            <span className="block font-semibold text-gray-800">
                              #{renewal.id}
                            </span>
                            <span className="block mt-1 text-xs text-gray-400">
                              {formatDate(renewal.createdAt)}
                            </span>
                          </td>
                          <td colSpan={4} className="px-4 py-3">
                            <span className="inline-flex items-center gap-1 text-xs text-orange-700">
                              <Unlink size={13} /> طلب تجديد غير مرتبط بأي
                              وثيقة
                            </span>
                          </td>
                          <td className="px-4 py-3">
                            <RenewalBadge renewal={renewal} />
                          </td>
                          <td className="px-4 py-3 rounded-l-lg" />
                        </tr>
                      );
                    const stage = renewalStage(renewal);
                    const docPaid = doc.confirmed && doc.paid;
                    const canApprove =
                      isAdmin &&
                      (stage === "awaiting_approval" ||
                        stage === "needs_reapproval");
                    const days = daysUntil(doc.endDate);
                    const docUrl = `/documents/${doc.id}`;
                    return (
                      <tr
                        key={renewal.id}
                        className="bg-white text-gray-700 shadow-sm hover:bg-slate-50 transition-colors"
                      >
                        <td className="px-4 py-3 rounded-r-lg">
                          <span className="block font-semibold text-gray-800">
                            #{renewal.id}
                          </span>
                          <span className="block mt-1 text-xs text-gray-400">
                            {formatDate(renewal.createdAt)}
                          </span>
                          {(renewal.paidImage || renewal.paidKey) && (
                            <a
                              href={fileUrl(renewal.paidImage) ?? undefined}
                              target="_blank"
                              rel="noreferrer"
                              title={
                                renewal.paidKey
                                  ? `رقم العملية: ${renewal.paidKey}`
                                  : "إيصال مرفوع من العميل"
                              }
                              className={`inline-flex items-center gap-1 mt-1 text-[11px] ${renewal.paidImage ? "text-[#1c46a2] hover:underline" : "text-gray-500 pointer-events-none"}`}
                            >
                              <Receipt size={12} /> إيصال العميل
                            </a>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <span className="block font-medium text-gray-800">
                            {doc.user.name}
                          </span>
                          <a
                            href={`tel:${doc.user.phone}`}
                            className="inline-flex items-center gap-1 mt-1 text-xs text-gray-500 hover:text-[#1c46a2]"
                          >
                            <Phone size={12} />
                            <bdi dir="ltr">{doc.user.phone}</bdi>
                          </a>
                        </td>
                        <td className="px-4 py-3">
                          <Link
                            to={docUrl}
                            className="inline-flex items-center gap-1.5 font-semibold text-gray-800 hover:text-[#1c46a2]"
                          >
                            <FileText size={14} className="text-gray-400" />
                            {doc.documentNumber ? (
                              <span dir="ltr">{doc.documentNumber}</span>
                            ) : (
                              <span className="font-normal text-gray-400">
                                #{doc.id}
                              </span>
                            )}
                          </Link>
                          <span className="block mt-1 text-xs text-gray-500">
                            {doc.company?.name} · {getInsuranceTypeLabel(doc)}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-xs whitespace-nowrap">
                          {doc.endDate ? (
                            <>
                              <span className="block text-gray-700">
                                حتى {formatDate(doc.endDate)}
                              </span>
                              {days !== null && (
                                <span
                                  className={
                                    days < 0
                                      ? "text-red-600"
                                      : days <= 30
                                        ? "text-yellow-700 font-medium"
                                        : "text-gray-400"
                                  }
                                >
                                  {days < 0 ? "انتهت" : "تنتهي"}{" "}
                                  {relativeDays(days)}
                                </span>
                              )}
                            </>
                          ) : (
                            <span className="text-gray-400">—</span>
                          )}
                          {!docPaid && (
                            <span className="block mt-1 text-orange-700">
                              الوثيقة الأصلية غير مدفوعة
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-xs whitespace-nowrap">
                          {renewal.approvedStartDate ? (
                            <>
                              {renewal.approvedAmountCents != null && (
                                <strong className="block text-sm text-gray-800 tabular-nums">
                                  {egp(renewal.approvedAmountCents / 100)}
                                </strong>
                              )}
                              <span className="block mt-0.5 text-gray-500">
                                {formatDate(renewal.approvedStartDate)} ←{" "}
                                {formatDate(renewal.approvedEndDate)}
                              </span>
                            </>
                          ) : (
                            <span className="text-gray-400">
                              تُحدَّد عند الاعتماد
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <RenewalBadge renewal={renewal} />
                        </td>
                        <td className="px-4 py-3 rounded-l-lg">
                          <div className="flex items-center justify-end gap-1.5">
                            {canApprove && (
                              <button
                                onClick={() => setApproving(renewal)}
                                disabled={!docPaid}
                                title={
                                  docPaid
                                    ? undefined
                                    : "يجب أن تكون الوثيقة الأصلية معتمدة ومدفوعة أولاً"
                                }
                                className={`${textBtn} bg-green-600 text-white hover:bg-green-700`}
                              >
                                <CheckCircle2 size={14} />
                                {stage === "needs_reapproval"
                                  ? "إعادة اعتماد"
                                  : "اعتماد"}
                              </button>
                            )}
                            {isAdmin && stage === "awaiting_payment" && (
                              <>
                                <button
                                  onClick={() =>
                                    setPaymentTarget({
                                      documentId: doc.id,
                                      renewalId: renewal.id,
                                    })
                                  }
                                  className={`${textBtn} bg-sky-600 text-white hover:bg-sky-700`}
                                >
                                  <CreditCard size={14} /> متابعة الدفع
                                </button>
                                <button
                                  onClick={() => setApproving(renewal)}
                                  className={`${iconBtn} text-gray-600 bg-gray-100 hover:bg-gray-200`}
                                  aria-label={`تعديل اعتماد التجديد #${renewal.id}`}
                                  title="تعديل الاعتماد"
                                >
                                  <Edit size={16} />
                                </button>
                              </>
                            )}
                            {renewal.confirmed && (
                              <PolicyFileButton
                                kind="renewal"
                                id={renewal.id}
                                info={renewal}
                                canUpload={isAdmin}
                              />
                            )}
                            <button
                              onClick={() => navigate(docUrl)}
                              className={`${iconBtn} text-blue-700 bg-blue-50 hover:bg-blue-100`}
                              aria-label={`تفاصيل الوثيقة ${doc.documentNumber || doc.id}`}
                              title="تفاصيل الوثيقة"
                            >
                              <Eye size={16} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <ListFooter
              page={list.page}
              size={list.size}
              total={total}
              totalPages={data?.data.totalPages ?? 1}
              onChange={list.change}
            />
          </>
        )}
      </div>

      {approving && approvingDoc && approval && (
        <ConfirmDocumentModal
          key={approving.id}
          open
          renewal
          editing={renewalStage(approving) === "awaiting_payment"}
          minStartDate={approval.minStart}
          defaults={approval.defaults}
          loading={approve.isPending}
          onClose={() => setApproving(null)}
          onSubmit={(form, file) =>
            approve.mutate({ id: approving.id, data: form, file })
          }
          currentPolicyFile={approving.policyFileName}
          summary={
            <dl className="grid grid-cols-2 gap-2 m-0">
              <div>
                <dt className="text-xs text-gray-500">العميل</dt>
                <dd className="m-0 font-medium">
                  {approvingDoc.user.name}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-gray-500">الوثيقة</dt>
                <dd className="m-0" dir="ltr">
                  {approvingDoc.documentNumber ||
                    `#${approvingDoc.id}`}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-gray-500">تنتهي التغطية الحالية</dt>
                <dd className="m-0">
                  {formatDate(approvingDoc.endDate)}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-gray-500">آخر قسط</dt>
                <dd className="m-0">
                  {approvingDoc.approvedAmountCents != null
                    ? egp(approvingDoc.approvedAmountCents / 100)
                    : "—"}
                </dd>
              </div>
            </dl>
          }
        />
      )}

      <Dialog
        open={!!paymentTarget}
        onClose={() => setPaymentTarget(null)}
        fullWidth
        maxWidth="sm"
        dir="rtl"
        aria-labelledby="renewal-payment-title"
      >
        <div className="payment-detail">
          <div className="payments-header">
            <h2 id="renewal-payment-title">دفع قسط التجديد</h2>
            <button
              className="payment-btn"
              onClick={() => setPaymentTarget(null)}
            >
              إغلاق
            </button>
          </div>
          {paymentTarget && <PaymentRequest target={paymentTarget} />}
        </div>
      </Dialog>
    </div>
  );
}
