import { Link, useParams } from "react-router-dom";
import { useMutation } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { isAxiosError } from "axios";
import { ArrowRight, CalendarDays, RotateCcw } from "lucide-react";
import { queryClient } from "../../../main";
import Loading from "../../../components/loading";
import { useUser } from "../../../hooks/useUsers";
import { restoreUser, ROLE_META, updateUser, userError } from "../../../services/users";
import { useAuth } from "../../../store/authStore";
import UserForm from "../UserForm";
import UserAvatar from "../UserAvatar";
import { formatDay, statusOf, STATUS_META } from "../user-utils";

export default function EditUser() {
  const { id } = useParams<{ id: string }>();
  const userId = Number(id);
  const auth = useAuth();
  const { data: user, isLoading, isError, error, refetch } = useUser(userId);

  const save = useMutation({
    mutationFn: (data: FormData) => updateUser(data, userId),
    onSuccess: () => {
      toast.success("تم حفظ التعديلات");
      queryClient.invalidateQueries({ queryKey: ["users"] });
      queryClient.invalidateQueries({ queryKey: ["user", userId] });
    },
  });
  const restore = useMutation({
    mutationFn: () => restoreUser(userId),
    onSuccess: () => {
      toast.success("تمت استعادة الحساب");
      queryClient.invalidateQueries({ queryKey: ["users"] });
      queryClient.invalidateQueries({ queryKey: ["user", userId] });
    },
    onError: (e) => toast.error(userError(e).message),
  });

  if (isLoading) return <Loading />;
  if (isError || !user) {
    const status = isAxiosError(error) ? error.response?.status : undefined;
    return (
      <div className="max-w-xl mx-auto bg-white rounded-2xl border border-gray-100 p-8 text-center">
        <p className="text-sm text-gray-700 m-0">
          {status === 403
            ? "ليس لديك صلاحية عرض هذا الحساب."
            : status === 404
              ? "هذا المستخدم غير موجود."
              : "تعذر تحميل بيانات المستخدم."}
        </p>
        <div className="flex justify-center gap-3 mt-4 text-sm">
          {status !== 403 && status !== 404 && (
            <button type="button" onClick={() => refetch()} className="text-[#1c46a2] hover:underline">
              إعادة المحاولة
            </button>
          )}
          <Link to="/users" className="text-[#1c46a2] hover:underline">
            العودة للمستخدمين
          </Link>
        </div>
      </div>
    );
  }

  const status = statusOf(user);

  return (
    <div className="max-w-6xl mx-auto">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <div className="flex items-center gap-3 min-w-0">
          <UserAvatar name={user.name} avatar={user.avatar} id={user.id} size={48} />
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl font-bold text-[#121E2C] m-0 truncate">{user.name}</h1>
              <span className={`px-2 py-0.5 text-[11px] font-medium rounded-md ring-1 ${ROLE_META[user.role]?.tone}`}>
                {ROLE_META[user.role]?.label ?? user.role}
              </span>
              <span className={`px-2 py-0.5 text-[11px] font-medium rounded-md ring-1 ${STATUS_META[status].tone}`}>
                {STATUS_META[status].label}
              </span>
            </div>
            <p className="flex items-center gap-1 text-xs text-gray-500 m-0 mt-1">
              <CalendarDays size={13} />
              مسجل منذ {formatDay(user.createdAt)}
            </p>
          </div>
        </div>
        <Link
          to="/users"
          className="inline-flex items-center gap-1.5 px-3 h-9 text-xs font-medium rounded-lg border border-gray-200 bg-white text-gray-700 hover:bg-gray-50">
          <ArrowRight size={14} />
          كل المستخدمين
        </Link>
      </div>

      {status === "deleted" ? (
        <div className="bg-white rounded-2xl border border-gray-100 p-8 text-center">
          <p className="text-sm text-gray-700 m-0">
            هذا الحساب محذوف منذ {formatDay(user.deletedAt)}. لا يستطيع تسجيل الدخول، ووثائقه محفوظة.
          </p>
          {auth.role === "ADMIN" && (
            <button
              type="button"
              onClick={() => restore.mutate()}
              disabled={restore.isPending}
              className="mt-4 inline-flex items-center gap-1.5 px-4 h-9 text-sm font-medium rounded-lg text-white bg-[#1c46a2] disabled:opacity-50">
              <RotateCcw size={15} />
              {restore.isPending ? "جارٍ الاستعادة…" : "استعادة الحساب"}
            </button>
          )}
        </div>
      ) : (
        <UserForm
          mode="edit"
          user={user}
          actor={{ id: Number(auth.id), role: auth.role }}
          saving={save.isPending}
          onSubmit={(data) => save.mutateAsync(data)}
        />
      )}
    </div>
  );
}
