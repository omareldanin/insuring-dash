import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useMutation, useQuery } from "@tanstack/react-query";
import toast from "react-hot-toast";
import {
  AlertTriangle,
  ArrowRight,
  Building2,
  CalendarRange,
  CheckCircle2,
  CreditCard,
  Edit,
  FileText,
  FileWarning,
  Mail,
  Phone,
  Receipt,
  RefreshCw,
  User,
} from "lucide-react";
import {
  confirmDocument,
  getDocumentById,
} from "../../../services/documents";
import { paymentError } from "../../../services/payments";
import { isPolicyFileError, policyFileError } from "../../../services/documents";
import { queryClient } from "../../../main";
import Loading from "../../../components/loading";
import { useAuth } from "../../../store/authStore";
import PaymentRequest from "../../Payments/PaymentRequest";
import ConfirmDocumentModal, {
  type ConfirmDocumentForm,
} from "../ConfirmDocumentModal";
import {
  ApprovalSummary,
  CoverageDates,
  LifecycleBadge,
  getInsuranceTypeLabel,
} from "../DocumentBadges";
import {
  approvalDefaults,
  documentLifecycle,
  egp,
  fileUrl,
  formatDate,
  lifecycleLabels,
  requestedPrice,
} from "../document-status";
import CarDetails from "./CarDetails";
import HealthDetails from "./HealthDetails";
import LifeDetails from "./LifeDetails";
import UploadedFiles from "./UploadedFiles";
import { PolicyFilePanel } from "../PolicyFile";
import { InfoField, SectionCard, StepTimeline, type Step } from "./ui";

