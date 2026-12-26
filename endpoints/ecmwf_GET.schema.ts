import { z } from "zod";

export const schema = z.object({
  latitude: z.number().min(23).max(36),
  longitude: z.number().min(-16.5).max(-1),
});

export type InputType = z.infer<typeof schema>;
export type OutputType = {
  latitude: number;
  longitude: number;
  timezone: string;
  timezone_abbreviation: string;
  utc_offset_seconds: number;
  generationtime_ms: number;
  hourly: {
    time: string[];
    temperature_2m: (number | null)[];
    precipitation: (number | null)[];
    rain: (number | null)[];
    snowfall: (number | null)[];
    wind_speed_10m: (number | null)[];
    wind_direction_10m: (number | null)[];
    cloud_cover: (number | null)[];
  };
  daily: {
    time: string[];
    temperature_2m_max: (number | null)[];
    temperature_2m_min: (number | null)[];
    precipitation_sum: (number | null)[];
    snowfall_sum: (number | null)[];
  };
};

export const getEcmwfForecast = async (input: InputType, init?: RequestInit): Promise<OutputType> => {
  const valid = schema.parse(input);
  const params = new URLSearchParams({ latitude: String(valid.latitude), longitude: String(valid.longitude) });
  const query = new URLSearchParams({
    latitude: String(valid.latitude),
    longitude: String(valid.longitude),
    hourly: "temperature_2m,precipitation,rain,snowfall,wind_speed_10m,wind_direction_10m,cloud_cover",
    daily: "temperature_2m_max,temperature_2m_min,precipitation_sum,snowfall_sum",
    forecast_days: "7",
    timezone: "auto",
    wind_speed_unit: "kmh",
  });
  const response = await fetch(`https://api.open-meteo.com/v1/ecmwf?${query.toString()}`, {
    method: "GET",
    headers: { Accept: "application/json" },
    signal: AbortSignal.timeout(15000),
    ...init,
  });
  if (!response.ok) {
    throw new Error(`ECMWF forecast provider returned ${response.status}. Please retry shortly.`);
  }
  const raw = await response.json();
  if (!raw?.hourly?.time || !raw?.daily?.time) {
    throw new Error("The forecast provider returned incomplete data.");
  }
  return raw as OutputType;
};