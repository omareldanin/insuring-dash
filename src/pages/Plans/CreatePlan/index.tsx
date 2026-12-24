import { useNavigate } from "react-router-dom";
import { useMutation } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { queryClient } from "../../../main";
import { createPlan, type PlanInput } from "../../../services/plans";
import PlanForm from "../PlanForm";

export default function CreatePlan() {
  const navigate = useNavigate();
  const create = useMutation({
    mutationFn: (input: PlanInput) => createPlan(input),
    onSuccess: (_, input) => {
      toast.success(`تمت إضافة باقة «${input.arName}». ضع أسعارها من صفحة كل شركة.`, { duration: 6000 });
      queryClient.invalidateQueries({ queryKey: ["plans"] });
      navigate("/plans");
    },
  });

  return (
    <div className="max-w-6xl mx-auto">
      <div className="mb-5">
        <h1 className="text-2xl font-bold text-[#121E2C] m-0">إضافة باقة</h1>
        <p className="text-sm text-gray-500 m-0 mt-1">
          تظهر الباقة في التطبيق فور إضافتها، ولا يجد العميل عروضًا عليها حتى تضع الشركات أسعارها.
        </p>
      </div>
      <PlanForm mode="add" saving={create.isPending} onSubmit={(input) => create.mutateAsync(input)} />
    </div>
  );
}
