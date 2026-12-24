import { useState } from "react";
import { Link } from "react-router-dom";
import { Car, Eye, FileText, Phone, Unlink } from "lucide-react";
import Loading from "../../components/loading";
import { useDocumentsRefunds } from "../../hooks/useDocuments";
import type { RefundRequest, RefundStatus } from "../../services/refunds";
import { useAuth } from "../../store/authStore";
import { formatDate } from "../Documents/document-status";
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
import RefundBadge from "./RefundBadge";
import RefundDialog from "./RefundDialog";

const STATUS_CARDS: StatusCard<RefundStatus>[] = [
  {
    key: "processing",
    label: "تحت المعالجة",
    hint: "بانتظار المراجعة",
    tone: "border-amber-300 text-amber-800",
  },
  {
    key: "confirmed",
    label: "تمت الموافقة",
    tone: "border-green-300 text-green-800",
  },
  { key: "canceled", label: "مرفوضة", tone: "border-red-300 text-red-800" },
];
const STATUS_KEYS = STATUS_CARDS.map((c) => c.key);

export default function DocumentsReFunds() {
  const { role } = useAuth();
  const isAdmin = role === "ADMIN";
  const list = useListParams();
  const statusParam = list.params.get("status") as RefundStatus | null;
  const status =
    statusParam && STATUS_KEYS.includes(statusParam) ? statusParam : undefined;

  const { data, isLoading, isError, isFetching, refetch } = useDocumentsRefunds(
    {
      page: list.page,
      size: list.size,
      search: list.search,
      status,
    },
  );
  const refunds = data?.data.data ?? [];
  const total = data?.data.total ?? 0;
  const [open, setOpen] = useState<RefundRequest | null>(null);

  return (
    <div className="relative pb-10">
      <ListHeader
        title="التعويضات"
        subtitle="مراجعة طلبات التعويض والرد على العملاء"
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
          <div className="w-full sm:w-96">
            <SearchInput
              value={list.search}
              onSearch={(search) => list.change({ search })}
              placeholder="اسم العميل، الهاتف، رقم الوثيقة، رقم السيارة أو #"
            />
          </div>
          {list.hasFilters && (
            <button
              onClick={list.reset}
              className="text-xs text-gray-500 hover:text-[#1c46a2]">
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
        ) : refunds.length === 0 ? (
          <ListState
            kind="empty"
            onClear={list.hasFilters ? list.reset : undefined}
          />
        ) : (
          <>
            <div
              className={`w-full overflow-auto px-2 transition-opacity ${isFetching ? "opacity-60" : ""}`}>
              <table className="min-w-[1000px] w-full text-sm text-right border-separate border-spacing-y-2">
                <thead>
                  <tr className={tableHeadRow}>
                    <th
                      scope="col"
                      className="px-4 py-3 font-medium rounded-r-lg">
                      الطلب
                    </th>
                    <th scope="col" className="px-4 py-3 font-medium">
                      العميل
                    </th>
                    <th scope="col" className="px-4 py-3 font-medium">
                      الوثيقة
                    </th>
                    <th scope="col" className="px-4 py-3 font-medium">
                      رقم السيارة
                    </th>
                    <th scope="col" className="px-4 py-3 font-medium w-[28%]">
                      الوصف
                    </th>
                    <th scope="col" className="px-4 py-3 font-medium">
                      الحالة
                    </th>
                    <th
                      scope="col"
                      className="px-4 py-3 font-medium rounded-l-lg">
                      <span className="sr-only">الإجراءات</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {refunds.map((refund) => {
                    const doc = refund.insuranceDocument;
                    const pending = refund.status === "processing";
                    return (
                      <tr
                        key={refund.id}
                        className="bg-white text-gray-700 shadow-sm hover:bg-slate-50 transition-colors">
                        <td
                          className={`px-4 py-3 rounded-r-lg ${pending ? "shadow-[inset_-4px_0_0_0_#f59e0b]" : ""}`}>
                          <span className="block font-semibold text-gray-800">
                            #{refund.id}
                          </span>
                          <span className="block mt-1 text-xs text-gray-400">
                            {formatDate(refund.createdAt)}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          {doc?.user ? (
                            <>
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
                            </>
                          ) : (
                            <span className="text-xs text-gray-400">—</span>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          {doc ? (
                            <>
                              <Link
                                to={`/documents/${doc.id}`}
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
                                {doc.company?.name}
                              </span>
                            </>
                          ) : (
                            <span
                              className="inline-flex items-center gap-1 text-xs text-orange-700"
                              title="هذا الطلب غير مرتبط بأي وثيقة"
                            >
                              <Unlink size={13} /> غير مرتبط بوثيقة
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-gray-200 bg-gray-50 font-medium text-gray-800">
                            <Car size={14} className="text-gray-400" />
                            <bdi>{refund.carNumber}</bdi>
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <p
                            className="m-0 text-xs text-gray-600 line-clamp-2"
                            title={refund.description}>
                            {refund.description || "—"}
                          </p>
                        </td>
                        <td className="px-4 py-3">
                          <RefundBadge status={refund.status} />
                          {refund.updatedAt &&
                            refund.updatedAt !== refund.createdAt && (
                              <span className="block mt-1 text-[11px] text-gray-400">
                                تحديث {formatDate(refund.updatedAt)}
                              </span>
                            )}
                        </td>
                        <td className="px-4 py-3 rounded-l-lg">
                          <div className="flex items-center justify-end gap-1.5">
                            {isAdmin ? (
                              <button
                                onClick={() => setOpen(refund)}
                                className={`${textBtn} ${
                                  pending
                                    ? "bg-[#1c46a2] text-white hover:bg-[#163a87]"
                                    : "bg-gray-100 text-gray-700 hover:bg-gray-200"
                                }`}>
                                {pending ? "مراجعة" : "تحديث الحالة"}
                              </button>
                            ) : (
                              <button
                                onClick={() => setOpen(refund)}
                                className={`${iconBtn} text-blue-700 bg-blue-50 hover:bg-blue-100`}
                                aria-label={`تفاصيل طلب التعويض #${refund.id}`}
                                title="التفاصيل">
                                <Eye size={16} />
                              </button>
                            )}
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

      {open && (
        <RefundDialog
          key={open.id}
          refund={open}
          canManage={isAdmin}
          onClose={() => setOpen(null)}
        />
      )}
    </div>
  );
}
