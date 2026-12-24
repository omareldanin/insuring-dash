import { useEffect, useMemo, useState } from "react";
import {
  FileSearch,
  RotateCcw,
  Eye,
  CheckCircle2,
  Edit,
  Trash2,
  Search,
  RefreshCw,
  CreditCard,
  AlertTriangle,
  FileText,
  Phone,
} from "lucide-react";
import Loading from "../../components/loading";
import Pagination from "../../components/Pagintation";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useDocuments } from "../../hooks/useDocuments";
import { useCompanies } from "../../hooks/useCompanies";
import { Autocomplete, TextField } from "@mui/material";
import {
  confirmDocument,
  deleteDocument,
  isPolicyFileError,
  policyFileError,
  type Document,
  type DocumentStatus,
  type GetDocumentParams,
} from "../../services/documents";
import { usePlans } from "../../hooks/usePlans";
import type { InsuranceType } from "../../services/plans";
import { useMutation } from "@tanstack/react-query";
import ConfirmDocumentModal from "./ConfirmDocumentModal";
import type { ConfirmDocumentForm } from "./ConfirmDocumentModal";
import { paymentError } from "../../services/payments";
import DeleteDialog from "../../components/DeleteDialog";
import toast from "react-hot-toast";
import type { AxiosError } from "axios";
import type { APIError } from "../../api/api";
import { queryClient } from "../../main";
import { useAuth } from "../../store/authStore";
import { useUsers } from "../../hooks/useUsers";
import Select from "react-select";
import {
  ApprovalSummary,
  CoverageDates,
  LifecycleBadge,
  getInsuranceTypeLabel,
} from "./DocumentBadges";
import {
  documentLifecycle,
  egp,
  approvalDefaults,
  formatDate,
  requestedPrice,
  EXPIRING_DAYS,
  type LifecycleKey,
} from "./document-status";

const INSURANCE_TYPES: { label: string; value: InsuranceType }[] = [
  { label: "سيارات", value: "CAR" },
  { label: "صحي", value: "HEALTH" },
  { label: "حياه", value: "LIFE" },
];

const STATUS_CARDS: {
  key: DocumentStatus;
  label: string;
  hint: string;
  tone: string;
}[] = [
  {
    key: "awaiting_approval",
    label: "بانتظار الاعتماد",
    hint: "تحتاج تحديد القسط",
    tone: "border-amber-300 text-amber-800",
  },
  {
    key: "awaiting_payment",
    label: "بانتظار الدفع",
    hint: "معتمدة ولم تُدفع",
    tone: "border-blue-300 text-blue-800",
  },
  {
    key: "active",
    label: "سارية",
    hint: "مدفوعة وسارية",
    tone: "border-green-300 text-green-800",
  },
  {
    key: "expiring",
    label: "تنتهي قريباً",
    hint: `خلال ${EXPIRING_DAYS} يوماً`,
    tone: "border-yellow-300 text-yellow-800",
  },
  {
    key: "expired",
    label: "منتهية",
    hint: "تحتاج تجديد",
    tone: "border-red-300 text-red-800",
  },
];
const STATUS_KEYS = STATUS_CARDS.map((c) => c.key);
const PAGE_SIZES = [10, 20, 50];

const positive = (value: string | null) => {
  const n = Number(value);
  return Number.isSafeInteger(n) && n > 0 ? n : undefined;
};
// Colored edge on rows that need attention.
const ROW_ACCENT: Partial<Record<LifecycleKey, string>> = {
  expired: "shadow-[inset_-4px_0_0_0_#ef4444]",
  expiring: "shadow-[inset_-4px_0_0_0_#eab308]",
  needs_reapproval: "shadow-[inset_-4px_0_0_0_#f97316]",
};
const iconBtn =
  "inline-flex items-center justify-center w-8 h-8 rounded-lg transition focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1c46a2]";
const textBtn =
  "inline-flex items-center gap-1 px-3 h-8 text-xs font-medium rounded-lg whitespace-nowrap transition focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1c46a2]";

