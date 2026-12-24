import { useQuery } from "@tanstack/react-query";
import {
  getPlanById,
  getPlans,
  getPlansAdmin,
  type InsuranceType,
  type PlansResponse,
} from "../services/plans";

export const usePlans = (params?: { type: InsuranceType }) => {
  return useQuery<PlansResponse>({
    queryKey: ["plans", params],
    queryFn: () => getPlans(params),
    refetchOnWindowFocus: false,
  });
};

/** Dashboard plans list, with what uses each plan. */
export const usePlansAdmin = () => {
  return useQuery<PlansResponse>({
    queryKey: ["plans", "admin"],
    queryFn: getPlansAdmin,
    refetchOnWindowFocus: false,
  });
};

export const usePlan = (id?: number) => {
  return useQuery({
    queryKey: ["plan", id],
    queryFn: () => getPlanById(id as number),
    enabled: !!id,
  });
};
