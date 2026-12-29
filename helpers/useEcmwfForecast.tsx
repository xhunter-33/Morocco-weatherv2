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
  });
}


export type EnsembleForecast = {
  id: string;
  label: string;
  hourly: Record<string, unknown[]> & { time: string[] };
};

function normalizeEnsembleTimestamp(value: string | number, timezone: string): string {
  if (typeof value === "string") return value;
  const epochMs = value * 1000;
  const effectiveTimezone = timezone === "Africa/Casablanca" && epochMs >= Date.UTC(2026, 8, 20)
    ? "UTC"
    : timezone;
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: effectiveTimezone, year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  }).formatToParts(new Date(epochMs));
  const part = (type: Intl.DateTimeFormatPartTypes) => parts.find(item => item.type === type)?.value ?? "";
  return `${part("year")}-${part("month")}-${part("day")}T${part("hour")}:${part("minute")}`;
}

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
    hourly: "temperature_2m,precipitation,rain,snowfall",
    forecast_days: "7",
    timezone: "auto",
    timeformat: "unixtime",
    cell_selection: "land",
  });
  const requestSignal = AbortSignal.any([signal, AbortSignal.timeout(25_000)]);
  const response = await fetch(`https://ensemble-api.open-meteo.com/v1/ensemble?${params.toString()}`, {
    headers: { Accept: "application/json" },
    signal: requestSignal,
  });
  if (!response.ok) {
    throw new Error(`${model.label} returned HTTP ${response.status}`);
  }
  const raw = await response.json() as { timezone?: string; hourly?: Record<string, unknown> };
  const source = raw.hourly;
  const timezone = raw.timezone ?? "UTC";
  if (!source || !Array.isArray(source.time) || source.time.length === 0 ||
      !source.time.every((value): value is string | number => typeof value === "string" || (typeof value === "number" && Number.isFinite(value)))) {
    throw new Error(`${model.label} returned an invalid hourly timeline`);
  }
  const time = source.time.map(value => normalizeEnsembleTimestamp(value, timezone));
  const hourly: Record<string, unknown[]> & { time: string[] } = { time };
  for (const [key, value] of Object.entries(source)) {
    if (key === "time" || !Array.isArray(value)) continue;
    if (value.length !== time.length) {
      throw new Error(`${model.label} returned a mismatched ${key} timeline`);
    }
    hourly[key] = value;
  }
  // Ensemble means are not individual scenarios. Require actual member arrays
  // so a mean-only response can never be counted as probabilistic guidance.
  const hasTemperatureMembers = Object.keys(hourly).some(key =>
    /^temperature_2m_member\d+$/.test(key),
  );
  if (!hasTemperatureMembers) {
    throw new Error(`${model.label} returned no temperature ensemble members`);
  }
  return { id: model.id, label: model.label, hourly };
}

