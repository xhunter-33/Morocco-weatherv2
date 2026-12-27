import React, { useEffect, useMemo, useRef, useState } from "react";

type Location = { name: string; region: string; country: string; latitude: number; longitude: number };
type CityWeather = Location & { temperature: number | null; rain: number | null; precipitation: number | null; snowfall: number | null; wind: number | null; code: number | null; localTime: string | null };
type ApiRow = { hourly?: Record<string, unknown>; hourly_units?: Record<string, string>; timezone?: string };
type ApiPayload = ApiRow | ApiRow[];

const panel: React.CSSProperties = { marginTop: 14, padding: 14, border: "1px solid #294354", borderRadius: 12, background: "#0d1d2a", color: "#e5f1f7" };
const muted: React.CSSProperties = { color: "#91a9b9", fontSize: 11, lineHeight: 1.55 };
const control: React.CSSProperties = { minWidth: 0, width: "100%", padding: "9px 8px", border: "1px solid #365264", borderRadius: 7, background: "#102433", color: "#e5f1f7", colorScheme: "dark" };
const columns = ["temperature", "rain", "precipitation", "snowfall", "wind"] as const;
type Metric = typeof columns[number];
const metricLabels: Record<Metric, string> = { temperature: "Temperature", rain: "Rain rate", precipitation: "Precipitation", snowfall: "Snowfall", wind: "Wind speed" };
function numeric(value: unknown): number | null { return typeof value === "number" && Number.isFinite(value) ? value : null; }
function weatherName(code: number | null) {
  if (code == null) return "Unavailable";
  if (code === 0) return "Clear";
  if (code <= 2) return "Partly cloudy";
  if (code === 3) return "Overcast";
  if (code === 45 || code === 48) return "Fog";
  if ([51,53,55,56,57].includes(code)) return "Drizzle";
  if ([61,63,65,66,67,80,81,82].includes(code)) return "Rain";
  if ([71,73,75,77,85,86].includes(code)) return "Snow";
  if ([95,96,99].includes(code)) return "Thunderstorm";
  return "Variable";
}
function format(value: number | null, unit: string) { return value == null ? "—" : value.toFixed(1) + unit; }

