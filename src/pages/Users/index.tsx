import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { Bell, Pencil, RotateCcw, Send, Trash2, UserPlus, X } from "lucide-react";
import Loading from "../../components/loading";
import DeleteDialog from "../../components/DeleteDialog";
import NotificationDialog from "../../components/NotificationDialog";
import {
  ListFooter,
  ListHeader,
  ListState,
  SearchInput,
  StatusCards,
  type StatusCard,
} from "../../components/list/ListParts";
import { iconBtn, tableHeadRow } from "../../components/list/styles";
import { useListParams } from "../../components/list/useListParams";
import { queryClient } from "../../main";
import { useUsers } from "../../hooks/useUsers";
import { useAuth } from "../../store/authStore";
import {
  deleteUser,
  getUsers,
  restoreUser,
  ROLE_META,
  userError,
  type Role,
  type User,
  type UserStatus,
} from "../../services/users";
import UserAvatar from "./UserAvatar";
import { ageOf, formatDay, formatTime, statusOf, STATUS_META } from "./user-utils";

const ROLE_TONES: Record<Role, string> = {
  CLIENT: "border-sky-500 text-sky-700",
  PARTNER: "border-violet-500 text-violet-700",
  SALES: "border-amber-500 text-amber-800",
  ADMIN: "border-rose-500 text-rose-700",
};

const chip = "px-3 h-8 text-xs font-medium rounded-full border transition whitespace-nowrap";
const chipOn = "bg-[#1c46a2] border-[#1c46a2] text-white";
const chipOff = "bg-white border-gray-200 text-gray-600 hover:border-gray-300";

