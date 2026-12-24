import { useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  AlarmClock,
  AlertTriangle,
  Building2,
  CheckCircle2,
  ChevronLeft,
  Clock,
  CreditCard,
  FileText,
  RefreshCcw,
  ShieldCheck,
  ShieldX,
  Store,
  Users,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useStatistics } from "../../hooks/useCompanies";
import { useDocuments, useDocumentsRenews } from "../../hooks/useDocuments";
import { useAuth } from "../../store/authStore";
import { getPayments } from "../../services/payments";
import type { DocumentStatus } from "../../services/documents";
import { LifecycleBadge } from "../Documents/DocumentBadges";
import { EXPIRING_DAYS, formatDate } from "../Documents/document-status";

// Validated with the dataviz palette checker (light surface): adjacent pairs pass CVD/normal-vision floors.
// Identity is never colour-alone: every segment has a labelled row with an icon and a count.
const STATUS_SERIES: {
  key: DocumentStatus;
  label: string;
  color: string;
  icon: LucideIcon;
}[] = [
  { key: "awaiting_approval", label: "بانتظار الاعتماد", color: "#eb6834", icon: Clock },
  { key: "awaiting_payment", label: "بانتظار الدفع", color: "#2a78d6", icon: CreditCard },
  { key: "active", label: "سارية", color: "#0ca30c", icon: ShieldCheck },
  { key: "expiring", label: `تنتهي خلال ${EXPIRING_DAYS} يوماً`, color: "#eda100", icon: AlarmClock },
  { key: "expired", label: "منتهية", color: "#d03b3b", icon: ShieldX },
];
const BAR = "#2a78d6";
const GRID = "#e1e0d9";
const AXIS_TEXT = "#52514e";

const num = (n?: number) => (n ?? 0).toLocaleString("ar-EG");
const egp = (cents?: number, compact = false) =>
  new Intl.NumberFormat("ar-EG", {
    style: "currency",
    currency: "EGP",
    maximumFractionDigits: 0,
    notation: compact ? "compact" : "standard",
  }).format((cents ?? 0) / 100);
const monthLabel = (month: string, withYear = false) =>
  new Date(`${month}-01T12:00:00`).toLocaleDateString("ar-EG", {
    month: "long",
    ...(withYear ? { year: "numeric" } : {}),
  });

