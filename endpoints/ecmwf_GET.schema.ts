import { z } from "zod";

export const schema = z.object({
  latitude: z.number().min(21).max(36),
  longitude: z.number().min(-17.2).max(-1),
  model: z.enum(["ecmwf_ifs_hres", "ncep_gfs_global", "icon_global", "ukmo_global_deterministic_10km", "ecmwf_aifs025_single", "cma_grapes_global"]),
});

export type ForecastModel = z.infer<typeof schema>["model"];
export type InputType = z.infer<typeof schema>;

const numericSeries = z.array(z.number().finite().nullable());

const hourlySchema = z.object({
  time: z.array(z.string()),
  temperature_2m: numericSeries,
  weather_code: numericSeries,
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
  uv_index: numericSeries,
  cape: numericSeries,
  convective_inhibition: numericSeries,
  lifted_index: numericSeries,
  freezing_level_height: numericSeries,
  visibility: numericSeries,
});

export const forecastResponseSchema = z.object({
  latitude: z.number(),
  longitude: z.number(),
  elevation: z.number().nullable().optional(),
  timezone: z.string().min(1),
  timezone_abbreviation: z.string(),
  utc_offset_seconds: z.number(),
  generationtime_ms: z.number(),
  hourly: hourlySchema,
  daily: z.object({
    time: z.array(z.string()),
    weather_code: numericSeries,
    temperature_2m_max: numericSeries,
    temperature_2m_min: numericSeries,
    precipitation_sum: numericSeries,
    snowfall_sum: numericSeries,
    sunrise: z.array(z.string()),
    sunset: z.array(z.string()),
    uv_index_max: numericSeries,
  }),
});

export type OutputType = z.infer<typeof forecastResponseSchema>;

const baseHourly = [
  "temperature_2m", "weather_code", "precipitation", "rain", "snowfall", "wind_speed_10m",
  "wind_direction_10m", "wind_gusts_10m", "cloud_cover", "relative_humidity_2m",
  "dew_point_2m", "pressure_msl", "uv_index",
] as const;

// Only request diagnostics documented for the selected global model. The API
// can reject unsupported variables rather than returning an empty series.
const diagnosticVariables: Record<ForecastModel, string[]> = {
  ecmwf_ifs_hres: ["cape", "convective_inhibition", "visibility"],
  ncep_gfs_global: ["cape", "convective_inhibition", "lifted_index", "freezing_level_height", "visibility"],
  icon_global: ["cape", "freezing_level_height"],
  ukmo_global_deterministic_10km: ["convective_inhibition"],
  ecmwf_aifs025_single: ["cape"],
  cma_grapes_global: ["cape", "convective_inhibition", "lifted_index", "visibility"],
};

function requiredSeries(value: unknown, field: string, length: number): (number | null)[] {
  const parsed = numericSeries.safeParse(value);
  if (!parsed.success || parsed.data.length !== length) {
    throw new Error(`The forecast provider returned missing or mismatched ${field} data.`);
  }
  return parsed.data;
}

function nullableSeries(value: unknown, length: number): (number | null)[] {
  if (Array.isArray(value) && value.length === length) {
    return value.map((item) => typeof item === "number" && Number.isFinite(item) ? item : null);
  }
  return Array.from({ length }, () => null);
}

function assertAlignedSeries(times: string[], series: Record<string, unknown[]>) {
  if (times.length === 0 || Object.values(series).some((values) => !Array.isArray(values) || values.length !== times.length)) {
    throw new Error("The forecast provider returned mismatched time-series data.");
  }
}