export default function Documents() {
  const navigation = useNavigate();
  const { role } = useAuth();
  const isAdmin = role === "ADMIN";
  const [params, setParams] = useSearchParams();

  // Filters live in the URL so they survive opening a document and going back.
  const status = params.get("status") as DocumentStatus | null;
  const type = params.get("insuranceType") as InsuranceType | null;
  const filter: GetDocumentParams = {
    page: positive(params.get("page")) ?? 1,
    size: PAGE_SIZES.includes(Number(params.get("size")))
      ? Number(params.get("size"))
      : 10,
    search: params.get("search")?.slice(0, 100) || undefined,
    status: status && STATUS_KEYS.includes(status) ? status : undefined,
    companyId: positive(params.get("companyId")),
    planId: positive(params.get("planId")),
    insuranceType:
      type && INSURANCE_TYPES.some((t) => t.value === type) ? type : undefined,
    partnerId: params.get("partnerId") || undefined,
  };

  function change(updates: Record<string, string | number | undefined>) {
    const next = new URLSearchParams(params);
    for (const [key, value] of Object.entries(updates)) {
      if (value === undefined || value === "") next.delete(key);
      else next.set(key, String(value));
    }
    if (!("page" in updates)) next.delete("page");
    setParams(next, { replace: true });
  }

  // Debounced search box.
  const [searchText, setSearchText] = useState(filter.search ?? "");
  useEffect(() => setSearchText(filter.search ?? ""), [filter.search]);
  useEffect(() => {
    const value = searchText.trim();
    if (value === (filter.search ?? "")) return;
    const timer = setTimeout(() => change({ search: value }), 400);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchText]);

  const [confirming, setConfirming] = useState<Document | null>(null);
  const [deleting, setDeleting] = useState<Document | null>(null);

  const { data: companies } = useCompanies({ page: 1, size: 1000 });
  const { data: plans } = usePlans();
  const { data: partners } = useUsers({ role: "PARTNER", page: 1, size: 1000 });
  const { data, isLoading, isError, isFetching, refetch } =
    useDocuments(filter);

  const updateMutation = useMutation({
    mutationFn: ({
      id,
      data,
      file,
    }: {
      id: number;
      data: ConfirmDocumentForm;
      file: File | null;
    }) => confirmDocument(id, data, file),
    onSuccess: (_, { file }) => {
      toast.success(
        file
          ? "تم اعتماد الوثيقة ورفع ملفها، وإتاحة الدفع للعميل"
          : "تم اعتماد الوثيقة وإتاحة الدفع للعميل",
      );
      setConfirming(null);
      queryClient.invalidateQueries({ queryKey: ["documents"] });
      queryClient.invalidateQueries({ queryKey: ["payment-target"] });
      queryClient.invalidateQueries({ queryKey: ["document"] });
    },
    onError: (error) =>
      toast.error(
        isPolicyFileError(error) ? policyFileError(error) : paymentError(error),
        { duration: 6000 },
      ),
  });

  const { mutate: removeDocument, isPending: deleteLoading } = useMutation({
    mutationFn: () => deleteDocument(deleting!.id),
    onSuccess: () => {
      toast.success("تم حذف الوثيقة بنجاح");
      queryClient.invalidateQueries({ queryKey: ["documents"] });
      setDeleting(null);
    },
    onError: (error: AxiosError<APIError>) => {
      toast.error(error.response?.data.message || "حدث خطأ ما");
    },
  });

  const companyOptions = useMemo(
    () => companies?.data.map((m) => ({ label: m.name, id: m.id })) ?? [],
    [companies],
  );
  const planOptions = useMemo(
    () =>
      plans?.results.map((m) => ({ label: m.name, id: m.id })) ??
      [],
    [plans],
  );
  const partnerOptions =
    partners?.results.map((p) => ({ value: String(p.id), label: p.name })) ??
    [];

  const total = data?.data.total ?? 0;
  const documents = data?.data.data ?? [];
  const counts = data?.data.counts;
  const page = filter.page ?? 1;
  const size = filter.size ?? 10;
  const allCount = counts
    ? Object.values(counts).reduce((sum, n) => sum + n, 0)
    : undefined;

  const hasActiveFilters = [...params.keys()].some(
    (k) => !["page", "size"].includes(k),
  );

  return (
    <div className="relative pb-10">
      {/* Header */}
      <div className="flex flex-wrap justify-between items-center gap-3 mb-6">
        <div className="text-right">
          <div className="flex items-center gap-3 mb-2">
            <h1 className="text-2xl font-bold text-[#121E2C] m-0">
              إدارة الوثائق
            </h1>
            <span className="px-3 py-1 text-sm font-semibold text-[#1c46a2] bg-[#1c46a2]/10 rounded-full">
              {total.toLocaleString("ar-EG")}
            </span>
          </div>
          <p className="text-sm text-gray-500 m-0">
            اعتماد الوثائق، متابعة الدفع، وتواريخ انتهاء التغطية
          </p>
        </div>
        <button
          onClick={() => refetch()}
          disabled={isFetching}
          className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-200 rounded-lg hover:bg-gray-50 disabled:opacity-60"
        >
          <RefreshCw size={16} className={isFetching ? "animate-spin" : ""} />
          تحديث
        </button>
      </div>

      {/* Status overview (click to filter) */}
      <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-3 mb-6">
        <button
          onClick={() => change({ status: undefined })}
          aria-pressed={!filter.status}
          className={`text-right bg-white rounded-xl p-4 border-2 transition ${
            !filter.status
              ? "border-[#1c46a2] text-[#1c46a2]"
              : "border-transparent text-gray-700 hover:border-gray-200"
          }`}
        >
          <span className="block text-xs text-gray-500">جميع الوثائق</span>
          <strong className="block text-2xl mt-1">
            {allCount?.toLocaleString("ar-EG") ?? "—"}
          </strong>
        </button>
        {STATUS_CARDS.map((card) => {
          const active = filter.status === card.key;
          return (
            <button
              key={card.key}
              onClick={() => change({ status: active ? undefined : card.key })}
              aria-pressed={active}
              className={`text-right bg-white rounded-xl p-4 border-2 transition ${
                active
                  ? card.tone
                  : "border-transparent text-gray-700 hover:border-gray-200"
              }`}
            >
              <span className="block text-xs text-gray-500">{card.label}</span>
              <strong className="block text-2xl mt-1">
                {counts?.[card.key]?.toLocaleString("ar-EG") ?? "—"}
              </strong>
              <span className="block text-[11px] text-gray-400 mt-1">
                {card.hint}
              </span>
            </button>
          );
        })}
      </div>

      {/* Table card */}
      <div className="bg-white shadow-sm rounded-2xl overflow-hidden">
        {/* Filters toolbar */}
        <div className="border-b border-gray-100 p-4">
          <div className="flex items-center justify-between mb-3">
            <span className="text-sm font-medium text-gray-700">
              تصفية النتائج
            </span>
            {hasActiveFilters && (
              <button
                onClick={() => {
                  setSearchText("");
                  setParams({}, { replace: true });
                }}
                className="flex items-center gap-1 text-xs text-gray-500 hover:text-[#1c46a2] transition"
              >
                <RotateCcw size={14} />
                إعادة التعيين
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            <label className="relative block lg:col-span-1">
              <span className="sr-only">بحث</span>
              <Search
                size={16}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400"
              />
              <input
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                maxLength={100}
                placeholder="اسم العميل، الهاتف، رقم الوثيقة أو #"
                className="w-full h-10 pr-9 pl-3 text-sm border border-gray-300 rounded-md bg-white text-gray-800 focus:outline-none focus:border-[#1c46a2]"
              />
            </label>

            <Autocomplete
              options={companyOptions}
              value={
                companyOptions.find((o) => o.id === filter.companyId) ?? null
              }
              getOptionLabel={(option) => option.label}
              isOptionEqualToValue={(o, v) => o.id === v.id}
              onChange={(_e, value) => change({ companyId: value?.id })}
              renderInput={(p) => (
                <TextField {...p} label="الشركة" size="small" fullWidth />
              )}
            />

            <Autocomplete
              options={planOptions}
              value={planOptions.find((o) => o.id === filter.planId) ?? null}
              getOptionLabel={(option) => option.label}
              isOptionEqualToValue={(o, v) => o.id === v.id}
              onChange={(_e, value) => change({ planId: value?.id })}
              renderInput={(p) => (
                <TextField {...p} label="الباقة" size="small" fullWidth />
              )}
            />

            <Autocomplete
              options={INSURANCE_TYPES}
              value={
                INSURANCE_TYPES.find((o) => o.value === filter.insuranceType) ??
                null
              }
              getOptionLabel={(option) => option.label}
              isOptionEqualToValue={(o, v) => o.value === v.value}
              onChange={(_e, value) => change({ insuranceType: value?.value })}
              renderInput={(p) => (
                <TextField {...p} label="نوع التأمين" size="small" fullWidth />
              )}
            />

            {isAdmin && (
              <Select
                value={
                  partnerOptions.find((opt) => opt.value === filter.partnerId) ||
                  null
                }
                className="basic-single text-gray-900"
                options={partnerOptions}
                isClearable
                placeholder="المعرض…"
                onChange={(opt) => change({ partnerId: opt?.value })}
              />
            )}
          </div>
        </div>

        {/* Body */}
        {isLoading ? (
          <div className="py-16">
            <Loading />
          </div>
        ) : isError ? (
          <div className="flex flex-col items-center justify-center py-16 text-gray-500">
            <AlertTriangle size={40} strokeWidth={1.5} />
            <p className="mt-3 text-sm">تعذر تحميل الوثائق</p>
            <button
              onClick={() => refetch()}
              className="mt-3 px-4 py-2 text-sm rounded-lg bg-gray-100 hover:bg-gray-200"
            >
              إعادة المحاولة
            </button>
          </div>
        ) : documents.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 text-gray-400">
            <FileSearch size={48} strokeWidth={1.5} />
            <p className="mt-3 text-sm">لا توجد وثائق مطابقة</p>
            {hasActiveFilters && (
              <button
                onClick={() => {
                  setSearchText("");
                  setParams({}, { replace: true });
                }}
                className="mt-3 text-xs text-[#1c46a2] hover:underline"
              >
                مسح الفلاتر
              </button>
            )}
          </div>
        ) : (
          <>
            <div
              className={`w-full overflow-auto px-2 transition-opacity ${isFetching ? "opacity-60" : ""}`}
            >
              <table className="min-w-[1050px] w-full text-sm text-right border-separate border-spacing-y-2">
                <thead>
                  <tr className="bg-gradient-to-r from-[#1c46a2] to-[#31e5b7] text-white text-xs">
                    <th scope="col" className="px-4 py-3 font-medium rounded-r-lg">الوثيقة</th>
                    <th scope="col" className="px-4 py-3 font-medium">العميل</th>
                    <th scope="col" className="px-4 py-3 font-medium">الشركة / الباقة</th>
                    <th scope="col" className="px-4 py-3 font-medium">القسط</th>
                    <th scope="col" className="px-4 py-3 font-medium">الحالة</th>
                    <th scope="col" className="px-4 py-3 font-medium">مدة التغطية</th>
                    <th scope="col" className="px-4 py-3 font-medium rounded-l-lg">
                      <span className="sr-only">الإجراءات</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {documents.map((document) => {
                    const stage = documentLifecycle(document);
                    const price = requestedPrice(document);
                    const canApprove =
                      stage === "awaiting_approval" ||
                      stage === "needs_reapproval";
                    // The backend rejects edits/deletes once a document is approved or paid.
                    const canEdit = !document.confirmed && !document.paid;
                    const detailsUrl = `/documents/${document.id}`;
                    const label = document.documentNumber || `#${document.id}`;
                    return (
                      <tr
                        key={document.id}
                        className="bg-white text-gray-700 shadow-sm hover:bg-slate-50 transition-colors"
                      >
                        {/* Document */}
                        <td
                          className={`px-4 py-3 rounded-r-lg ${ROW_ACCENT[stage] ?? ""}`}
                        >
                          <Link
                            to={detailsUrl}
                            className="inline-flex items-center gap-1.5 font-semibold text-gray-800 hover:text-[#1c46a2]"
                          >
                            <FileText size={14} className="text-gray-400" />
                            {document.documentNumber ? (
                              <span dir="ltr">{document.documentNumber}</span>
                            ) : (
                              <span className="text-gray-400 font-normal">
                                بدون رقم بعد
                              </span>
                            )}
                          </Link>
                          <span className="block mt-1 text-xs text-gray-400">
                            #{document.id} · {getInsuranceTypeLabel(document)}{" "}
                            · {formatDate(document.createdAt)}
                          </span>
                        </td>

                        {/* Customer */}
                        <td className="px-4 py-3">
                          <span className="block font-medium text-gray-800">
                            {document.user.name}
                          </span>
                          <a
                            href={`tel:${document.user.phone}`}
                            className="inline-flex items-center gap-1 mt-1 text-xs text-gray-500 hover:text-[#1c46a2]"
                          >
                            <Phone size={12} />
                            <bdi dir="ltr">{document.user.phone}</bdi>
                          </a>
                        </td>

                        {/* Company / plan */}
                        <td className="px-4 py-3">
                          <span className="block text-gray-800">
                            {document.company.name}
                          </span>
                          <span className="block mt-1 text-xs text-gray-500">
                            {document.plan?.arName || document.plan?.name || "—"}
                          </span>
                        </td>

                        {/* Premium */}
                        <td className="px-4 py-3 whitespace-nowrap">
                          {document.approvedAmountCents != null ? (
                            <>
                              <strong className="block text-gray-800 tabular-nums">
                                {egp(document.approvedAmountCents / 100)}
                              </strong>
                              <span className="block mt-1 text-xs text-gray-500">
                                {document.paid ? "مدفوع" : "معتمد"}
                              </span>
                            </>
                          ) : price != null ? (
                            <>
                              <span className="block text-gray-600 tabular-nums">
                                {egp(price)}
                              </span>
                              <span className="block mt-1 text-xs text-gray-400">
                                سعر الطلب
                              </span>
                            </>
                          ) : (
                            <span className="text-gray-400">—</span>
                          )}
                        </td>

                        {/* Status */}
                        <td className="px-4 py-3">
                          <LifecycleBadge doc={document} />
                        </td>

                        {/* Coverage */}
                        <td className="px-4 py-3">
                          <CoverageDates doc={document} />
                        </td>

                        {/* Actions: one main action for the current stage + icons */}
                        <td className="px-4 py-3 rounded-l-lg">
                          <div className="flex items-center justify-end gap-1.5">
                            {isAdmin && canApprove ? (
                              <button
                                onClick={() => setConfirming(document)}
                                className={`${textBtn} bg-green-600 text-white hover:bg-green-700`}
                              >
                                <CheckCircle2 size={14} />
                                {stage === "needs_reapproval"
                                  ? "إعادة اعتماد"
                                  : "اعتماد"}
                              </button>
                            ) : isAdmin && stage === "awaiting_payment" ? (
                              <button
                                onClick={() => navigation(detailsUrl)}
                                className={`${textBtn} bg-sky-600 text-white hover:bg-sky-700`}
                              >
                                <CreditCard size={14} /> متابعة الدفع
                              </button>
                            ) : null}
                            <button
                              onClick={() => navigation(detailsUrl)}
                              className={`${iconBtn} text-blue-700 bg-blue-50 hover:bg-blue-100`}
                              aria-label={`تفاصيل الوثيقة ${label}`}
                              title="التفاصيل"
                            >
                              <Eye size={16} />
                            </button>
                            {isAdmin && canEdit && (
                              <button
                                onClick={() =>
                                  navigation(`/documents/edit/${document.id}`)
                                }
                                className={`${iconBtn} text-indigo-700 bg-indigo-50 hover:bg-indigo-100`}
                                aria-label={`تعديل الوثيقة ${label}`}
                                title="تعديل"
                              >
                                <Edit size={16} />
                              </button>
                            )}
                            {isAdmin && canEdit && (
                              <button
                                onClick={() => setDeleting(document)}
                                className={`${iconBtn} text-red-700 bg-red-50 hover:bg-red-100`}
                                aria-label={`حذف الوثيقة ${label}`}
                                title="حذف"
                              >
                                <Trash2 size={16} />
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

            <div className="flex flex-wrap items-center justify-between gap-3 px-4 pt-2 pb-5">
              <div className="flex items-center gap-3 text-xs text-gray-500">
                <span>
                  عرض {((page - 1) * size + 1).toLocaleString("ar-EG")}–
                  {Math.min(page * size, total).toLocaleString("ar-EG")} من{" "}
                  {total.toLocaleString("ar-EG")}
                </span>
                <label className="flex items-center gap-1">
                  لكل صفحة
                  <select
                    value={size}
                    onChange={(e) => change({ size: Number(e.target.value) })}
                    className="border border-gray-200 rounded px-1 py-0.5 bg-white text-gray-700"
                  >
                    {PAGE_SIZES.map((n) => (
                      <option key={n} value={n}>
                        {n}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <Pagination
                page={page}
                totalPages={data?.data.totalPages || 1}
                onPageChange={(p) => change({ page: p })}
              />
            </div>
          </>
        )}
      </div>

      {confirming && (
        <ConfirmDocumentModal
          key={confirming.id}
          open
          onClose={() => setConfirming(null)}
          onSubmit={(form, file) =>
            updateMutation.mutate({ id: confirming.id, data: form, file })
          }
          currentPolicyFile={confirming.policyFileName}
          loading={updateMutation.isPending}
          defaults={approvalDefaults(confirming)}
          summary={<ApprovalSummary doc={confirming} />}
        />
      )}

      <DeleteDialog
        isOpen={!!deleting}
        title="حذف الوثيقة"
        message={`هل أنت متأكد أنك تريد حذف وثيقة ${deleting?.user.name ?? ""} (#${deleting?.id ?? ""})؟ لا يمكن التراجع عن هذا الإجراء.`}
        isLoading={deleteLoading}
        onCancel={() => setDeleting(null)}
        onConfirm={() => removeDocument()}
      />
    </div>
  );
}
