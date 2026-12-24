import { keepPreviousData, useQuery } from "@tanstack/react-query";
import {
  getDocuments,
  getDocumentsRenews,
  type GetDocumentParams,
  type GetRenewalsParams,
} from "../services/documents";
import { getDocumentsRefunds, type GetRefundsParams } from "../services/refunds";

export const useDocuments = (filters: GetDocumentParams) => {
  return useQuery({
    queryKey: ["documents", filters],
    queryFn: () => getDocuments(filters),
    refetchOnWindowFocus: true,
    placeholderData: keepPreviousData,
  });
};

export const useDocumentsRenews = (filters: GetRenewalsParams) => {
  return useQuery({
    queryKey: ["renews", filters],
    queryFn: () => getDocumentsRenews(filters),
    refetchOnWindowFocus: true,
    placeholderData: keepPreviousData,
  });
};

export const useDocumentsRefunds = (filters: GetRefundsParams) => {
  return useQuery({
    queryKey: ["refunds", filters],
    queryFn: () => getDocumentsRefunds(filters),
    refetchOnWindowFocus: true,
    placeholderData: keepPreviousData,
  });
};