export default function NationalWeatherPanel({ locations }: { locations: Location[] }) {
  const sectionRef = useRef<HTMLElement | null>(null);
  const [enabled, setEnabled] = useState(false);
  const [rows, setRows] = useState<CityWeather[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [metric, setMetric] = useState<Metric>("rain");
  const [search, setSearch] = useState("");
  const [region, setRegion] = useState("all");
  const [country, setCountry] = useState("all");
  const [sort, setSort] = useState<"desc" | "asc">("desc");
  const [updatedAt, setUpdatedAt] = useState<string | null>(null);

  useEffect(() => {
    const node = sectionRef.current;
    if (!node || enabled) return;
    if (typeof IntersectionObserver === "undefined") { setEnabled(true); return; }
    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) { setEnabled(true); observer.disconnect(); }
    }, { rootMargin: "350px 0px" });
    observer.observe(node);
    return () => observer.disconnect();
  }, [enabled]);

  const load = async (signal?: AbortSignal) => {
    setLoading(true); setError("");
    const params = new URLSearchParams({
      latitude: locations.map(x => x.latitude).join(","),
      longitude: locations.map(x => x.longitude).join(","),
      hourly: "temperature_2m,precipitation,rain,snowfall,wind_speed_10m,weather_code",
      forecast_days: "2", timezone: "GMT",
    });
    try {
      const timeoutSignal = AbortSignal.timeout(15000);
      const requestSignal = signal ? AbortSignal.any([signal, timeoutSignal]) : timeoutSignal;
      const response = await fetch("https://api.open-meteo.com/v1/ecmwf?" + params.toString(), { signal: requestSignal });
      const payload = await response.json() as ApiPayload & { error?: boolean; reason?: string };
      if (!response.ok || !payload || (Array.isArray(payload) ? false : payload.error)) throw new Error((Array.isArray(payload) ? "" : payload.reason) || "National forecast request failed (" + response.status + ").");
      const records = Array.isArray(payload) ? payload : [payload];
      if (records.length !== locations.length) throw new Error("The forecast provider returned an incomplete city list.");
      const targetHour = Math.floor(Date.now() / 3600000) * 3600000;
      const next = records.map((record, index) => {
        const hourly = record.hourly ?? {};
        const times = Array.isArray(hourly.time) ? hourly.time.filter((v): v is string => typeof v === "string") : [];
        let nearestIndex = -1;
        let nearestDistance = Infinity;
        times.forEach((time, i) => {
          const epoch = Date.parse(time + "Z");
          const distance = Math.abs(epoch - targetHour);
          if (Number.isFinite(epoch) && distance < nearestDistance) { nearestDistance = distance; nearestIndex = i; }
        });
        const seriesValue = (key: string) => Array.isArray(hourly[key]) ? numeric(hourly[key][nearestIndex]) : null;
        return {
          ...locations[index],
          temperature: seriesValue("temperature_2m"),
          rain: seriesValue("rain"),
          precipitation: seriesValue("precipitation"),
          snowfall: seriesValue("snowfall"),
          wind: seriesValue("wind_speed_10m"),
          code: seriesValue("weather_code"),
          localTime: nearestIndex >= 0 ? times[nearestIndex] : null,
        };
      });
      setRows(next); setUpdatedAt(new Date().toISOString());
    } catch (err) {
      if ((err as Error).name !== "AbortError") setError(err instanceof Error ? err.message : "National forecast unavailable.");
    } finally { setLoading(false); }
  };

  useEffect(() => {
    if (!enabled) return;
    const controller = new AbortController();
    void load(controller.signal);
    return () => controller.abort();
  }, [enabled]);

  const regions = useMemo(() => Array.from(new Set(locations.filter(x => country === "all" || x.country === country).map(x => x.region))).sort(), [locations, country]);
  const countries = useMemo(() => Array.from(new Set(locations.map(x => x.country))).sort(), [locations]);
  const filtered = useMemo(() => rows.filter(row =>
    (country === "all" || row.country === country) &&
    (region === "all" || row.region === region) &&
    (row.name.toLowerCase().includes(search.toLowerCase()) || row.region.toLowerCase().includes(search.toLowerCase()) || row.country.toLowerCase().includes(search.toLowerCase()))
  ).sort((a, b) => {
    const av = a[metric], bv = b[metric];
    if (av == null && bv == null) return a.name.localeCompare(b.name);
    if (av == null) return 1;
    if (bv == null) return -1;
    return (sort === "desc" ? -1 : 1) * (av - bv);
  }), [rows, country, region, search, metric, sort]);
  const top = rows.filter(r => r[metric] != null).sort((a,b) => (b[metric] ?? -Infinity) - (a[metric] ?? -Infinity))[0] ?? null;
  const bottom = rows.filter(r => r[metric] != null).sort((a,b) => (a[metric] ?? Infinity) - (b[metric] ?? Infinity))[0] ?? null;
  const unit = metric === "temperature" ? " °C" : metric === "wind" ? " km/h" : metric === "snowfall" ? " cm" : " mm";

  return <section ref={sectionRef} style={panel} aria-label="North Africa regional weather monitor">
    <div style={{ display: "flex", justifyContent: "space-between", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
      <div><span style={{ color: "#65d2dd", fontSize: 9, letterSpacing: ".08em", fontWeight: 700 }}>NORTH AFRICA WX · REGIONAL MONITOR</span><h2 style={{ margin: "4px 0", fontSize: 16 }}>North Africa city conditions</h2></div>
      <span style={{ color: "#65d2dd", fontSize: 9 }}>ECMWF IFS HRES</span>
    </div>
    <p style={muted}>One coordinated ECMWF IFS forecast request covers 120 city-centre points across Morocco, Algeria, Tunisia, Libya, Egypt and Mauritania. Compare modelled conditions and filter by country or region.</p>
    {!enabled && <p style={muted}>National data loads only when this section approaches the screen.</p>}
    {enabled && <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(130px,1fr))", gap: 8, marginTop: 10 }}>
      <label style={muted}>Sort metric<select aria-label="National monitor sort metric" value={metric} onChange={e => setMetric(e.target.value as Metric)} style={{ ...control, display: "block", marginTop: 5 }}>{columns.map(k => <option key={k} value={k}>{metricLabels[k]}</option>)}</select></label>
      <label style={muted}>Country<select aria-label="Filter by country" value={country} onChange={e => { setCountry(e.target.value); setRegion("all"); }} style={{ ...control, display: "block", marginTop: 5 }}><option value="all">All countries</option>{countries.map(c => <option key={c} value={c}>{c}</option>)}</select></label>
      <label style={muted}>Region<select aria-label="Filter by region" value={region} onChange={e => setRegion(e.target.value)} style={{ ...control, display: "block", marginTop: 5 }}><option value="all">All regions</option>{regions.map(r => <option key={r} value={r}>{r}</option>)}</select></label>
      <label style={muted}>Search city<input aria-label="Search national cities" value={search} onChange={e => setSearch(e.target.value)} placeholder="Find a city…" style={{ ...control, display: "block", marginTop: 5 }}/></label>
      <label style={muted}>Order<select aria-label="Sort order" value={sort} onChange={e => setSort(e.target.value as "asc" | "desc")} style={{ ...control, display: "block", marginTop: 5 }}><option value="desc">Highest first</option><option value="asc">Lowest first</option></select></label>
    </div>}
    {enabled && <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap", marginTop: 10 }}>
      <button type="button" disabled={loading} onClick={() => void load()} style={{ border: 0, borderRadius: 7, padding: "9px 13px", background: "#167f91", color: "white", fontWeight: 700, cursor: "pointer", opacity: loading ? .55 : 1 }}>Refresh national data</button>
      <span style={muted}>{loading ? "Updating 120 cities…" : rows.length + " / " + locations.length + " locations"}{updatedAt ? " · Updated " + new Date(updatedAt).toLocaleTimeString() : ""}</span>
    </div>}
    {loading && rows.length === 0 && <p role="status" style={muted}>Loading North Africa forecast…</p>}
    {error && <p role="alert" style={{ ...muted, color: "#ff9a9a" }}>{error}</p>}
    {rows.length > 0 && <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(130px,1fr))", gap: 8, marginTop: 12 }}>
      <div style={{ background: "#142a39", borderRadius: 8, padding: 10 }}><span style={{ ...muted, display: "block" }}>Highest {metricLabels[metric].toLowerCase()}</span><strong>{top?.name ?? "—"} · {format(top?.[metric] ?? null, unit)}</strong></div>
      <div style={{ background: "#142a39", borderRadius: 8, padding: 10 }}><span style={{ ...muted, display: "block" }}>Lowest {metricLabels[metric].toLowerCase()}</span><strong>{bottom?.name ?? "—"} · {format(bottom?.[metric] ?? null, unit)}</strong></div>
    </div>}
    {rows.length > 0 && <div style={{ overflowX: "auto", marginTop: 12 }}>
      <table style={{ width: "100%", minWidth: 700, borderCollapse: "collapse", fontSize: 10 }}>
        <thead><tr>{["City","Country","Region","Temp °C","Rain mm","Precip mm","Snow cm","Wind km/h","Condition"].map(h => <th key={h} style={{ textAlign: "left", padding: 8, color: "#91a9b9", borderBottom: "1px solid #294354" }}>{h}</th>)}</tr></thead>
        <tbody>{filtered.map(row => <tr key={row.country + "-" + row.name}>{[row.name,row.country,row.region,format(row.temperature,""),format(row.rain,""),format(row.precipitation,""),format(row.snowfall,""),format(row.wind,""),weatherName(row.code)].map((cell,i)=><td key={i} style={{ padding: 8, borderBottom: "1px solid #1d3443", whiteSpace: i===1 || i===2 ? "normal" : "nowrap" }}>{cell}</td>)}</tr>)}</tbody>
      </table>
      {filtered.length === 0 && <p style={muted}>No cities match the current filters.</p>}
    </div>}
    <p style={{ ...muted, marginBottom: 0 }}>These are ECMWF IFS HRES model-derived values for the nearest available hourly forecast time, not live national weather-station observations. Coordinates are approximate city-centre forecast points, not station locations; local terrain, coastal effects and elevation can affect accuracy. Missing values remain unavailable rather than being treated as zero.</p>
  </section>;
}
