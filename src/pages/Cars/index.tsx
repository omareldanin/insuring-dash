import { Fragment, useState } from "react";
import { Link } from "react-router-dom";
import { useMutation } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { AlertTriangle, Check, Pencil, Plus, Trash2, Upload, X } from "lucide-react";
import Loading from "../../components/loading";
import DeleteDialog from "../../components/DeleteDialog";
import { ListFooter, ListHeader, ListState, SearchInput } from "../../components/list/ListParts";
import { iconBtn } from "../../components/list/styles";
import { useListParams } from "../../components/list/useListParams";
import { queryClient } from "../../main";
import { useCars, useMakes, useModels } from "../../hooks/useCars";
import { carError, deleteCar, updateCar, type CarResponse } from "../../services/cars";
import ImportDialog from "./ImportDialog";
import { egp, hasPrice, priceError, toInt } from "./car-utils";

type Group = { key: string; make: string; model: string; cars: CarResponse[] };

export default function Cars() {
  const list = useListParams();
  const make = list.params.get("make") || undefined;
  const model = list.params.get("model") || undefined;
  const unpriced = list.params.get("priced") === "0";
  const [importing, setImporting] = useState(false);
  const [toDelete, setToDelete] = useState<CarResponse | null>(null);
  const [editing, setEditing] = useState<{ id: number; value: string } | null>(null);

  const { data, isLoading, isError, isFetching, refetch } = useCars({
    page: list.page,
    size: list.size,
    search: list.search,
    make,
    model,
    priced: unpriced ? false : undefined,
  });
  const makes = useMakes();
  const models = useModels(make ? Number(make) : null);

  const savePrice = useMutation({
    mutationFn: ({ id, price }: { id: number; price: number }) => updateCar({ minimumPrice: price }, id),
    onSuccess: () => {
      toast.success("تم حفظ السعر");
      queryClient.invalidateQueries({ queryKey: ["cars"] });
      setEditing(null);
    },
    onError: (e) => toast.error(carError(e).message),
  });
  const remove = useMutation({
    mutationFn: (id: number) => deleteCar(id),
    onSuccess: () => {
      toast.success("تم حذف السيارة");
      queryClient.invalidateQueries({ queryKey: ["cars"] });
      queryClient.invalidateQueries({ queryKey: ["makes"] });
      setToDelete(null);
    },
    onError: (e) => {
      toast.error(carError(e).message, { duration: 7000 });
      setToDelete(null);
    },
  });

  const cars = data?.data.data ?? [];
  const meta = data?.data.meta;
  const summary = data?.data.summary;
  const groups: Group[] = [];
  for (const car of cars) {
    const key = `${car.model.make.id}-${car.model.id}`;
    const last = groups[groups.length - 1];
    if (last?.key === key) last.cars.push(car);
    else groups.push({ key, make: car.model.make.name, model: car.model.name, cars: [car] });
  }

  const editValue = editing ? toInt(editing.value) : undefined;
  const editError = editing ? (editValue === undefined ? "مطلوب" : priceError(editValue)) : undefined;
  const commit = () => {
    if (!editing || editError || editValue === undefined) return;
    savePrice.mutate({ id: editing.id, price: editValue });
  };

  const tiles = [
    { label: "الماركات", value: summary?.makes },
    { label: "الموديلات", value: summary?.models },
    { label: "السيارات (موديل × سنة)", value: summary?.years },
  ];

  return (
    <div className="pb-10">
      <ListHeader
        title="السيارات"
        subtitle="الماركات والموديلات والسنين التي يختار منها العميل في التطبيق، مع السعر المقترح لكل سنة."
        total={meta?.total}
        fetching={isFetching}
        onRefresh={() => refetch()}
        actions={
          <>
            <button
              type="button"
              onClick={() => setImporting(true)}
              className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-[#1c46a2] bg-white border border-[#1c46a2]/40 rounded-lg hover:bg-[#1c46a2]/5">
              <Upload size={16} />
              استيراد من Excel
            </button>
            <Link
              to="/cars/add"
              className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-white rounded-lg bg-gradient-to-l from-[#1c46a2] to-[#2a8fb0] shadow-sm">
              <Plus size={16} />
              إضافة سيارات
            </Link>
          </>
        }
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-6">
        {tiles.map((t) => (
          <div key={t.label} className="bg-white rounded-xl border border-gray-100 p-4">
            <span className="block text-xs text-gray-500">{t.label}</span>
            <strong className="block text-2xl mt-1 text-gray-800">{t.value?.toLocaleString("ar-EG") ?? "—"}</strong>
          </div>
        ))}
        <button
          type="button"
          aria-pressed={unpriced}
          onClick={() => list.change({ priced: unpriced ? undefined : "0" })}
          className={`text-right rounded-xl p-4 border-2 transition ${
            unpriced ? "border-amber-500 bg-amber-50" : "border-transparent bg-white hover:border-amber-200"
          }`}>
          <span className="flex items-center gap-1 text-xs text-amber-800">
            <AlertTriangle size={13} />
            بدون سعر مقترح
          </span>
          <strong className="block text-2xl mt-1 text-amber-800">
            {summary?.unpriced.toLocaleString("ar-EG") ?? "—"}
          </strong>
          <span className="block text-[11px] text-gray-500 mt-0.5">العميل يكتب قيمة سيارته بنفسه</span>
        </button>
      </div>

      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm">
        <div className="flex flex-wrap items-center gap-3 p-4">
          <div className="flex-1 min-w-56 max-w-md">
            <SearchInput
              value={list.search}
              onSearch={(search) => list.change({ search })}
              placeholder="ابحث بالماركة أو الموديل أو السنة"
            />
          </div>
          <select
            aria-label="الماركة"
            value={make ?? ""}
            onChange={(e) => list.change({ make: e.target.value || undefined, model: undefined })}
            className="h-10 px-2 text-sm rounded-lg border border-gray-300 bg-white text-gray-700 max-w-48">
            <option value="">كل الماركات</option>
            {makes.data?.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </select>
          <select
            aria-label="الموديل"
            value={model ?? ""}
            disabled={!make}
            onChange={(e) => list.change({ model: e.target.value || undefined })}
            className="h-10 px-2 text-sm rounded-lg border border-gray-300 bg-white text-gray-700 max-w-48 disabled:bg-gray-50 disabled:text-gray-400">
            <option value="">{make ? "كل الموديلات" : "اختر ماركة أولًا"}</option>
            {models.data?.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </select>
          {list.hasFilters && (
            <button type="button" onClick={list.reset} className="text-xs text-[#1c46a2] hover:underline">
              مسح الفلاتر
            </button>
          )}
        </div>

        {isLoading ? (
          <Loading />
        ) : isError ? (
          <ListState kind="error" onRetry={() => refetch()} />
        ) : !cars.length ? (
          list.hasFilters ? (
            <ListState kind="empty" onClear={list.reset} />
          ) : (
            <div className="py-16 text-center">
              <p className="text-sm text-gray-500 m-0">لا توجد سيارات بعد.</p>
              <div className="flex justify-center gap-4 mt-3 text-sm">
                <Link to="/cars/add" className="text-[#1c46a2] hover:underline">
                  إضافة سيارات
                </Link>
                <button type="button" onClick={() => setImporting(true)} className="text-[#1c46a2] hover:underline">
                  استيراد من Excel
                </button>
              </div>
            </div>
          )
        ) : (
          <div className="overflow-x-auto px-4">
            <table className="w-full min-w-[640px] text-sm text-right">
              <thead>
                <tr className="text-xs text-gray-500 border-b border-gray-100">
                  <th className="py-2.5 px-3 font-medium w-32">السنة</th>
                  <th className="py-2.5 px-3 font-medium">السعر المقترح</th>
                  <th className="py-2.5 px-3 font-medium w-28">الوثائق</th>
                  <th className="py-2.5 px-3 font-medium w-24" />
                </tr>
              </thead>
              <tbody>
                {groups.map((g) => (
                  <Fragment key={g.key}>
                    <tr>
                      <td colSpan={4} className="pt-4 pb-1.5 px-3">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="w-7 h-7 rounded-lg bg-gradient-to-br from-[#1c46a2]/10 to-[#31e5b7]/20 text-[#1c46a2] text-xs font-bold inline-flex items-center justify-center">
                            {g.make.charAt(0).toUpperCase()}
                          </span>
                          <span className="font-semibold text-gray-900">{g.make}</span>
                          <span className="text-gray-300">/</span>
                          <span className="font-semibold text-gray-900">{g.model}</span>
                          <Link
                            to={`/cars/add?make=${encodeURIComponent(g.make)}&model=${encodeURIComponent(g.model)}`}
                            className="mr-2 inline-flex items-center gap-1 text-[11px] text-[#1c46a2] hover:underline">
                            <Plus size={12} />
                            سنوات أخرى
                          </Link>
                        </div>
                      </td>
                    </tr>
                    {g.cars.map((car) => {
                      const docs = car._count?.insuranceDocumentCarInfos ?? 0;
                      const isEditing = editing?.id === car.id;
                      return (
                        <tr key={car.id} className="group border-b border-gray-50 hover:bg-gray-50/70">
                          <td className="py-2 px-3">
                            <span className="inline-flex px-2 py-0.5 rounded-md bg-gray-100 text-gray-800 font-medium tabular-nums">
                              {car.year}
                            </span>
                          </td>
                          <td className="py-2 px-3">
                            {isEditing ? (
                              <div className="flex items-start gap-1.5">
                                <div>
                                  <input
                                    aria-label={`السعر المقترح ${g.make} ${g.model} ${car.year}`}
                                    autoFocus
                                    dir="ltr"
                                    inputMode="numeric"
                                    value={editing.value}
                                    onChange={(e) => setEditing({ ...editing, value: e.target.value })}
                                    onKeyDown={(e) => {
                                      if (e.key === "Enter") commit();
                                      if (e.key === "Escape") setEditing(null);
                                    }}
                                    className={`w-36 h-8 px-2 text-sm rounded-md border bg-white focus:outline-none focus:ring-2 focus:ring-[#1c46a2]/25 ${editError ? "border-red-400" : "border-gray-300"}`}
                                  />
                                  <span className={`block text-[11px] mt-0.5 ${editError ? "text-red-600" : "text-gray-400"}`}>
                                    {editError ?? (editValue ? egp(editValue) : "0 = العميل يكتبه")}
                                  </span>
                                </div>
                                <button
                                  type="button"
                                  onClick={commit}
                                  disabled={!!editError || savePrice.isPending}
                                  aria-label="حفظ السعر"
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
                            ) : (
                              <button
                                type="button"
                                onClick={() => setEditing({ id: car.id, value: String(car.minimumPrice ?? 0) })}
                                title="تعديل السعر"
                                className="inline-flex items-center gap-2 rounded-md px-1.5 py-1 -mx-1.5 hover:bg-white hover:ring-1 hover:ring-gray-200">
                                {hasPrice(car.minimumPrice) ? (
                                  <span className="font-medium text-gray-800 tabular-nums">{egp(car.minimumPrice)}</span>
                                ) : (
                                  <span className="text-xs px-1.5 py-0.5 rounded bg-amber-50 text-amber-800 ring-1 ring-amber-200">
                                    يكتبه العميل
                                  </span>
                                )}
                                <Pencil size={12} className="text-gray-300 group-hover:text-gray-500" />
                              </button>
                            )}
                          </td>
                          <td className="py-2 px-3 text-gray-600">
                            {car._count ? (docs ? docs.toLocaleString("ar-EG") : <span className="text-gray-300">—</span>) : "—"}
                          </td>
                          <td className="py-2 px-3">
                            <div className="flex justify-end gap-1.5">
                              <Link
                                to={`/cars/edit/${car.id}`}
                                aria-label={`تعديل ${g.make} ${g.model} ${car.year}`}
                                title="تعديل"
                                className={`${iconBtn} text-blue-700 bg-blue-50 hover:bg-blue-100`}>
                                <Pencil size={14} />
                              </Link>
                              <button
                                type="button"
                                onClick={() => setToDelete(car)}
                                disabled={docs > 0}
                                aria-label={`حذف ${g.make} ${g.model} ${car.year}`}
                                title={docs > 0 ? `صدرت لها ${docs.toLocaleString("ar-EG")} وثيقة، فلا يمكن حذفها` : "حذف"}
                                className={`${iconBtn} text-red-600 bg-red-50 hover:bg-red-100 disabled:opacity-35 disabled:cursor-not-allowed`}>
                                <Trash2 size={14} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </Fragment>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {!!meta?.total && (
          <ListFooter
            page={list.page}
            size={list.size}
            total={meta.total}
            totalPages={meta.pages}
            onChange={list.change}
          />
        )}
      </div>

      <DeleteDialog
        isOpen={!!toDelete}
        title="حذف السيارة"
        message={
          toDelete &&
          `سيتم حذف ${toDelete.model.make.name} ${toDelete.model.name} موديل ${toDelete.year} من القائمة، فلن يجدها العميل في التطبيق. إن كانت آخر سنة للموديل يُحذف الموديل أيضًا.`
        }
        isLoading={remove.isPending}
        onCancel={() => setToDelete(null)}
        onConfirm={() => toDelete && remove.mutate(toDelete.id)}
      />
      {importing && <ImportDialog onClose={() => setImporting(false)} />}
    </div>
  );
}