export default function Users() {
  const list = useListParams();
  const auth = useAuth();
  const admin = auth.role === "ADMIN";
  const me = Number(auth.id);

  const role = list.params.get("role") || undefined;
  const status = (list.params.get("status") || undefined) as UserStatus | undefined;
  const partnerId = list.params.get("partnerId") || undefined;

  const [selected, setSelected] = useState<number[]>([]);
  const [notify, setNotify] = useState<{ ids?: number[] } | null>(null);
  const [toDelete, setToDelete] = useState<User | null>(null);

  const { data, isLoading, isError, isFetching, refetch } = useUsers({
    page: list.page,
    size: list.size,
    search: list.search,
    role,
    status,
    partnerId,
  });
  const partners = useQuery({
    queryKey: ["users", { role: "PARTNER", page: 1, size: 1000 }],
    queryFn: () => getUsers({ role: "PARTNER", page: 1, size: 1000 }),
    enabled: admin,
    refetchOnWindowFocus: false,
  });

  // A new search or filter starts a new selection; changing pages keeps it.
  const filterKey = `${list.search}|${role}|${status}|${partnerId}`;
  useEffect(() => setSelected([]), [filterKey]);

  const remove = useMutation({
    mutationFn: (id: number) => deleteUser(id),
    onSuccess: (_, id) => {
      toast.success("تم حذف المستخدم");
      queryClient.invalidateQueries({ queryKey: ["users"] });
      setSelected((s) => s.filter((x) => x !== id));
      setToDelete(null);
    },
    onError: (error) => {
      toast.error(userError(error).message);
      setToDelete(null);
    },
  });
  const restore = useMutation({
    mutationFn: (id: number) => restoreUser(id),
    onSuccess: () => {
      toast.success("تمت استعادة الحساب");
      queryClient.invalidateQueries({ queryKey: ["users"] });
    },
    onError: (error) => toast.error(userError(error).message),
  });

  const roles: Role[] = admin ? ["CLIENT", "PARTNER", "SALES", "ADMIN"] : ["CLIENT", "SALES"];
  const cards: StatusCard<Role>[] = roles.map((r) => ({
    key: r,
    label: ROLE_META[r].plural,
    tone: ROLE_TONES[r],
  }));
  const statuses: { key: UserStatus; label: string }[] = [
    { key: "active", label: "نشط" },
    { key: "disabled", label: "موقوف" },
    ...(admin ? [{ key: "deleted" as const, label: "محذوف" }] : []),
  ];

  const rows = data?.results ?? [];
  const pageIds = rows.map((u) => u.id);
  const allPage = pageIds.length > 0 && pageIds.every((id) => selected.includes(id));
  const somePage = pageIds.some((id) => selected.includes(id));
  const togglePage = () =>
    setSelected((s) =>
      allPage ? s.filter((id) => !pageIds.includes(id)) : [...new Set([...s, ...pageIds])],
    );
  const toggle = (id: number) =>
    setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));

  return (
    <div className="pb-10">
      <ListHeader
        title="المستخدمين"
        subtitle={
          admin
            ? "عملاء التطبيق، وشركاء النجاح والبائعين التابعين لهم، ومديرو النظام."
            : "العملاء والبائعون التابعون لمعرضك."
        }
        total={data?.count}
        fetching={isFetching}
        onRefresh={() => refetch()}
        actions={
          <>
            {admin && (
              <button
                type="button"
                onClick={() => setNotify({})}
                className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-[#1c46a2] bg-white border border-[#1c46a2]/40 rounded-lg hover:bg-[#1c46a2]/5">
                <Bell size={16} />
                إرسال إشعار
              </button>
            )}
            <Link
              to="/users/add"
              className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-white rounded-lg bg-gradient-to-l from-[#1c46a2] to-[#2a8fb0] shadow-sm">
              <UserPlus size={16} />
              إضافة مستخدم
            </Link>
          </>
        }
      />

      <StatusCards<Role>
        cards={cards}
        counts={data?.roleCounts}
        active={role as Role | undefined}
        onChange={(key) => list.change({ role: key })}
        allLabel="كل المستخدمين"
      />

      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm">
        <div className="flex flex-wrap items-center gap-3 p-4">
          <div className="flex-1 min-w-56 max-w-md">
            <SearchInput
              value={list.search}
              onSearch={(search) => list.change({ search })}
              placeholder="الاسم أو رقم الهاتف أو البريد"
            />
          </div>
          <div className="flex items-center gap-1.5" role="group" aria-label="الحالة">
            <button
              type="button"
              aria-pressed={!status}
              onClick={() => list.change({ status: undefined })}
              className={`${chip} ${!status ? chipOn : chipOff}`}>
              الكل
            </button>
            {statuses.map((s) => (
              <button
                key={s.key}
                type="button"
                aria-pressed={status === s.key}
                onClick={() => list.change({ status: status === s.key ? undefined : s.key })}
                className={`${chip} ${status === s.key ? chipOn : chipOff}`}>
                {s.label}
              </button>
            ))}
          </div>
          {admin && (
            <label className="flex items-center gap-2 text-xs text-gray-500">
              المعرض
              <select
                value={partnerId ?? ""}
                onChange={(e) => list.change({ partnerId: e.target.value || undefined })}
                className="h-9 px-2 text-sm rounded-lg border border-gray-300 bg-white text-gray-700 max-w-52">
                <option value="">كل المعارض</option>
                {partners.data?.results.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </label>
          )}
          {list.hasFilters && (
            <button
              type="button"
              onClick={list.reset}
              className="text-xs text-[#1c46a2] hover:underline">
              مسح الفلاتر
            </button>
          )}
        </div>

        {admin && selected.length > 0 && (
          <div className="flex flex-wrap items-center gap-3 mx-4 mb-3 px-4 py-2.5 rounded-xl bg-[#1c46a2]/5 text-sm text-[#1c46a2]">
            <span className="font-medium">تم تحديد {selected.length} مستخدم</span>
            <button
              type="button"
              onClick={() => setNotify({ ids: [...selected] })}
              className="inline-flex items-center gap-1.5 px-3 h-8 text-xs font-medium rounded-lg bg-[#1c46a2] text-white">
              <Send size={13} />
              إرسال إشعار لهم
            </button>
            <button
              type="button"
              onClick={() => setSelected([])}
              className="inline-flex items-center gap-1 text-xs text-gray-600 hover:text-gray-900">
              <X size={13} />
              إلغاء التحديد
            </button>
          </div>
        )}

        {isLoading ? (
          <Loading />
        ) : isError ? (
          <ListState kind="error" onRetry={() => refetch()} />
        ) : !rows.length ? (
          list.hasFilters ? (
            <ListState kind="empty" onClear={list.reset} />
          ) : (
            <div className="py-16 text-center">
              <p className="text-sm text-gray-500 m-0">لا يوجد مستخدمون بعد.</p>
              <Link to="/users/add" className="inline-block mt-3 text-sm text-[#1c46a2] hover:underline">
                إضافة مستخدم
              </Link>
            </div>
          )
        ) : (
          <div className="overflow-x-auto px-4">
            <table className="w-full min-w-[980px] text-sm text-right border-separate border-spacing-y-1.5">
              <thead>
                <tr className={tableHeadRow}>
                  {admin && (
                    <th className="w-10 p-3 rounded-r-lg">
                      <input
                        type="checkbox"
                        aria-label="تحديد مستخدمي الصفحة"
                        checked={allPage}
                        ref={(el) => {
                          if (el) el.indeterminate = somePage && !allPage;
                        }}
                        onChange={togglePage}
                      />
                    </th>
                  )}
                  <th className={`p-3 font-medium ${admin ? "" : "rounded-r-lg"}`}>المستخدم</th>
                  <th className="p-3 font-medium">التواصل</th>
                  <th className="p-3 font-medium">النوع</th>
                  <th className="p-3 font-medium">السن</th>
                  <th className="p-3 font-medium">الحالة</th>
                  <th className="p-3 font-medium">التسجيل</th>
                  <th className="p-3 font-medium rounded-l-lg w-24" />
                </tr>
              </thead>
              <tbody>
                {rows.map((user) => {
                  const state = statusOf(user);
                  const mine = user.id === me;
                  const age = ageOf(user.birthDate);
                  const checked = selected.includes(user.id);
                  const cell = `p-3 border-y border-gray-100 ${checked ? "bg-[#1c46a2]/[0.04]" : "bg-white group-hover:bg-gray-50"}`;
                  return (
                    <tr key={user.id} className={`group ${state === "deleted" ? "opacity-70" : ""}`}>
                      {admin && (
                        <td className={`${cell} border-r rounded-r-xl`}>
                          <input
                            type="checkbox"
                            aria-label={`تحديد ${user.name}`}
                            checked={checked}
                            onChange={() => toggle(user.id)}
                          />
                        </td>
                      )}
                      <td className={`${cell} ${admin ? "" : "border-r rounded-r-xl"}`}>
                        <div className="flex items-center gap-3 min-w-0">
                          <UserAvatar name={user.name} avatar={user.avatar} id={user.id} />
                          <div className="min-w-0">
                            <Link
                              to={`/users/edit/${user.id}`}
                              className="block font-medium text-gray-900 hover:text-[#1c46a2] truncate max-w-56">
                              {user.name}
                            </Link>
                            <span className="text-[11px] text-gray-400">
                              #{user.id}
                              {mine && <span className="mr-1.5 text-[#1c46a2] font-medium">· أنت</span>}
                            </span>
                          </div>
                        </div>
                      </td>
                      <td className={cell}>
                        <a href={`tel:${user.phone}`} dir="ltr" className="block text-gray-800 tabular-nums hover:text-[#1c46a2]">
                          {user.phone}
                        </a>
                        <a
                          href={`mailto:${user.email}`}
                          dir="ltr"
                          title={user.email}
                          className="block text-xs text-gray-500 truncate max-w-56 text-right hover:text-[#1c46a2]">
                          {user.email}
                        </a>
                      </td>
                      <td className={cell}>
                        <span className={`inline-flex px-2 py-0.5 text-[11px] font-medium rounded-md ring-1 ${ROLE_META[user.role]?.tone ?? "bg-gray-100 ring-gray-200"}`}>
                          {ROLE_META[user.role]?.label ?? user.role}
                        </span>
                        {admin && user.createdByPartner && (
                          <span className="block text-[11px] text-gray-500 mt-1 truncate max-w-40">
                            تابع لـ {user.createdByPartner.user.name}
                          </span>
                        )}
                      </td>
                      <td className={cell}>
                        <span className="text-gray-800">{age !== undefined ? `${age} سنة` : "—"}</span>
                        <span className="block text-[11px] text-gray-400">{user.gender === "female" ? "أنثى" : "ذكر"}</span>
                      </td>
                      <td className={cell}>
                        <span className={`inline-flex px-2 py-0.5 text-[11px] font-medium rounded-md ring-1 ${STATUS_META[state].tone}`}>
                          {STATUS_META[state].label}
                        </span>
                      </td>
                      <td className={cell}>
                        <span className="block text-gray-800 whitespace-nowrap">{formatDay(user.createdAt)}</span>
                        <span className="block text-[11px] text-gray-400">{formatTime(user.createdAt)}</span>
                      </td>
                      <td className={`${cell} border-l rounded-l-xl`}>
                        <div className="flex justify-end gap-1.5">
                          {state === "deleted" ? (
                            <button
                              type="button"
                              onClick={() => restore.mutate(user.id)}
                              disabled={restore.isPending}
                              aria-label={`استعادة ${user.name}`}
                              title="استعادة الحساب"
                              className={`${iconBtn} text-emerald-700 bg-emerald-50 hover:bg-emerald-100 disabled:opacity-50`}>
                              <RotateCcw size={15} />
                            </button>
                          ) : (
                            <>
                              <Link
                                to={`/users/edit/${user.id}`}
                                aria-label={`تعديل ${user.name}`}
                                title="تعديل"
                                className={`${iconBtn} text-blue-700 bg-blue-50 hover:bg-blue-100`}>
                                <Pencil size={15} />
                              </Link>
                              <button
                                type="button"
                                onClick={() => setToDelete(user)}
                                disabled={mine}
                                aria-label={`حذف ${user.name}`}
                                title={mine ? "لا يمكنك حذف حسابك" : "حذف"}
                                className={`${iconBtn} text-red-600 bg-red-50 hover:bg-red-100 disabled:opacity-40 disabled:cursor-not-allowed`}>
                                <Trash2 size={15} />
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {!!data?.count && (
          <ListFooter
            page={list.page}
            size={list.size}
            total={data.count}
            totalPages={data.totalPages}
            onChange={list.change}
          />
        )}
      </div>

      <DeleteDialog
        isOpen={!!toDelete}
        title="حذف المستخدم"
        message={
          toDelete &&
          `سيتم حذف حساب «${toDelete.name}» وتسجيل خروجه من كل الأجهزة. وثائقه ومدفوعاته تبقى محفوظة${admin ? "، ويمكنك استعادته من قائمة المحذوفين" : ""}.`
        }
        isLoading={remove.isPending}
        onCancel={() => setToDelete(null)}
        onConfirm={() => toDelete && remove.mutate(toDelete.id)}
      />
      {notify && (
        <NotificationDialog
          isOpen
          selectedUserIds={notify.ids}
          initialRole={role}
          onClose={() => setNotify(null)}
        />
      )}
    </div>
  );
}
