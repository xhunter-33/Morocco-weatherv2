import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Activity, ChevronDown, ChevronUp, Gauge, RefreshCw } from "lucide-react";
import styles from "./ForecastAccuracy.module.css";

type HourlyData = {
  time?: string[];
  [key: string]: unknown;
};

type ApiResponse = {
  hourly?: HourlyData;
  error?: boolean;
  reason?: string;
};

type ModelConfig = { id: string; label: string };

type ScoreRow = {
  model: string;
  label: string;
  lead: number;
  temperatureMae: number | null;
  temperatureBias: number | null;
  precipitationMae: number | null;
  windMae: number | null;
  snowfallMae: number | null;
  temperatureSamples: number;
  precipitationSamples: number;
  windSamples: number;
  snowfallSamples: number;
};

const models: ModelConfig[] = [
  { id: "ecmwf_ifs_hres", label: "ECMWF IFS HRES" },
  { id: "ncep_gfs_global", label: "NOAA GFS" },
  { id: "icon_global", label: "DWD ICON Global" },
  { id: "ukmo_global_deterministic_10km", label: "UK Met Office" },
  { id: "ecmwf_aifs025_single", label: "ECMWF AIFS" },
  { id: "cma_grapes_global", label: "CMA GRAPES" },
];

const round = (value: number | null, digits = 1) =>
  value == null ? "—" : value.toFixed(digits);

function averageError(
  forecast: unknown,
  reference: unknown,
  mode: "absolute" | "signed",
): { value: number | null; samples: number } {
  if (!Array.isArray(forecast) || !Array.isArray(reference)) return { value: null, samples: 0 };
  const length = Math.min(forecast.length, reference.length);
  let total = 0;
  let count = 0;
  for (let i = 0; i < length; i += 1) {
    const predicted = forecast[i];
    const actual = reference[i];
    if (typeof predicted !== "number" || !Number.isFinite(predicted) ||
        typeof actual !== "number" || !Number.isFinite(actual)) continue;
    const error = predicted - actual;
    total += mode === "absolute" ? Math.abs(error) : error;
    count += 1;
  }
  return { value: count ? total / count : null, samples: count };
}

function dateString(date: Date) {
  return date.toISOString().slice(0, 10);
}

async function readJson(url: string, signal: AbortSignal): Promise<ApiResponse> {
  const requestSignal = AbortSignal.any([signal, AbortSignal.timeout(30_000)]);
  const response = await fetch(url, {
    headers: { Accept: "application/json" },
    signal: requestSignal,
  });
  if (!response.ok) throw new Error(`Weather archive returned HTTP ${response.status}`);
  const data = await response.json() as ApiResponse;
  if (data.error) throw new Error(data.reason || "Weather archive returned an error");
  if (!Array.isArray(data.hourly?.time)) throw new Error("Weather archive returned no hourly timeline");
  return data;
}

