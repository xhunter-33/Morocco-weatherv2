import { useQuery } from "@tanstack/react-query";
import styles from "./ModelComparison.module.css";

type ModelId = "ecmwf_ifs_hres" | "ncep_gfs_global" | "icon_global" | "ukmo_global_deterministic_10km" | "ecmwf_aifs025_single" | "cma_grapes_global";
type ModelRow = { id: ModelId; label: string; time: string[]; temperature: (number|null)[]; precipitation: (number|null)[]; snowfall: (number|null)[]; wind: (number|null)[] };

const models: { id: ModelId; label: string }[] = [
  { id: "ecmwf_ifs_hres", label: "ECMWF IFS HRES" },
  { id: "ecmwf_aifs025_single", label: "ECMWF AIFS" },
  { id: "ncep_gfs_global", label: "NOAA GFS" },
  { id: "icon_global", label: "DWD ICON" },
  { id: "ukmo_global_deterministic_10km", label: "UKMO Global" },
  { id: "cma_grapes_global", label: "CMA GRAPES" },
];

function numericSeries(value: unknown, length: number): (number|null)[] {
  if (!Array.isArray(value) || value.length !== length) return Array.from({ length }, () => null);
  return value.map(item => typeof item === "number" && Number.isFinite(item) ? item : null);
}

async function fetchModel(latitude: number, longitude: number, model: typeof models[number], signal: AbortSignal): Promise<ModelRow> {
  const params = new URLSearchParams({
    latitude: String(latitude), longitude: String(longitude),
    hourly: "temperature_2m,precipitation,snowfall,wind_speed_10m",
    forecast_days: "7", timezone: "auto", wind_speed_unit: "kmh", cell_selection: "land",
  });
  const endpoint = model.id === "ecmwf_ifs_hres"
    ? "https://api.open-meteo.com/v1/ecmwf"
    : "https://api.open-meteo.com/v1/forecast";
  if (model.id !== "ecmwf_ifs_hres") params.set("models", model.id);
  const requestSignal = AbortSignal.any([signal, AbortSignal.timeout(20_000)]);
  const response = await fetch(endpoint + "?" + params.toString(), {
    headers: { Accept: "application/json" }, signal: requestSignal,
  });
  if (!response.ok) throw new Error(model.label + " returned HTTP " + response.status);
  const data = await response.json() as { hourly?: Record<string, unknown> };
  const hourly = data.hourly;
  if (!hourly || !Array.isArray(hourly.time) || hourly.time.length === 0) throw new Error(model.label + " returned no hourly data");
  const time = hourly.time.filter((value): value is string => typeof value === "string");
  if (time.length !== hourly.time.length) throw new Error(model.label + " returned an invalid timeline");
  return {
    id: model.id, label: model.label, time,
    temperature: numericSeries(hourly.temperature_2m, time.length),
    precipitation: numericSeries(hourly.precipitation, time.length),
    snowfall: numericSeries(hourly.snowfall, time.length),
    wind: numericSeries(hourly.wind_speed_10m, time.length),
  };
}

function format(value: number|null, unit: string, digits = 0) {
  return value == null ? "—" : value.toFixed(digits) + unit;
}

export default function ModelComparison({ latitude, longitude, selectedTime }: { latitude: number; longitude: number; selectedTime?: string }) {
  const query = useQuery({
    queryKey: ["model-comparison", latitude, longitude],
    enabled: Number.isFinite(latitude) && Number.isFinite(longitude),
    staleTime: 30 * 60 * 1000,
    gcTime: 60 * 60 * 1000,
    retry: 1,
    queryFn: async ({ signal }) => {
      const results = await Promise.allSettled(models.map(model => fetchModel(latitude, longitude, model, signal)));
      const rows = results.flatMap(result => result.status === "fulfilled" ? [result.value] : []);
      if (!rows.length) throw new Error("All comparison models are unavailable");
      return { rows, failed: results.filter(result => result.status === "rejected").length };
    },
  });
  const rows = query.data?.rows.map(row => {
    if (!selectedTime) return { ...row, index: -1 };
    let index = row.time.indexOf(selectedTime);
    if (index < 0) {
      const target = Date.parse(selectedTime);
      let gap = Infinity;
      row.time.forEach((time, i) => {
        const next = Math.abs(Date.parse(time) - target);
        if (next < gap) { gap = next; index = i; }
      });
      if (gap > 3 * 60 * 60 * 1000) index = -1;
    }
    return { ...row, index };
  }) ?? [];
  const range = (key: "temperature" | "precipitation" | "snowfall" | "wind") => {
    const values = rows.map(row => row.index < 0 ? null : row[key][row.index]).filter((value): value is number => value != null && Number.isFinite(value));
    if (values.length < 2) return null;
    return { min: Math.min(...values), max: Math.max(...values), spread: Math.max(...values) - Math.min(...values), sources: values.length };
  };
  const temperatureRange = range("temperature");
  const rainRange = range("precipitation");
  const snowRange = range("snowfall");
  const windRange = range("wind");

  return <section className={styles.panel} aria-label="Deterministic model comparison">
    <div className={styles.heading}><div><strong>Six-model comparison</strong><span>GLOBAL DETERMINISTIC GUIDANCE · SAME VALID HOUR WHERE AVAILABLE</span></div><span className={styles.count}>{query.data ? rows.length + "/6" : query.isLoading ? "…" : "—"}</span></div>
    {query.isLoading && <p className={styles.note}>Loading six-model comparison…</p>}
    {query.isError && <p className={styles.note}>Model comparison is temporarily unavailable. The primary forecast remains separate.</p>}
    {query.data && <>
      <div className={styles.spreadSummary}>
        <strong>Model disagreement at selected time</strong>
        <div><span>Temperature range</span><b>{temperatureRange ? `${format(temperatureRange.min, "°C")}–${format(temperatureRange.max, "°C")} · spread ${format(temperatureRange.spread, "°C")}` : "Not enough matching models"}</b></div>
        <div><span>Precipitation range</span><b>{rainRange ? `${format(rainRange.min, " mm", 1)}–${format(rainRange.max, " mm", 1)}` : "Not enough matching models"}</b></div>
        <div><span>Snowfall range</span><b>{snowRange ? `${format(snowRange.min, " cm", 1)}–${format(snowRange.max, " cm", 1)}` : "Not enough matching models"}</b></div>
        <div><span>Wind range</span><b>{windRange ? `${format(windRange.min, " km/h")}–${format(windRange.max, " km/h")}` : "Not enough matching models"}</b></div>
      </div>
      <div className={styles.tableWrap}>
        <div className={styles.headerRow}><span>MODEL</span><span>TEMP</span><span>PRECIP</span><span>SNOW</span><span>WIND</span></div>
        {rows.map(row => <div className={styles.dataRow} key={row.id}>
          <strong>{row.label}</strong>
          <span>{format(row.index < 0 ? null : row.temperature[row.index], "°C")}</span>
          <span>{format(row.index < 0 ? null : row.precipitation[row.index], " mm", 1)}</span>
          <span>{format(row.index < 0 ? null : row.snowfall[row.index], " cm", 1)}</span>
          <span>{format(row.index < 0 ? null : row.wind[row.index], " km/h")}</span>
        </div>)}
        {query.data.failed > 0 && <p className={styles.note}>{query.data.failed} model source(s) did not respond. Available sources are shown; missing models are not treated as zero.</p>}
      </div>
    </>}
    <p className={styles.note}>Ranges describe model disagreement, not forecast confidence or calibrated probabilities. Forecast time matching allows up to three hours for models with coarser output. Source: Open-Meteo.</p>
  </section>;
}
