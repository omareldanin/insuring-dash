import { useQuery } from "@tanstack/react-query";
import { getRules, type GetRulesParams, type RulesResponse } from "../services/rules";

/** Rules of one company and plan. */
export const useRules = (params?: GetRulesParams) => {
  return useQuery<RulesResponse>({
    queryKey: ["rules", params],
    queryFn: () => getRules(params),
    refetchOnWindowFocus: false,
    enabled: !!params?.planId,
  });
};

/** All rules of a company (every plan): plan counts and copying between plans. */
export const useCompanyRules = (insuranceCompanyId?: string) => {
  return useQuery<RulesResponse>({
    queryKey: ["rules", { insuranceCompanyId }],
    queryFn: () => getRules({ insuranceCompanyId }),
    refetchOnWindowFocus: false,
    enabled: !!insuranceCompanyId,
  });
};
