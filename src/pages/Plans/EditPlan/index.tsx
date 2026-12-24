import { Link, useParams } from "react-router-dom";
import { useMutation } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { isAxiosError } from "axios";
import { ArrowRight } from "lucide-react";
import { queryClient } from "../../../main";
import Loading from "../../../components/loading";
import { usePlan, usePlansAdmin } from "../../../hooks/usePlans";
import { updatePlan, type Plan, type PlanInput } from "../../../services/plans";
import PlanForm from "../PlanForm";
import PlanIcon from "../PlanIcon";
import { KINDS, kindOf } from "../plan-utils";

export default function EditPlan() {
  const { id } = useParams();
  const planId = Number(id);
  const { data, isLoading, isError, error, refetch } = usePlan(planId);
  const plans = usePlansAdmin();
  const plan = data?.data as Plan | null | undefined;
  const usage = plans.data?.results.find((p) => p.id === planId)?._count;

  const save = useMutation({
    mutationFn: (input: PlanInput) => updatePlan(planId, input),
    onSuccess: () => {
      toast.success("تم حفظ التعديلات");
      queryClient.invalidateQueries({ queryKey: ["plans"] });
      queryClient.invalidateQueries({ queryKey: ["plan", planId] });
    },
  });

  if (isLoading) return <Loading />;
  if (isError || !plan)
    return (
      <div className="max-w-xl mx-auto bg-white rounded-2xl border border-gray-100 p-8 text-center">
        <p className="text-sm text-gray-700 m-0">
          {!plan && !isError
            ? "هذه الباقة غير موجودة."
            : isAxiosError(error) && error.response?.status === 403
              ? "ليس لديك صلاحية لعرض هذه الباقة."
              : "تعذر تحميل الباقة."}
        </p>
        <div className="flex justify-center gap-3 mt-4 text-sm">
          {isError && (
            <button type="button" onClick={() => refetch()} className="text-[#1c46a2] hover:underline">
              إعادة المحاولة
            </button>
          )}
          <Link to="/plans" className="text-[#1c46a2] hover:underline">
            العودة للباقات
          </Link>
        </div>
      </div>
    );

  const kind = kindOf(plan);

  return (
    <div className="max-w-6xl mx-auto">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <div className="flex items-center gap-3 min-w-0">
          <span className={`w-12 h-12 shrink-0 rounded-xl inline-flex items-center justify-center ring-1 ${KINDS[kind].tone}`}>
            <PlanIcon kind={kind} size={22} />
          </span>
          <div className="min-w-0">
            <h1 className="text-xl font-bold text-[#121E2C] m-0 truncate">{plan.arName || plan.name}</h1>
            <p className="text-xs text-gray-500 m-0 mt-1">
              <span dir="ltr">{plan.name}</span> · {KINDS[kind].label} · #{plan.id}
            </p>
          </div>
        </div>
        <Link
          to="/plans"
          className="inline-flex items-center gap-1.5 px-3 h-9 text-xs font-medium rounded-lg border border-gray-200 bg-white text-gray-700 hover:bg-gray-50">
          <ArrowRight size={14} />
          كل الباقات
        </Link>
      </div>
      <PlanForm
        mode="edit"
        plan={plan}
        usage={usage}
        saving={save.isPending}
        onSubmit={(input) => save.mutateAsync(input)}
      />
    </div>
  );
}
