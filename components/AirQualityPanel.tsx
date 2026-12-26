import { useQuery } from "@tanstack/react-query";
import styles from "./AirQualityPanel.module.css";

type AirQuality = { time: string; us_aqi: number|null; pm10: number|null; pm2_5: number|null; dust: number|null; uv_index: number|null };

export default function AirQualityPanel({ latitude, longitude }: { latitude: number; longitude: number }) {
  const query = useQuery({
    queryKey: ["morocco-wx-air-quality", latitude, longitude],
    enabled: Number.isFinite(latitude) && Number.isFinite(longitude),
    staleTime: 30 * 60 * 1000,
    gcTime: 60 * 60 * 1000,
    retry: 1,
    queryFn: async ({ signal }): Promise<AirQuality> => {
      const params = new URLSearchParams({
        latitude: String(latitude), longitude: String(longitude),
        current: "us_aqi,pm10,pm2_5,dust,uv_index",
        timezone: "auto", domains: "cams_global", cell_selection: "land",
      });
      const requestSignal = AbortSignal.any([signal, AbortSignal.timeout(20_000)]);
      const response = await fetch("https://air-quality-api.open-meteo.com/v1/air-quality?" + params.toString(), {
        headers: { Accept: "application/json" }, signal: requestSignal,
      });
      if (!response.ok) throw new Error("Air-quality model returned HTTP " + response.status);
      const data = await response.json() as { current?: Record<string, unknown> };
      const current = data.current;
      if (!current || typeof current.time !== "string") throw new Error("Air-quality response is incomplete");
      const numeric = (key: string) => typeof current[key] === "number" && Number.isFinite(current[key]) ? current[key] as number : null;
      return { time: current.time, us_aqi: numeric("us_aqi"), pm10: numeric("pm10"), pm2_5: numeric("pm2_5"), dust: numeric("dust"), uv_index: numeric("uv_index") };
    },
  });
  const value = (reading: number|null, unit: string, digits = 1) => reading == null ? "—" : reading.toFixed(digits) + unit;
  const aqiLabel = query.data?.us_aqi == null ? "Unavailable" : query.data.us_aqi <= 50 ? "Good" : query.data.us_aqi <= 100 ? "Moderate" : query.data.us_aqi <= 150 ? "Unhealthy for sensitive groups" : query.data.us_aqi <= 200 ? "Unhealthy" : query.data.us_aqi <= 300 ? "Very unhealthy" : "Hazardous";

  return <section className={styles.panel} aria-label="Air quality and dust forecast">
    <div className={styles.heading}><div><strong>Air quality & Saharan dust</strong><span>CAMS GLOBAL · MODEL-BASED CURRENT CONDITIONS</span></div><span className={styles.aqi}>{query.data?.us_aqi ?? (query.isLoading ? "…" : "—")} AQI</span></div>
    {query.isLoading && <p className={styles.note}>Loading air-quality guidance…</p>}
    {query.isError && <p className={styles.note}>Air-quality guidance is temporarily unavailable. Weather forecasts are unaffected.</p>}
    {query.data && <>
      <div className={styles.status}>{aqiLabel} <span>Updated for {query.data.time.replace("T", " ")}</span></div>
      <div className={styles.grid}>
        <div><span>PM2.5</span><strong>{value(query.data.pm2_5, " µg/m³")}</strong></div>
        <div><span>PM10</span><strong>{value(query.data.pm10, " µg/m³")}</strong></div>
        <div><span>Saharan dust</span><strong>{value(query.data.dust, " µg/m³")}</strong></div>
        <div><span>UV index</span><strong>{value(query.data.uv_index, "", 1)}</strong></div>
      </div>
    </>}
    <p className={styles.note}>CAMS values are atmospheric-model estimates, not direct measurements from a local monitoring station. AQI category uses the US AQI scale. Source: Open-Meteo Air Quality API.</p>
  </section>;
}
