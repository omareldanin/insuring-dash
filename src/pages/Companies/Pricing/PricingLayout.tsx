import { useState, type ReactNode } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowRight,
  Building2,
  Car,
  CarFront,
  HeartPulse,
  Info,
  Layers,
  ShieldCheck,
  type LucideIcon,
} from "lucide-react";
import Loading from "../../../components/loading";
import { ListState } from "../../../components/list/ListParts";
import { baseURL } from "../../../api/api";
import { usePlans } from "../../../hooks/usePlans";
import { useCompanyRules } from "../../../hooks/useRules";
import { getCompanyById, type Company } from "../../../services/companies";
import type { Plan } from "../../../services/plans";
import type { RulesResponse } from "../../../services/rules";
import { planLabel } from "./pricing";

export type PricingView = "CAR_RANGE" | "CAR_GROUP" | "HEALTH" | "LIFE";

const VIEWS: {
  key: PricingView;
  type: "CAR" | "HEALTH" | "LIFE";
  label: string;
  icon: LucideIcon;
  path: (id: string) => string;
}[] = [
  {
    key: "CAR_RANGE",
    type: "CAR",
    label: "شرائح قيمة السيارة",
    icon: Car,
    path: (id) => `/companies/CAR/filters/RANGE/${id}`,
  },
  {
    key: "CAR_GROUP",
    type: "CAR",
    label: "مجموعات السيارات",
    icon: CarFront,
    path: (id) => `/companies/CAR/filters/GROUP/${id}`,
  },
  {
    key: "HEALTH",
    type: "HEALTH",
    label: "التأمين الصحي",
    icon: HeartPulse,
    path: (id) => `/companies/HEALTH/filters/${id}`,
  },
  {
    key: "LIFE",
    type: "LIFE",
    label: "تأمين الحياة",
    icon: ShieldCheck,
    path: (id) => `/companies/LIFE/filters/${id}`,
  },
];

export interface PricingContext {
  companyId: number;
  company?: Company;
  plan: Plan;
  plans: Plan[];
  /** Every plan's rules for this company (copy between plans). */
  summary?: RulesResponse;
}

