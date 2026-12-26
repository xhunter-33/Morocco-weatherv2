import { useEffect, useMemo, useRef, useState } from "react";
import type { CSSProperties } from "react";
import { useQuery } from "@tanstack/react-query";

type Point = { latitude: number; longitude: number; name: string; elevation?: number | null };
type Series = { time?: unknown; [key: string]: unknown };
type ApiPayload = { hourly?: Series; daily?: Series; current?: Record<string, unknown>; error?: boolean; reason?: string; timezone?: string };

async function readApi(url: string, signal: AbortSignal): Promise<ApiPayload> {
  const response = await fetch(url, { headers: { Accept: "application/json" }, signal: AbortSignal.any([signal, AbortSignal.timeout(18000)]) });
  if (!response.ok) throw new Error(`Weather data source returned HTTP ${response.status}`);
  const data = await response.json() as ApiPayload;
  if (data.error) throw new Error(data.reason || "The data provider returned an error");
  return data;
}
function values(series: Series | undefined, key: string): (number | null)[] {
  const raw = series?.[key];
  return Array.isArray(raw) ? raw.map(v => typeof v === "number" && Number.isFinite(v) ? v : null) : [];
}
function firstFinite(series: Series | undefined, key: string): number | null {
  return values(series, key).find(v => v != null) ?? null;
}
function fmt(value: number | null | undefined, unit = "", digits = 1) {
  return value == null ? "—" : value.toFixed(digits) + unit;
}
function urlFor(base: string, point: Point, params: Record<string, string>) {
  const url = new URL(base);
  url.search = new URLSearchParams({ latitude: String(point.latitude), longitude: String(point.longitude), ...params }).toString();
  return url.toString();
}
function useData(key: string, url: string, enabled = true) {
  return useQuery({ queryKey: ["morocco-wx-intelligence", key, url], queryFn: ({ signal }) => readApi(url, signal), enabled, staleTime: 30 * 60 * 1000, gcTime: 2 * 60 * 60 * 1000, retry: 1, refetchOnWindowFocus: false });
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
  if (empty) return <p style={noteStyle}>No usable values were returned for this location and period.</p>;
  return null;
}

