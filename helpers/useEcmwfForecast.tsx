import { useQuery } from "@tanstack/react-query";
import { getEcmwfForecast } from "../endpoints/ecmwf_GET.schema";

export function useEcmwfForecast(latitude: number, longitude: number) {
  return useQuery({
    queryKey: ["ecmwf-forecast", latitude, longitude],
    queryFn: () => getEcmwfForecast({ latitude, longitude }),
    staleTime: 15 * 60 * 1000,
    retry: 1,
    placeholderData: (previous) => previous,
  });
}