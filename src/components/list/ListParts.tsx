import { useEffect, useState } from "react";
import { AlertTriangle, FileSearch, RefreshCw, Search } from "lucide-react";
import Pagination from "../Pagintation";
import { PAGE_SIZES } from "./useListParams";

/** Page title with a count, a refresh button and optional page actions. */
export function ListHeader({
  title,
  subtitle,
  total,
  fetching,
  onRefresh,
  actions,
}: {
  title: string;
  subtitle: string;
  total?: number;
  fetching?: boolean;
  onRefresh: () => void;
  actions?: React.ReactNode;
}) {
  return (
    <div className="flex flex-wrap justify-between items-center gap-3 mb-6">
      <div>
        <div className="flex items-center gap-3 mb-2">
          <h1 className="text-2xl font-bold text-[#121E2C] m-0">{title}</h1>
          {total !== undefined && (
            <span className="px-3 py-1 text-sm font-semibold text-[#1c46a2] bg-[#1c46a2]/10 rounded-full">
              {total.toLocaleString("ar-EG")}
            </span>
          )}
        </div>
        <p className="text-sm text-gray-500 m-0">{subtitle}</p>
      </div>
      <div className="flex items-center gap-2">
        <button
          onClick={onRefresh}
          disabled={fetching}
          className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-200 rounded-lg hover:bg-gray-50 disabled:opacity-60"
        >
          <RefreshCw size={16} className={fetching ? "animate-spin" : ""} />
          تحديث
        </button>
        {actions}
      </div>
    </div>
  );
}

export type StatusCard<K extends string> = {
  key: K;
  label: string;
  hint?: string;
  /** Border/text classes when selected. */
  tone: string;
};

// Static class names so Tailwind can find them.
const GRID_COLS: Record<number, string> = {
  3: "sm:grid-cols-3",
  4: "sm:grid-cols-4",
  5: "sm:grid-cols-3 xl:grid-cols-5",
  6: "sm:grid-cols-3 xl:grid-cols-6",
};

/** Clickable status cards with counts; "all" first. */
export function StatusCards<K extends string>({
  cards,
  counts,
  active,
  onChange,
  allLabel,
}: {
  cards: StatusCard<K>[];
  counts?: Partial<Record<K, number>>;
  active?: K;
  onChange: (key: K | undefined) => void;
  allLabel: string;
}) {
  const all = counts
    ? cards.reduce((sum, c) => sum + (counts[c.key] ?? 0), 0)
    : undefined;
  const base = "text-right bg-white rounded-xl p-4 border-2 transition";
  return (
    <div
      className={`grid grid-cols-2 gap-3 mb-6 ${GRID_COLS[cards.length + 1] ?? "sm:grid-cols-4"}`}
    >
      <button
        onClick={() => onChange(undefined)}
        aria-pressed={!active}
        className={`${base} ${!active ? "border-[#1c46a2] text-[#1c46a2]" : "border-transparent text-gray-700 hover:border-gray-200"}`}
      >
        <span className="block text-xs text-gray-500">{allLabel}</span>
        <strong className="block text-2xl mt-1">
          {all?.toLocaleString("ar-EG") ?? "—"}
        </strong>
      </button>
      {cards.map((card) => {
        const selected = active === card.key;
        return (
          <button
            key={card.key}
            onClick={() => onChange(selected ? undefined : card.key)}
            aria-pressed={selected}
            className={`${base} ${selected ? card.tone : "border-transparent text-gray-700 hover:border-gray-200"}`}
          >
            <span className="block text-xs text-gray-500">{card.label}</span>
            <strong className="block text-2xl mt-1">
              {counts?.[card.key]?.toLocaleString("ar-EG") ?? "—"}
            </strong>
            {card.hint && (
              <span className="block text-[11px] text-gray-400 mt-1">
                {card.hint}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

/** Search box that applies 400ms after the user stops typing. */
export function SearchInput({
  value,
  onSearch,
  placeholder,
}: {
  value?: string;
  onSearch: (value: string) => void;
  placeholder: string;
}) {
  const [text, setText] = useState(value ?? "");
  useEffect(() => setText(value ?? ""), [value]);
  useEffect(() => {
    const next = text.trim();
    if (next === (value ?? "")) return;
    const timer = setTimeout(() => onSearch(next), 400);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text]);
  return (
    <label className="relative block">
      <span className="sr-only">بحث</span>
      <Search
        size={16}
        className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400"
      />
      <input
        value={text}
        onChange={(e) => setText(e.target.value)}
        maxLength={100}
        placeholder={placeholder}
        className="w-full h-10 pr-9 pl-3 text-sm border border-gray-300 rounded-md bg-white text-gray-800 focus:outline-none focus:border-[#1c46a2]"
      />
    </label>
  );
}

export function ListState({
  kind,
  onRetry,
  onClear,
}: {
  kind: "error" | "empty";
  onRetry?: () => void;
  onClear?: () => void;
}) {
  return kind === "error" ? (
    <div className="flex flex-col items-center justify-center py-16 text-gray-500">
      <AlertTriangle size={40} strokeWidth={1.5} />
      <p className="mt-3 text-sm">تعذر تحميل البيانات</p>
      <button
        onClick={onRetry}
        className="mt-3 px-4 py-2 text-sm rounded-lg bg-gray-100 hover:bg-gray-200"
      >
        إعادة المحاولة
      </button>
    </div>
  ) : (
    <div className="flex flex-col items-center justify-center py-16 text-gray-400">
      <FileSearch size={48} strokeWidth={1.5} />
      <p className="mt-3 text-sm">لا توجد نتائج مطابقة</p>
      {onClear && (
        <button
          onClick={onClear}
          className="mt-3 text-xs text-[#1c46a2] hover:underline"
        >
          مسح الفلاتر
        </button>
      )}
    </div>
  );
}

export function ListFooter({
  page,
  size,
  total,
  totalPages,
  onChange,
}: {
  page: number;
  size: number;
  total: number;
  totalPages: number;
  onChange: (updates: { page?: number; size?: number }) => void;
}) {
  return (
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
            onChange={(e) => onChange({ size: Number(e.target.value) })}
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
        totalPages={totalPages || 1}
        onPageChange={(p) => onChange({ page: p })}
      />
    </div>
  );
}