export default function AdvancedOutlook({ point, cape, cin, liftedIndex, freezingLevel, rain, gust }: {
  point: Point; cape?: number | null; cin?: number | null; liftedIndex?: number | null;
  freezingLevel?: number | null; rain?: number | null; gust?: number | null;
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
    forecast_days: "3", timezone: "auto",
  });
  const land = useData("land-solar-soil", landUrl, enabled);
  const marineUrl = urlFor("https://marine-api.open-meteo.com/v1/marine", point, {
    hourly: "wave_height,wave_period,wave_direction,swell_wave_height,swell_wave_period,sea_surface_temperature",
    forecast_days: "3", timezone: "auto", cell_selection: "sea",
  });
  const marine = useData("marine", marineUrl, enabled);
  const floodUrl = urlFor("https://flood-api.open-meteo.com/v1/flood", point, {
    daily: "river_discharge,river_discharge_mean,river_discharge_p25,river_discharge_p75,river_discharge_max",
    forecast_days: "7", timezone: "auto",
  });
  const flood = useData("flood", floodUrl, enabled);
  const seasonalUrl = urlFor("https://seasonal-api.open-meteo.com/v1/seasonal", point, {
    daily: "temperature_2m_mean,precipitation_sum", forecast_days: "46", timezone: "auto",
  });
  const seasonal = useData("seasonal", seasonalUrl, enabled);
  const historyUrl = urlFor("https://previous-runs-api.open-meteo.com/v1/forecast", point, {
    hourly: "temperature_2m_previous_day1,precipitation_previous_day1,wind_speed_10m_previous_day1",
    models: "ecmwf_ifs_hres", past_days: "7", forecast_days: "1", timezone: "auto",
  });
  const history = useData("previous-runs", historyUrl, enabled);

  const landSummary = useMemo(() => ({
    solar: firstFinite(land.data?.hourly, "shortwave_radiation"),
    direct: firstFinite(land.data?.hourly, "direct_radiation"),
    diffuse: firstFinite(land.data?.hourly, "diffuse_radiation"),
    soilTop: firstFinite(land.data?.hourly, "soil_moisture_0_to_7cm"),
    soilDeep: firstFinite(land.data?.hourly, "soil_moisture_7_to_28cm"),
    et0: firstFinite(land.data?.hourly, "et0_fao_evapotranspiration"),
  }), [land.data]);
  const marineSummary = useMemo(() => ({
    wave: firstFinite(marine.data?.hourly, "wave_height"),
    period: firstFinite(marine.data?.hourly, "wave_period"),
    direction: firstFinite(marine.data?.hourly, "wave_direction"),
    swell: firstFinite(marine.data?.hourly, "swell_wave_height"),
    seaTemp: firstFinite(marine.data?.hourly, "sea_surface_temperature"),
  }), [marine.data]);
  const discharge = values(flood.data?.daily, "river_discharge");
  const seasonalTemp = values(seasonal.data?.daily, "temperature_2m_mean");
  const seasonalRain = values(seasonal.data?.daily, "precipitation_sum");
  const historyTime = Array.isArray(history.data?.hourly?.time) ? history.data.hourly!.time as string[] : [];
  const historyTemp = values(history.data?.hourly, "temperature_2m_previous_day1");
  const historyRain = values(history.data?.hourly, "precipitation_previous_day1");
  const historyWind = values(history.data?.hourly, "wind_speed_10m_previous_day1");
  const validHistory = historyTime.filter((_, i) => historyTemp[i] != null || historyRain[i] != null || historyWind[i] != null).length;
  const stormSignal = cape == null ? "Unavailable" : cape >= 1000 && (cin == null || cin > -100) ? "Elevated convective energy" : cape >= 400 ? "Some convective energy" : "Limited convective energy";

  return <section ref={sectionRef} aria-label="Advanced Morocco weather intelligence" style={{ marginTop: 16 }}>
    <div style={{ margin: "5px 0 10px" }}><span style={statusStyle}>MOROCCO WX · ADVANCED INTELLIGENCE</span><h2 style={{ fontSize: 15, margin: "4px 0", color: "#e5f1f7" }}>Specialist forecast centers</h2><p style={noteStyle}>Additional global model products for the selected coordinate. Each source can fail independently; unavailable data is never replaced with invented values.</p></div>
    {!enabled && <p style={noteStyle}>Specialist datasets load only when this section approaches the screen, keeping the initial map and forecast fast.</p> }

    <section style={panelStyle} aria-label="Soil moisture and solar radiation">
      <div style={titleStyle}><span>Solar & land-surface center</span><span style={statusStyle}>OPEN-METEO MODEL</span></div>
      <State loading={land.isLoading} error={land.isError} empty={land.isSuccess && landSummary.solar == null && landSummary.soilTop == null}/>
      {land.data && <div style={gridStyle}>
        <Tile label="Shortwave radiation" value={fmt(landSummary.solar, " W/m²", 0)}/>
        <Tile label="Direct radiation" value={fmt(landSummary.direct, " W/m²", 0)}/>
        <Tile label="Diffuse radiation" value={fmt(landSummary.diffuse, " W/m²", 0)}/>
        <Tile label="Soil moisture · 0–7 cm" value={fmt(landSummary.soilTop, " m³/m³", 3)}/>
        <Tile label="Soil moisture · 7–28 cm" value={fmt(landSummary.soilDeep, " m³/m³", 3)}/>
        <Tile label="Reference ET₀" value={fmt(landSummary.et0, " mm", 2)}/>
      </div>}
      <p style={noteStyle}>Forecast-model radiation and soil moisture, not a live satellite image or in-situ soil sensor. Radiation is an hourly model value; missing fields remain unavailable.</p>
    </section>

    <section style={panelStyle} aria-label="Marine weather">
      <div style={titleStyle}><span>Atlantic & Mediterranean marine center</span><span style={statusStyle}>MARINE MODEL</span></div>
      <State loading={marine.isLoading} error={marine.isError} empty={marine.isSuccess && marineSummary.wave == null}/>
      {marine.data && marineSummary.wave != null && <div style={gridStyle}>
        <Tile label="Significant wave height" value={fmt(marineSummary.wave, " m")}/>
        <Tile label="Wave period" value={fmt(marineSummary.period, " s", 0)}/>
        <Tile label="Wave direction" value={fmt(marineSummary.direction, "°", 0)}/>
        <Tile label="Swell height" value={fmt(marineSummary.swell, " m")}/>
        <Tile label="Sea-surface temperature" value={fmt(marineSummary.seaTemp, " °C")}/>
      </div>}
      <p style={noteStyle}>The marine grid can select a nearby sea cell; coastal accuracy is limited. This is general forecast guidance, not navigation or boating safety information.</p>
    </section>

    <section style={panelStyle} aria-label="River discharge and flood awareness">
      <div style={titleStyle}><span>River discharge & flood awareness</span><span style={statusStyle}>GLOFAS</span></div>
      <State loading={flood.isLoading} error={flood.isError} empty={flood.isSuccess && discharge.length === 0}/>
      {discharge.length > 0 && <div style={gridStyle}>
        <Tile label="Next daily discharge" value={fmt(discharge[0], " m³/s", 2)}/>
        <Tile label="Forecast days returned" value={String(discharge.filter(v => v != null).length)}/>
        <Tile label="Peak in returned period" value={discharge.some(v => v != null) ? fmt(Math.max(...discharge.filter((v): v is number => v != null)), " m³/s", 2) : "—"}/>
      </div>}
      <p style={noteStyle}>GloFAS river-discharge model output is catchment-scale guidance. A coordinate may not map to a monitored river cell; no value does not mean no flood risk. This is not an official warning.</p>
    </section>

    <section style={panelStyle} aria-label="Seasonal and subseasonal outlook">
      <div style={titleStyle}><span>Sub-seasonal & seasonal outlook</span><span style={statusStyle}>ECMWF EC46 / SEAS5</span></div>
      <State loading={seasonal.isLoading} error={seasonal.isError} empty={seasonal.isSuccess && seasonalTemp.length === 0 && seasonalRain.length === 0}/>
      {seasonal.data && <div style={gridStyle}>
        <Tile label="Temperature mean · first period" value={fmt(seasonalTemp[0], " °C")}/>
        <Tile label="Precipitation · first period" value={fmt(seasonalRain[0], " mm")}/>
        <Tile label="Temperature periods" value={String(seasonalTemp.filter(v => v != null).length)}/>
        <Tile label="Rain periods" value={String(seasonalRain.filter(v => v != null).length)}/>
      </div>}
      <p style={noteStyle}>About 36 km resolution and broad anomaly guidance, not a precise daily local forecast. Seasonal output is not bias-corrected; use it for regional tendency only.</p>
    </section>

    <section style={panelStyle} aria-label="Forecast run history">
      <div style={titleStyle}><span>Forecast history & vintage check</span><span style={statusStyle}>PREVIOUS RUNS API</span></div>
      <State loading={history.isLoading} error={history.isError} empty={history.isSuccess && validHistory === 0}/>
      {history.data && validHistory > 0 && <div style={gridStyle}>
        <Tile label="Historical valid hours" value={String(validHistory)}/>
        <Tile label="Archived temperature samples" value={String(historyTemp.filter(v => v != null).length)}/>
        <Tile label="Archived rain samples" value={String(historyRain.filter(v => v != null).length)}/>
        <Tile label="Archived wind samples" value={String(historyWind.filter(v => v != null).length)}/>
      </div>}
      <p style={noteStyle}>Previous Runs provides fixed-lead historical forecast series, not a complete list of model initialization timestamps. This panel reports actual returned sample coverage and does not invent run IDs.</p>
    </section>

    <section style={panelStyle} aria-label="Thunderstorm environment">
      <div style={titleStyle}><span>Thunderstorm environment</span><span style={statusStyle}>POINT DIAGNOSTICS</span></div>
      <div style={gridStyle}>
        <Tile label="Convective outlook" value={stormSignal}/>
        <Tile label="CAPE" value={fmt(cape, " J/kg", 0)}/>
        <Tile label="CIN" value={fmt(cin, " J/kg", 0)}/>
        <Tile label="Lifted index" value={fmt(liftedIndex, "", 1)}/>
        <Tile label="Freezing level" value={fmt(freezingLevel, " m", 0)}/>
        <Tile label="Forecast rain" value={fmt(rain, " mm", 1)}/>
        <Tile label="Wind gust" value={fmt(gust, " km/h", 0)}/>
      </div>
      <p style={noteStyle}>A simple environment summary, not a storm detector or warning. CAPE alone cannot predict thunderstorm occurrence; initiation, moisture, forcing and local observations matter.</p>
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
      <p style={noteStyle}>The current public app has no verified, continuously available Morocco-wide precipitation radar or live DGM station feed. Satellite-derived radiation and model fields are not precipitation observations. This panel deliberately avoids drawing fake radar echoes or labelling forecasts as observed rainfall.</p>
      <p style={noteStyle}>Regional forecast skill is available in Forecast Accuracy Lab using ERA5 reanalysis as a proxy; it is not independent station verification.</p>
    </section>

    <section style={panelStyle} aria-label="Alert source and confidence">
      <div style={titleStyle}><span>Confidence & official alert workflow</span><span style={statusStyle}>MODEL SPREAD + DGM</span></div>
      <p style={noteStyle}>Model agreement and ensemble spread are available in the existing comparison panels. They are guidance indicators, not calibrated confidence probabilities. Automatic DGM alert ingestion remains disabled until an authorized, stable machine-readable feed is verified.</p>
      <a href="https://www.marocmeteo.ma/" target="_blank" rel="noreferrer" style={{ color: "#63d2dc", fontSize: 11 }}>Open official Direction Générale de la Météorologie source ↗</a>
    </section>
  </section>;
}
