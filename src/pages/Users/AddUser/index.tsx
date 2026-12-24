import { useNavigate } from "react-router-dom";
import { useMutation } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { queryClient } from "../../../main";
import { createUser } from "../../../services/users";
import { useAuth } from "../../../store/authStore";
import UserForm from "../UserForm";

export default function AddUser() {
  const navigate = useNavigate();
  const { id, role } = useAuth();

  const create = useMutation({
    mutationFn: (data: FormData) => createUser(data),
    onSuccess: (res) => {
      const user = (res as { user?: { name?: string; welcomeSent?: boolean } }).user;
      if (user?.welcomeSent === false)
        toast(
          "تم إنشاء الحساب، لكن رسالة واتساب بالبيانات لم تصل. أبلغ المستخدم برقم الهاتف وكلمة المرور بنفسك.",
          { icon: "⚠️", duration: 9000 },
        );
      else toast.success(`تم إنشاء حساب ${user?.name ?? ""}`.trim());
      queryClient.invalidateQueries({ queryKey: ["users"] });
      navigate("/users");
    },
  });

  return (
    <div className="max-w-6xl mx-auto">
      <div className="mb-5">
        <h1 className="text-2xl font-bold text-[#121E2C] m-0">إضافة مستخدم</h1>
        <p className="text-sm text-gray-500 m-0 mt-1">
          {role === "ADMIN"
            ? "عميل للتطبيق، أو شريك نجاح (معرض)، أو مدير نظام."
            : "عميل جديد أو بائع تابع لمعرضك."}
        </p>
      </div>
      <UserForm
        mode="add"
        actor={{ id: Number(id), role }}
        saving={create.isPending}
        onSubmit={(data) => create.mutateAsync(data)}
      />
    </div>
  );
}
