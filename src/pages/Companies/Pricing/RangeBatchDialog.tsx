import { useMemo, useState, type ClipboardEvent, type KeyboardEvent } from "react";
import { Dialog } from "@mui/material";
import { useMutation } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { ClipboardPaste, Plus, Trash2, X } from "lucide-react";
import { queryClient } from "../../../main";
import { rulesError, saveRanges } from "../../../services/rules";
import {
  checkDrafts,
  fmt,
  GENDERS,
  CAR_TYPES,
  isBlank,
  newDraft,
  nextStart,
  parseTable,
  segmentLabel,
  toNumber,
  yearsLabel,
  type Draft,
  type KindConfig,
  type RangeRule,
} from "./pricing";

export interface CopySource {
  id: string;
  label: string;
  rows: RangeRule[];
}

type Field = "from" | "to" | "value";
const FIELDS: Field[] = ["from", "to", "value"];

const input =
  "w-full h-9 px-2.5 text-sm rounded-lg border bg-white text-gray-800 focus:outline-none focus:ring-2 focus:ring-[#1c46a2]/30";

/**
 * Adds several ranges to one segment at once. Each new row starts right after
 * the previous one; a table copied from Excel can be pasted into any cell.
 */
export default function RangeBatchDialog({
  cfg,
  ctx,
  initialSegment,
  initialRows,
  lifeYears = [],
  planRows,
  sources,
  onClose,
}: {
  cfg: KindConfig;
  ctx: { planId: number; insuranceCompanyId: number; planName: string };
  initialSegment: string;
  initialRows?: Draft[];
  /** Policy durations already priced (life). */
  lifeYears?: number[];
  /** Saved rows of the current plan, every segment. */
  planRows: RangeRule[];
  sources: CopySource[];
  onClose: () => void;
}) {
  const life = cfg.kind === "LIFE";
  const [base, initialYears = ""] = initialSegment.split(":");
  const [choice, setChoice] = useState(base);
  const [years, setYears] = useState(initialYears);
  const segment = life ? `${choice}:${years}` : choice;
  const yearsNumber = Number(years);
  const yearsOk = !life || (Number.isInteger(yearsNumber) && yearsNumber >= 1 && yearsNumber <= 100);

  const saved = useMemo(
    () => planRows.filter((r) => r.segment === segment),
    [planRows, segment],
  );

  const [rows, setRows] = useState<Draft[]>(
    () =>
      initialRows ?? [
        newDraft(String(nextStart(planRows.filter((r) => r.segment === initialSegment)))),
      ],
  );
  const [source, setSource] = useState("");

  const check = checkDrafts(rows, saved, cfg);
  const errorCount = Object.keys(check.errors).length;

  // A single untouched row follows the chosen segment's next start.
  const onSegment = (next: { choice?: string; years?: string }) => {
    const c = next.choice ?? choice;
    const y = next.years ?? years;
    if (next.choice !== undefined) setChoice(c);
    if (next.years !== undefined) setYears(y);
    const target = life ? `${c}:${y}` : c;
    if (rows.length === 1 && !rows[0].to && !rows[0].value)
      setRows([
        {
          ...rows[0],
          from: String(nextStart(planRows.filter((r) => r.segment === target))),
        },
      ]);
  };

  const update = (index: number, field: Field, value: string) =>
    setRows((current) => {
      const next = current.map((r, i) => (i === index ? { ...r, [field]: value } : r));
      // Keep the next row starting right after this one while it still follows it.
      if (field === "to" && next[index + 1]) {
        const oldTo = toNumber(current[index].to);
        const newTo = toNumber(value);
        const follower = next[index + 1];
        const followed =
          !follower.from.trim() ||
          (oldTo !== undefined && toNumber(follower.from) === oldTo + 1);
        if (followed && newTo !== undefined && Number.isInteger(newTo))
          next[index + 1] = { ...follower, from: String(newTo + 1) };
      }
      return next;
    });

  const addRow = () =>
    setRows((current) => {
      const last = current[current.length - 1];
      const lastTo = last ? toNumber(last.to) : undefined;
      const from =
        lastTo !== undefined && Number.isInteger(lastTo)
          ? String(lastTo + 1)
          : current.length
            ? ""
            : String(nextStart(saved));
      return [...current, newDraft(from)];
    });

  const removeRow = (index: number) =>
    setRows((current) =>
      current.length === 1
        ? [newDraft(String(nextStart(saved)))]
        : current.filter((_, i) => i !== index),
    );

  const onPaste = (index: number, field: Field) => (e: ClipboardEvent<HTMLInputElement>) => {
    const text = e.clipboardData.getData("text");
    if (!/[\t\n;]/.test(text.trim())) return;
    e.preventDefault();
    const table = parseTable(text);
    if (!table.length) return;
    const start = FIELDS.indexOf(field);
    setRows((current) => {
      const next = [...current];
      table.forEach((cells, offset) => {
        const at = index + offset;
        const row = next[at] ?? newDraft();
        const filled = { ...row };
        cells.slice(0, FIELDS.length - start).forEach((cell, c) => {
          filled[FIELDS[start + c]] = cell;
        });
        next[at] = filled;
      });
      return next;
    });
    toast.success(`تم لصق ${table.length} صف`);
  };

  const onKeyDown = (index: number) => (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" && index === rows.length - 1) {
      e.preventDefault();
      addRow();
    }
  };

  const applySource = (id: string) => {
    setSource(id);
    const src = sources.find((s) => s.id === id);
    if (!src) return;
    setRows(
      [...src.rows]
        .sort((a, b) => a.from - b.from)
        .map((r) => newDraft(String(r.from), String(r.to), String(r.value))),
    );
  };

  const save = useMutation({
    mutationFn: () =>
      saveRanges(
        cfg.kind,
        { planId: ctx.planId, insuranceCompanyId: ctx.insuranceCompanyId },
        segment,
        check.rows.map(({ from, to, value }) => ({ from, to, value })),
      ),
    onSuccess: () => {
      toast.success(`تم حفظ ${check.rows.length} شريحة`);
      queryClient.invalidateQueries({ queryKey: ["rules"] });
      onClose();
    },
    onError: (error) => toast.error(rulesError(error), { duration: 6000 }),
  });

  const segmentChoices = cfg.kind === "CAR" ? CAR_TYPES : GENDERS;
  const lastSaved = saved.length ? Math.max(...saved.map((r) => r.to)) : undefined;

  return (
    <Dialog open onClose={save.isPending ? undefined : onClose} fullWidth maxWidth="md">
      <div className="flex flex-col max-h-[90vh]" dir="rtl">
        <header className="flex items-start justify-between gap-3 px-6 pt-5 pb-4 border-b border-gray-100">
          <div>
            <h2 className="text-lg font-bold text-[#121E2C] m-0">إضافة شرائح</h2>
            <p className="text-xs text-gray-500 m-0 mt-1">
              {ctx.planName} · {cfg.title}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="w-8 h-8 inline-flex items-center justify-center rounded-lg text-gray-500 hover:bg-gray-100">
            <X size={18} />
          </button>
        </header>

        <div className="px-6 py-4 space-y-4 overflow-y-auto">
          {/* ---------- target ---------- */}
          <div className="flex flex-wrap items-end gap-4">
            <div>
              <span className="block text-xs font-medium text-gray-600 mb-1.5">
                {cfg.kind === "CAR" ? "نوع السيارة" : "النوع"}
              </span>
              <div className="inline-flex rounded-lg border border-gray-200 p-0.5 bg-gray-50">
                {segmentChoices.map((s) => (
                  <button
                    key={s.key}
                    type="button"
                    aria-pressed={choice === s.key}
                    onClick={() => onSegment({ choice: s.key })}
                    className={`px-4 h-8 text-xs font-medium rounded-md transition ${
                      choice === s.key
                        ? "bg-white shadow-sm text-[#1c46a2]"
                        : "text-gray-600 hover:text-gray-900"
                    }`}>
                    {s.label}
                  </button>
                ))}
              </div>
            </div>

            {life && (
              <div>
                <label
                  htmlFor="life-years"
                  className="block text-xs font-medium text-gray-600 mb-1.5">
                  مدة الوثيقة (سنوات)
                </label>
                <div className="flex items-center gap-2">
                  <input
                    id="life-years"
                    inputMode="numeric"
                    dir="ltr"
                    value={years}
                    onChange={(e) => onSegment({ years: e.target.value.replace(/\D/g, "") })}
                    className={`${input} w-24 ${yearsOk ? "border-gray-300" : "border-red-400"}`}
                    placeholder="10"
                  />
                  {lifeYears.map((y) => (
                    <button
                      key={y}
                      type="button"
                      onClick={() => onSegment({ years: String(y) })}
                      className={`px-2.5 h-7 text-xs rounded-full border ${
                        years === String(y)
                          ? "border-[#1c46a2] text-[#1c46a2] bg-[#1c46a2]/5"
                          : "border-gray-200 text-gray-600 hover:border-gray-300"
                      }`}>
                      {yearsLabel(y)}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {sources.length > 0 && (
              <div className="mr-auto">
                <label
                  htmlFor="copy-source"
                  className="block text-xs font-medium text-gray-600 mb-1.5">
                  ابدأ من نسخة
                </label>
                <select
                  id="copy-source"
                  value={source}
                  onChange={(e) => applySource(e.target.value)}
                  className="h-9 px-2 text-sm rounded-lg border border-gray-300 bg-white text-gray-700 max-w-64">
                  <option value="">— بدون —</option>
                  {sources.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.label} ({s.rows.length})
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          <p className="text-xs text-gray-500 m-0">
            {saved.length
              ? `${segmentLabel(cfg.kind, segment)}: ${saved.length} شريحة محفوظة تنتهي عند ${fmt(lastSaved!)} ${cfg.boundUnit}. الشرائح الجديدة يجب ألا تتداخل معها.`
              : `لا توجد شرائح محفوظة لـ${segmentLabel(cfg.kind, segment)} في هذه الباقة.`}
          </p>

          {/* ---------- rows ---------- */}
          <div className="rounded-xl border border-gray-200 overflow-hidden">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-gray-50 text-xs text-gray-500">
                  <th className="w-10 p-2 font-medium">#</th>
                  <th className="p-2 font-medium text-right">
                    من ({cfg.boundUnit})
                  </th>
                  <th className="p-2 font-medium text-right">
                    إلى ({cfg.boundUnit})
                  </th>
                  <th className="p-2 font-medium text-right">
                    {cfg.valueLabel} ({cfg.valueUnit})
                  </th>
                  <th className="w-10 p-2" />
                </tr>
              </thead>
              <tbody>
                {rows.map((row, index) => {
                  const e = check.errors[row.key] ?? {};
                  return (
                    <tr key={row.key} className="border-t border-gray-100 align-top">
                      <td className="p-2 pt-4 text-center text-xs text-gray-400">
                        {index + 1}
                      </td>
                      {FIELDS.map((field) => (
                        <td key={field} className="p-2">
                          <input
                            aria-label={`${field === "from" ? "من" : field === "to" ? "إلى" : cfg.valueLabel} – صف ${index + 1}`}
                            inputMode={field === "value" && cfg.percent ? "decimal" : "numeric"}
                            dir="ltr"
                            autoFocus={field === "to" && index === rows.length - 1}
                            value={row[field]}
                            onChange={(ev) => update(index, field, ev.target.value)}
                            onPaste={onPaste(index, field)}
                            onKeyDown={onKeyDown(index)}
                            className={`${input} ${e[field] ? "border-red-400 bg-red-50/40" : "border-gray-300"}`}
                          />
                          {e[field] && (
                            <span className="block mt-1 text-[11px] text-red-600">
                              {e[field]}
                            </span>
                          )}
                        </td>
                      ))}
                      <td className="p-2 pt-3">
                        <button
                          type="button"
                          onClick={() => removeRow(index)}
                          aria-label={`حذف الصف ${index + 1}`}
                          className="w-8 h-8 inline-flex items-center justify-center rounded-lg text-gray-400 hover:text-red-600 hover:bg-red-50">
                          <Trash2 size={15} />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            <button
              type="button"
              onClick={addRow}
              className="w-full flex items-center justify-center gap-1.5 h-10 text-xs font-medium text-[#1c46a2] border-t border-dashed border-gray-200 hover:bg-[#1c46a2]/5">
              <Plus size={14} />
              شريحة أخرى
            </button>
          </div>

          <p className="flex items-center gap-1.5 text-[11px] text-gray-500 m-0">
            <ClipboardPaste size={13} />
            انسخ جدولًا من Excel (من، إلى، {cfg.valueLabel}) والصقه في أي خانة. Enter في آخر صف يضيف صفًا جديدًا.
          </p>
        </div>

        <footer className="flex flex-wrap items-center justify-between gap-3 px-6 py-4 border-t border-gray-100 bg-gray-50/60">
          <span className="text-xs text-gray-600">
            {errorCount
              ? `راجع ${errorCount} صف قبل الحفظ`
              : check.rows.length
                ? `${check.rows.length} شريحة جاهزة للحفظ`
                : "أدخل شريحة واحدة على الأقل"}
          </span>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={onClose}
              disabled={save.isPending}
              className="px-4 h-9 text-sm rounded-lg border border-gray-200 text-gray-700 bg-white hover:bg-gray-50">
              إلغاء
            </button>
            <button
              type="button"
              onClick={() => save.mutate()}
              disabled={!check.ok || !yearsOk || save.isPending || rows.every(isBlank)}
              className="px-5 h-9 text-sm font-medium rounded-lg text-white bg-gradient-to-l from-[#1c46a2] to-[#2a8fb0] disabled:opacity-50 disabled:cursor-not-allowed">
              {save.isPending ? "جارٍ الحفظ…" : "حفظ الشرائح"}
            </button>
          </div>
        </footer>
      </div>
    </Dialog>
  );
}
