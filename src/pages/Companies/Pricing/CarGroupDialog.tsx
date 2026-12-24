import { useMemo, useState } from "react";
import { Dialog } from "@mui/material";
import { useMutation, useQueries, useQuery } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { Check, Search, X } from "lucide-react";
import { queryClient } from "../../../main";
import { getMakes, getModels, getYears } from "../../../services/cars";
import { rulesError, updateCarGroup, upsertCarRules } from "../../../services/rules";
import { fmtValue, toNumber, type GroupView } from "./pricing";

type Selected = {
  makeId: number;
  make: string;
  modelId: number;
  model: string;
  /** Years the user turned off; everything else that is free is added. */
  excluded: number[];
};

const field =
  "w-full h-9 px-3 text-sm rounded-lg border bg-white text-gray-800 focus:outline-none focus:ring-2 focus:ring-[#1c46a2]/30";

function percentError(text: string) {
  const v = toNumber(text);
  if (v === undefined) return "مطلوب";
  if (v <= 0 || v > 100) return "من 0 إلى 100";
  return undefined;
}

function SearchBox({
  value,
  onChange,
  label,
}: {
  value: string;
  onChange: (v: string) => void;
  label: string;
}) {
  return (
    <label className="relative block">
      <span className="sr-only">{label}</span>
      <Search size={14} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400" />
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={label}
        className="w-full h-8 pr-8 pl-2 text-xs rounded-lg border border-gray-200 bg-white focus:outline-none focus:border-[#1c46a2]"
      />
    </label>
  );
}

/**
 * New car group, or more cars for an existing one: pick a make, tick models,
 * then keep or drop years. Years another group already prices are locked.
 */
