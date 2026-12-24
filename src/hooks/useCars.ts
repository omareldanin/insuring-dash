import { useQuery } from "@tanstack/react-query";
import {
  getCars,
  getMakes,
  getModels,
  getYears,
  type GetCarsParams,
} from "../services/cars";

export const useCars = (filters: GetCarsParams) => {
  return useQuery({
    queryKey: ["cars", filters],
    queryFn: () => getCars(filters),
    placeholderData: (previous) => previous,
    refetchOnWindowFocus: false,
  });
};

export const useMakes = () => {
  return useQuery({
    queryKey: ["makes"],
    queryFn: () => getMakes(),
  });
};

export const useModels = (makeId: number | null) => {
  return useQuery({
    queryKey: ["models", makeId],
    queryFn: () => getModels(makeId),
    enabled: !!makeId,
  });
};

export const useModelYears = (modelId?: number | null) => {
  return useQuery({
    queryKey: ["model-years", modelId],
    queryFn: () => getYears(modelId as number),
    enabled: !!modelId && modelId > 0,
  });
};