async function calculateAccuracy(
  latitude: number,
  longitude: number,
  signal: AbortSignal,
): Promise<{ rows: ScoreRow[]; start: string; end: string; availableModels: number }> {
  // ERA5 is delayed by roughly five days; leave a six-day safety margin.
  const endDate = new Date();
  endDate.setUTCDate(endDate.getUTCDate() - 6);
  const startDate = new Date(endDate);
  startDate.setUTCDate(startDate.getUTCDate() - 27);
  const start = dateString(startDate);
  const end = dateString(endDate);

  const archiveParams = new URLSearchParams({
    latitude: String(latitude),
    longitude: String(longitude),
    start_date: start,
    end_date: end,
    hourly: "temperature_2m,precipitation,wind_speed_10m,snowfall",
    timezone: "GMT",
    models: "era5",
  });
  const archive = await readJson(
    `https://archive-api.open-meteo.com/v1/archive?${archiveParams.toString()}`,
    signal,
  );
  const archiveHourly = archive.hourly!;
  const archiveTimes = archiveHourly.time!;
  const archiveIndex = new Map(archiveTimes.map((time, index) => [time, index]));

  const results = await Promise.allSettled(models.map(async (model) => {
    const variables = [1, 2, 3].flatMap(lead => [
      `temperature_2m_previous_day${lead}`,
      `precipitation_previous_day${lead}`,
      `wind_speed_10m_previous_day${lead}`,
      `snowfall_previous_day${lead}`,
    ]);
    const params = new URLSearchParams({
      latitude: String(latitude),
      longitude: String(longitude),
      hourly: variables.join(","),
      models: model.id,
      past_days: "45",
      forecast_days: "1",
      timezone: "GMT",
    });
    const response = await readJson(
      `https://previous-runs-api.open-meteo.com/v1/forecast?${params.toString()}`,
      signal,
    );
    const hourly = response.hourly!;
    const forecastTimes = hourly.time!;
    const matchedForecastIndices: number[] = [];
    const matchedArchiveIndices: number[] = [];
    forecastTimes.forEach((time, index) => {
      const referenceIndex = archiveIndex.get(time);
      if (referenceIndex !== undefined) {
        matchedForecastIndices.push(index);
        matchedArchiveIndices.push(referenceIndex);
      }
    });
    if (matchedForecastIndices.length < 48) {
      throw new Error("Not enough overlapping hourly data");
    }

    const rows: ScoreRow[] = [];
    for (let lead = 1; lead <= 3; lead += 1) {
      const compare = (forecastKey: string, archiveKey: string, mode: "absolute" | "signed" = "absolute") => {
        const forecastValues = hourly[forecastKey];
        const archiveValues = archiveHourly[archiveKey];
        if (!Array.isArray(forecastValues) || !Array.isArray(archiveValues)) {
          return { value: null, samples: 0 };
        }
        return averageError(
          matchedForecastIndices.map(index => forecastValues[index]),
          matchedArchiveIndices.map(index => archiveValues[index]),
          mode,
        );
      };
      const temperature = compare(`temperature_2m_previous_day${lead}`, "temperature_2m");
      const temperatureBias = compare(`temperature_2m_previous_day${lead}`, "temperature_2m", "signed");
      const precipitation = compare(`precipitation_previous_day${lead}`, "precipitation");
      const wind = compare(`wind_speed_10m_previous_day${lead}`, "wind_speed_10m");
      const snowfall = compare(`snowfall_previous_day${lead}`, "snowfall");
      rows.push({
        model: model.id,
        label: model.label,
        lead,
        temperatureMae: temperature.value,
        temperatureBias: temperatureBias.value,
        precipitationMae: precipitation.value,
        windMae: wind.value,
        snowfallMae: snowfall.value,
        temperatureSamples: temperature.samples,
        precipitationSamples: precipitation.samples,
        windSamples: wind.samples,
        snowfallSamples: snowfall.samples,
      });
    }
    return rows;
  }));

  const successful = results.flatMap(result => result.status === "fulfilled" ? [result.value] : []);
  const rows = successful.flat().filter(row =>
    row.temperatureMae != null || row.precipitationMae != null || row.windMae != null || row.snowfallMae != null,
  );
  if (!rows.length) throw new Error("No model archives had enough matching data for this location");
  return { rows, start, end, availableModels: successful.length };
}

