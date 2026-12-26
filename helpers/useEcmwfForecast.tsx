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


export type EnsembleForecast = {
  id: string;
  label: string;
  hourly: Record<string, unknown[]> & { time: string[] };
};

const ensembleModels = [
  { id: "ecmwf_ifs025_ensemble", label: "ECMWF IFS ENS" },
  { id: "ecmwf_aifs025_ensemble", label: "ECMWF AIFS ENS" },
  { id: "dwd_icon_global_eps", label: "DWD ICON EPS Global" },
  { id: "ncep_gefs025", label: "NOAA GEFS 0.25°" },
  { id: "ncep_aigefs025", label: "NOAA AI GEFS" },
  { id: "cmc_gem_geps", label: "Canadian GEM GEPS" },
  { id: "ukmo_global_ensemble_20km", label: "UK Met Office Global ENS" },
] as const;

async function fetchEnsembleModel(
  latitude: number,
  longitude: number,
  model: (typeof ensembleModels)[number],
  signal: AbortSignal,
): Promise<EnsembleForecast> {
  const params = new URLSearchParams({
    latitude: String(latitude),
    longitude: String(longitude),
    models: model.id,
    hourly: "temperature_2m,precipitation,snowfall",
    forecast_days: "7",
    timezone: "auto",
    cell_selection: "land",
  });
  const response = await fetch(`https://ensemble-api.open-meteo.com/v1/ensemble?${params.toString()}`, {
    headers: { Accept: "application/json" },
    signal,
  });
  if (!response.ok) {
    throw new Error(`${model.label} returned HTTP ${response.status}`);
  }
  const raw = await response.json() as { hourly?: Record<string, unknown> };
  const source = raw.hourly;
  if (!source || !Array.isArray(source.time) || source.time.length === 0) {
    throw new Error(`${model.label} returned no hourly timeline`);
  }
  const hourly: Record<string, unknown[]> & { time: string[] } = {
    time: source.time as string[],
  };
  for (const [key, value] of Object.entries(source)) {
    if (Array.isArray(value)) hourly[key] = value;
  }
  const hasTemperatureMembers = Object.keys(hourly).some(key =>
    key === "temperature_2m" || /^temperature_2m_member\d+$/.test(key),
  );
  if (!hasTemperatureMembers) {
    throw new Error(`${model.label} returned no temperature ensemble members`);
  }
  return { id: model.id, label: model.label, hourly };
}

export function useEnsembleForecast(latitude: number, longitude: number) {
  return useQuery({
    queryKey: ["weather-ensemble", latitude, longitude],
    queryFn: async ({ signal }) => {
      const results = await Promise.allSettled(
        ensembleModels.map(model => fetchEnsembleModel(latitude, longitude, model, signal)),
      );
      const successful = results.flatMap(result => result.status === "fulfilled" ? [result.value] : []);
      if (successful.length === 0) {
        const reason = results.find(result => result.status === "rejected");
        throw reason?.status === "rejected" ? reason.reason : new Error("Ensemble forecasts are unavailable");
      }
      return successful;
    },
    staleTime: 30 * 60 * 1000,
    gcTime: 2 * 60 * 60 * 1000,
    retry: (failureCount, error) => {
      if (error instanceof DOMException && error.name === "AbortError") return false;
      return failureCount < 1;
    },
    refetchOnWindowFocus: false,
  });
}