export default function CarGroupDialog({
  group,
  groups,
  type,
  planId,
  insuranceCompanyId,
  onClose,
}: {
  /** Set to add cars to this group; unset for a new group. */
  group?: GroupView;
  /** Groups of the same plan and car type. */
  groups: GroupView[];
  type: string;
  planId: number;
  insuranceCompanyId: number;
  onClose: () => void;
}) {
  const [name, setName] = useState("");
  const [percent, setPercent] = useState("");
  const [makeId, setMakeId] = useState<number | null>(null);
  const [makeSearch, setMakeSearch] = useState("");
  const [modelSearch, setModelSearch] = useState("");
  const [selected, setSelected] = useState<Record<number, Selected>>({});

  const makes = useQuery({
    queryKey: ["car-makes"],
    queryFn: getMakes,
    staleTime: 5 * 60_000,
  });
  const models = useQuery({
    queryKey: ["car-models", makeId],
    queryFn: () => getModels(makeId),
    enabled: makeId !== null,
    staleTime: 5 * 60_000,
  });
  const picked = Object.values(selected);
  const years = useQueries({
    queries: picked.map((s) => ({
      queryKey: ["car-years", s.modelId],
      queryFn: () => getYears(s.modelId),
      staleTime: 5 * 60_000,
    })),
  });

  // Years this group already has, and the other groups that price each make-model-year.
  const { mine, owners } = useMemo(() => {
    const key = (c: { makeId: number; modelId: number | null }, y: number) =>
      `${c.makeId}-${c.modelId ?? "any"}-${y}`;
    const mine = new Set(group?.cars.flatMap((c) => c.years.map((y) => key(c, y))) ?? []);
    const owners = new Map<string, string>();
    for (const g of groups)
      if (g.id !== group?.id)
        for (const c of g.cars) for (const y of c.years) owners.set(key(c, y), g.name);
    return { mine, owners };
  }, [group, groups]);

  const yearState = (s: Selected, year: number) => {
    const key = `${s.makeId}-${s.modelId}-${year}`;
    if (mine.has(key)) return "mine" as const;
    const owner = owners.get(key);
    if (owner) return { taken: owner };
    return s.excluded.includes(year) ? ("off" as const) : ("on" as const);
  };

  const chosen = picked
    .map((s, i) => {
      const list = years[i]?.data ?? [];
      return {
        ...s,
        loading: years[i]?.isLoading ?? true,
        all: list.map((y) => y.year).sort((a, b) => a - b),
        years: list
          .map((y) => y.year)
          .filter((y) => yearState(s, y) === "on")
          .sort((a, b) => a - b),
      };
    })
    .sort((a, b) => a.make.localeCompare(b.make) || a.model.localeCompare(b.model));
  const newYears = chosen.reduce((n, c) => n + c.years.length, 0);

  const nameError = group
    ? undefined
    : !name.trim()
      ? "مطلوب"
      : groups.some((g) => g.name.trim().toLowerCase() === name.trim().toLowerCase())
        ? "يوجد مجموعة بهذا الاسم"
        : undefined;
  const pctError = group ? undefined : percentError(percent);
  const loadingYears = chosen.some((c) => c.loading);
  const canSave = !nameError && !pctError && newYears > 0 && !loadingYears;

  const toggleModel = (m: { id: number; name: string }) => {
    const make = makes.data?.find((x) => x.id === makeId);
    setSelected((s) => {
      const next = { ...s };
      if (next[m.id]) delete next[m.id];
      else
        next[m.id] = {
          makeId: makeId!,
          make: make?.name ?? "",
          modelId: m.id,
          model: m.name,
          excluded: [],
        };
      return next;
    });
  };

  const toggleYear = (modelId: number, year: number) =>
    setSelected((s) => {
      const cur = s[modelId];
      const excluded = cur.excluded.includes(year)
        ? cur.excluded.filter((y) => y !== year)
        : [...cur.excluded, year];
      return { ...s, [modelId]: { ...cur, excluded } };
    });

  const setAllYears = (modelId: number, all: number[], on: boolean) =>
    setSelected((s) => ({ ...s, [modelId]: { ...s[modelId], excluded: on ? [] : all } }));

  const save = useMutation({
    mutationFn: () =>
      upsertCarRules({
        ...(group ? { id: group.id } : {}),
        ruleType: "GROUP",
        persitage: group ? group.persitage : toNumber(percent),
        insuranceType: "CAR",
        type,
        planId,
        insuranceCompanyId,
        groups: [
          {
            groupName: group ? group.name : name.trim(),
            cars: chosen
              .filter((c) => c.years.length)
              .map((c) => ({ makeId: c.makeId, modelId: c.modelId, years: c.years })),
          },
        ],
      }),
    onSuccess: () => {
      toast.success(group ? `تمت إضافة ${newYears} سنة إلى «${group.name}»` : "تم إنشاء المجموعة");
      queryClient.invalidateQueries({ queryKey: ["rules"] });
      onClose();
    },
    onError: (error) => toast.error(rulesError(error), { duration: 7000 }),
  });

  const makeList = (makes.data ?? []).filter((m) =>
    m.name.toLowerCase().includes(makeSearch.trim().toLowerCase()),
  );
  const modelList = (models.data ?? []).filter((m) =>
    m.name.toLowerCase().includes(modelSearch.trim().toLowerCase()),
  );
  const pickedPerMake = picked.reduce<Record<number, number>>((acc, s) => {
    acc[s.makeId] = (acc[s.makeId] ?? 0) + 1;
    return acc;
  }, {});
  const allVisibleOn = modelList.length > 0 && modelList.every((m) => selected[m.id]);

  return (
    <Dialog open onClose={save.isPending ? undefined : onClose} fullWidth maxWidth="lg">
      <div className="flex flex-col max-h-[92vh]" dir="rtl">
        <header className="flex items-start justify-between gap-3 px-6 pt-5 pb-4 border-b border-gray-100">
          <div>
            <h2 className="text-lg font-bold text-[#121E2C] m-0">
              {group ? `إضافة سيارات إلى «${group.name}»` : "مجموعة جديدة"}
            </h2>
            <p className="text-xs text-gray-500 m-0 mt-1">
              {type === "new" ? "سيارات جديدة" : "سيارات مستعملة"}
              {group && ` · النسبة ${fmtValue(group.persitage)}%`}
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
          {!group && (
            <div className="grid grid-cols-1 sm:grid-cols-[1fr_180px] gap-3">
              <label className="block">
                <span className="block text-xs font-medium text-gray-600 mb-1.5">اسم المجموعة</span>
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  maxLength={60}
                  placeholder="مثال: فولكس فاجن الفئة الأولى"
                  className={`${field} ${name && nameError ? "border-red-400" : "border-gray-300"}`}
                />
                {name && nameError && (
                  <span className="block mt-1 text-[11px] text-red-600">{nameError}</span>
                )}
              </label>
              <label className="block">
                <span className="block text-xs font-medium text-gray-600 mb-1.5">النسبة (%)</span>
                <input
                  value={percent}
                  onChange={(e) => setPercent(e.target.value)}
                  inputMode="decimal"
                  dir="ltr"
                  placeholder="2.25"
                  className={`${field} ${percent && pctError ? "border-red-400" : "border-gray-300"}`}
                />
                {percent && pctError && (
                  <span className="block mt-1 text-[11px] text-red-600">{pctError}</span>
                )}
              </label>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-[200px_240px_1fr] gap-3">
            {/* ---------- makes ---------- */}
            <section className="rounded-xl border border-gray-200 p-2 flex flex-col min-h-0">
              <h3 className="text-xs font-semibold text-gray-600 m-0 px-1 pb-2">١. الماركة</h3>
              <SearchBox value={makeSearch} onChange={setMakeSearch} label="ابحث عن ماركة" />
              <ul className="mt-2 max-h-72 overflow-y-auto space-y-0.5 m-0 p-0 list-none">
                {makes.isLoading && <li className="text-xs text-gray-400 p-2">جارٍ التحميل…</li>}
                {makeList.map((m) => (
                  <li key={m.id}>
                    <button
                      type="button"
                      onClick={() => {
                        setMakeId(m.id);
                        setModelSearch("");
                      }}
                      aria-pressed={makeId === m.id}
                      className={`w-full flex items-center justify-between gap-2 px-2.5 h-8 text-xs rounded-md text-right ${
                        makeId === m.id
                          ? "bg-[#1c46a2] text-white"
                          : "text-gray-700 hover:bg-gray-100"
                      }`}>
                      <span className="truncate">{m.name}</span>
                      {pickedPerMake[m.id] && (
                        <span
                          className={`px-1.5 rounded-full text-[10px] ${
                            makeId === m.id ? "bg-white/25" : "bg-[#1c46a2]/10 text-[#1c46a2]"
                          }`}>
                          {pickedPerMake[m.id]}
                        </span>
                      )}
                    </button>
                  </li>
                ))}
              </ul>
            </section>

            {/* ---------- models ---------- */}
            <section className="rounded-xl border border-gray-200 p-2 flex flex-col min-h-0">
              <h3 className="text-xs font-semibold text-gray-600 m-0 px-1 pb-2">٢. الموديلات</h3>
              {makeId === null ? (
                <p className="text-xs text-gray-400 p-2 m-0">اختر ماركة أولًا.</p>
              ) : (
                <>
                  <SearchBox value={modelSearch} onChange={setModelSearch} label="ابحث عن موديل" />
                  {modelList.length > 1 && (
                    <label className="flex items-center gap-2 px-2 pt-2 text-xs text-[#1c46a2] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={allVisibleOn}
                        onChange={() =>
                          modelList.forEach((m) => {
                            if (allVisibleOn === !!selected[m.id]) toggleModel(m);
                          })
                        }
                      />
                      تحديد كل الموديلات الظاهرة
                    </label>
                  )}
                  <ul className="mt-1 max-h-72 overflow-y-auto m-0 p-0 list-none">
                    {models.isLoading && <li className="text-xs text-gray-400 p-2">جارٍ التحميل…</li>}
                    {models.data && !modelList.length && (
                      <li className="text-xs text-gray-400 p-2">لا توجد موديلات.</li>
                    )}
                    {modelList.map((m) => (
                      <li key={m.id}>
                        <label className="flex items-center gap-2 px-2 h-8 text-xs rounded-md hover:bg-gray-50 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={!!selected[m.id]}
                            onChange={() => toggleModel(m)}
                          />
                          <span className="truncate">{m.name}</span>
                        </label>
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </section>

            {/* ---------- years ---------- */}
            <section className="rounded-xl border border-gray-200 p-2 min-h-0">
              <h3 className="text-xs font-semibold text-gray-600 m-0 px-1 pb-2">
                ٣. السنوات
                <span className="font-normal text-gray-400"> · كل السنين محددة، اضغط على سنة لاستبعادها</span>
              </h3>
              {!chosen.length ? (
                <p className="text-xs text-gray-400 p-2 m-0">حدد موديلًا أو أكثر.</p>
              ) : (
                <ul className="max-h-80 overflow-y-auto space-y-2 m-0 p-0 list-none">
                  {chosen.map((c) => {
                    const free = c.all.filter((y) => {
                      const st = yearState(c, y);
                      return st === "on" || st === "off";
                    });
                    return (
                      <li key={c.modelId} className="rounded-lg bg-gray-50 p-2.5">
                        <div className="flex items-center justify-between gap-2 mb-2">
                          <span className="text-xs font-semibold text-gray-800">
                            {c.make} · {c.model}
                          </span>
                          <span className="flex items-center gap-2">
                            {free.length > 1 && (
                              <button
                                type="button"
                                onClick={() => setAllYears(c.modelId, free, c.years.length !== free.length)}
                                className="text-[11px] text-[#1c46a2] hover:underline">
                                {c.years.length === free.length ? "إلغاء الكل" : "كل السنين"}
                              </button>
                            )}
                            <button
                              type="button"
                              aria-label={`إزالة ${c.model}`}
                              onClick={() =>
                                setSelected((s) => {
                                  const next = { ...s };
                                  delete next[c.modelId];
                                  return next;
                                })
                              }
                              className="w-6 h-6 inline-flex items-center justify-center rounded text-gray-400 hover:text-red-600 hover:bg-red-50">
                              <X size={13} />
                            </button>
                          </span>
                        </div>
                        {c.loading ? (
                          <span className="text-[11px] text-gray-400">جارٍ تحميل السنين…</span>
                        ) : !c.all.length ? (
                          <span className="text-[11px] text-amber-700">
                            لا توجد سنوات لهذا الموديل في قائمة السيارات.
                          </span>
                        ) : (
                          <div className="flex flex-wrap gap-1.5">
                            {c.all.map((y) => {
                              const st = yearState(c, y);
                              if (st === "mine")
                                return (
                                  <span
                                    key={y}
                                    title="موجودة في هذه المجموعة"
                                    className="px-2 h-6 inline-flex items-center gap-1 text-[11px] rounded-md bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200">
                                    <Check size={11} />
                                    {y}
                                  </span>
                                );
                              if (typeof st === "object")
                                return (
                                  <span
                                    key={y}
                                    title={`مسعّرة في مجموعة «${st.taken}»`}
                                    className="px-2 h-6 inline-flex items-center text-[11px] rounded-md bg-gray-100 text-gray-400 line-through cursor-not-allowed">
                                    {y}
                                  </span>
                                );
                              return (
                                <button
                                  key={y}
                                  type="button"
                                  aria-pressed={st === "on"}
                                  onClick={() => toggleYear(c.modelId, y)}
                                  className={`px-2 h-6 text-[11px] rounded-md ring-1 transition ${
                                    st === "on"
                                      ? "bg-[#1c46a2] text-white ring-[#1c46a2]"
                                      : "bg-white text-gray-500 ring-gray-200 hover:ring-gray-300"
                                  }`}>
                                  {y}
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          </div>
        </div>

        <footer className="flex flex-wrap items-center justify-between gap-3 px-6 py-4 border-t border-gray-100 bg-gray-50/60">
          <span className="text-xs text-gray-600">
            {chosen.length
              ? `${chosen.filter((c) => c.years.length).length} موديل · ${newYears} سنة ستُضاف`
              : "لم تختر سيارات بعد"}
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
              disabled={!canSave || save.isPending}
              className="px-5 h-9 text-sm font-medium rounded-lg text-white bg-gradient-to-l from-[#1c46a2] to-[#2a8fb0] disabled:opacity-50 disabled:cursor-not-allowed">
              {save.isPending ? "جارٍ الحفظ…" : group ? "إضافة للمجموعة" : "إنشاء المجموعة"}
            </button>
          </div>
        </footer>
      </div>
    </Dialog>
  );
}

/** Rename a group or change its percentage. */
export function GroupEditDialog({
  group,
  groups,
  onClose,
}: {
  group: GroupView;
  groups: GroupView[];
  onClose: () => void;
}) {
  const [name, setName] = useState(group.name);
  const [percent, setPercent] = useState(String(group.persitage));
  const trimmed = name.trim();
  const nameError = !trimmed
    ? "مطلوب"
    : groups.some(
          (g) => g.id !== group.id && g.name.trim().toLowerCase() === trimmed.toLowerCase(),
        )
      ? "يوجد مجموعة بهذا الاسم"
      : undefined;
  const pctError = percentError(percent);

  const save = useMutation({
    mutationFn: () =>
      updateCarGroup(group.id, {
        ...(trimmed !== group.name ? { groupName: trimmed } : {}),
        persitage: toNumber(percent),
      }),
    onSuccess: () => {
      toast.success("تم حفظ المجموعة");
      queryClient.invalidateQueries({ queryKey: ["rules"] });
      onClose();
    },
    onError: (error) => toast.error(rulesError(error), { duration: 6000 }),
  });

  return (
    <Dialog open onClose={save.isPending ? undefined : onClose} fullWidth maxWidth="xs">
      <form
        dir="rtl"
        className="p-6 space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          if (!nameError && !pctError) save.mutate();
        }}>
        <h2 className="text-lg font-bold text-[#121E2C] m-0">تعديل المجموعة</h2>
        <label className="block">
          <span className="block text-xs font-medium text-gray-600 mb-1.5">اسم المجموعة</span>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={60}
            className={`${field} ${nameError ? "border-red-400" : "border-gray-300"}`}
          />
          {nameError && <span className="block mt-1 text-[11px] text-red-600">{nameError}</span>}
        </label>
        <label className="block">
          <span className="block text-xs font-medium text-gray-600 mb-1.5">النسبة (%)</span>
          <input
            value={percent}
            onChange={(e) => setPercent(e.target.value)}
            inputMode="decimal"
            dir="ltr"
            className={`${field} ${pctError ? "border-red-400" : "border-gray-300"}`}
          />
          {pctError ? (
            <span className="block mt-1 text-[11px] text-red-600">{pctError}</span>
          ) : (
            <span className="block mt-1 text-[11px] text-gray-500">
              الوثائق الصادرة تحتفظ بنسبتها القديمة؛ التغيير يطبق على العروض الجديدة فقط.
            </span>
          )}
        </label>
        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 h-9 text-sm rounded-lg border border-gray-200 text-gray-700 hover:bg-gray-50">
            إلغاء
          </button>
          <button
            type="submit"
            disabled={!!nameError || !!pctError || save.isPending}
            className="px-5 h-9 text-sm font-medium rounded-lg text-white bg-gradient-to-l from-[#1c46a2] to-[#2a8fb0] disabled:opacity-50">
            {save.isPending ? "جارٍ الحفظ…" : "حفظ"}
          </button>
        </div>
      </form>
    </Dialog>
  );
}
