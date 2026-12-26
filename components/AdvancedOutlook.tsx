import { useEffect, useMemo, useRef, useState } from "react";
import type { CSSProperties } from "react";
import { useQuery } from "@tanstack/react-query";

type Point = { latitude: number; longitude: number; name: string; elevation?: number | null };
type Series = { time?: unknown; [key: string]: unknown };
type ApiPayload = {
  latitude?: number;
  longitude?: number;
  hourly?: Series;
  daily?: Series;
  error?: boolean;
  reason?: string;
  timezone?: string;
};

async function readApi(url: string, signal: AbortSignal): Promise<ApiPayload> {
  const timeout = AbortSignal.timeout(18000);
  const requestSignal = typeof AbortSignal.any === "function" ? AbortSignal.any([signal, timeout]) : signal;
  const response = await fetch(url, { headers: { Accept: "application/json" }, signal: requestSignal });
  if (!response.ok) throw new Error(`Weather data source returned HTTP ${response.status}`);
  const data = await response.json() as ApiPayload;
  if (data.error) throw new Error(data.reason || "The data provider returned an error");
  return data;
}
function values(series: Series | undefined, key: string): (number | null)[] {
  const raw = series?.[key];
  return Array.isArray(raw) ? raw.map(v => typeof v === "number" && Number.isFinite(v) ? v : null) : [];
}
function valueAt(series: Series | undefined, key: string, index: number): number | null {
  if (index < 0) return null;
  return values(series, key)[index] ?? null;
}
function nearestTimeIndex(rawTimes: unknown, target?: string, toleranceHours = 3): number {
  if (!target || !Array.isArray(rawTimes)) return -1;
  const times = rawTimes.filter((value): value is string => typeof value === "string");
  if (times.length !== rawTimes.length) return -1;
  const exact = times.indexOf(target);
  if (exact >= 0) return exact;
  const targetMs = Date.parse(target);
  if (!Number.isFinite(targetMs)) return -1;
  let nearest = -1;
  let smallestGap = Number.POSITIVE_INFINITY;
  times.forEach((time, index) => {
    const candidate = Date.parse(time);
    if (!Number.isFinite(candidate)) return;
    const gap = Math.abs(candidate - targetMs);
    if (gap < smallestGap) { smallestGap = gap; nearest = index; }
  });
  return smallestGap <= toleranceHours * 60 * 60 * 1000 ? nearest : -1;
}
function dateIndex(rawTimes: unknown, target?: string): number {
  if (!target || !Array.isArray(rawTimes)) return -1;
  return rawTimes.findIndex(value => typeof value === "string" && value.slice(0, 10) === target.slice(0, 10));
}
function utcDateFromForecastTime(value?: string, timezone = "Africa/Casablanca"): string {
  if (!value) return "";
  const [datePart, timePart = "00:00:00"] = value.split("T");
  const [year, month, day] = datePart.split("-").map(Number);
  const [hour = 0, minute = 0, second = 0] = timePart.split(":").map(Number);
  if (![year, month, day, hour, minute, second].every(Number.isFinite)) return datePart;
  const naiveUtc = Date.UTC(year, month - 1, day, hour, minute, second);
  try {
    const parts = new Intl.DateTimeFormat("en-GB", {
      timeZone: timezone, year: "numeric", month: "2-digit", day: "2-digit",
      hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23",
    }).formatToParts(new Date(naiveUtc));
    const part = (type: string) => Number(parts.find(item => item.type === type)?.value ?? 0);
    const representedUtc = Date.UTC(part("year"), part("month") - 1, part("day"), part("hour"), part("minute"), part("second"));
    return new Date(naiveUtc - (representedUtc - naiveUtc)).toISOString().slice(0, 10);
  } catch {
    return datePart;
  }
}
function sumWindow(series: Series | undefined, key: string, start: number, count: number): number | null {
  const data = values(series, key);
  if (start < 0 || data.length < start + count) return null;
  const window = data.slice(start, start + count);
  if (window.length !== count || window.some(value => value == null)) return null;
  return window.reduce<number>((total, value) => total + (value ?? 0), 0);
}
function distanceKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const rad = (degrees: number) => degrees * Math.PI / 180;
  const dLat = rad(lat2 - lat1);
  const dLon = rad(lon2 - lon1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(dLon / 2) ** 2;
  const bounded = Math.min(1, Math.max(0, a));
  return 6371 * 2 * Math.atan2(Math.sqrt(bounded), Math.sqrt(1 - bounded));
}
function fmt(value: number | null | undefined, unit = "", digits = 1) {
  return value == null || !Number.isFinite(value) ? "—" : value.toFixed(digits) + unit;
}
function urlFor(base: string, point: Point, params: Record<string, string>) {
  const url = new URL(base);
  url.search = new URLSearchParams({ latitude: String(point.latitude), longitude: String(point.longitude), ...params }).toString();
  return url.toString();
}
function useData(key: string, url: string, enabled = true) {
  return useQuery({
    queryKey: ["morocco-wx-intelligence", key, url],
    queryFn: ({ signal }) => readApi(url, signal),
    enabled,
    staleTime: 30 * 60 * 1000,
    gcTime: 2 * 60 * 60 * 1000,
    retry: 1,
    refetchOnWindowFocus: false,
  });
}
const panelStyle: CSSProperties = { border: "1px solid #263d4d", borderRadius: 10, padding: 13, background: "#0e1e2b", marginTop: 12, color: "#dce9f1" };
const gridStyle: CSSProperties = { display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(112px,1fr))", gap: 8, marginTop: 10 };
const tileStyle: CSSProperties = { background: "#142838", borderRadius: 7, padding: 9, minWidth: 0 };
const labelStyle: CSSProperties = { display: "block", fontSize: 10, color: "#8ea6b7", marginBottom: 5 };
const valueStyle: CSSProperties = { display: "block", fontSize: 16, fontWeight: 700, overflowWrap: "anywhere" };
const noteStyle: CSSProperties = { color: "#8ea6b7", fontSize: 10, lineHeight: 1.5, margin: "9px 0 0" };
const titleStyle: CSSProperties = { display: "flex", justifyContent: "space-between", gap: 8, alignItems: "center", fontSize: 13, fontWeight: 700 };
const statusStyle: CSSProperties = { fontSize: 9, color: "#60cbd7", letterSpacing: ".06em" };