export default function DocumentDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { role } = useAuth();
  const isAdmin = role === "ADMIN";
  const [approving, setApproving] = useState(false);

  const {
    data: document,
    isLoading,
    isError,
    isFetching,
    refetch,
  } = useQuery({
    queryKey: ["document", id],
    queryFn: () => getDocumentById(Number(id)),
    enabled: !!id,
  });

  const approve = useMutation({
    mutationFn: ({ data, file }: { data: ConfirmDocumentForm; file: File | null }) =>
      confirmDocument(Number(id), data, file),
    onSuccess: (_, { file }) => {
      toast.success(
        file
          ? "تم اعتماد الوثيقة ورفع ملفها، وإتاحة الدفع للعميل"
          : "تم اعتماد الوثيقة وإتاحة الدفع للعميل",
      );
      setApproving(false);
      ["document", "documents", "payment-target"].forEach((key) =>
        queryClient.invalidateQueries({ queryKey: [key] }),
      );
    },
    onError: (error) =>
      toast.error(
        isPolicyFileError(error) ? policyFileError(error) : paymentError(error),
        { duration: 6000 },
      ),
  });

  // Back keeps the list's filters (they live in its URL) when we came from it.
  const back = () =>
    window.history.length > 1 ? navigate(-1) : navigate("/documents");

  if (isLoading) return <Loading />;

  if (isError || !document)
    return (
      <div className="flex flex-col items-center justify-center py-20 text-gray-400">
        {isError ? (
          <AlertTriangle size={48} strokeWidth={1.5} />
        ) : (
          <FileWarning size={48} strokeWidth={1.5} />
        )}
        <p className="mt-3">
          {isError ? "تعذر تحميل الوثيقة" : "لم يتم العثور على الوثيقة"}
        </p>
        <div className="flex gap-2 mt-4">
          {isError && (
            <button
              onClick={() => refetch()}
              className="px-4 py-2 text-sm rounded-lg bg-gray-100 text-gray-700 hover:bg-gray-200"
            >
              إعادة المحاولة
            </button>
          )}
          <Link
            to="/documents"
            className="px-4 py-2 text-sm rounded-lg bg-[#1c46a2] text-white"
          >
            قائمة الوثائق
          </Link>
        </div>
      </div>
    );

  const stage = documentLifecycle(document);
  const canApprove =
    isAdmin && (stage === "awaiting_approval" || stage === "needs_reapproval");
  const canEdit = isAdmin && !document.confirmed && !document.paid;
  // Approved but unpaid: the backend accepts a changed approval when no checkout is open.
  const canChangeApproval = isAdmin && stage === "awaiting_payment";
  const price = requestedPrice(document);
  const coverageEnded = stage === "expired";

  const steps: Step[] = [
    {
      label: "تم الطلب",
      detail: formatDate(document.createdAt),
      state: "done",
    },
    {
      label: "الاعتماد",
      detail: document.confirmed
        ? document.approvedAmountCents != null
          ? egp(document.approvedAmountCents / 100)
          : "بدون مبلغ قسط"
        : "بانتظار المراجعة",
      state:
        stage === "needs_reapproval"
          ? "warning"
          : document.confirmed
            ? "done"
            : "current",
    },
    {
      label: "الدفع",
      detail: document.paid
        ? document.paidAt
          ? formatDate(document.paidAt)
          : "تم الدفع"
        : document.confirmed
          ? "بانتظار العميل"
          : "بعد الاعتماد",
      state: document.paid
        ? "done"
        : stage === "awaiting_payment"
          ? "current"
          : "upcoming",
    },
    {
      label: "التغطية",
      detail: document.paid ? lifecycleLabels[stage] : "بعد الدفع",
      state: !document.paid
        ? "upcoming"
        : coverageEnded
          ? "warning"
          : "done",
    },
  ];

  return (
    <div className="space-y-6 pb-10">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-start gap-3">
          <button
            onClick={back}
            aria-label="رجوع"
            className="mt-1 text-gray-500 hover:text-[#1c46a2]"
          >
            <ArrowRight size={22} />
          </button>
          <div>
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="text-2xl font-bold text-[#121E2C] m-0">
                {document.documentNumber ? (
                  <>
                    الوثيقة <bdi dir="ltr">{document.documentNumber}</bdi>
                  </>
                ) : (
                  <>طلب وثيقة #{document.id}</>
                )}
              </h1>
              <LifecycleBadge doc={document} />
            </div>
            <p className="text-sm text-gray-500 mt-1 m-0">
              #{document.id} · {getInsuranceTypeLabel(document)} ·{" "}
              {document.plan?.arName || document.plan?.name} · طُلبت في{" "}
              {formatDate(document.createdAt)}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => refetch()}
            disabled={isFetching}
            aria-label="تحديث"
            title="تحديث"
            className="inline-flex items-center justify-center w-9 h-9 rounded-lg bg-white border border-gray-200 text-gray-600 hover:bg-gray-50 disabled:opacity-60"
          >
            <RefreshCw size={16} className={isFetching ? "animate-spin" : ""} />
          </button>
          {canEdit && (
            <Link
              to={`/documents/edit/${document.id}`}
              className="inline-flex items-center gap-1.5 px-4 h-9 text-sm font-medium rounded-lg bg-indigo-50 text-indigo-700 hover:bg-indigo-100"
            >
              <Edit size={15} /> تعديل
            </Link>
          )}
          {canChangeApproval && (
            <button
              onClick={() => setApproving(true)}
              className="inline-flex items-center gap-1.5 px-4 h-9 text-sm font-medium rounded-lg bg-white border border-gray-200 text-gray-700 hover:bg-gray-50"
            >
              <Edit size={15} /> تعديل الاعتماد
            </button>
          )}
          {canApprove && (
            <button
              onClick={() => setApproving(true)}
              className="inline-flex items-center gap-1.5 px-4 h-9 text-sm font-medium rounded-lg bg-green-600 text-white hover:bg-green-700"
            >
              <CheckCircle2 size={15} />
              {stage === "needs_reapproval" ? "إعادة اعتماد" : "اعتماد الوثيقة"}
            </button>
          )}
        </div>
      </div>

      {/* Progress */}
      <SectionCard>
        <StepTimeline steps={steps} />
        {stage === "needs_reapproval" && (
          <p className="mt-4 mb-0 text-sm text-orange-800 bg-orange-50 rounded-lg p-3">
            اعتُمدت هذه الوثيقة بدون مبلغ قسط، لذلك لا يستطيع العميل الدفع. أعد
            اعتمادها مع تحديد القسط.
          </p>
        )}
      </SectionCard>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        {/* Main column */}
        <div className="lg:col-span-2 space-y-6">
          <SectionCard
            title="الوثيقة والتغطية"
            icon={<CalendarRange size={18} />}
          >
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              <InfoField
                label="رقم الوثيقة"
                value={
                  document.documentNumber ? (
                    <bdi dir="ltr">{document.documentNumber}</bdi>
                  ) : (
                    <span className="text-gray-400 font-normal">
                      يُحدَّد عند الاعتماد
                    </span>
                  )
                }
              />
              <InfoField
                label="السعر المطلوب"
                value={price != null ? egp(price) : undefined}
              />
              <InfoField
                label="القسط المعتمد"
                value={
                  document.approvedAmountCents != null ? (
                    egp(document.approvedAmountCents / 100)
                  ) : (
                    <span className="text-gray-400 font-normal">لم يُعتمد</span>
                  )
                }
              />
              <div>
                <p className="text-xs text-gray-400 mb-1">مدة التغطية</p>
                <CoverageDates doc={document} />
              </div>
            </div>
          </SectionCard>

          {document.insuranceType === "CAR" && document.carInfo && (
            <CarDetails car={document.carInfo} />
          )}
          {document.insuranceType === "LIFE" && document.lifeInfo && (
            <LifeDetails life={document.lifeInfo} />
          )}
          {document.insuranceType === "HEALTH" && document.healthInfo && (
            <HealthDetails health={document.healthInfo} />
          )}
        </div>

        {/* Side column */}
        <div className="space-y-6">
          <SectionCard title="الدفع" icon={<CreditCard size={18} />}>
            {isAdmin ? (
              <PaymentRequest target={{ documentId: document.id }} />
            ) : (
              <div className="space-y-3">
                <LifecycleBadge doc={document} />
                {document.paidAt && (
                  <InfoField
                    label="تاريخ الدفع"
                    value={formatDate(document.paidAt)}
                  />
                )}
              </div>
            )}
            {(document.paidKey || document.paidImage) && (
              <div className="mt-5 pt-4 border-t border-gray-100">
                <p className="flex items-center gap-1.5 text-xs font-semibold text-gray-500 mb-2">
                  <Receipt size={14} /> إيصال مرفوع من العميل
                </p>
                {document.paidKey && (
                  <InfoField
                    label="رقم العملية"
                    value={<bdi dir="ltr">{document.paidKey}</bdi>}
                  />
                )}
                {document.paidImage && (
                  <div className="mt-3">
                    <UploadedFiles
                      files={[
                        { name: "صورة الإيصال", url: fileUrl(document.paidImage) },
                      ]}
                    />
                  </div>
                )}
                <p className="mt-2 mb-0 text-[11px] text-gray-400">
                  للمراجعة فقط؛ لا يُعتبر تأكيداً للدفع.
                </p>
              </div>
            )}
          </SectionCard>

          <SectionCard title="ملف الوثيقة" icon={<FileText size={18} />}>
            <PolicyFilePanel
              kind="document"
              id={document.id}
              info={document}
              confirmed={document.confirmed}
              paid={document.paid}
              canManage={isAdmin}
            />
          </SectionCard>

          <SectionCard title="العميل" icon={<User size={18} />}>
            <div className="space-y-3">
              <InfoField label="الاسم" value={document.user.name} />
              <InfoField
                label="الهاتف"
                value={
                  <a
                    href={`tel:${document.user.phone}`}
                    className="inline-flex items-center gap-1.5 hover:text-[#1c46a2]"
                  >
                    <Phone size={14} />
                    <bdi dir="ltr">{document.user.phone}</bdi>
                  </a>
                }
              />
            </div>
          </SectionCard>

          <SectionCard title="شركة التأمين" icon={<Building2 size={18} />}>
            <div className="flex items-center gap-4">
              {fileUrl(document.company.logo) && (
                <img
                  src={fileUrl(document.company.logo)}
                  alt=""
                  className="w-12 h-12 rounded-lg object-contain border border-gray-100 shrink-0"
                />
              )}
              <div className="space-y-1 min-w-0">
                <p className="font-medium text-gray-800 m-0">
                  {document.company.name}
                </p>
                {document.company.email && (
                  <a
                    href={`mailto:${document.company.email}`}
                    className="inline-flex items-center gap-1.5 text-sm text-gray-500 hover:text-[#1c46a2] break-all"
                  >
                    <Mail size={14} className="shrink-0" />
                    {document.company.email}
                  </a>
                )}
              </div>
            </div>
          </SectionCard>
        </div>
      </div>

      {approving && (
        <ConfirmDocumentModal
          open
          editing={canChangeApproval}
          onClose={() => setApproving(false)}
          onSubmit={(form, file) => approve.mutate({ data: form, file })}
          currentPolicyFile={document.policyFileName}
          loading={approve.isPending}
          defaults={approvalDefaults(document)}
          summary={<ApprovalSummary doc={document} />}
        />
      )}
    </div>
  );
}