export default function ForecastAccuracy({
  latitude,
  longitude,
  locationName,
}: {
  latitude: number;
  longitude: number;
  locationName: string;
}) {
  const [started, setStarted] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const query = useQuery({
    queryKey: ["forecast-accuracy", latitude, longitude],
    queryFn: ({ signal }) => calculateAccuracy(latitude, longitude, signal),
    enabled: started,
    staleTime: 12 * 60 * 60 * 1000,
    gcTime: 24 * 60 * 60 * 1000,
    retry: 1,
    refetchOnWindowFocus: false,
  });
  const rows = useMemo(() => [...(query.data?.rows ?? [])].sort((a, b) => {
    const aScore = a.temperatureMae ?? Number.POSITIVE_INFINITY;
    const bScore = b.temperatureMae ?? Number.POSITIVE_INFINITY;
    return aScore - bScore;
  }), [query.data?.rows]);
  const leaders = useMemo(() => {
    const findBest = (key: "temperatureMae" | "precipitationMae" | "windMae" | "snowfallMae") =>
      rows.filter(row => row.lead === 1 && row[key] != null).sort((a, b) => (a[key] ?? Infinity) - (b[key] ?? Infinity))[0];
    return {
      temperature: findBest("temperatureMae"),
      precipitation: findBest("precipitationMae"),
      wind: findBest("windMae"),
      snow: findBest("snowfallMae"),
    };
  }, [rows]);

  return (
    <section className={styles.panel} aria-label="Forecast accuracy verification">
      <div className={styles.header}>
        <div className={styles.heading}>
          <span className={styles.icon}><Gauge size={15}/></span>
          <div><strong>Forecast Accuracy Lab</strong><small>MODEL VERIFICATION · {locationName.toUpperCase()}</small></div>
        </div>
        <span className={styles.tag}>BETA</span>
      </div>
      <p className={styles.description}>Compares 1–3 day forecast runs with ERA5 reanalysis at this location. Leader cards use Day 1 only; detailed scores show each lead separately. Each metric reports its own matched hourly sample count.</p>
      {!started && (
        <button className={styles.runButton} type="button" onClick={() => setStarted(true)}>
          <Activity size={14}/> Run accuracy analysis
        </button>
      )}
      {query.isLoading && <p className={styles.message}><RefreshCw size={13}/> Comparing archived model runs with historical data…</p>}
      {query.isError && (
        <div className={styles.error}>
          <span>{query.error instanceof Error ? query.error.message : "Accuracy data is temporarily unavailable."}</span>
          <button type="button" onClick={() => { setStarted(true); void query.refetch(); }}>Try again</button>
        </div>
      )}
      {query.data && (
        <>
          <div className={styles.statusLine}>
            <span>{query.data.availableModels} of {models.length} models verified</span>
            <span>{query.data.start} → {query.data.end}</span>
          </div>
          <div className={styles.leaders}>
            <div><span>Lowest Day 1 temperature MAE</span><strong>{leaders.temperature?.label ?? "—"}</strong><small>{round(leaders.temperature?.temperatureMae ?? null)} °C · {leaders.temperature?.temperatureSamples ?? 0} h</small></div>
            <div><span>Lowest Day 1 precipitation MAE</span><strong>{leaders.precipitation?.label ?? "—"}</strong><small>{round(leaders.precipitation?.precipitationMae ?? null)} mm · {leaders.precipitation?.precipitationSamples ?? 0} h</small></div>
            <div><span>Lowest Day 1 wind MAE</span><strong>{leaders.wind?.label ?? "—"}</strong><small>{round(leaders.wind?.windMae ?? null)} km/h · {leaders.wind?.windSamples ?? 0} h</small></div>
            <div><span>Lowest Day 1 snowfall MAE</span><strong>{leaders.snow?.label ?? "—"}</strong><small>{round(leaders.snow?.snowfallMae ?? null)} cm · {leaders.snow?.snowfallSamples ?? 0} h</small></div>
          </div>
          <button type="button" className={styles.expandButton} onClick={() => setExpanded(!expanded)} aria-expanded={expanded}>
            {expanded ? "Hide detailed scores" : "Show detailed scores"}
            {expanded ? <ChevronUp size={14}/> : <ChevronDown size={14}/>}
          </button>
          {expanded && (
            <div className={styles.tableWrap}>
              <table className={styles.table}>
                <thead><tr><th>Model · lead</th><th>Temp MAE</th><th>Temp bias</th><th>Precipitation MAE</th><th>Wind MAE</th><th>Snow MAE</th></tr></thead>
                <tbody>{rows.map(row => (
                  <tr key={`${row.model}-${row.lead}`}>
                    <td><strong>{row.label}</strong><small>Day {row.lead} · {row.temperatureSamples} h</small></td>
                    <td>{round(row.temperatureMae)}</td>
                    <td>{row.temperatureBias == null ? "—" : `${row.temperatureBias > 0 ? "+" : ""}${round(row.temperatureBias)}°`}</td>
                    <td>{round(row.precipitationMae, 2)}<small>{row.precipitationSamples} h</small></td>
                    <td>{round(row.windMae)}<small>{row.windSamples} h</small></td>
                    <td>{round(row.snowfallMae, 2)}<small>{row.snowfallSamples} h</small></td>
                  </tr>
                ))}</tbody>
              </table>
            </div>
          )}
          <p className={styles.footnote}>MAE = mean absolute error; lower is better. Temperature bias shows warm/cold tendency. Scores use hourly grid-cell comparisons, not independent station observations. Missing model feeds or variables are omitted. ERA5 is an observation-informed reanalysis proxy and can smooth local coastal and mountain extremes.</p>
          <button type="button" className={styles.refreshButton} onClick={() => void query.refetch()} disabled={query.isFetching}>
            <RefreshCw size={12}/> Refresh verification
          </button>
        </>
      )}
    </section>
  );
}