function Card({
  title,
  action,
  children,
  className = "",
}: {
  title: string;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section
      className={`bg-white rounded-2xl shadow-sm border border-gray-100 p-5 text-gray-700 ${className}`}
    >
      <div className="flex items-center justify-between gap-3 mb-4">
        <h2 className="m-0 text-base font-bold text-[#121E2C]">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

function StatTile({
  label,
  value,
  hint,
  icon: Icon,
  to,
  loading,
}: {
  label: string;
  value: string;
  hint?: string;
  icon: LucideIcon;
  to?: string;
  loading?: boolean;
}) {
  const body = (
    <>
      <div className="flex items-start justify-between gap-3">
        <span className="text-sm text-gray-500">{label}</span>
        <span className="w-10 h-10 rounded-xl bg-[#1c46a2]/10 text-[#1c46a2] flex items-center justify-center shrink-0">
          <Icon size={20} />
        </span>
      </div>
      {loading ? (
        <span className="block h-8 w-24 mt-2 rounded bg-gray-100 animate-pulse" />
      ) : (
        <strong className="block mt-1 text-3xl font-bold text-[#121E2C] tabular-nums">
          {value}
        </strong>
      )}
      {hint && !loading && (
        <span className="block mt-1 text-xs text-gray-500">{hint}</span>
      )}
    </>
  );
  const cls =
    "block bg-white rounded-2xl shadow-sm border border-gray-100 p-5 transition";
  return to ? (
    <Link to={to} className={`${cls} hover:border-[#1c46a2]/30 hover:shadow-md`}>
      {body}
    </Link>
  ) : (
    <div className={cls}>{body}</div>
  );
}

function TrendTooltip({
  active,
  payload,
  metric,
}: {
  active?: boolean;
  payload?: Array<{ payload: { month: string; value: number } }>;
  metric: "documents" | "collected";
}) {
  if (!active || !payload?.length) return null;
  const row = payload[0].payload;
  return (
    <div className="bg-white border border-gray-200 rounded-lg shadow-md px-3 py-2 text-right">
      <p className="m-0 text-xs text-gray-500">{monthLabel(row.month, true)}</p>
      <p className="m-0 mt-0.5 text-sm font-bold text-[#121E2C]">
        {metric === "collected"
          ? egp(row.value)
          : `${num(row.value)} وثيقة جديدة`}
      </p>
    </div>
  );
}

const Home = () => {
  const { role, name } = useAuth();
  const isAdmin = role === "ADMIN";
  const [metric, setMetric] = useState<"documents" | "collected">("documents");

  const stats = useStatistics();
  const docs = useDocuments({ page: 1, size: 5 });
  const renews = useDocumentsRenews({ page: 1, size: 1, confirmed: false });
  const review = useQuery({
    queryKey: ["payments", "home-review"],
    queryFn: () => getPayments({ page: 1, size: 1, status: "REVIEW" }),
    enabled: isAdmin,
  });

  const s = stats.data;
  const counts = docs.data?.data.counts;
  const recent = docs.data?.data.data ?? [];
  const totalDocs = counts
    ? Object.values(counts).reduce((sum, n) => sum + n, 0)
    : 0;
  const monthly = s?.monthly ?? [];
  const thisMonth = monthly.at(-1);
  const trend = monthly.map((m) => ({
    month: m.month,
    label: monthLabel(m.month),
    value: metric === "documents" ? m.documents : m.collectedCents,
  }));
  const companies = [...(s?.companiesChart ?? [])]
    .filter((c) => c.documents > 0)
    .sort((a, b) => b.documents - a.documents);
  const topCompanies = companies.slice(0, 6);
  const otherDocs = companies.slice(6).reduce((sum, c) => sum + c.documents, 0);
  const maxCompany = Math.max(1, ...topCompanies.map((c) => c.documents), otherDocs);

  const actions = [
    {
      label: "وثائق بانتظار الاعتماد",
      hint: "حدّد القسط ليتمكن العميل من الدفع",
      count: counts?.awaiting_approval,
      to: "/documents?status=awaiting_approval",
      icon: Clock,
    },
    {
      label: "وثائق بانتظار الدفع",
      hint: "معتمدة ولم يدفعها العميل بعد",
      count: counts?.awaiting_payment,
      to: "/documents?status=awaiting_payment",
      icon: CreditCard,
    },
    {
      label: `وثائق تنتهي خلال ${EXPIRING_DAYS} يوماً`,
      hint: "ذكّر العملاء بالتجديد",
      count: counts?.expiring,
      to: "/documents?status=expiring",
      icon: AlarmClock,
    },
    {
      label: "طلبات تجديد جديدة",
      hint: "بانتظار الاعتماد",
      count: renews.data?.data.total,
      to: "/renews",
      icon: RefreshCcw,
    },
    ...(isAdmin
      ? [
          {
            label: "مدفوعات تحتاج مراجعة",
            hint: "توقفت معالجتها تلقائياً",
            count: review.data?.counts.REVIEW,
            to: "/payments?status=REVIEW",
            icon: AlertTriangle,
          },
        ]
      : []),
  ];
  const pending = actions.filter((a) => (a.count ?? 0) > 0);

  const firstName = name?.trim().split(/\s+/)[0];
  const today = new Date().toLocaleDateString("ar-EG", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Africa/Cairo",
  });

  return (
    <div className="pb-10 space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="m-0 text-2xl font-bold text-[#121E2C]">
            مرحباً{firstName ? `، ${firstName}` : ""}
          </h1>
          <p className="m-0 mt-1 text-sm text-gray-500">
            {today} ·{" "}
            {isAdmin ? "نظرة عامة على أداء الشركة" : "نظرة عامة على أداء المعرض"}
          </p>
        </div>
        {stats.isError && (
          <button
            onClick={() => stats.refetch()}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-sm rounded-lg bg-red-50 text-red-700"
          >
            <AlertTriangle size={15} /> تعذر تحميل الإحصائيات · إعادة المحاولة
          </button>
        )}
      </div>

      {/* KPI row */}
      <div
        className={`grid grid-cols-1 sm:grid-cols-2 gap-4 ${isAdmin ? "xl:grid-cols-5" : "xl:grid-cols-4"}`}
      >
        <div className="sm:col-span-2 xl:col-span-1 rounded-2xl p-5 text-white bg-gradient-to-br from-[#1c46a2] to-[#1f9c9a] shadow-sm">
          <div className="flex items-start justify-between gap-3">
            <span className="text-sm text-white/80">الأقساط المحصّلة</span>
            <span className="w-10 h-10 rounded-xl bg-white/15 flex items-center justify-center">
              <Wallet size={20} />
            </span>
          </div>
          {stats.isLoading ? (
            <span className="block h-8 w-28 mt-2 rounded bg-white/20 animate-pulse" />
          ) : (
            <strong
              className="block mt-1 text-3xl font-bold tabular-nums"
              title={egp(s?.collectedCents)}
            >
              {egp(s?.collectedCents, true)}
            </strong>
          )}
          <span className="block mt-1 text-xs text-white/80">
            هذا الشهر: {egp(s?.collectedThisMonthCents)} · عبر التطبيق
          </span>
        </div>
        <StatTile
          label="الوثائق"
          value={num(s?.totalDocuments)}
          hint={thisMonth ? `${num(thisMonth.documents)} جديدة هذا الشهر` : undefined}
          icon={FileText}
          to="/documents"
          loading={stats.isLoading}
        />
        <StatTile
          label="العملاء"
          value={num(s?.totalUsers)}
          icon={Users}
          to="/users"
          loading={stats.isLoading}
        />
        <StatTile
          label={isAdmin ? "شركاء النجاح" : "البائعين"}
          value={num(s?.totalPartners)}
          icon={Store}
          to="/users"
          loading={stats.isLoading}
        />
        {isAdmin && (
          <StatTile
            label="شركات التأمين"
            value={num(s?.totalCompanies)}
            icon={Building2}
            to="/companies"
            loading={stats.isLoading}
          />
        )}
      </div>

      {/* Needs action + status split */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card title="يحتاج إجراء">
          {docs.isLoading ? (
            <div className="space-y-2">
              {[0, 1, 2].map((i) => (
                <div key={i} className="h-14 rounded-xl bg-gray-50 animate-pulse" />
              ))}
            </div>
          ) : pending.length === 0 ? (
            <div className="flex items-center gap-3 p-4 rounded-xl bg-green-50 text-green-800">
              <CheckCircle2 size={22} />
              <span className="text-sm font-medium">
                لا توجد مهام معلّقة الآن.
              </span>
            </div>
          ) : (
            <ul className="m-0 p-0 list-none space-y-2">
              {pending.map(({ label, hint, count, to, icon: Icon }) => (
                <li key={label}>
                  <Link
                    to={to}
                    className="group flex items-center gap-3 p-3 rounded-xl border border-gray-100 hover:border-[#1c46a2]/30 hover:bg-[#1c46a2]/[0.03] transition"
                  >
                    <span className="w-9 h-9 rounded-lg bg-gray-100 text-gray-600 flex items-center justify-center shrink-0">
                      <Icon size={18} />
                    </span>
                    <span className="flex-1 min-w-0">
                      <span className="block text-sm font-semibold text-gray-800">
                        {label}
                      </span>
                      <span className="block text-xs text-gray-500">{hint}</span>
                    </span>
                    <span className="min-w-8 h-7 px-2 rounded-full bg-[#1c46a2] text-white text-sm font-bold flex items-center justify-center tabular-nums">
                      {num(count)}
                    </span>
                    <ChevronLeft
                      size={18}
                      className="text-gray-300 group-hover:text-[#1c46a2]"
                    />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card
          title="حالة الوثائق"
          action={
            <span className="text-sm text-gray-500 tabular-nums">
              {num(totalDocs)} وثيقة
            </span>
          }
        >
          {docs.isLoading ? (
            <div className="h-48 rounded-xl bg-gray-50 animate-pulse" />
          ) : totalDocs === 0 ? (
            <p className="m-0 text-sm text-gray-400">لا توجد وثائق بعد.</p>
          ) : (
            <>
              {/* Thin segmented bar; the rows below carry names and figures. */}
              <div
                className="flex h-3 gap-[2px] rounded-full overflow-hidden mb-5"
                role="img"
                aria-label={STATUS_SERIES.map(
                  (st) => `${st.label}: ${num(counts?.[st.key])}`,
                ).join("، ")}
              >
                {STATUS_SERIES.map((st) =>
                  counts?.[st.key] ? (
                    <span
                      key={st.key}
                      title={`${st.label}: ${num(counts[st.key])}`}
                      style={{
                        width: `${(counts[st.key] / totalDocs) * 100}%`,
                        background: st.color,
                      }}
                    />
                  ) : null,
                )}
              </div>
              <ul className="m-0 p-0 list-none divide-y divide-gray-100">
                {STATUS_SERIES.map(({ key, label, color, icon: Icon }) => {
                  const count = counts?.[key] ?? 0;
                  return (
                    <li key={key}>
                      <Link
                        to={`/documents?status=${key}`}
                        className="flex items-center gap-3 py-2.5 px-1 rounded-lg hover:bg-gray-50"
                      >
                        <span
                          aria-hidden
                          className="w-2.5 h-2.5 rounded-sm shrink-0"
                          style={{ background: color }}
                        />
                        <Icon size={16} className="text-gray-400 shrink-0" />
                        <span className="flex-1 text-sm text-gray-700">
                          {label}
                        </span>
                        <span className="text-sm font-semibold text-gray-900 tabular-nums">
                          {num(count)}
                        </span>
                        <span className="w-12 text-left text-xs text-gray-400 tabular-nums">
                          {Math.round((count / totalDocs) * 100).toLocaleString("ar-EG")}٪
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </>
          )}
        </Card>
      </div>

      {/* Trend + companies */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <Card
          title={
            metric === "documents"
              ? "الوثائق الجديدة شهرياً"
              : "الأقساط المحصّلة شهرياً"
          }
          className="xl:col-span-2"
          action={
            <div
              role="group"
              aria-label="المؤشر"
              className="inline-flex p-1 rounded-lg bg-gray-100 text-sm"
            >
              {(
                [
                  ["documents", "الوثائق"],
                  ["collected", "المحصّل"],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  onClick={() => setMetric(key)}
                  aria-pressed={metric === key}
                  className={`px-3 py-1 rounded-md transition ${
                    metric === key
                      ? "bg-white shadow-sm text-[#121E2C] font-semibold"
                      : "text-gray-500 hover:text-gray-800"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          }
        >
          {stats.isLoading ? (
            <div className="h-72 rounded-xl bg-gray-50 animate-pulse" />
          ) : trend.length === 0 ? (
            <p className="m-0 text-sm text-gray-400">لا توجد بيانات بعد.</p>
          ) : (
            <div dir="ltr" className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={trend} margin={{ top: 8, right: 4, left: 4, bottom: 0 }}>
                  <CartesianGrid vertical={false} stroke={GRID} />
                  {/* RTL: time runs right → left, value axis on the right. */}
                  <XAxis
                    dataKey="label"
                    reversed
                    tickLine={false}
                    axisLine={{ stroke: "#c3c2b7" }}
                    tick={{ fill: AXIS_TEXT, fontSize: 12 }}
                  />
                  <YAxis
                    orientation="right"
                    allowDecimals={false}
                    tickLine={false}
                    axisLine={false}
                    width={metric === "collected" ? 72 : 40}
                    tick={{ fill: AXIS_TEXT, fontSize: 12 }}
                    tickFormatter={(v: number) =>
                      metric === "collected" ? egp(v, true) : num(v)
                    }
                  />
                  <Tooltip
                    cursor={{ fill: "rgba(28,70,162,0.06)" }}
                    content={<TrendTooltip metric={metric} />}
                  />
                  <Bar
                    dataKey="value"
                    fill={BAR}
                    radius={[4, 4, 0, 0]}
                    maxBarSize={40}
                    isAnimationActive={false}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
          {metric === "collected" && (
            <p className="m-0 mt-3 text-xs text-gray-400">
              يشمل الوثائق والتجديدات المدفوعة عبر التطبيق فقط.
            </p>
          )}
        </Card>

        <Card title={isAdmin ? "الوثائق حسب الشركة" : "الوثائق حسب البائع"}>
          {stats.isLoading ? (
            <div className="h-72 rounded-xl bg-gray-50 animate-pulse" />
          ) : topCompanies.length === 0 ? (
            <p className="m-0 text-sm text-gray-400">لا توجد بيانات بعد.</p>
          ) : (
            <ul className="m-0 p-0 list-none space-y-3">
              {[
                ...topCompanies.map((c) => ({ name: c.companyName, value: c.documents })),
                ...(otherDocs ? [{ name: "أخرى", value: otherDocs }] : []),
              ].map((row) => (
                <li key={row.name} title={`${row.name}: ${num(row.value)} وثيقة`}>
                  <div className="flex items-center justify-between gap-3 mb-1 text-sm">
                    <span className="truncate text-gray-700">{row.name}</span>
                    <span className="font-semibold text-gray-900 tabular-nums">
                      {num(row.value)}
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-gray-100">
                    <div
                      className="h-full rounded-full"
                      style={{
                        width: `${(row.value / maxCompany) * 100}%`,
                        background: row.name === "أخرى" ? "#a3a29b" : BAR,
                      }}
                    />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      {/* Recent documents */}
      <Card
        title="أحدث الوثائق"
        action={
          <Link
            to="/documents"
            className="inline-flex items-center gap-1 text-sm text-[#1c46a2] hover:underline"
          >
            عرض الكل <ChevronLeft size={16} />
          </Link>
        }
      >
        {docs.isLoading ? (
          <div className="h-40 rounded-xl bg-gray-50 animate-pulse" />
        ) : recent.length === 0 ? (
          <p className="m-0 text-sm text-gray-400">لا توجد وثائق بعد.</p>
        ) : (
          <ul className="m-0 p-0 list-none divide-y divide-gray-100">
            {recent.map((d) => (
              <li key={d.id}>
                <Link
                  to={`/documents/${d.id}`}
                  className="flex flex-wrap items-center gap-x-4 gap-y-1 py-3 px-1 rounded-lg hover:bg-gray-50"
                >
                  <span className="flex-1 min-w-[180px]">
                    <span className="block text-sm font-semibold text-gray-800">
                      {d.user.name}
                    </span>
                    <span className="block text-xs text-gray-500">
                      {d.company.name} · {formatDate(d.createdAt)}
                    </span>
                  </span>
                  <LifecycleBadge doc={d} />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
};

export default Home;
