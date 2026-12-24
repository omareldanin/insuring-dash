import { useQuery } from "@tanstack/react-query";
import {
  getCompanies,
  getStatiscs,
  type Company,
  type GetCompanyParams,
  type PaginationMeta,
} from "../services/companies";

export const useCompanies = (params: GetCompanyParams) => {
  return useQuery<{
    data: Company[];
    meta: PaginationMeta;
  }>({
    queryKey: ["companies", params],
    queryFn: () => getCompanies(params),
    refetchOnWindowFocus: false,
  });
};

export const useStatistics = () => {
  return useQuery<{
    totalUsers: number;
    totalPartners: number;
    totalCompanies: number;
    totalDocuments: number;
    totalConfirmed: number;
    totalNotConfirmed: number;
    companiesChart: {
      companyId: number;
      companyName: string;
      documents: number;
    }[];
    /** Premiums collected through the app (documents + renewals), in piastres. */
    collectedCents?: number;
    collectedThisMonthCents?: number;
    /** Last 6 months, oldest first, Cairo time. month = "YYYY-MM". */
    monthly?: { month: string; documents: number; collectedCents: number }[];
  }>({
    queryKey: ["statistics"],
    queryFn: () => getStatiscs(),
    refetchOnWindowFocus: false,
  });
};