export function useEnsembleForecast(latitude: number, longitude: number, enabled = true) {
  return useQuery({
    queryKey: ["weather-ensemble", latitude, longitude],
    enabled,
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


export type SupplementalDiagnostics = {
  time: string[];
  dailyTime: string[];
  uv_index_max: (number | null)[];
  cape: (number | null)[];
  convective_inhibition: (number | null)[];
  lifted_index: (number | null)[];
  freezing_level_height: (number | null)[];
  visibility: (number | null)[];
};

export function useSupplementalDiagnostics(latitude: number, longitude: number, enabled = true) {
  return useQuery({
    queryKey: ["gfs-supplemental-diagnostics", latitude, longitude],
    enabled,
    staleTime: 30 * 60 * 1000,
    gcTime: 60 * 60 * 1000,
    retry: 1,
    queryFn: async ({ signal }): Promise<SupplementalDiagnostics> => {
      const params = new URLSearchParams({
        latitude: String(latitude),
        longitude: String(longitude),
        models: "ncep_gfs_global",
        hourly: "cape,convective_inhibition,lifted_index,freezing_level_height,visibility",
        daily: "uv_index_max",
        forecast_days: "7",
        timezone: "auto",
        cell_selection: "land",
      });
      const timeoutSignal = AbortSignal.timeout(15_000);
      const requestSignal = AbortSignal.any([signal, timeoutSignal]);
      const response = await fetch(`https://api.open-meteo.com/v1/forecast?${params.toString()}`, {
        headers: { Accept: "application/json" },
        signal: requestSignal,
      });
      if (!response.ok) throw new Error(`GFS diagnostic fallback returned HTTP ${response.status}`);
      const raw = await response.json() as { hourly?: Record<string, unknown>; daily?: Record<string, unknown> };
      const hourly = raw.hourly;
      const daily = raw.daily;
      if (!hourly || !Array.isArray(hourly.time) || hourly.time.length === 0) {
        throw new Error("GFS diagnostic fallback returned no hourly timeline");
      }
      const time = hourly.time as string[];
      const dailyTime = daily && Array.isArray(daily.time) ? daily.time.filter((value): value is string => typeof value === "string") : [];
      const uvValues = daily && Array.isArray(daily.uv_index_max) ? daily.uv_index_max : [];
      const uv_index_max = dailyTime.map((_, index) => typeof uvValues[index] === "number" && Number.isFinite(uvValues[index]) ? uvValues[index] as number : null);
      const readSeries = (key: "cape" | "convective_inhibition" | "lifted_index" | "freezing_level_height" | "visibility") => {
        const values = hourly[key];
        if (!Array.isArray(values) || values.length !== time.length) return time.map(() => null);
        return values.map(value => typeof value === "number" && Number.isFinite(value) ? value : null);
      };
      return {
        time,
        dailyTime,
        uv_index_max,
        cape: readSeries("cape"),
        convective_inhibition: readSeries("convective_inhibition"),
        lifted_index: readSeries("lifted_index"),
        freezing_level_height: readSeries("freezing_level_height"),
        visibility: readSeries("visibility"),
      };
    },
  });
}


export type UpperAirDiagnostics = {
  time: string[];
  temperature_850hPa: (number | null)[];
  relative_humidity_850hPa: (number | null)[];
  wind_speed_850hPa: (number | null)[];
  wind_direction_850hPa: (number | null)[];
  geopotential_height_500hPa: (number | null)[];
  vertical_velocity_700hPa: (number | null)[];
  temperature_500hPa: (number | null)[];
};

export function useUpperAirDiagnostics(latitude: number, longitude: number, enabled = true) {
  return useQuery({
    queryKey: ["ecmwf-upper-air", latitude, longitude],
    enabled,
    staleTime: 30 * 60 * 1000,
    gcTime: 60 * 60 * 1000,
    retry: 1,
    refetchOnWindowFocus: false,
    queryFn: async ({ signal }): Promise<UpperAirDiagnostics> => {
      const params = new URLSearchParams({
        latitude: String(latitude),
        longitude: String(longitude),
        models: "ecmwf_ifs025",
        hourly: [
          "temperature_850hPa",
          "relative_humidity_850hPa",
          "wind_speed_850hPa",
          "wind_direction_850hPa",
          "geopotential_height_500hPa",
          "vertical_velocity_700hPa",
          "temperature_500hPa",
        ].join(","),
        forecast_days: "7",
        timezone: "auto",
        cell_selection: "land",
      });
      const timeoutSignal = AbortSignal.timeout(15_000);
      const requestSignal = AbortSignal.any([signal, timeoutSignal]);
      const response = await fetch(`https://api.open-meteo.com/v1/ecmwf?${params.toString()}`, {
        headers: { Accept: "application/json" },
        signal: requestSignal,
      });
      if (!response.ok) throw new Error(`ECMWF upper-air feed returned HTTP ${response.status}`);
      const raw = await response.json() as { hourly?: Record<string, unknown> };
      const hourly = raw.hourly;
      if (!hourly || !Array.isArray(hourly.time) || hourly.time.length === 0) {
        throw new Error("ECMWF upper-air feed returned no hourly timeline");
      }
      const time = hourly.time.filter((value): value is string => typeof value === "string");
      if (time.length !== hourly.time.length) throw new Error("ECMWF upper-air feed returned an invalid timeline");
      const readSeries = (key: keyof Omit<UpperAirDiagnostics, "time">) => {
        const values = hourly[key];
        if (!Array.isArray(values) || values.length !== time.length) return time.map(() => null);
        return values.map(value => typeof value === "number" && Number.isFinite(value) ? value : null);
      };
      const result: UpperAirDiagnostics = {
        time,
        temperature_850hPa: readSeries("temperature_850hPa"),
        relative_humidity_850hPa: readSeries("relative_humidity_850hPa"),
        wind_speed_850hPa: readSeries("wind_speed_850hPa"),
        wind_direction_850hPa: readSeries("wind_direction_850hPa"),
        geopotential_height_500hPa: readSeries("geopotential_height_500hPa"),
        vertical_velocity_700hPa: readSeries("vertical_velocity_700hPa"),
        temperature_500hPa: readSeries("temperature_500hPa"),
      };
      const available = Object.entries(result).filter(([key, values]) => key !== "time" && (values as (number | null)[]).some(value => value != null));
      if (!available.length) throw new Error("ECMWF upper-air feed returned no numeric diagnostics");
      return result;
    },
  });
}
