import { useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertTriangle,
  Building2,
  Car,
  Edit,
  HeartPulse,
  Landmark,
  Link2,
  Mail,
  Plus,
  QrCode,
  ShieldCheck,
  SlidersHorizontal,
  Trash2,
} from "lucide-react";
import { useMutation } from "@tanstack/react-query";
import toast from "react-hot-toast";
import type { AxiosError } from "axios";
import Loading from "../../components/loading";
import DeleteDialog from "../../components/DeleteDialog";
import { queryClient } from "../../main";
import { baseURL, type APIError } from "../../api/api";
import { useCompanies } from "../../hooks/useCompanies";
import { deleteCompany, type Company } from "../../services/companies";
import {
  ListFooter,
  ListHeader,
  ListState,
  SearchInput,
} from "../../components/list/ListParts";
import { iconBtn, tableHeadRow, textBtn } from "../../components/list/styles";
import { useListParams } from "../../components/list/useListParams";

const COMPANY_TYPES = [
  { value: "COMMERCIAL", label: "تأمين" },
  { value: "SOLIDARITY", label: "متوافق مع الشريعة الإسلامية" },
] as const;

const INSURANCE_TYPES = [
  { value: "CAR", label: "سيارات", icon: Car },
  { value: "HEALTH", label: "صحي", icon: HeartPulse },
  { value: "LIFE", label: "حياة", icon: ShieldCheck },
] as const;

const TYPE_BADGE: Record<Company["companyType"], string> = {
  COMMERCIAL: "bg-blue-50 text-blue-700 ring-blue-200",
  SOLIDARITY: "bg-emerald-50 text-emerald-700 ring-emerald-200",
};

/** Pricing rules pages for each insurance type the company sells. */
function pricingLinks(company: Company) {
  return company.insuranceTypes.flatMap((type) =>
    type === "CAR"
      ? [
          {
            to: `/companies/CAR/filters/GROUP/${company.id}`,
            label: "سيارات · مجموعات",
          },
          {
            to: `/companies/CAR/filters/RANGE/${company.id}`,
            label: "سيارات · شرائح",
          },
        ]
      : [
          {
            to: `/companies/${type}/filters/${company.id}`,
            label: type === "LIFE" ? "حياة" : "صحي",
          },
        ],
  );
}

