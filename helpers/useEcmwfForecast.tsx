import { useQuery } from "@tanstack/react-query";
import { getEcmwfForecast } from "../endpoints/ecmwf_GET.schema";

export function useEcmwfForecast(latitude: number, longitude: number) {
  return useQuery({
    queryKey: ["ecmwf-forecast", latitude, longitude],
    queryFn: ({ signal }) => getEcmwfForecast({ latitude, longitude }, { signal }),
    staleTime: 15 * 60 * 1000,
    gcTime: 60 * 60 * 1000,
    retry: (failureCount, error) => {
      if (error instanceof DOMException && error.name === "AbortError") return false;
      return failureCount < 2;
    },
    refetchOnWindowFocus: false,
    placeholderData: (previous) => previous,
  });
}
