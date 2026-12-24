import { Fragment, useMemo, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import toast from "react-hot-toast";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  Pencil,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import Loading from "../../../components/loading";
import DeleteDialog from "../../../components/DeleteDialog";
import { ListState } from "../../../components/list/ListParts";
import { iconBtn, textBtn } from "../../../components/list/styles";
import { queryClient } from "../../../main";
import { useRules } from "../../../hooks/useRules";
import {
  deleteRanges,
  rulesError,
  saveRanges,
  type RangeKind,
} from "../../../services/rules";
import PricingLayout, { type PricingContext } from "./PricingLayout";
import RangeBatchDialog, { type CopySource } from "./RangeBatchDialog";
import {
  analyse,
  checkDrafts,
  countRanges,
  fmt,
  fmtValue,
  KINDS,
  lifeYearsOf,
  newDraft,
  planLabel,
  rangeRows,
  segmentLabel,
  segmentsFor,
  siblingSegment,
  yearsLabel,
  type Draft,
  type KindConfig,
  type RangeRule,
} from "./pricing";

type DialogState = { segment: string; rows?: Draft[] } | null;

const toDrafts = (rows: RangeRule[]) =>
  [...rows]
    .sort((a, b) => a.from - b.from)
    .map((r) => newDraft(String(r.from), String(r.to), String(r.value)));

/** Pricing by ranges: car value (new/used), health age (by gender), life age (by gender and duration). */
export default function RangeRulesPage({ kind }: { kind: RangeKind }) {
  const cfg = KINDS[kind];
  return (
    <PricingLayout
      view={kind === "CAR" ? "CAR_RANGE" : kind}
      help={cfg.help}
      count={(summary, planId) => countRanges(kind, summary, planId)}>
      {(ctx) => <RangeRulesBody key={ctx.plan.id} cfg={cfg} ctx={ctx} />}
    </PricingLayout>
  );
}

function RangeRulesBody({ cfg, ctx }: { cfg: KindConfig; ctx: PricingContext }) {
  const { data, isLoading, isError, refetch } = useRules({
    insuranceCompanyId: String(ctx.companyId),
    planId: String(ctx.plan.id),
  });
  const [dialog, setDialog] = useState<DialogState>(null);

  const rows = useMemo(() => rangeRows(cfg.kind, data), [cfg.kind, data]);
  const segments = segmentsFor(cfg.kind, rows);
  const lifeYears = lifeYearsOf(rows);

  // Copy sources: other segments of this plan, then every segment of the other plans.
  const sources = useMemo<CopySource[]>(() => {
    const list: CopySource[] = [];
    const add = (planName: string | null, planId: number, all: RangeRule[]) => {
      const bySegment = new Map<string, RangeRule[]>();
      for (const r of all) bySegment.set(r.segment, [...(bySegment.get(r.segment) ?? []), r]);
      for (const [segment, segRows] of bySegment)
        list.push({
          id: `${planId}|${segment}`,
          label: `${planName ? `${planName} · ` : ""}${segmentLabel(cfg.kind, segment)}`,
          rows: segRows,
        });
    };
    add(null, ctx.plan.id, rows);
    const others = rangeRows(cfg.kind, ctx.summary);
    if (!others.some((r) => r.planId === undefined))
      for (const plan of ctx.plans)
        if (plan.id !== ctx.plan.id)
          add(
            planLabel(plan),
            plan.id,
            others.filter((r) => r.planId === plan.id),
          );
    return list;
  }, [cfg.kind, ctx.plan.id, ctx.plans, ctx.summary, rows]);

  if (isLoading) return <Loading />;
  if (isError)
    return (
      <div className="bg-white rounded-2xl border border-gray-100">
        <ListState kind="error" onRetry={() => refetch()} />
      </div>
    );

  const cards = (segs: string[]) => (
    <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
      {segs.map((segment) => (
        <SegmentCard
          key={segment}
          cfg={cfg}
          ctx={ctx}
          segment={segment}
          rows={rows.filter((r) => r.segment === segment)}
          sibling={rows.filter((r) => r.segment === siblingSegment(cfg.kind, segment))}
          onAdd={(prefill) => setDialog({ segment, rows: prefill })}
          onCopyTo={(target, from) => setDialog({ segment: target, rows: toDrafts(from) })}
        />
      ))}
    </div>
  );

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <h2 className="text-base font-bold text-[#121E2C] m-0">{cfg.title}</h2>
          <span className="px-2.5 py-0.5 text-xs font-semibold text-[#1c46a2] bg-[#1c46a2]/10 rounded-full">
            {rows.length} شريحة
          </span>
        </div>
        <div className="flex items-center gap-2">
          {cfg.kind === "LIFE" && lifeYears.length > 0 && (
            <button
              type="button"
              onClick={() => setDialog({ segment: "male:" })}
              className="inline-flex items-center gap-1.5 px-4 h-9 text-sm font-medium rounded-lg border border-gray-200 bg-white text-gray-700 hover:bg-gray-50">
              <Plus size={16} />
              مدة جديدة
            </button>
          )}
          <button
            type="button"
            onClick={() =>
              setDialog({
                segment: cfg.kind === "LIFE" ? `male:${lifeYears[0] ?? ""}` : segments[0],
              })
            }
            className="inline-flex items-center gap-1.5 px-4 h-9 text-sm font-medium rounded-lg text-white bg-gradient-to-l from-[#1c46a2] to-[#2a8fb0] shadow-sm">
            <Plus size={16} />
            إضافة شرائح
          </button>
        </div>
      </div>

      {cfg.kind === "LIFE" ? (
        lifeYears.length ? (
          lifeYears.map((y) => (
            <section key={y} className="space-y-3">
              <h3 className="text-sm font-semibold text-gray-700 m-0 pt-2">
                مدة الوثيقة: {yearsLabel(y)}
              </h3>
              {cards(segments.filter((s) => s.endsWith(`:${y}`)))}
            </section>
          ))
        ) : (
          <EmptyPlan
            text="لا توجد أسعار حياة لهذه الباقة بعد."
            onAdd={() => setDialog({ segment: "male:" })}
          />
        )
      ) : (
        cards(segments)
      )}

      {dialog && (
        <RangeBatchDialog
          cfg={cfg}
          ctx={{
            planId: ctx.plan.id,
            insuranceCompanyId: ctx.companyId,
            planName: planLabel(ctx.plan),
          }}
          initialSegment={dialog.segment}
          initialRows={dialog.rows}
          lifeYears={lifeYears}
          planRows={rows}
          sources={sources}
          onClose={() => setDialog(null)}
        />
      )}
    </>
  );
}