function CompanyLogo({ company }: { company: Company }) {
  const [broken, setBroken] = useState(false);
  const initials = (company.arName || company.name).trim().charAt(0);
  if (!company.logo || broken)
    return (
      <span
        aria-hidden="true"
        className="w-11 h-11 shrink-0 rounded-xl bg-gradient-to-br from-[#1c46a2]/10 to-[#31e5b7]/20 text-[#1c46a2] flex items-center justify-center text-base font-bold">
        {initials || <Building2 size={18} />}
      </span>
    );
  return (
    <img
      src={baseURL + company.logo.replace(/^\//, "")}
      alt=""
      onError={() => setBroken(true)}
      className="w-11 h-11 shrink-0 rounded-xl object-contain bg-white border border-gray-200 p-1"
    />
  );
}

/** Payment methods customers can use for this company's policies. */
function PaymentMethods({ company }: { company: Company }) {
  const methods = [
    company.upgEnabled && {
      key: "upg",
      label: "محفظة UPG",
      icon: QrCode,
      tone: "bg-emerald-50 text-emerald-700 ring-emerald-200",
      title: `دفع تلقائي على حساب الشركة · Merchant ${company.upgMerchantId ?? ""}`,
    },
    company.paymentLink && {
      key: "link",
      label: "رابط دفع",
      icon: Link2,
      tone: "bg-sky-50 text-sky-700 ring-sky-200",
      title: company.paymentLink,
    },
    company.bankName &&
      company.accountNumber && {
        key: "bank",
        label: "تحويل بنكي",
        icon: Landmark,
        tone: "bg-indigo-50 text-indigo-700 ring-indigo-200",
        title: `${company.bankName} · ${company.accountNumber}`,
      },
  ].filter(Boolean) as {
    key: string;
    label: string;
    icon: typeof QrCode;
    tone: string;
    title: string;
  }[];

  if (!methods.length)
    return (
      <Link
        to={`/companies/edit/${company.id}`}
        className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium rounded-md bg-amber-50 text-amber-800 ring-1 ring-amber-200 hover:bg-amber-100"
        title="العملاء لا يستطيعون دفع وثائق هذه الشركة من التطبيق">
        <AlertTriangle size={12} />
        بدون طريقة دفع
      </Link>
    );
  return (
    <div className="flex flex-wrap gap-1.5">
      {methods.map(({ key, label, icon: Icon, tone, title }) => (
        <span
          key={key}
          title={title}
          className={`inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium rounded-md ring-1 ${tone}`}>
          <Icon size={12} />
          {label}
        </span>
      ))}
    </div>
  );
}

function FilterChips<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: readonly { value: T; label: string }[];
  value?: string;
  onChange: (value: T | undefined) => void;
}) {
  const chip =
    "px-3 h-8 text-xs font-medium rounded-full border transition whitespace-nowrap";
  return (
    <div className="flex items-center gap-1.5" role="group" aria-label={label}>
      <span className="text-xs text-gray-500 ml-1">{label}</span>
      <button
        type="button"
        aria-pressed={!value}
        onClick={() => onChange(undefined)}
        className={`${chip} ${!value ? "bg-[#1c46a2] border-[#1c46a2] text-white" : "bg-white border-gray-200 text-gray-600 hover:border-gray-300"}`}>
        الكل
      </button>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          aria-pressed={value === o.value}
          onClick={() => onChange(value === o.value ? undefined : o.value)}
          className={`${chip} ${value === o.value ? "bg-[#1c46a2] border-[#1c46a2] text-white" : "bg-white border-gray-200 text-gray-600 hover:border-gray-300"}`}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

export default function Companies() {
  const list = useListParams();
  const companyType = list.params.get("companyType") || undefined;
  const insuranceType = list.params.get("insuranceType") || undefined;
  const [toDelete, setToDelete] = useState<Company | null>(null);

  const { data, isLoading, isError, isFetching, refetch } = useCompanies({
    page: list.page,
    size: list.size,
    search: list.search,
    companyType,
    insuranceType,
  });
  const companies = data?.data ?? [];
  const total = data?.meta.total ?? 0;

  const { mutate: remove, isPending: deleting } = useMutation({
    mutationFn: (id: number) => deleteCompany(id),
    onSuccess: () => {
      toast.success("تم حذف الشركة");
      queryClient.invalidateQueries({ queryKey: ["companies"] });
      setToDelete(null);
    },
    onError: (error: AxiosError<APIError>) => {
      toast.error(error.response?.data.message || "حدث خطأ ما");
    },
  });

  return (
    <div className="relative pb-10">
      <ListHeader
        title="شركات التأمين"
        subtitle="بيانات الشركات، أنواع التأمين، قواعد التسعير وطرق الدفع"
        total={data ? total : undefined}
        fetching={isFetching}
        onRefresh={() => refetch()}
        actions={
          <Link
            to="/companies/add"
            className="flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white rounded-lg bg-gradient-to-r from-[#1c46a2] to-[#31e5b7] hover:opacity-95">
            <Plus size={16} />
            إضافة شركة
          </Link>
        }
      />

      <div className="bg-white shadow-sm rounded-2xl overflow-hidden">
        <div className="border-b border-gray-100 p-4 flex flex-wrap items-center gap-x-5 gap-y-3">
          <div className="w-full sm:w-80">
            <SearchInput
              value={list.search}
              onSearch={(search) => list.change({ search })}
              placeholder="اسم الشركة أو البريد الإلكتروني"
            />
          </div>
          <FilterChips
            label="النوع"
            options={COMPANY_TYPES}
            value={companyType}
            onChange={(value) => list.change({ companyType: value })}
          />
          <FilterChips
            label="التأمين"
            options={INSURANCE_TYPES}
            value={insuranceType}
            onChange={(value) => list.change({ insuranceType: value })}
          />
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
        ) : companies.length === 0 ? (
          list.hasFilters ? (
            <ListState kind="empty" onClear={list.reset} />
          ) : (
            <div className="flex flex-col items-center justify-center py-16 text-gray-400">
              <Building2 size={48} strokeWidth={1.5} />
              <p className="mt-3 text-sm">لم تُضف أي شركة بعد</p>
              <Link
                to="/companies/add"
                className="mt-3 text-xs text-[#1c46a2] hover:underline">
                إضافة أول شركة
              </Link>
            </div>
          )
        ) : (
          <>
            <div
              className={`w-full overflow-auto px-2 transition-opacity ${isFetching ? "opacity-60" : ""}`}>
              <table className="min-w-[1050px] w-full text-sm text-right border-separate border-spacing-y-2">
                <thead>
                  <tr className={tableHeadRow}>
                    <th scope="col" className="px-4 py-3 font-medium rounded-r-lg">
                      الشركة
                    </th>
                    <th scope="col" className="px-4 py-3 font-medium">
                      التواصل
                    </th>
                    <th scope="col" className="px-4 py-3 font-medium">
                      النوع
                    </th>
                    <th scope="col" className="px-4 py-3 font-medium">
                      أنواع التأمين
                    </th>
                    <th scope="col" className="px-4 py-3 font-medium">
                      قواعد التسعير
                    </th>
                    <th scope="col" className="px-4 py-3 font-medium">
                      طرق الدفع
                    </th>
                    <th scope="col" className="px-4 py-3 font-medium rounded-l-lg">
                      <span className="sr-only">الإجراءات</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {companies.map((company) => (
                    <tr
                      key={company.id}
                      className="bg-white text-gray-700 shadow-sm hover:bg-slate-50 transition-colors">
                      <td className="px-4 py-3 rounded-r-lg">
                        <div className="flex items-center gap-3">
                          <CompanyLogo company={company} />
                          <div className="min-w-0">
                            <Link
                              to={`/companies/edit/${company.id}`}
                              className="block font-semibold text-gray-800 hover:text-[#1c46a2] truncate max-w-[220px]">
                              {company.arName || company.name}
                            </Link>
                            <span className="flex items-center gap-1.5 mt-0.5 text-xs text-gray-400">
                              {company.arName && (
                                <bdi className="truncate max-w-[150px]">
                                  {company.name}
                                </bdi>
                              )}
                              <span>#{company.id}</span>
                            </span>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <a
                          href={`mailto:${company.email}`}
                          className="flex items-center gap-1.5 text-gray-700 hover:text-[#1c46a2]"
                          dir="ltr">
                          <Mail size={13} className="text-gray-400 shrink-0" />
                          <span className="truncate max-w-[220px]">
                            {company.email}
                          </span>
                        </a>
                        {company.refundEmail &&
                          company.refundEmail !== company.email && (
                            <span
                              className="block mt-1 text-[11px] text-gray-400 truncate max-w-[240px]"
                              title="بريد التعويضات">
                              التعويضات: <bdi>{company.refundEmail}</bdi>
                            </span>
                          )}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-block px-2.5 py-1 text-xs font-medium rounded-full ring-1 ${TYPE_BADGE[company.companyType]}`}>
                          {company.companyType === "COMMERCIAL"
                            ? "تأمين"
                            : "متوافق مع الشريعة الإسلامية"}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap gap-1.5">
                          {INSURANCE_TYPES.filter((t) =>
                            company.insuranceTypes.includes(t.value),
                          ).map(({ value, label, icon: Icon }) => (
                            <span
                              key={value}
                              className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium rounded-md bg-gray-100 text-gray-700">
                              <Icon size={12} />
                              {label}
                            </span>
                          ))}
                          {company.insuranceTypes.length === 0 && (
                            <span className="text-xs text-gray-400">—</span>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap gap-1.5">
                          {pricingLinks(company).map((link) => (
                            <Link
                              key={link.to}
                              to={link.to}
                              className={`${textBtn} h-7 text-[#1c46a2] bg-[#1c46a2]/5 hover:bg-[#1c46a2]/10`}>
                              <SlidersHorizontal size={12} />
                              {link.label}
                            </Link>
                          ))}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <PaymentMethods company={company} />
                      </td>
                      <td className="px-4 py-3 rounded-l-lg">
                        <div className="flex items-center gap-1.5 justify-end">
                          <Link
                            to={`/companies/edit/${company.id}`}
                            className={`${iconBtn} text-blue-700 bg-blue-50 hover:bg-blue-100`}
                            title="تعديل الشركة"
                            aria-label={`تعديل ${company.arName || company.name}`}>
                            <Edit size={16} />
                          </Link>
                          <button
                            type="button"
                            onClick={() => setToDelete(company)}
                            className={`${iconBtn} text-red-600 bg-red-50 hover:bg-red-100`}
                            title="حذف الشركة"
                            aria-label={`حذف ${company.arName || company.name}`}>
                            <Trash2 size={16} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <ListFooter
              page={list.page}
              size={list.size}
              total={total}
              totalPages={data?.meta.pages ?? 1}
              onChange={(updates) => list.change(updates)}
            />
          </>
        )}
      </div>

      <DeleteDialog
        isOpen={!!toDelete}
        title="حذف الشركة"
        message={`هل تريد حذف ${toDelete?.arName || toDelete?.name || "هذه الشركة"}؟ سيتم حذف باقاتها وقواعد التسعير وكل الوثائق الصادرة منها نهائيًا، ولا يمكن التراجع.`}
        isLoading={deleting}
        onCancel={() => setToDelete(null)}
        onConfirm={() => toDelete && remove(toDelete.id)}
      />
    </div>
  );
}