function Logo({ company }: { company?: Company }) {
  const [broken, setBroken] = useState(false);
  if (!company?.logo || broken)
    return (
      <span
        aria-hidden="true"
        className="w-12 h-12 shrink-0 rounded-xl bg-gradient-to-br from-[#1c46a2]/10 to-[#31e5b7]/20 text-[#1c46a2] flex items-center justify-center text-lg font-bold">
        {(company?.arName || company?.name || "").trim().charAt(0) || (
          <Building2 size={20} />
        )}
      </span>
    );
  return (
    <img
      src={baseURL + company.logo.replace(/^\//, "")}
      alt=""
      onError={() => setBroken(true)}
      className="w-12 h-12 shrink-0 rounded-xl object-contain bg-white border border-gray-200 p-1"
    />
  );
}

/**
 * Pricing pages of one company: header, insurance-type tabs and plan pills.
 * The selected plan lives in the URL (?plan=) so links and refreshes keep it.
 */
export default function PricingLayout({
  view,
  help,
  count,
  children,
}: {
  view: PricingView;
  help: string;
  /** Rules of a plan, for the pill badges; undefined when unknown. */
  count: (summary: RulesResponse, planId: number) => number | undefined;
  children: (ctx: PricingContext) => ReactNode;
}) {
  const { id = "" } = useParams();
  const [params, setParams] = useSearchParams();
  const current = VIEWS.find((v) => v.key === view)!;

  const company = useQuery<Company>({
    queryKey: ["company", id],
    queryFn: () => getCompanyById(Number(id)),
    enabled: !!id,
    refetchOnWindowFocus: false,
  });
  const plansQuery = usePlans();
  const summary = useCompanyRules(id || undefined);

  const plans = (plansQuery.data?.results ?? []).filter(
    (p) => p.insuranceType === current.type,
  );
  const plan = plans.find((p) => String(p.id) === params.get("plan")) ?? plans[0];

  const tabs = VIEWS.filter(
    (v) =>
      v.key === view ||
      !company.data?.insuranceTypes?.length ||
      company.data.insuranceTypes.includes(v.type),
  );

  const selectPlan = (planId: number) => {
    const next = new URLSearchParams(params);
    next.set("plan", String(planId));
    setParams(next, { replace: true });
  };

  return (
    <div className="space-y-4">
      <section className="bg-white rounded-2xl border border-gray-100 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 p-5 pb-4">
          <div className="flex items-center gap-3 min-w-0">
            <Logo company={company.data} />
            <div className="min-w-0">
              <h1 className="text-xl font-bold text-[#121E2C] m-0 truncate">
                {company.data?.arName || company.data?.name || "…"}
              </h1>
              <p className="text-xs text-gray-500 m-0 mt-1">
                {company.data?.arName && company.data.name
                  ? `${company.data.name} · `
                  : ""}
                قواعد التسعير
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Link
              to={`/companies/edit/${id}`}
              className="inline-flex items-center gap-1.5 px-3 h-9 text-xs font-medium rounded-lg border border-gray-200 text-gray-700 hover:bg-gray-50">
              <Layers size={14} />
              بيانات الشركة
            </Link>
            <Link
              to="/companies"
              className="inline-flex items-center gap-1.5 px-3 h-9 text-xs font-medium rounded-lg border border-gray-200 text-gray-700 hover:bg-gray-50">
              <ArrowRight size={14} />
              كل الشركات
            </Link>
          </div>
        </div>

        <nav
          aria-label="نوع التأمين"
          className="flex gap-1 px-3 border-b border-gray-100 overflow-x-auto">
          {tabs.map((tab) => {
            const active = tab.key === view;
            const keepPlan = tab.type === current.type && plan;
            return (
              <Link
                key={tab.key}
                to={`${tab.path(id)}${keepPlan ? `?plan=${plan.id}` : ""}`}
                aria-current={active ? "page" : undefined}
                className={`inline-flex items-center gap-2 px-3 py-3 text-sm whitespace-nowrap border-b-2 -mb-px transition ${
                  active
                    ? "border-[#1c46a2] text-[#1c46a2] font-semibold"
                    : "border-transparent text-gray-500 hover:text-gray-800"
                }`}>
                <tab.icon size={16} />
                {tab.label}
              </Link>
            );
          })}
        </nav>

        {plans.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 px-5 py-3">
            <span className="text-xs text-gray-500 ml-1">الباقة</span>
            {plans.map((p) => {
              const active = p.id === plan?.id;
              const n = summary.data ? count(summary.data, p.id) : undefined;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => selectPlan(p.id)}
                  aria-pressed={active}
                  className={`inline-flex items-center gap-2 px-3 h-9 text-xs font-medium rounded-full border transition ${
                    active
                      ? "bg-[#1c46a2] border-[#1c46a2] text-white"
                      : "bg-white border-gray-200 text-gray-700 hover:border-gray-300"
                  }`}>
                  {planLabel(p)}
                  {n !== undefined &&
                    (n > 0 ? (
                      <span
                        className={`min-w-5 px-1.5 h-5 inline-flex items-center justify-center rounded-full text-[11px] ${
                          active ? "bg-white/20" : "bg-gray-100 text-gray-600"
                        }`}>
                        {n}
                      </span>
                    ) : (
                      <span
                        className={`px-1.5 h-5 inline-flex items-center rounded-full text-[11px] ${
                          active ? "bg-amber-300/30" : "bg-amber-50 text-amber-700"
                        }`}>
                        بدون أسعار
                      </span>
                    ))}
                </button>
              );
            })}
          </div>
        )}
      </section>

      <p className="flex items-start gap-2 text-xs text-gray-600 bg-blue-50/60 border border-blue-100 rounded-xl px-4 py-3 m-0">
        <Info size={16} className="shrink-0 text-[#1c46a2] mt-px" />
        {help}
      </p>

      {plansQuery.isLoading ? (
        <Loading />
      ) : plansQuery.isError ? (
        <div className="bg-white rounded-2xl border border-gray-100">
          <ListState kind="error" onRetry={() => plansQuery.refetch()} />
        </div>
      ) : !plan ? (
        <div className="bg-white rounded-2xl border border-gray-100 py-14 text-center">
          <p className="text-sm text-gray-600 m-0">
            لا توجد باقات من هذا النوع بعد. أضف باقة أولًا ثم ضع أسعارها هنا.
          </p>
          <Link
            to="/plans/add"
            className="inline-block mt-3 text-sm text-[#1c46a2] hover:underline">
            إضافة باقة
          </Link>
        </div>
      ) : (
        children({
          companyId: Number(id),
          company: company.data,
          plan,
          plans,
          summary: summary.data,
        })
      )}
    </div>
  );
}
