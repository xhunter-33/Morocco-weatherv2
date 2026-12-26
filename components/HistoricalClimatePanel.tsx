import React, { useEffect, useMemo, useState } from "react";

type ArchiveDay = {
  time: string[];
  temperature_2m_mean?: (number | null)[];
  temperature_2m_max?: (number | null)[];
  temperature_2m_min?: (number | null)[];
  precipitation_sum?: (number | null)[];
  snowfall_sum?: (number | null)[];
  wind_speed_10m_max?: (number | null)[];
  sunshine_duration?: (number | null)[];
  shortwave_radiation_sum?: (number | null)[];
};

type ArchiveResponse = { daily?: ArchiveDay; daily_units?: Record<string, string>; error?: boolean; reason?: string };

const panel: React.CSSProperties = { marginTop: 14, padding: 14, border: "1px solid #294354", borderRadius: 12, background: "#0d1d2a", color: "#e5f1f7" };
const muted: React.CSSProperties = { color: "#91a9b9", fontSize: 11, lineHeight: 1.55 };
const tile: React.CSSProperties = { background: "#142a39", borderRadius: 8, padding: 10, minWidth: 0 };
const label: React.CSSProperties = { display: "block", color: "#91a9b9", fontSize: 10, marginBottom: 5 };
const value: React.CSSProperties = { display: "block", fontSize: 17, fontWeight: 700, overflowWrap: "anywhere" };
const input: React.CSSProperties = { width: "100%", minWidth: 0, padding: "9px 8px", border: "1px solid #365264", borderRadius: 7, background: "#102433", color: "#e5f1f7", colorScheme: "dark" };

function mean(values: (number | null)[] = []) {
  const valid = values.filter((v): v is number => typeof v === "number" && Number.isFinite(v));
  return valid.length ? valid.reduce((a, b) => a + b, 0) / valid.length : null;
}
function total(values: (number | null)[] = []) {
  if (!values.length || values.some(v => v == null || !Number.isFinite(v))) return null;
  return values.reduce<number>((a, b) => a + (b ?? 0), 0);
}
function max(values: (number | null)[] = []) {
  const valid = values.filter((v): v is number => typeof v === "number" && Number.isFinite(v));
  return valid.length ? Math.max(...valid) : null;
}
function fmt(n: number | null, unit = "", digits = 1) {
  return n == null ? "—" : n.toFixed(digits) + unit;
}
function localDateOffset(days: number) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, "0"), String(d.getDate()).padStart(2, "0")].join("-");
}

