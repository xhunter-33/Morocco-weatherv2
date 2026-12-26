import { getForecast, schema } from "./ecmwf_GET.schema";
import superjson from "superjson";

export async function handle(request: Request) {
  try {
    const url = new URL(request.url);
    const input = schema.parse({
      latitude: Number(url.searchParams.get("latitude")),
      longitude: Number(url.searchParams.get("longitude")),
      model: url.searchParams.get("model") ?? "ecmwf_ifs_hres",
    });
    const forecast = await getForecast(input);
    return new Response(superjson.stringify(forecast), {
      headers: {
        "Content-Type": "application/json",
        "Cache-Control": "public, s-maxage=900, stale-while-revalidate=1800",
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown forecast error";
    const isInputError = error instanceof Error && error.name === "ZodError";
    return new Response(superjson.stringify({
      error: isInputError
        ? `Invalid forecast request: ${message}`
        : `Could not load weather forecast: ${message}`,
    }), { status: isInputError ? 400 : 502 });
  }
}
