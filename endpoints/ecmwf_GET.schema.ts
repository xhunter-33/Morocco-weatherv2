import { z } from "zod";
import superjson from "superjson";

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
  const response = await fetch(`/_api/ecmwf?${params.toString()}`, { method: "GET", ...init });
  if (!response.ok) {
    const error = superjson.parse<{ error: string }>(await response.text());
    throw new Error(error.error);
  }
  return superjson.parse<OutputType>(await response.text());
};