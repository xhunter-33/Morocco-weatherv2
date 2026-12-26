import { z } from "zod";

export const schema = z.object({
  latitude: z.number().min(23).max(36),
  longitude: z.number().min(-16.5).max(-1),
  model: z.enum(["ecmwf_ifs_hres", "ncep_gfs_global", "icon_global", "ukmo_global_deterministic_10km", "ecmwf_aifs025_single", "cma_grapes_global"]),
});

export type ForecastModel = z.infer<typeof schema>["model"];
export type InputType = z.infer<typeof schema>;

const numericSeries = z.array(z.number().finite().nullable());

export const forecastResponseSchema = z.object({
  latitude: z.number(),
  longitude: z.number(),
  timezone: z.string().min(1),
  timezone_abbreviation: z.string(),
  utc_offset_seconds: z.number(),
  generationtime_ms: z.number(),
  hourly: z.object({
    time: z.array(z.string()),
    temperature_2m: numericSeries,
    precipitation: numericSeries,
    rain: numericSeries,
    snowfall: numericSeries,
    wind_speed_10m: numericSeries,
    wind_direction_10m: numericSeries,
    cloud_cover: numericSeries,
    relative_humidity_2m: numericSeries,
    dew_point_2m: numericSeries,
    pressure_msl: numericSeries,
    wind_gusts_10m: numericSeries,
    cape: numericSeries,
    convective_inhibition: numericSeries,
    lifted_index: numericSeries,
    freezing_level_height: numericSeries,
    visibility: numericSeries,
  }),
  daily: z.object({
    time: z.array(z.string()),
    temperature_2m_max: numericSeries,
    temperature_2m_min: numericSeries,
    precipitation_sum: numericSeries,
    snowfall_sum: numericSeries,
  }),
});

export type OutputType = z.infer<typeof forecastResponseSchema>;

function assertAlignedSeries(times: string[], series: Record<string, number[] | (number | null)[]>) {
  if (times.length === 0 || Object.values(series).some((values) => values.length !== times.length)) {
    throw new Error("The forecast provider returned mismatched time-series data.");
  }
}

export const getForecast = async (input: InputType, init?: RequestInit): Promise<OutputType> => {
  const valid = schema.parse(input);
  const query = new URLSearchParams({
    latitude: String(valid.latitude),
    longitude: String(valid.longitude),
    hourly: "temperature_2m,precipitation,rain,snowfall,wind_speed_10m,wind_direction_10m,wind_gusts_10m,cloud_cover,relative_humidity_2m,dew_point_2m,pressure_msl,cape,convective_inhibition,lifted_index,freezing_level_height,visibility",
    daily: "temperature_2m_max,temperature_2m_min,precipitation_sum,snowfall_sum",
    forecast_days: "7",
    timezone: "auto",
    wind_speed_unit: "kmh",
  });

  const endpoint = valid.model === "ecmwf_ifs_hres"
    ? "https://api.open-meteo.com/v1/ecmwf"
    : "https://api.open-meteo.com/v1/forecast";
  if (valid.model !== "ecmwf_ifs_hres") query.set("models", valid.model);

  const timeoutSignal = AbortSignal.timeout(15_000);
  const signal = init?.signal ? AbortSignal.any([init.signal, timeoutSignal]) : timeoutSignal;
  const response = await fetch(`${endpoint}?${query.toString()}`, {
    ...init,
    method: "GET",
    headers: { Accept: "application/json", ...init?.headers },
    signal,
  });

  if (!response.ok) {
    throw new Error(`Weather model ${valid.model} returned ${response.status}. Please retry shortly.`);
  }

  const raw: unknown = await response.json();
  const parsed = forecastResponseSchema.safeParse(raw);
  if (!parsed.success) {
    throw new Error(`Weather model ${valid.model} returned data in an unexpected format.`);
  }

  assertAlignedSeries(parsed.data.hourly.time, {
    temperature_2m: parsed.data.hourly.temperature_2m,
    precipitation: parsed.data.hourly.precipitation,
    rain: parsed.data.hourly.rain,
    snowfall: parsed.data.hourly.snowfall,
    wind_speed_10m: parsed.data.hourly.wind_speed_10m,
    wind_direction_10m: parsed.data.hourly.wind_direction_10m,
    cloud_cover: parsed.data.hourly.cloud_cover,
    relative_humidity_2m: parsed.data.hourly.relative_humidity_2m,
    dew_point_2m: parsed.data.hourly.dew_point_2m,
    pressure_msl: parsed.data.hourly.pressure_msl,
    wind_gusts_10m: parsed.data.hourly.wind_gusts_10m,
    cape: parsed.data.hourly.cape,
    convective_inhibition: parsed.data.hourly.convective_inhibition,
    lifted_index: parsed.data.hourly.lifted_index,
    freezing_level_height: parsed.data.hourly.freezing_level_height,
    visibility: parsed.data.hourly.visibility,
  });
  assertAlignedSeries(parsed.data.daily.time, {
    temperature_2m_max: parsed.data.daily.temperature_2m_max,
    temperature_2m_min: parsed.data.daily.temperature_2m_min,
    precipitation_sum: parsed.data.daily.precipitation_sum,
    snowfall_sum: parsed.data.daily.snowfall_sum,
  });

  return parsed.data;
};
