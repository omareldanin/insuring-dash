import { useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useMutation } from "@tanstack/react-query";
import toast from "react-hot-toast";
import {
  AlertTriangle,
  ChevronDown,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";
import Loading from "../../../components/loading";
import DeleteDialog from "../../../components/DeleteDialog";
import { ListState } from "../../../components/list/ListParts";
import { iconBtn, textBtn } from "../../../components/list/styles";
import { queryClient } from "../../../main";
import { useRules } from "../../../hooks/useRules";
import { deleteCar, deleteCarGroupItems, rulesError } from "../../../services/rules";
import PricingLayout, { type PricingContext } from "./PricingLayout";
import CarGroupDialog, { GroupEditDialog } from "./CarGroupDialog";
import {
  CAR_TYPES,
  countGroups,
  fmtValue,
  groupIndex,
  groupViews,
  yearRanges,
  type GroupView,
} from "./pricing";

const HELP =
  "نسبة خاصة لماركات وموديلات وسنوات بعينها. السيارة الموجودة في مجموعة تأخذ نسبة المجموعة بدلًا من شرائح القيمة، ويجب أن تكون السيارة في مجموعة واحدة فقط لكل باقة.";
const PREVIEW = 8;

export default function CarGroupsPage() {
  return (
    <PricingLayout view="CAR_GROUP" help={HELP} count={countGroups}>
      {(ctx) => <CarGroupsBody key={ctx.plan.id} ctx={ctx} />}
    </PricingLayout>
  );
}

type Removal = { group: GroupView; car: GroupView["cars"][number] };

function CarGroupsBody({ ctx }: { ctx: PricingContext }) {
  const [params, setParams] = useSearchParams();
  const type = params.get("car") === "used" ? "used" : "new";
  const [search, setSearch] = useState("");
  const [adding, setAdding] = useState<{ group?: GroupView } | null>(null);
  const [editing, setEditing] = useState<GroupView | null>(null);
  const [deleting, setDeleting] = useState<GroupView | null>(null);
  const [removing, setRemoving] = useState<Removal | null>(null);

  const { data, isLoading, isError, refetch } = useRules({
    insuranceCompanyId: String(ctx.companyId),
    planId: String(ctx.plan.id),
  });
  const byType = useMemo(
    () => ({
      new: groupViews(data?.car?.new?.groups),
      used: groupViews(data?.car?.used?.groups),
    }),
    [data],
  );
  const groups = byType[type];
  const index = useMemo(() => groupIndex(groups), [groups]);
  const rangeCount = data?.car?.[type]?.range.length ?? 0;

  const q = search.trim().toLowerCase();
  const visible = groups
    .map((g) => ({
      group: g,
      cars: q
        ? g.cars.filter(
            (c) =>
              c.make.toLowerCase().includes(q) ||
              c.model.toLowerCase().includes(q) ||
              g.name.toLowerCase().includes(q) ||
              c.years.some((y) => String(y) === q),
          )
        : g.cars,
    }))
    .filter((v) => !q || v.cars.length);

  const removeGroup = useMutation({
    mutationFn: (id: number) => deleteCar([id]),
    onSuccess: () => {
      toast.success("تم حذف المجموعة");
      queryClient.invalidateQueries({ queryKey: ["rules"] });
      setDeleting(null);
      setRemoving(null);
    },
    onError: (error) => {
      toast.error(rulesError(error), { duration: 7000 });
      setDeleting(null);
      setRemoving(null);
    },
  });
  const removeCar = useMutation({
    mutationFn: (ids: number[]) => deleteCarGroupItems(ids),
    onSuccess: () => {
      toast.success("تمت إزالة السيارة من المجموعة");
      queryClient.invalidateQueries({ queryKey: ["rules"] });
      setRemoving(null);
    },
    onError: (error) => {
      toast.error(rulesError(error), { duration: 7000 });
      setRemoving(null);
    },
  });

  const setType = (t: string) => {
    const next = new URLSearchParams(params);
    next.set("car", t);
    setParams(next, { replace: true });
  };

  if (isLoading) return <Loading />;
  if (isError)
    return (
      <div className="bg-white rounded-2xl border border-gray-100">
        <ListState kind="error" onRetry={() => refetch()} />
      </div>
    );

  const lastCar = removing && removing.group.cars.length === 1;

  return (
    <>
      <div className="flex flex-wrap items-center gap-3">
        <div className="inline-flex rounded-lg border border-gray-200 p-0.5 bg-white">
          {CAR_TYPES.map((t) => (
            <button
              key={t.key}
              type="button"
              aria-pressed={type === t.key}
              onClick={() => setType(t.key)}
              className={`inline-flex items-center gap-2 px-4 h-9 text-sm rounded-md transition ${
                type === t.key
                  ? "bg-[#1c46a2] text-white font-medium"
                  : "text-gray-600 hover:text-gray-900"
              }`}>
              {t.label}
              <span
                className={`min-w-5 px-1.5 h-5 inline-flex items-center justify-center rounded-full text-[11px] ${
                  type === t.key ? "bg-white/20" : "bg-gray-100"
                }`}>
                {byType[t.key].length}
              </span>
            </button>
          ))}
        </div>
        <label className="relative flex-1 min-w-52 max-w-sm">
          <span className="sr-only">بحث</span>
          <Search size={16} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="ابحث عن ماركة أو موديل أو سنة"
            className="w-full h-10 pr-9 pl-8 text-sm border border-gray-300 rounded-lg bg-white focus:outline-none focus:border-[#1c46a2]"
          />
          {search && (
            <button
              type="button"
              aria-label="مسح البحث"
              onClick={() => setSearch("")}
              className="absolute left-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-700">
              <X size={15} />
            </button>
          )}
        </label>
        <button
          type="button"
          onClick={() => setAdding({})}
          className="mr-auto inline-flex items-center gap-1.5 px-4 h-10 text-sm font-medium rounded-lg text-white bg-gradient-to-l from-[#1c46a2] to-[#2a8fb0] shadow-sm">
          <Plus size={16} />
          مجموعة جديدة
        </button>
      </div>

      {rangeCount === 0 && (
        <p className="flex items-center gap-2 text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-4 py-2.5 m-0">
          <AlertTriangle size={15} className="shrink-0" />
          لا توجد شرائح قيمة لل{type === "new" ? "سيارات الجديدة" : "سيارات المستعملة"} في هذه الباقة، فالسيارات خارج المجموعات لن تظهر لها أسعار.
          <Link
            to={`/companies/CAR/filters/RANGE/${ctx.companyId}?plan=${ctx.plan.id}`}
            className="font-medium underline">
            إضافة شرائح
          </Link>
        </p>
      )}

      {!groups.length ? (
        <div className="bg-white rounded-2xl border border-dashed border-gray-300 py-14 text-center">
          <p className="text-sm text-gray-600 m-0">
            لا توجد مجموعات لل{type === "new" ? "سيارات الجديدة" : "سيارات المستعملة"} في هذه الباقة.
          </p>
          <button
            type="button"
            onClick={() => setAdding({})}
            className="mt-3 inline-flex items-center gap-1.5 text-sm text-[#1c46a2] hover:underline">
            <Plus size={15} />
            مجموعة جديدة
          </button>
        </div>
      ) : !visible.length ? (
        <div className="bg-white rounded-2xl border border-gray-100">
          <ListState kind="empty" onClear={() => setSearch("")} />
        </div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-4 items-start">
          {visible.map(({ group, cars }) => (
            <GroupCard
              key={group.id}
              group={group}
              cars={cars}
              expandAll={!!q}
              duplicates={index}
              onAdd={() => setAdding({ group })}
              onEdit={() => setEditing(group)}
              onDelete={() => setDeleting(group)}
              onRemoveCar={(car) => setRemoving({ group, car })}
            />
          ))}
        </div>
      )}

      {adding && (
        <CarGroupDialog
          group={adding.group}
          groups={groups}
          type={type}
          planId={ctx.plan.id}
          insuranceCompanyId={ctx.companyId}
          onClose={() => setAdding(null)}
        />
      )}
      {editing && (
        <GroupEditDialog group={editing} groups={groups} onClose={() => setEditing(null)} />
      )}
      <DeleteDialog
        isOpen={!!deleting}
        title="حذف المجموعة"
        message={`سيتم حذف مجموعة «${deleting?.name}» وكل سياراتها (${deleting?.cars.length ?? 0} موديل). هذه السيارات ستُسعّر بشرائح القيمة بعد الحذف.`}
        isLoading={removeGroup.isPending}
        onCancel={() => setDeleting(null)}
        onConfirm={() => deleting && removeGroup.mutate(deleting.id)}
      />
      <DeleteDialog
        isOpen={!!removing}
        title={lastCar ? "حذف المجموعة" : "إزالة من المجموعة"}
        message={
          removing &&
          (lastCar
            ? `«${removing.car.make} ${removing.car.model}» هي آخر سيارة في «${removing.group.name}». هل تريد حذف المجموعة كلها؟`
            : `إزالة ${removing.car.make} ${removing.car.model} (${yearRanges(removing.car.years).join("، ")}) من «${removing.group.name}». ستُسعّر بشرائح القيمة بعد الإزالة.`)
        }
        isLoading={removeCar.isPending || removeGroup.isPending}
        onCancel={() => setRemoving(null)}
        onConfirm={() => {
          if (!removing) return;
          if (lastCar) removeGroup.mutate(removing.group.id);
          else if (removing.car.itemIds?.length) removeCar.mutate(removing.car.itemIds);
          else {
            toast.error("انشر آخر تحديث للـ API لتتمكن من إزالة سيارة من مجموعة.");
            setRemoving(null);
          }
        }}
      />
    </>
  );
}

function GroupCard({
  group,
  cars,
  expandAll,
  duplicates,
  onAdd,
  onEdit,
  onDelete,
  onRemoveCar,
}: {
  group: GroupView;
  cars: GroupView["cars"];
  expandAll: boolean;
  duplicates: Map<string, string[]>;
  onAdd: () => void;
  onEdit: () => void;
  onDelete: () => void;
  onRemoveCar: (car: GroupView["cars"][number]) => void;
}) {
  const [open, setOpen] = useState(false);
  const shown = expandAll || open ? cars : cars.slice(0, PREVIEW);
  const totalYears = group.cars.reduce((n, c) => n + c.years.length, 0);

  // Rows grouped under their make.
  const byMake: { make: string; cars: GroupView["cars"] }[] = [];
  for (const car of shown) {
    const last = byMake[byMake.length - 1];
    if (last?.make === car.make) last.cars.push(car);
    else byMake.push({ make: car.make, cars: [car] });
  }

  return (
    <section className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
      <header className="flex flex-wrap items-start justify-between gap-3 px-4 pt-4 pb-3 border-b border-gray-100">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h3 className="text-sm font-bold text-[#121E2C] m-0 truncate">{group.name}</h3>
            <span
              dir="ltr"
              className="px-2 py-0.5 rounded-md bg-[#1c46a2]/10 text-[#1c46a2] text-sm font-bold tabular-nums">
              {fmtValue(group.persitage)}%
            </span>
          </div>
          <p className="text-xs text-gray-500 m-0 mt-1">
            {group.cars.length} موديل · {totalYears} سنة
          </p>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onAdd}
            className={`${textBtn} text-[#1c46a2] bg-[#1c46a2]/5 hover:bg-[#1c46a2]/10`}>
            <Plus size={13} />
            إضافة سيارات
          </button>
          <button
            type="button"
            onClick={onEdit}
            aria-label={`تعديل ${group.name}`}
            title="تعديل الاسم والنسبة"
            className={`${iconBtn} text-blue-700 bg-blue-50 hover:bg-blue-100`}>
            <Pencil size={14} />
          </button>
          <button
            type="button"
            onClick={onDelete}
            aria-label={`حذف ${group.name}`}
            title="حذف المجموعة"
            className={`${iconBtn} text-red-600 bg-red-50 hover:bg-red-100`}>
            <Trash2 size={14} />
          </button>
        </div>
      </header>

      <div className="divide-y divide-gray-100">
        {byMake.map(({ make, cars: makeCars }) => (
          <div key={make} className="px-4 py-2.5">
            <p className="text-[11px] font-semibold text-gray-500 uppercase tracking-wide m-0 mb-1.5">
              {make}
            </p>
            <ul className="m-0 p-0 list-none space-y-1">
              {makeCars.map((car) => {
                const shared = [
                  ...new Set(
                    car.years.flatMap((y) =>
                      (duplicates.get(`${car.key}-${y}`) ?? []).filter((n) => n !== group.name),
                    ),
                  ),
                ];
                return (
                  <li
                    key={car.key}
                    className="group/row flex items-center gap-3 rounded-lg px-2 py-1.5 -mx-2 hover:bg-gray-50">
                    <span className="w-32 shrink-0 text-sm font-medium text-gray-800 truncate" title={car.model}>
                      {car.model}
                    </span>
                    <span className="flex flex-wrap gap-1 flex-1" dir="ltr">
                      {yearRanges(car.years).map((r) => (
                        <span
                          key={r}
                          className="px-1.5 h-5 inline-flex items-center text-[11px] rounded bg-gray-100 text-gray-700 tabular-nums">
                          {r}
                        </span>
                      ))}
                    </span>
                    {shared.length > 0 && (
                      <span
                        title={`نفس السنة موجودة في: ${shared.join("، ")}. سيظهر للعميل عرضان من نفس الشركة.`}
                        className="inline-flex items-center gap-1 px-1.5 h-5 text-[10px] rounded bg-red-50 text-red-700 ring-1 ring-red-200">
                        <AlertTriangle size={11} />
                        مكررة
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => onRemoveCar(car)}
                      aria-label={`إزالة ${car.make} ${car.model} من ${group.name}`}
                      className="w-7 h-7 shrink-0 inline-flex items-center justify-center rounded-md text-gray-400 opacity-60 group-hover/row:opacity-100 hover:text-red-600 hover:bg-red-50 focus-visible:opacity-100">
                      <X size={14} />
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </div>

      {!expandAll && cars.length > PREVIEW && (
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className="w-full flex items-center justify-center gap-1 h-10 text-xs font-medium text-[#1c46a2] border-t border-gray-100 hover:bg-[#1c46a2]/5">
          {open ? "عرض أقل" : `عرض كل الموديلات (${cars.length})`}
          <ChevronDown size={14} className={open ? "rotate-180 transition" : "transition"} />
        </button>
      )}
    </section>
  );
}
