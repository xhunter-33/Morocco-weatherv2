import { schema, type OutputType } from "./ecmwf_GET.schema";
import superjson from "superjson";

export async function handle(request: Request) {
  try {
    const url = new URL(request.url);
    const input = schema.parse({
      latitude: Number(url.searchParams.get("latitude")),
      longitude: Number(url.searchParams.get("longitude")),
    });
    const params = new URLSearchParams({
      latitude: String(input.latitude),
      longitude: String(input.longitude),
      hourly: "temperature_2m,precipitation,rain,snowfall,wind_speed_10m,wind_direction_10m,cloud_cover,uv_index",
      daily: "temperature_2m_max,temperature_2m_min,precipitation_sum,snowfall_sum,sunrise,sunset,uv_index_max",
      forecast_days: "7",
      timezone: "auto",
      wind_speed_unit: "kmh",
    });
    const upstream = await fetch(`https://api.open-meteo.com/v1/ecmwf?${params.toString()}`, {
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(15000),
    });
    if (!upstream.ok) {
      return new Response(superjson.stringify({ error: `ECMWF forecast provider returned ${upstream.status}. Please retry shortly.` }), { status: 502 });
    }
    const raw = await upstream.json();
    if (!raw?.hourly?.time || !raw?.daily?.time) {
      return new Response(superjson.stringify({ error: "The forecast provider returned incomplete data." }), { status: 502 });
    }
    return new Response(superjson.stringify(raw satisfies OutputType), {
      headers: { "Content-Type": "application/json", "Cache-Control": "public, s-maxage=900, stale-while-revalidate=1800" },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown forecast error";
    return new Response(superjson.stringify({ error: `Could not load ECMWF forecast: ${message}` }), { status: 400 });
  }
}