export const getForecast = async (input: InputType, init?: RequestInit): Promise<OutputType> => {
  const valid = schema.parse(input);
  const requestedHourly = [...baseHourly, ...diagnosticVariables[valid.model]];
  const query = new URLSearchParams({
    latitude: String(valid.latitude),
    longitude: String(valid.longitude),
    hourly: requestedHourly.join(","),
    daily: "weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,snowfall_sum,sunrise,sunset,uv_index_max",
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
  const envelope = z.object({
    latitude: z.number(),
    longitude: z.number(),
    elevation: z.number().nullable().optional(),
    timezone: z.string().min(1),
    timezone_abbreviation: z.string(),
    utc_offset_seconds: z.number(),
    generationtime_ms: z.number(),
    hourly: z.object({ time: z.array(z.string()) }).passthrough(),
    daily: z.object({
      time: z.array(z.string()),
      weather_code: numericSeries,
      temperature_2m_max: numericSeries,
      temperature_2m_min: numericSeries,
      precipitation_sum: numericSeries,
      snowfall_sum: numericSeries,
      sunrise: z.array(z.string()),
      sunset: z.array(z.string()),
      uv_index_max: numericSeries,
    }),
  }).safeParse(raw);

  if (!envelope.success) {
    throw new Error(`Weather model ${valid.model} returned data in an unexpected format.`);
  }

  const hourlyTime = envelope.data.hourly.time;
  const normalizedHourly = {
    time: hourlyTime,
    temperature_2m: requiredSeries(envelope.data.hourly.temperature_2m, "temperature", hourlyTime.length),
    weather_code: requiredSeries(envelope.data.hourly.weather_code, "weather condition code", hourlyTime.length),
    precipitation: requiredSeries(envelope.data.hourly.precipitation, "precipitation", hourlyTime.length),
    rain: requiredSeries(envelope.data.hourly.rain, "rain", hourlyTime.length),
    snowfall: requiredSeries(envelope.data.hourly.snowfall, "snowfall", hourlyTime.length),
    wind_speed_10m: requiredSeries(envelope.data.hourly.wind_speed_10m, "wind speed", hourlyTime.length),
    wind_direction_10m: requiredSeries(envelope.data.hourly.wind_direction_10m, "wind direction", hourlyTime.length),
    cloud_cover: requiredSeries(envelope.data.hourly.cloud_cover, "cloud cover", hourlyTime.length),
    relative_humidity_2m: requiredSeries(envelope.data.hourly.relative_humidity_2m, "humidity", hourlyTime.length),
    dew_point_2m: requiredSeries(envelope.data.hourly.dew_point_2m, "dew point", hourlyTime.length),
    pressure_msl: requiredSeries(envelope.data.hourly.pressure_msl, "sea-level pressure", hourlyTime.length),
    wind_gusts_10m: requiredSeries(envelope.data.hourly.wind_gusts_10m, "wind gust", hourlyTime.length),
    uv_index: nullableSeries(envelope.data.hourly.uv_index, hourlyTime.length),
    cape: nullableSeries(envelope.data.hourly.cape, hourlyTime.length),
    convective_inhibition: nullableSeries(envelope.data.hourly.convective_inhibition, hourlyTime.length),
    lifted_index: nullableSeries(envelope.data.hourly.lifted_index, hourlyTime.length),
    freezing_level_height: nullableSeries(envelope.data.hourly.freezing_level_height, hourlyTime.length),
    visibility: nullableSeries(envelope.data.hourly.visibility, hourlyTime.length),
  };

  assertAlignedSeries(hourlyTime, normalizedHourly);
  assertAlignedSeries(envelope.data.daily.time, {
    weather_code: envelope.data.daily.weather_code,
    temperature_2m_max: envelope.data.daily.temperature_2m_max,
    temperature_2m_min: envelope.data.daily.temperature_2m_min,
    precipitation_sum: envelope.data.daily.precipitation_sum,
    snowfall_sum: envelope.data.daily.snowfall_sum,
    sunrise: envelope.data.daily.sunrise,
    sunset: envelope.data.daily.sunset,
    uv_index_max: envelope.data.daily.uv_index_max,
  });

  const parsed = forecastResponseSchema.safeParse({
    ...envelope.data,
    hourly: normalizedHourly,
  });
  if (!parsed.success) {
    throw new Error(`Weather model ${valid.model} returned data in an unexpected format.`);
  }

  return parsed.data;
};