export default function HistoricalClimatePanel({ latitude, longitude, locationName }: {
  latitude: number; longitude: number; locationName: string;
}) {
  const [start, setStart] = useState(localDateOffset(-30));
  const [end, setEnd] = useState(localDateOffset(-1));
  const [submitted, setSubmitted] = useState({ start: localDateOffset(-30), end: localDateOffset(-1) });
  const [data, setData] = useState<ArchiveResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [source, setSource] = useState<"era5" | "era5_land">("era5");
  const [requestKey, setRequestKey] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    const params = new URLSearchParams({
      latitude: String(latitude), longitude: String(longitude),
      start_date: submitted.start, end_date: submitted.end,
      daily: source === "era5_land" ? "temperature_2m_mean,temperature_2m_max,temperature_2m_min" : "temperature_2m_mean,temperature_2m_max,temperature_2m_min,precipitation_sum,snowfall_sum,wind_speed_10m_max,sunshine_duration,shortwave_radiation_sum",
      timezone: "auto", models: source,
    });
    setLoading(true); setError(""); setData(null);
    fetch("https://archive-api.open-meteo.com/v1/archive?" + params.toString(), { signal: controller.signal })
      .then(async response => {
        const body = await response.json() as ArchiveResponse;
        if (!response.ok || body.error) throw new Error(body.reason || "Historical archive request failed (" + response.status + ").");
        if (!body.daily || !Array.isArray(body.daily.time)) throw new Error("The archive returned no daily records for this date range.");
        setData(body);
      })
      .catch(err => { if (err.name !== "AbortError") setError(err instanceof Error ? err.message : "Historical archive unavailable."); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [latitude, longitude, submitted, source, requestKey]);

  const daily = data?.daily;
  const rows = useMemo(() => (daily?.time ?? []).map((date, i) => ({
    date,
    mean: daily?.temperature_2m_mean?.[i] ?? null,
    high: daily?.temperature_2m_max?.[i] ?? null,
    low: daily?.temperature_2m_min?.[i] ?? null,
    rain: daily?.precipitation_sum?.[i] ?? null,
    snow: daily?.snowfall_sum?.[i] ?? null,
    wind: daily?.wind_speed_10m_max?.[i] ?? null,
    sunshine: daily?.sunshine_duration?.[i] ?? null,
  })), [daily]);

  const earliestDate = source === "era5_land" ? "1950-01-01" : "1940-01-01";
  const latestAvailableDate = localDateOffset(-5);
  const validRange = start <= end && start >= earliestDate && end <= latestAvailableDate;
  const rainTotal = total(rows.map(r => r.rain));
  const snowTotal = total(rows.map(r => r.snow));
  const tempMean = mean(rows.map(r => r.mean));
  const highMax = max(rows.map(r => r.high));
  const validLows = rows.map(r => r.low).filter((v): v is number => v != null && Number.isFinite(v));
  const lowMin = validLows.length ? Math.min(...validLows) : null;
  const windMax = max(rows.map(r => r.wind));
  const sunshineHours = total(rows.map(r => r.sunshine));

  return <section style={panel} aria-label="Historical weather and climate archive">
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
      <div>
        <span style={{ color: "#65d2dd", fontSize: 9, letterSpacing: ".08em", fontWeight: 700 }}>MOROCCO WX · CLIMATE INTELLIGENCE</span>
        <h2 style={{ margin: "4px 0", fontSize: 16 }}>Historical weather & climate archive</h2>
      </div>
      <span style={{ fontSize: 9, color: "#65d2dd" }}>REANALYSIS DATA</span>
    </div>
    <p style={muted}>Daily historical estimates for {locationName}. Select a date range to explore temperature, rainfall, snowfall, wind and sunshine.</p>
    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(130px,1fr))", gap: 8, marginTop: 12 }}>
      <label style={muted}>Start date<input aria-label="Archive start date" type="date" min={earliestDate} max={latestAvailableDate} value={start} onChange={e => setStart(e.target.value)} style={{ ...input, display: "block", marginTop: 5 }}/></label>
      <label style={muted}>End date<input aria-label="Archive end date" type="date" min={earliestDate} max={latestAvailableDate} value={end} onChange={e => setEnd(e.target.value)} style={{ ...input, display: "block", marginTop: 5 }}/></label>
      <label style={muted}>Dataset<select aria-label="Historical dataset" value={source} onChange={e => setSource(e.target.value as "era5" | "era5_land")} style={{ ...input, display: "block", marginTop: 5 }}><option value="era5">ERA5 · global</option><option value="era5_land">ERA5-Land · temperature</option></select></label>
    </div>
    <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 10, flexWrap: "wrap" }}>
      <button type="button" disabled={!validRange || loading} onClick={() => { setSubmitted({ start, end }); setRequestKey(v => v + 1); }} style={{ border: 0, borderRadius: 7, padding: "9px 13px", background: "#167f91", color: "white", fontWeight: 700, cursor: "pointer", opacity: !validRange || loading ? .55 : 1 }}>Load historical data</button>
      <span style={muted}>{rows.length ? rows.length + " daily records" : "Daily archive · date range required"}</span>
    </div>
    {!validRange && <p role="alert" style={{ ...muted, color: "#ffb37e" }}>Choose a valid range from {earliestDate} through {latestAvailableDate}. Historical reanalysis is published with an approximately five-day delay.</p>}
    {loading && <p role="status" style={muted}>Loading historical reanalysis for {locationName}…</p>}
    {error && <p role="alert" style={{ ...muted, color: "#ff9a9a" }}>{error}</p>}
    {data && rows.length > 0 && <>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(112px,1fr))", gap: 8, marginTop: 12 }}>
        {[
          ["Mean temperature", fmt(tempMean, " °C")],
          ["Highest daily maximum", fmt(highMax, " °C")],
          ["Lowest daily minimum", fmt(lowMin, " °C")],
          ["Total precipitation", fmt(rainTotal, " mm", 1)],
          ["Total snowfall", fmt(snowTotal, " cm", 1)],
          ["Maximum daily wind", fmt(windMax, " km/h", 1)],
          ["Sunshine duration", fmt(sunshineHours == null ? null : sunshineHours / 3600, " h", 1)],
        ].map(([k, v]) => <div key={k} style={tile}><span style={label}>{k}</span><strong style={value}>{v}</strong></div>)}
      </div>
      <div style={{ overflowX: "auto", marginTop: 12 }}>
        <table style={{ borderCollapse: "collapse", width: "100%", minWidth: 590, fontSize: 10 }}>
          <thead><tr>{["Date","Mean °C","Max °C","Min °C","Rain mm","Snow cm","Wind km/h"].map(h => <th key={h} style={{ textAlign: "left", padding: 8, color: "#8fa9ba", borderBottom: "1px solid #294354" }}>{h}</th>)}</tr></thead>
          <tbody>{rows.slice(-31).reverse().map(row => <tr key={row.date}>{[row.date,fmt(row.mean),fmt(row.high),fmt(row.low),fmt(row.rain),fmt(row.snow),fmt(row.wind)].map((v,i) => <td key={i} style={{ padding: 8, borderBottom: "1px solid #1d3443", color: "#dce9f1" }}>{v}</td>)}</tr>)}</tbody>
        </table>
      </div>
      <p style={muted}>Showing the latest {Math.min(31, rows.length)} daily rows. Aggregates cover the full selected period. Sunshine is converted from seconds to hours.</p>
    </>}
    <p style={{ ...muted, marginBottom: 0 }}>Source: Open-Meteo Historical Weather API using {source === "era5" ? "ERA5 (~25 km global reanalysis)" : "ERA5-Land (~11 km land reanalysis)"}. ERA5-Land provides temperature and land-surface-focused variables; precipitation, snowfall, wind and radiation are not available in this archive selection and are therefore left blank. Both reanalysis products have an approximately five-day publication delay. Reanalysis combines observations with numerical modelling; it is not a live weather station record. Data attribution: Copernicus Climate Change Service (C3S).</p>
  </section>;
}
