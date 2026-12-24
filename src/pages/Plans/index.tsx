import { useState } from "react";
import { Link } from "react-router-dom";
import { useMutation } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { AlertTriangle, Building2, Check, FileText, Pencil, Plus, Star, Tags, Trash2 } from "lucide-react";
import Loading from "../../components/loading";
import DeleteDialog from "../../components/DeleteDialog";
import { ListHeader, ListState, SearchInput, StatusCards, type StatusCard } from "../../components/list/ListParts";
import { iconBtn } from "../../components/list/styles";
import { useListParams } from "../../components/list/useListParams";
import { queryClient } from "../../main";
import { usePlansAdmin } from "../../hooks/usePlans";
import { deletePlan, planError, type Plan } from "../../services/plans";
import PlanIcon from "./PlanIcon";
import { KIND_ORDER, KINDS, kindOf, priceCount, type PlanKind } from "./plan-utils";

const PREVIEW = 3;
const dateFmt = new Intl.DateTimeFormat("ar-EG", { day: "numeric", month: "short", year: "numeric" });

export default function Plans() {
  const list = useListParams();
  const kind = (KIND_ORDER as string[]).includes(list.params.get("type") ?? "")
    ? (list.params.get("type") as PlanKind)
    : undefined;
  const [toDelete, setToDelete] = useState<Plan | null>(null);
  const { data, isLoading, isError, isFetching, refetch } = usePlansAdmin();

  const remove = useMutation({
    mutationFn: (id: number) => deletePlan(id),
    onSuccess: () => {
      toast.success("تم حذف الباقة");
      queryClient.invalidateQueries({ queryKey: ["plans"] });
      setToDelete(null);
    },
    onError: (error) => {
      toast.error(planError(error).message, { duration: 7000 });
      setToDelete(null);
    },
  });

  const plans = data?.results ?? [];
  const counts = plans.reduce<Partial<Record<PlanKind, number>>>((acc, p) => {
    const k = kindOf(p);
    acc[k] = (acc[k] ?? 0) + 1;
    return acc;
  }, {});
  const q = (list.search ?? "").toLowerCase();
  const visible = plans.filter(
    (p) =>
      (!kind || kindOf(p) === kind) &&
      (!q ||
        [p.name, p.arName, p.hint, p.arHint].some((t) => t?.toLowerCase().includes(q))),
  );
  const cards: StatusCard<PlanKind>[] = KIND_ORDER.map((k) => ({ key: k, label: KINDS[k].label, tone: KINDS[k].card }));
  const sections = KIND_ORDER.filter((k) => !kind || k === kind)
    .map((k) => ({ kind: k, plans: visible.filter((p) => kindOf(p) === k) }))
    .filter((s) => s.plans.length);

  const deleteMessage = (p: Plan) => {
    const c = p._count;
    const prices = priceCount(p);
    if (!c) return `سيتم حذف باقة «${p.arName || p.name}» وكل أسعارها عند الشركات. لا يمكن التراجع.`;
    const parts = [
      c.companyPlan ? `ستُزال من ${c.companyPlan.toLocaleString("ar-EG")} شركة` : "",
      prices ? `وتُحذف ${prices.toLocaleString("ar-EG")} شريحة سعر خاصة بها` : "",
    ].filter(Boolean);
    return `سيتم حذف باقة «${p.arName || p.name}»${parts.length ? `؛ ${parts.join(" ")}` : ""}. لا يمكن التراجع.`;
  };

  return (
    <div className="pb-10">
      <ListHeader
        title="باقات التأمين"
        subtitle="الباقات التي يختار منها العميل في التطبيق، وتضع كل شركة أسعارها لكل باقة."
        total={plans.length || undefined}
        fetching={isFetching}
        onRefresh={() => refetch()}
        actions={
          <Link
            to="/plans/add"
            className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-white rounded-lg bg-gradient-to-l from-[#1c46a2] to-[#2a8fb0] shadow-sm">
            <Plus size={16} />
            إضافة باقة
          </Link>
        }
      />

      <StatusCards<PlanKind>
        cards={cards}
        counts={data ? counts : undefined}
        active={kind}
        onChange={(k) => list.change({ type: k })}
        allLabel="كل الباقات"
      />

      <div className="flex flex-wrap items-center gap-3 mb-5">
        <div className="flex-1 min-w-56 max-w-md">
          <SearchInput
            value={list.search}
            onSearch={(search) => list.change({ search })}
            placeholder="ابحث باسم الباقة أو وصفها"
          />
        </div>
        {list.hasFilters && (
          <button type="button" onClick={list.reset} className="text-xs text-[#1c46a2] hover:underline">
            مسح الفلاتر
          </button>
        )}
      </div>

      {isLoading ? (
        <Loading />
      ) : isError ? (
        <div className="bg-white rounded-2xl border border-gray-100">
          <ListState kind="error" onRetry={() => refetch()} />
        </div>
      ) : !plans.length ? (
        <div className="bg-white rounded-2xl border border-dashed border-gray-300 py-16 text-center">
          <p className="text-sm text-gray-600 m-0">لا توجد باقات بعد.</p>
          <Link to="/plans/add" className="inline-block mt-3 text-sm text-[#1c46a2] hover:underline">
            إضافة باقة
          </Link>
        </div>
      ) : !sections.length ? (
        <div className="bg-white rounded-2xl border border-gray-100">
          <ListState kind="empty" onClear={list.reset} />
        </div>
      ) : (
        <div className="space-y-8">
          {sections.map((s) => (
            <section key={s.kind}>
              <h2 className="flex items-center gap-2 text-sm font-semibold text-gray-700 m-0 mb-3">
                <span className={`w-7 h-7 rounded-lg inline-flex items-center justify-center ring-1 ${KINDS[s.kind].tone}`}>
                  <PlanIcon kind={s.kind} size={15} />
                </span>
                {KINDS[s.kind].plural}
                <span className="text-xs font-normal text-gray-400">{s.plans.length.toLocaleString("ar-EG")}</span>
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 2xl:grid-cols-3 gap-4 items-start">
                {s.plans.map((p) => (
                  <PlanCard key={p.id} plan={p} onDelete={() => setToDelete(p)} />
                ))}
              </div>
            </section>
          ))}
        </div>
      )}

      <DeleteDialog
        isOpen={!!toDelete}
        title="حذف الباقة"
        message={toDelete ? deleteMessage(toDelete) : ""}
        isLoading={remove.isPending}
        onCancel={() => setToDelete(null)}
        onConfirm={() => toDelete && remove.mutate(toDelete.id)}
      />
    </div>
  );
}

function PlanCard({ plan, onDelete }: { plan: Plan; onDelete: () => void }) {
  const [open, setOpen] = useState(false);
  const kind = kindOf(plan);
  const features = (plan.arDescription?.length ? plan.arDescription : plan.description) ?? [];
  const shown = open ? features : features.slice(0, PREVIEW);
  const c = plan._count;
  const prices = priceCount(plan);
  const docs = c?.insuranceDocuments ?? 0;
  const hint = plan.arHint || plan.hint;

  return (
    <article
      className={`relative bg-white rounded-2xl border shadow-sm p-5 flex flex-col ${
        plan.recommend ? "border-amber-200" : "border-gray-100"
      }`}>
      {plan.recommend && (
        <span className="absolute -top-2.5 right-5 inline-flex items-center gap-1 px-2 h-5 text-[10px] font-semibold rounded-full bg-amber-400 text-white">
          <Star size={10} fill="currentColor" />
          موصى بها
        </span>
      )}
      <div className="flex items-start gap-3">
        <span className={`w-10 h-10 shrink-0 rounded-xl inline-flex items-center justify-center ring-1 ${KINDS[kind].tone}`}>
          <PlanIcon kind={kind} size={19} />
        </span>
        <div className="min-w-0 flex-1">
          <Link
            to={`/plans/edit/${plan.id}`}
            className="block text-base font-bold text-[#121E2C] hover:text-[#1c46a2] truncate">
            {plan.arName || plan.name}
          </Link>
          {plan.arName && (
            <p dir="ltr" className="text-xs text-gray-500 m-0 text-right truncate">
              {plan.name}
            </p>
          )}
        </div>
        <div className="flex gap-1">
          <Link
            to={`/plans/edit/${plan.id}`}
            aria-label={`تعديل ${plan.arName || plan.name}`}
            title="تعديل"
            className={`${iconBtn} text-blue-700 bg-blue-50 hover:bg-blue-100`}>
            <Pencil size={14} />
          </Link>
          <button
            type="button"
            onClick={onDelete}
            disabled={docs > 0}
            aria-label={`حذف ${plan.arName || plan.name}`}
            title={docs > 0 ? `صدرت عليها ${docs.toLocaleString("ar-EG")} وثيقة، فلا يمكن حذفها` : "حذف"}
            className={`${iconBtn} text-red-600 bg-red-50 hover:bg-red-100 disabled:opacity-35 disabled:cursor-not-allowed`}>
            <Trash2 size={14} />
          </button>
        </div>
      </div>

      {hint ? (
        <p className="text-sm text-gray-600 m-0 mt-3">{hint}</p>
      ) : (
        <p className="text-xs text-gray-400 m-0 mt-3">بدون وصف مختصر</p>
      )}

      {features.length > 0 ? (
        <ul className="m-0 mt-3 p-0 list-none space-y-1.5">
          {shown.map((f, i) => (
            <li key={i} className="flex items-start gap-2 text-xs text-gray-700">
              <Check size={14} className="shrink-0 mt-px text-emerald-600" />
              <span className="min-w-0 break-words">{f}</span>
            </li>
          ))}
          {features.length > PREVIEW && (
            <li>
              <button
                type="button"
                onClick={() => setOpen((v) => !v)}
                className="text-xs text-[#1c46a2] hover:underline">
                {open ? "عرض أقل" : `+${(features.length - PREVIEW).toLocaleString("ar-EG")} ميزة أخرى`}
              </button>
            </li>
          )}
        </ul>
      ) : (
        <p className="text-xs text-gray-400 m-0 mt-3">لم تُضف مميزات</p>
      )}

      <div className="mt-auto pt-4">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 pt-3 border-t border-gray-100 text-xs text-gray-500">
          {c ? (
            <>
              <span className="inline-flex items-center gap-1" title="شركات تقدم الباقة">
                <Building2 size={13} />
                {c.companyPlan.toLocaleString("ar-EG")} شركة
              </span>
              <span className="inline-flex items-center gap-1" title="شرائح ومجموعات أسعار">
                <Tags size={13} />
                {prices!.toLocaleString("ar-EG")} سعر
              </span>
              <span className="inline-flex items-center gap-1" title="وثائق صادرة">
                <FileText size={13} />
                {docs.toLocaleString("ar-EG")} وثيقة
              </span>
              {prices === 0 && (
                <span className="inline-flex items-center gap-1 px-1.5 h-5 rounded bg-amber-50 text-amber-800 ring-1 ring-amber-200">
                  <AlertTriangle size={11} />
                  بدون أسعار: لن يجد العميل عروضًا
                </span>
              )}
            </>
          ) : null}
          <span className="mr-auto text-gray-400">{dateFmt.format(new Date(plan.createdAt))}</span>
        </div>
      </div>
    </article>
  );
}