function EmptyPlan({ text, onAdd }: { text: string; onAdd: () => void }) {
  return (
    <div className="bg-white rounded-2xl border border-dashed border-gray-300 py-14 text-center">
      <p className="text-sm text-gray-600 m-0">{text}</p>
      <button
        type="button"
        onClick={onAdd}
        className="mt-3 inline-flex items-center gap-1.5 text-sm text-[#1c46a2] hover:underline">
        <Plus size={15} />
        إضافة شرائح
      </button>
    </div>
  );
}

const cellInput =
  "w-full h-8 px-2 text-sm rounded-md border bg-white focus:outline-none focus:ring-2 focus:ring-[#1c46a2]/30";

function SegmentCard({
  cfg,
  ctx,
  segment,
  rows,
  sibling,
  onAdd,
  onCopyTo,
}: {
  cfg: KindConfig;
  ctx: PricingContext;
  segment: string;
  rows: RangeRule[];
  sibling: RangeRule[];
  onAdd: (prefill?: Draft[]) => void;
  onCopyTo: (target: string, rows: RangeRule[]) => void;
}) {
  const analysis = useMemo(() => analyse(rows), [rows]);
  const [selected, setSelected] = useState<number[]>([]);
  const [editing, setEditing] = useState<{ id: number; draft: Draft } | null>(null);
  const [toDelete, setToDelete] = useState<number[] | null>(null);
  const label = segmentLabel(cfg.kind, segment);
  const siblingKey = siblingSegment(cfg.kind, segment);
  const siblingLabel = segmentLabel(cfg.kind, siblingKey);

  const editCheck = editing
    ? checkDrafts([editing.draft], rows, cfg, editing.id)
    : undefined;
  const editErrors = editing ? editCheck?.errors[editing.draft.key] : undefined;

  const saveEdit = useMutation({
    mutationFn: () => {
      const row = editCheck!.rows[0];
      return saveRanges(
        cfg.kind,
        { planId: ctx.plan.id, insuranceCompanyId: ctx.companyId },
        segment,
        [{ id: editing!.id, from: row.from, to: row.to, value: row.value }],
      );
    },
    onSuccess: () => {
      toast.success("تم حفظ التعديل");
      queryClient.invalidateQueries({ queryKey: ["rules"] });
      setEditing(null);
    },
    onError: (error) => toast.error(rulesError(error), { duration: 6000 }),
  });

  const remove = useMutation({
    mutationFn: (ids: number[]) => deleteRanges(cfg.kind, ids),
    onSuccess: (_, ids) => {
      toast.success(ids.length > 1 ? `تم حذف ${ids.length} شرائح` : "تم حذف الشريحة");
      queryClient.invalidateQueries({ queryKey: ["rules"] });
      setSelected((s) => s.filter((id) => !ids.includes(id)));
      setToDelete(null);
    },
    onError: (error) => {
      toast.error(rulesError(error), { duration: 7000 });
      setToDelete(null);
    },
  });

  const gaps = analysis.gapBefore.size;
  const overlaps = analysis.overlaps.size;
  const allSelected = rows.length > 0 && selected.length === rows.length;
  const showValue = (v: number) =>
    cfg.percent ? `${fmtValue(v)}%` : `${fmt(v)} ${cfg.valueUnit}`;

  const startEdit = (r: RangeRule) =>
    setEditing({ id: r.id, draft: newDraft(String(r.from), String(r.to), String(r.value)) });
  const onEditKey = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") setEditing(null);
    if (e.key === "Enter" && editCheck?.ok) saveEdit.mutate();
  };

  return (
    <section className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
      <header className="flex flex-wrap items-start justify-between gap-3 px-4 pt-4 pb-3">
        <div>
          <div className="flex items-center gap-2">
            <h3 className="text-sm font-bold text-[#121E2C] m-0">{label}</h3>
            <span className="text-xs text-gray-500">{rows.length} شريحة</span>
          </div>
          {rows.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 mt-1.5 text-xs">
              <span className="text-gray-500">
                تغطي من{" "}
                <b className="font-semibold text-gray-700" dir="ltr">
                  {fmt(analysis.min!)}
                </b>{" "}
                إلى{" "}
                <b className="font-semibold text-gray-700" dir="ltr">
                  {fmt(analysis.max!)}
                </b>{" "}
                {cfg.boundUnit}
              </span>
              {overlaps > 0 ? (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-red-50 text-red-700 ring-1 ring-red-200">
                  <AlertTriangle size={12} />
                  {overlaps} تداخل
                </span>
              ) : gaps > 0 ? (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 ring-1 ring-amber-200">
                  <AlertTriangle size={12} />
                  {gaps === 1 ? "فجوة واحدة" : `${gaps} فجوات`}
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200">
                  <CheckCircle2 size={12} />
                  متصلة
                </span>
              )}
            </div>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {selected.length > 0 && (
            <button
              type="button"
              onClick={() => setToDelete(selected)}
              className={`${textBtn} text-red-700 bg-red-50 hover:bg-red-100`}>
              <Trash2 size={13} />
              حذف المحدد ({selected.length})
            </button>
          )}
          {rows.length > 0 && (
            <button
              type="button"
              onClick={() => onCopyTo(siblingKey, rows)}
              title={`نفس الشرائح والقيم لـ${siblingLabel}، تقدر تعدّلها قبل الحفظ`}
              className={`${textBtn} text-gray-700 bg-gray-100 hover:bg-gray-200`}>
              <Copy size={13} />
              نسخ إلى {siblingLabel}
            </button>
          )}
          <button
            type="button"
            onClick={() => onAdd()}
            className={`${textBtn} text-[#1c46a2] bg-[#1c46a2]/5 hover:bg-[#1c46a2]/10`}>
            <Plus size={13} />
            إضافة
          </button>
        </div>
      </header>

      {rows.length === 0 ? (
        <div className="mx-4 mb-4 rounded-xl border border-dashed border-gray-200 py-8 text-center">
          <p className="text-sm text-gray-500 m-0">
            لا توجد أسعار لـ{label} في هذه الباقة.
          </p>
          <div className="flex justify-center gap-3 mt-3">
            <button
              type="button"
              onClick={() => onAdd()}
              className="text-xs font-medium text-[#1c46a2] hover:underline">
              إضافة شرائح
            </button>
            {sibling.length > 0 && (
              <button
                type="button"
                onClick={() => onCopyTo(segment, sibling)}
                className="text-xs font-medium text-[#1c46a2] hover:underline">
                نسخ من {siblingLabel} ({sibling.length})
              </button>
            )}
          </div>
        </div>
      ) : (
        <table className="w-full text-sm">
          <thead>
            <tr className="text-xs text-gray-500 border-y border-gray-100 bg-gray-50/70">
              <th className="w-10 py-2 px-3">
                <input
                  type="checkbox"
                  aria-label="تحديد الكل"
                  checked={allSelected}
                  onChange={() => setSelected(allSelected ? [] : rows.map((r) => r.id))}
                />
              </th>
              <th className="py-2 px-2 text-right font-medium">
                {cfg.boundLabel} ({cfg.boundUnit})
              </th>
              <th className="py-2 px-2 text-right font-medium">{cfg.valueLabel}</th>
              <th className="w-24 py-2 px-3" />
            </tr>
          </thead>
          <tbody>
            {analysis.rows.map((r) => {
              const gap = analysis.gapBefore.get(r.id);
              const overlap = analysis.overlaps.get(r.id);
              const isEditing = editing?.id === r.id;
              const checked = selected.includes(r.id);
              return (
                <Fragment key={r.id}>
                  {gap && (
                    <tr className="bg-amber-50/70">
                      <td colSpan={4} className="px-3 py-2 text-xs text-amber-800">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5">
                            <AlertTriangle size={13} />
                            لا يوجد سعر من{" "}
                            <b dir="ltr">{fmt(gap.from)}</b> إلى{" "}
                            <b dir="ltr">{fmt(gap.to)}</b>
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              onAdd([newDraft(String(gap.from), String(gap.to))])
                            }
                            className="font-medium text-amber-900 hover:underline">
                            إضافة شريحة هنا
                          </button>
                        </div>
                      </td>
                    </tr>
                  )}
                  <tr
                    className={`border-b border-gray-100 last:border-0 ${
                      overlap
                        ? "bg-red-50/60"
                        : checked
                          ? "bg-blue-50/50"
                          : "hover:bg-gray-50/70"
                    }`}>
                    <td className="py-2.5 px-3 align-top">
                      <input
                        type="checkbox"
                        aria-label={`تحديد ${fmt(r.from)} – ${fmt(r.to)}`}
                        checked={checked}
                        onChange={() =>
                          setSelected((s) =>
                            s.includes(r.id) ? s.filter((x) => x !== r.id) : [...s, r.id],
                          )
                        }
                      />
                    </td>
                    {isEditing ? (
                      <>
                        <td className="py-2 px-2">
                          <div className="flex items-center gap-1.5" dir="ltr">
                            <input
                              aria-label="من"
                              inputMode="numeric"
                              autoFocus
                              value={editing.draft.from}
                              onKeyDown={onEditKey}
                              onChange={(e) =>
                                setEditing({ ...editing, draft: { ...editing.draft, from: e.target.value } })
                              }
                              className={`${cellInput} ${editErrors?.from ? "border-red-400" : "border-gray-300"}`}
                            />
                            <span className="text-gray-400">–</span>
                            <input
                              aria-label="إلى"
                              inputMode="numeric"
                              value={editing.draft.to}
                              onKeyDown={onEditKey}
                              onChange={(e) =>
                                setEditing({ ...editing, draft: { ...editing.draft, to: e.target.value } })
                              }
                              className={`${cellInput} ${editErrors?.to ? "border-red-400" : "border-gray-300"}`}
                            />
                          </div>
                          {(editErrors?.from || editErrors?.to) && (
                            <span className="block mt-1 text-[11px] text-red-600">
                              {editErrors.from || editErrors.to}
                            </span>
                          )}
                        </td>
                        <td className="py-2 px-2">
                          <input
                            aria-label={cfg.valueLabel}
                            inputMode={cfg.percent ? "decimal" : "numeric"}
                            dir="ltr"
                            value={editing.draft.value}
                            onKeyDown={onEditKey}
                            onChange={(e) =>
                              setEditing({ ...editing, draft: { ...editing.draft, value: e.target.value } })
                            }
                            className={`${cellInput} max-w-28 ${editErrors?.value ? "border-red-400" : "border-gray-300"}`}
                          />
                          {editErrors?.value && (
                            <span className="block mt-1 text-[11px] text-red-600">
                              {editErrors.value}
                            </span>
                          )}
                        </td>
                        <td className="py-2 px-3">
                          <div className="flex justify-end gap-1">
                            <button
                              type="button"
                              onClick={() => saveEdit.mutate()}
                              disabled={!editCheck?.ok || saveEdit.isPending}
                              aria-label="حفظ"
                              className={`${iconBtn} text-emerald-700 bg-emerald-50 hover:bg-emerald-100 disabled:opacity-40`}>
                              <Check size={15} />
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditing(null)}
                              aria-label="إلغاء"
                              className={`${iconBtn} text-gray-600 bg-gray-100 hover:bg-gray-200`}>
                              <X size={15} />
                            </button>
                          </div>
                        </td>
                      </>
                    ) : (
                      <>
                        <td className="py-2.5 px-2">
                          <span dir="ltr" className="font-medium text-gray-800 tabular-nums">
                            {fmt(r.from)} – {fmt(r.to)}
                          </span>
                          {overlap && (
                            <span className="block text-[11px] text-red-600 mt-0.5">
                              متداخلة مع {fmt(overlap.from)} – {fmt(overlap.to)}: سيظهر للعميل سعران
                            </span>
                          )}
                        </td>
                        <td className="py-2.5 px-2">
                          <span className="inline-flex px-2 py-0.5 rounded-md bg-[#1c46a2]/5 text-[#1c46a2] font-semibold tabular-nums" dir="ltr">
                            {showValue(r.value)}
                          </span>
                        </td>
                        <td className="py-2.5 px-3">
                          <div className="flex justify-end gap-1">
                            <button
                              type="button"
                              onClick={() => startEdit(r)}
                              aria-label={`تعديل ${fmt(r.from)} – ${fmt(r.to)}`}
                              className={`${iconBtn} text-blue-700 bg-blue-50 hover:bg-blue-100`}>
                              <Pencil size={14} />
                            </button>
                            <button
                              type="button"
                              onClick={() => setToDelete([r.id])}
                              aria-label={`حذف ${fmt(r.from)} – ${fmt(r.to)}`}
                              className={`${iconBtn} text-red-600 bg-red-50 hover:bg-red-100`}>
                              <Trash2 size={14} />
                            </button>
                          </div>
                        </td>
                      </>
                    )}
                  </tr>
                </Fragment>
              );
            })}
          </tbody>
        </table>
      )}

      <DeleteDialog
        isOpen={!!toDelete}
        title={toDelete && toDelete.length > 1 ? "حذف الشرائح" : "حذف الشريحة"}
        message={`سيتم حذف ${toDelete?.length ?? 0} شريحة من ${label}، ولن يجد العملاء سعرًا للقيم التي كانت تغطيها.`}
        isLoading={remove.isPending}
        onCancel={() => setToDelete(null)}
        onConfirm={() => toDelete && remove.mutate(toDelete)}
      />
    </section>
  );
}