function Tile({ label, value }: { label: string; value: string }) {
  return <div style={tileStyle}><span style={labelStyle}>{label}</span><strong style={valueStyle}>{value}</strong></div>;
}
function State({ loading, error, empty }: { loading: boolean; error: boolean; empty?: boolean }) {
  if (loading) return <p style={noteStyle}>Loading model guidance…</p>;
  if (error) return <p style={noteStyle}>This source is temporarily unavailable. Other forecast sections remain independent.</p>;
  if (empty) return <p style={noteStyle}>No matching values were returned for the selected time and location.</p>;
  return null;
}

export default function AdvancedOutlook({ point, selectedTime, timezone, cape, cin, liftedIndex, freezingLevel, rain, gust }: {
  point: Point;
  selectedTime?: string;
  timezone?: string;
  cape?: number | null;
  cin?: number | null;
  liftedIndex?: number | null;
  freezingLevel?: number | null;
  rain?: number | null;
  gust?: number | null;
}) {
  const sectionRef = useRef<HTMLElement | null>(null);
  const [enabled, setEnabled] = useState(false);
  useEffect(() => {
    const node = sectionRef.current;
    if (!node || enabled) return;
    if (typeof IntersectionObserver === "undefined") { setEnabled(true); return; }
    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) { setEnabled(true); observer.disconnect(); }
    }, { rootMargin: "300px 0px" });
    observer.observe(node);
    return () => observer.disconnect();
  }, [enabled]);

  const landUrl = urlFor("https://api.open-meteo.com/v1/forecast", point, {
    hourly: "shortwave_radiation,direct_radiation,diffuse_radiation,soil_moisture_0_to_7cm,soil_moisture_7_to_28cm,et0_fao_evapotranspiration",
    forecast_days: "7", timezone: "auto",
  });
  const land = useData("land-solar-soil", landUrl, enabled);
  const marineUrl = urlFor("https://marine-api.open-meteo.com/v1/marine", point, {
    hourly: "wave_height,wave_period,wave_direction,swell_wave_height,swell_wave_period,sea_surface_temperature",
    forecast_days: "3", timezone: "auto", cell_selection: "sea",
  });
  const marine = useData("marine", marineUrl, enabled);
  const floodUrl = urlFor("https://flood-api.open-meteo.com/v1/flood", point, {
    daily: "river_discharge,river_discharge_mean,river_discharge_p25,river_discharge_p75,river_discharge_max",
    forecast_days: "7", timezone: "GMT",
  });
  const flood = useData("flood", floodUrl, enabled);
  const seasonalUrl = urlFor("https://seasonal-api.open-meteo.com/v1/seasonal", point, {
    hourly: "precipitation",
    daily: "temperature_2m_mean,snowfall_sum",
    forecast_days: "46", timezone: "auto", models: "ecmwf_ec46",
  });
  const seasonal = useData("seasonal-ec46", seasonalUrl, enabled);
  const historyUrl = urlFor("https://previous-runs-api.open-meteo.com/v1/forecast", point, {
    hourly: "temperature_2m_previous_day1,precipitation_previous_day1,wind_speed_10m_previous_day1",
    models: "ecmwf_ifs", past_days: "7", forecast_days: "7", timezone: "auto",
  });
  const history = useData("previous-runs", historyUrl, enabled);

  const landIndex = nearestTimeIndex(land.data?.hourly?.time, selectedTime, 1.5);
  const marineIndex = nearestTimeIndex(marine.data?.hourly?.time, selectedTime, 3);
  const floodUtcDate = utcDateFromForecastTime(selectedTime, timezone);
  const floodIndex = dateIndex(flood.data?.daily?.time, floodUtcDate);
  const seasonalHourIndex = nearestTimeIndex(seasonal.data?.hourly?.time, selectedTime, 3);
  const seasonalDayIndex = dateIndex(seasonal.data?.daily?.time, selectedTime);
  const historyTime = Array.isArray(history.data?.hourly?.time) ? history.data.hourly.time : [];
  const historyIndex = nearestTimeIndex(historyTime, selectedTime, 1.5);

  const landSummary = useMemo(() => ({
    solar: valueAt(land.data?.hourly, "shortwave_radiation", landIndex),
    direct: valueAt(land.data?.hourly, "direct_radiation", landIndex),
    diffuse: valueAt(land.data?.hourly, "diffuse_radiation", landIndex),
    soilTop: valueAt(land.data?.hourly, "soil_moisture_0_to_7cm", landIndex),
    soilDeep: valueAt(land.data?.hourly, "soil_moisture_7_to_28cm", landIndex),
    et0: valueAt(land.data?.hourly, "et0_fao_evapotranspiration", landIndex),
  }), [land.data, landIndex]);
  const marineSummary = useMemo(() => ({
    wave: valueAt(marine.data?.hourly, "wave_height", marineIndex),
    period: valueAt(marine.data?.hourly, "wave_period", marineIndex),
    direction: valueAt(marine.data?.hourly, "wave_direction", marineIndex),
    swell: valueAt(marine.data?.hourly, "swell_wave_height", marineIndex),
    seaTemp: valueAt(marine.data?.hourly, "sea_surface_temperature", marineIndex),
  }), [marine.data, marineIndex]);
  const marineLatitude = marine.data?.latitude;
  const marineLongitude = marine.data?.longitude;
  const marineGridDistance = typeof marineLatitude === "number" && typeof marineLongitude === "number"
    ? distanceKm(point.latitude, point.longitude, marineLatitude, marineLongitude)
    : null;
  // Do not display a distant ocean cell as if it described an inland city.
  const marineGridIsNearby = marineGridDistance != null && marineGridDistance <= 40;

  const discharge = values(flood.data?.daily, "river_discharge");
  const dischargeMean = valueAt(flood.data?.daily, "river_discharge_mean", floodIndex);
  const dischargeP25 = valueAt(flood.data?.daily, "river_discharge_p25", floodIndex);
  const dischargeP75 = valueAt(flood.data?.daily, "river_discharge_p75", floodIndex);
  const dischargeMax = valueAt(flood.data?.daily, "river_discharge_max", floodIndex);
  const seasonalTemp = valueAt(seasonal.data?.daily, "temperature_2m_mean", seasonalDayIndex);
  const seasonalSnow = valueAt(seasonal.data?.daily, "snowfall_sum", seasonalDayIndex);
  // EC46 precipitation is six-hourly: require all four intervals for a complete 24-hour sum.
  const seasonalRain24 = sumWindow(seasonal.data?.hourly, "precipitation", seasonalHourIndex, 4);
  const historyTemp = valueAt(history.data?.hourly, "temperature_2m_previous_day1", historyIndex);
  const historyRain = valueAt(history.data?.hourly, "precipitation_previous_day1", historyIndex);
  const historyWind = valueAt(history.data?.hourly, "wind_speed_10m_previous_day1", historyIndex);
  const validHistory = historyTime.filter((_, i) =>
    valueAt(history.data?.hourly, "temperature_2m_previous_day1", i) != null ||
    valueAt(history.data?.hourly, "precipitation_previous_day1", i) != null ||
    valueAt(history.data?.hourly, "wind_speed_10m_previous_day1", i) != null,
  ).length;

  return <section ref={sectionRef} aria-label="Advanced Morocco weather intelligence" style={{ marginTop: 16 }}>
    <div style={{ margin: "5px 0 10px" }}>
      <span style={statusStyle}>MOROCCO WX · ADVANCED INTELLIGENCE</span>
      <h2 style={{ fontSize: 15, margin: "4px 0", color: "#e5f1f7" }}>Specialist forecast centers</h2>
      <p style={noteStyle}>All time-sensitive values follow the selected hour on the main forecast timeline. Each source can fail independently; missing data is never replaced with invented values.</p>
    </div>
    {!enabled && <p style={noteStyle}>Specialist datasets load only when this section approaches the screen, keeping the initial map and forecast fast.</p>}

    <section style={panelStyle} aria-label="Soil moisture and solar radiation">
      <div style={titleStyle}><span>Solar & land-surface center</span><span style={statusStyle}>OPEN-METEO FORECAST</span></div>
      <State loading={land.isLoading} error={land.isError} empty={land.isSuccess && landIndex < 0}/>
      {land.data && landIndex >= 0 && <div style={gridStyle}>
        <Tile label="Shortwave radiation" value={fmt(landSummary.solar, " W/m²", 0)}/>
        <Tile label="Direct radiation" value={fmt(landSummary.direct, " W/m²", 0)}/>
        <Tile label="Diffuse radiation" value={fmt(landSummary.diffuse, " W/m²", 0)}/>
        <Tile label="Soil moisture · 0–7 cm" value={fmt(landSummary.soilTop, " m³/m³", 3)}/>
        <Tile label="Soil moisture · 7–28 cm" value={fmt(landSummary.soilDeep, " m³/m³", 3)}/>
        <Tile label="Reference ET₀" value={fmt(landSummary.et0, " mm", 2)}/>
      </div>}
      <p style={noteStyle}>Forecast-model radiation and soil moisture, not a live satellite image or in-situ sensor. Values correspond to the selected valid hour.</p>
    </section>

    <section style={panelStyle} aria-label="Marine weather">
      <div style={titleStyle}><span>Atlantic & Mediterranean marine center</span><span style={statusStyle}>MARINE MODEL</span></div>
      <State loading={marine.isLoading} error={marine.isError} empty={marine.isSuccess && (!marineGridIsNearby || marineSummary.wave == null || marineIndex < 0)}/>
      {marine.data && marineGridIsNearby && marineIndex >= 0 && marineSummary.wave != null && <div style={gridStyle}>
        <Tile label="Significant wave height" value={fmt(marineSummary.wave, " m")}/>
        <Tile label="Wave period" value={fmt(marineSummary.period, " s", 0)}/>
        <Tile label="Wave direction" value={fmt(marineSummary.direction, "°", 0)}/>
        <Tile label="Swell height" value={fmt(marineSummary.swell, " m")}/>
        <Tile label="Sea-surface temperature" value={fmt(marineSummary.seaTemp, " °C")}/>
        <Tile label="Selected sea-grid distance" value={fmt(marineGridDistance, " km", 1)}/>
      </div>}
      {!marine.isLoading && marine.isSuccess && !marineGridIsNearby && <p style={noteStyle}>No marine grid cell is within 40 km of this location. Distant ocean conditions are hidden instead of being shown as local weather.</p>}
      <p style={noteStyle}>The marine grid is a model estimate; coastal accuracy is limited. This is general forecast guidance, not navigation or boating safety information.</p>
    </section>

    <section style={panelStyle} aria-label="River discharge and flood awareness">
      <div style={titleStyle}><span>River discharge & flood awareness</span><span style={statusStyle}>GLOFAS</span></div>
      <State loading={flood.isLoading} error={flood.isError} empty={flood.isSuccess && (floodIndex < 0 || dischargeMean == null && discharge[floodIndex] == null)}/>
      {flood.data && floodIndex >= 0 && (dischargeMean != null || discharge[floodIndex] != null) && <div style={gridStyle}>
        <Tile label="Selected UTC day · river discharge" value={fmt(dischargeMean ?? discharge[floodIndex], " m³/s", 2)}/>
        <Tile label="Ensemble 25th–75th percentile" value={dischargeP25 == null || dischargeP75 == null ? "—" : fmt(dischargeP25, "", 2) + "–" + fmt(dischargeP75, " m³/s", 2)}/>
        <Tile label="Ensemble maximum" value={fmt(dischargeMax, " m³/s", 2)}/>
      </div>}
      <p style={noteStyle}>GloFAS discharge is daily UTC-based catchment guidance; the selected local forecast hour is mapped to its UTC date. A coordinate may not map to a representative river cell; no value does not mean no flood risk. This is not an official warning.</p>
    </section>

    <section style={panelStyle} aria-label="Seasonal and subseasonal outlook">
      <div style={titleStyle}><span>Sub-seasonal outlook · selected day</span><span style={statusStyle}>ECMWF EC46 · 36 KM</span></div>
      <State loading={seasonal.isLoading} error={seasonal.isError} empty={seasonal.isSuccess && seasonalTemp == null && seasonalRain24 == null && seasonalSnow == null}/>
      {seasonal.data && (seasonalDayIndex >= 0 || seasonalHourIndex >= 0) && <div style={gridStyle}>
        <Tile label="Daily mean temperature" value={fmt(seasonalTemp, " °C")}/>
        <Tile label="Daily snowfall total" value={fmt(seasonalSnow, " cm")}/>
        <Tile label="Precipitation · next 24h" value={fmt(seasonalRain24, " mm")}/>
      </div>}
      <p style={noteStyle}>EC46 is a broad 46-day outlook at about 36 km. Precipitation is summed from four six-hour intervals; this is not a high-resolution local daily forecast and is not bias-corrected.</p>
    </section>

    <section style={panelStyle} aria-label="Forecast run history">
      <div style={titleStyle}><span>Forecast history · previous-day vintage</span><span style={statusStyle}>PREVIOUS RUNS API</span></div>
      <State loading={history.isLoading} error={history.isError} empty={history.isSuccess && (historyIndex < 0 || validHistory === 0)}/>
      {history.data && historyIndex >= 0 && <div style={gridStyle}>
        <Tile label="Forecast temperature · day-ahead vintage" value={fmt(historyTemp, " °C")}/>
        <Tile label="Forecast precipitation · day-ahead vintage" value={fmt(historyRain, " mm")}/>
        <Tile label="Forecast wind · day-ahead vintage" value={fmt(historyWind, " km/h")}/>
      </div>}
      <p style={noteStyle}>Each previous-day value is a fixed-lead forecast for the selected valid time, not an observation. The API returns a rolling fixed-lead series, not a full model-run archive.</p>
    </section>

    <section style={panelStyle} aria-label="Thunderstorm environment">
      <div style={titleStyle}><span>Thunderstorm environment</span><span style={statusStyle}>POINT DIAGNOSTICS</span></div>
      <div style={gridStyle}>
        <Tile label="Selected valid time" value={selectedTime ? selectedTime.replace("T", " ") : "—"}/>
        <Tile label="CAPE" value={fmt(cape, " J/kg", 0)}/>
        <Tile label="CIN" value={fmt(cin, " J/kg", 0)}/>
        <Tile label="Lifted index" value={fmt(liftedIndex, " K", 1)}/>
        <Tile label="Freezing level" value={fmt(freezingLevel, " m", 0)}/>
        <Tile label="Forecast rain" value={fmt(rain, " mm", 1)}/>
        <Tile label="Wind gust" value={fmt(gust, " km/h", 0)}/>
      </div>
      <p style={noteStyle}>These are atmospheric diagnostics, not a computed storm probability or an official warning. CAPE alone cannot predict thunderstorm occurrence; moisture, inhibition, lift and local observations also matter.</p>
    </section>

    <section style={panelStyle} aria-label="Snow and mountain intelligence">
      <div style={titleStyle}><span>Atlas snow intelligence</span><span style={statusStyle}>ELEVATION + ENSEMBLES</span></div>
      <div style={gridStyle}>
        <Tile label="Selected terrain elevation" value={point.elevation == null ? "—" : fmt(point.elevation, " m", 0)}/>
        <Tile label="Selected point" value={point.name}/>
        <Tile label="Freezing level" value={fmt(freezingLevel, " m", 0)}/>
      </div>
      <p style={noteStyle}>Use this with the existing mountain panel and ensemble snow frequencies. Snowfall water equivalent, snowfall depth and snow on the ground are different quantities and must not be interchanged.</p>
    </section>

    <section style={panelStyle} aria-label="Satellite observation availability">
      <div style={titleStyle}><span>Satellite & observation desk</span><span style={statusStyle}>SOURCE TRANSPARENCY</span></div>
      <p style={noteStyle}>The app does not have a verified, continuously available Morocco-wide precipitation radar or live DGM station feed. Satellite-derived radiation and model fields are not precipitation observations. No synthetic radar echoes or forecast-as-observation labels are used.</p>
      <p style={noteStyle}>Forecast skill analysis uses ERA5 reanalysis as a proxy, not independent station verification.</p>
    </section>

    <section style={panelStyle} aria-label="Alert source and confidence">
      <div style={titleStyle}><span>Confidence & official alert workflow</span><span style={statusStyle}>MODEL SPREAD + DGM</span></div>
      <p style={noteStyle}>Model agreement and ensemble spread are guidance indicators, not calibrated confidence probabilities. Automatic DGM alert ingestion remains disabled until an authorized, stable machine-readable feed is verified.</p>
      <a href="https://www.marocmeteo.ma/" target="_blank" rel="noreferrer" style={{ color: "#63d2dc", fontSize: 11 }}>Open official Direction Générale de la Météorologie source ↗</a>
    </section>
  </section>;
}
