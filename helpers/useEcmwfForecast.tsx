import { useQuery } from "@tanstack/react-query";
import { getForecast, type ForecastModel } from "../endpoints/ecmwf_GET.schema";

export function useEcmwfForecast(latitude: number, longitude: number, model: ForecastModel) {
  return useQuery({
    queryKey: ["weather-forecast", latitude, longitude, model],
    queryFn: ({ signal }) => getForecast({ latitude, longitude, model }, { signal }),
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
