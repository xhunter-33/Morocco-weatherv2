import React, { useEffect, useMemo, useRef, useState } from "react";
import * as maplibregl from "maplibre-gl";
import { omProtocol, variableAvailable } from "@openmeteo/weather-map-layer";
maplibregl.addProtocol("om", omProtocol);
import type { Map as MapLibreMap } from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";

import { Button } from "../components/Button";
import { Input } from "../components/Input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../components/Select";
import styles from "./_index.module.css";
import { Activity, Cloud, CloudDrizzle, CloudFog, CloudLightning, CloudRain, CloudSnow, CloudSun, Compass, Crosshair, ChevronDown, Droplets, HelpCircle, LocateFixed, Map as MapIcon, Menu, RefreshCw, Search, Settings, Snowflake, Sun, Wind, X } from "lucide-react";
import { useEcmwfForecast, useEnsembleForecast, useSupplementalDiagnostics } from "../helpers/useEcmwfForecast";
import type { ForecastModel } from "../endpoints/ecmwf_GET.schema";
import { Slider } from "../components/Slider";
import MapLegendTimeline from "../components/MapLegendTimeline";
import Meteogram from "../components/Meteogram";
import { languageOptions, translate, type AppLanguage } from "../helpers/i18n";
import { northAfricaCities } from "../data/northAfricaCities";

// Keep specialist intelligence panels out of the initial map bundle. Each panel
// loads on demand when React reaches its section, reducing first-render JS work.
const ForecastAccuracy = React.lazy(() => import("../components/ForecastAccuracy"));
const ModelComparison = React.lazy(() => import("../components/ModelComparison"));
const AirQualityPanel = React.lazy(() => import("../components/AirQualityPanel"));
const AdvancedOutlook = React.lazy(() => import("../components/AdvancedOutlook"));
const UpperAirPanel = React.lazy(() => import("../components/UpperAirPanel"));
const HistoricalClimatePanel = React.lazy(() => import("../components/HistoricalClimatePanel"));
const NationalWeatherPanel = React.lazy(() => import("../components/NationalWeatherPanel"));

type Layer = "temperature" | "precipitation" | "wind" | "snow" | "clouds";
type Place = { name: string; region: string; country?: string; timezone?: string; coords: [number, number]; temp: number; rain: number; wind: number; snow: number; condition: string };

const northAfricaLocations: Place[] = northAfricaCities.map(city => ({
  name: city.name,
  region: city.region,
  country: city.country,
  timezone: city.timezone,
  coords: [city.longitude, city.latitude] as [number, number],
  temp: 0, rain: 0, wind: 0, snow: 0, condition: "",
}));
// Preserve key High Atlas forecast points as specialist mountain presets.
// They are separate from the 140-city regional comparison catalogue.
const mountainLocations: Place[] = [
  { name: "Imlil", region: "Marrakech-Safi · High Atlas", country: "Morocco", coords: [-7.92, 31.14], temp: 0, rain: 0, wind: 0, snow: 0, condition: "" },
  { name: "Oukaimeden", region: "Marrakech-Safi · High Atlas", country: "Morocco", coords: [-7.86, 31.20], temp: 0, rain: 0, wind: 0, snow: 0, condition: "" },
];
const selectableLocations = [...northAfricaLocations, ...mountainLocations];
const layers: { id: Layer; label: string; icon: React.ReactNode; unit: string; legend: { value: number; label: string }[]; scaleMin: number; scaleMax: number; mapVariable: string }[] = [
  { id: "temperature", label: "Temperature", icon: <Sun size={16}/>, unit: "°C", legend: [{ value: -80, label: "-80" }, { value: -40, label: "-40" }, { value: -20, label: "-20" }, { value: 0, label: "0" }, { value: 20, label: "20" }, { value: 40, label: "40" }, { value: 50, label: "50+" }], scaleMin: -80, scaleMax: 50, mapVariable: "temperature_2m" },
  { id: "precipitation", label: "Rain", icon: <CloudRain size={16}/>, unit: "mm/h", legend: [{ value: 0.01, label: "0" }, { value: 3, label: "3" }, { value: 6, label: "6" }, { value: 12, label: "12" }, { value: 20, label: "20" }, { value: 30, label: "30+" }], scaleMin: 0.01, scaleMax: 30, mapVariable: "rain" },
  { id: "wind", label: "Wind", icon: <Wind size={16}/>, unit: "m/s", legend: [{ value: 0, label: "0" }, { value: 5, label: "5" }, { value: 10, label: "10" }, { value: 20, label: "20" }, { value: 40, label: "40+" }], scaleMin: 0, scaleMax: 40, mapVariable: "wind_speed_10m" },
  { id: "snow", label: "Snow", icon: <Snowflake size={16}/>, unit: "cm/h", legend: [{ value: 0, label: "0" }, { value: 10, label: "10" }, { value: 20, label: "20" }, { value: 40, label: "40" }, { value: 60, label: "60" }, { value: 100, label: "100+" }], scaleMin: 0, scaleMax: 100, mapVariable: "snowfall" },
  { id: "clouds", label: "Clouds", icon: <Cloud size={16}/>, unit: "%", legend: [{ value: 0, label: "0" }, { value: 10, label: "10" }, { value: 20, label: "20" }, { value: 30, label: "30" }, { value: 40, label: "40" }, { value: 50, label: "50" }, { value: 60, label: "60" }, { value: 70, label: "70" }, { value: 80, label: "80" }, { value: 90, label: "90+" }], scaleMin: 0, scaleMax: 90, mapVariable: "cloud_cover" },
];
const rasterMapStyle = (id: string, tileUrl: string, attribution: string) => ({
  version: 8 as const,
  sources: {
    [id]: {
      type: "raster" as const,
      tiles: [tileUrl],
      tileSize: 256,
      attribution,
      maxzoom: 19,
    },
  },
  layers: [{ id: `${id}-layer`, type: "raster" as const, source: id }],
});
const mapStyles = {
  topographic: rasterMapStyle("esri-topographic", "https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/{z}/{y}/{x}", "Tiles © Esri — Sources: Esri, HERE, Garmin, USGS, Intermap, © OpenStreetMap contributors"),
  satellite: rasterMapStyle("esri-imagery", "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}", "Imagery © Esri, Maxar, Earthstar Geographics, and the GIS community"),
  street: rasterMapStyle("esri-street", "https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}", "Street map © Esri, HERE, Garmin, OpenStreetMap contributors"),
} as const;
type BaseMapStyle = keyof typeof mapStyles;
const forecastModels: { id: ForecastModel; label: string; resolution: string; description: string }[] = [
  { id: "ecmwf_ifs_hres", label: "ECMWF IFS HRES", resolution: "9 km", description: "Global · physics-based" },
  { id: "ncep_gfs_global", label: "NOAA GFS", resolution: "~13 km", description: "Global · independent US model" },
  { id: "icon_global", label: "DWD ICON Global", resolution: "~11 km", description: "Global · German model" },
  { id: "ukmo_global_deterministic_10km", label: "UKMO Global", resolution: "10 km", description: "Global · UK Met Office" },
  { id: "ecmwf_aifs025_single", label: "ECMWF AIFS", resolution: "~25 km", description: "Global · AI forecast" },
  { id: "cma_grapes_global", label: "CMA GRAPES", resolution: "~15 km", description: "Global · Chinese model" },
];
const NORTH_AFRICA_BOUNDS: [[number, number], [number, number]] = [[-18.5, 3.5], [37.5, 38.5]];
function isWithinNorthAfricaCoverage(longitude: number, latitude: number): boolean {
  return longitude >= -18.5 && longitude <= 37.5 && latitude >= 3.5 && latitude <= 38.5;
}
function readPreference(key: string): string | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writePreference(key: string, value: string) {
  try {
    if (typeof window !== "undefined") window.localStorage.setItem(key, value);
  } catch {
    // Storage can be unavailable in private browsing or restricted contexts.
  }
}

function weatherIcon(code: number | null, size = 15) {
  if (code == null) return <Cloud size={size}/>;
  if (code === 0) return <Sun size={size}/>;
  if (code <= 2) return <CloudSun size={size}/>;
  if (code === 3) return <Cloud size={size}/>;
  if (code === 45 || code === 48) return <CloudFog size={size}/>;
  if ([51, 53, 55, 56, 57].includes(code)) return <CloudDrizzle size={size}/>;
  if ([61, 63, 65, 66, 67, 80, 81, 82].includes(code)) return <CloudRain size={size}/>;
  if ([71, 73, 75, 77, 85, 86].includes(code)) return <CloudSnow size={size}/>;
  if ([95, 96, 99].includes(code)) return <CloudLightning size={size}/>;
  return <Cloud size={size}/>;
}

function forecastLocalDate(value: string): Date {
  const normalized = value.length === 10 ? value + "T12:00:00Z" : value.length === 16 ? value + ":00Z" : value + "Z";
  return new Date(normalized);
}

function forecastTimeToEpoch(value: string, timezone: string): number {
  const [datePart, timePart = "00:00:00"] = value.split("T");
  const [year, month, day] = datePart.split("-").map(Number);
  const [hour = 0, minute = 0, second = 0] = timePart.split(":").map(Number);
  const naiveUtc = Date.UTC(year, month - 1, day, hour, minute, second);
  // Morocco's permanent UTC+0 rule took effect on 20 September 2026.
  // Some embedded browsers ship older tzdata; avoid a stale +1h offset.
  if (timezone === "Africa/Casablanca" && datePart >= "2026-09-20") return naiveUtc;
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: timezone, year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23",
  }).formatToParts(new Date(naiveUtc));
  const part = (type: string) => Number(parts.find(item => item.type === type)?.value ?? 0);
  const representedUtc = Date.UTC(part("year"), part("month") - 1, part("day"), part("hour"), part("minute"), part("second"));
  return naiveUtc - (representedUtc - naiveUtc);
}
function formatForecastTime(value: string, timezone: string, clockFormat: "12" | "24", weekday = false): string {
  const fixedMoroccoTime = timezone === "Africa/Casablanca" && value.slice(0, 10) >= "2026-09-20";
  return new Intl.DateTimeFormat(undefined, {
    timeZone: fixedMoroccoTime ? "UTC" : timezone,
    ...(weekday ? { weekday: "short" as const } : {}),
    hour: "2-digit", minute: "2-digit",
    hourCycle: clockFormat === "24" ? "h23" : "h12",
  }).format(new Date(forecastTimeToEpoch(value, timezone)));
}
function formatForecastDateTime(value: string, timezone: string, clockFormat: "12" | "24"): string {
  const fixedMoroccoTime = timezone === "Africa/Casablanca" && value.slice(0, 10) >= "2026-09-20";
  return new Intl.DateTimeFormat(undefined, {
    timeZone: fixedMoroccoTime ? "UTC" : timezone,
    weekday: "short", day: "2-digit", month: "short",
    hour: "2-digit", minute: "2-digit",
    hourCycle: clockFormat === "24" ? "h23" : "h12",
  }).format(new Date(forecastTimeToEpoch(value, timezone)));
}
function weatherCodeLabel(code: number | null | undefined): string {
  if (code == null) return "Conditions unavailable";
  if (code === 0) return "Clear sky";
  if (code === 1) return "Mainly clear";
  if (code === 2) return "Partly cloudy";
  if (code === 3) return "Overcast";
  if (code === 45 || code === 48) return "Fog";
  if ([51,53,55,56,57].includes(code)) return "Drizzle";
  if ([61,63,65,66,67].includes(code)) return "Rain";
  if ([71,73,75,77].includes(code)) return "Snow";
  if ([80,81,82].includes(code)) return "Rain showers";
  if ([85,86].includes(code)) return "Snow showers";
  if ([95,96,99].includes(code)) return "Thunderstorm";
  return "Conditions unavailable";
}

export default function HomePage() {
  const mapNode = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const ensemblePanelRef = useRef<HTMLElement | null>(null);
  const [ensembleEnabled, setEnsembleEnabled] = useState(false);
  const [mapStyleLoaded, setMapStyleLoaded] = useState(false);
  const [weatherValidTimes, setWeatherValidTimes] = useState<string[]>([]);
  const [weatherGridVariables, setWeatherGridVariables] = useState<string[]>([]);
  const [weatherMapStatus, setWeatherMapStatus] = useState("Loading ECMWF weather grid…");
  const [regionBoundaryData, setRegionBoundaryData] = useState<unknown>(null);
  const regionBoundaryDataRef = useRef<unknown>(null);
  const [place, setPlace] = useState<Place>(northAfricaLocations.find(p => p.name === "Casablanca") ?? northAfricaLocations[0]);
  const [cityPickerOpen, setCityPickerOpen] = useState(false);
  const [locationStatus, setLocationStatus] = useState("Choose a city or use your location");
  const [locationError, setLocationError] = useState("");
  const [layer, setLayer] = useState<Layer>("temperature");
  const [layerPickerOpen, setLayerPickerOpen] = useState(false);
  const [baseMapStyle, setBaseMapStyle] = useState<BaseMapStyle>("topographic");
  const [hour, setHour] = useState(0);
  const [selectedDay, setSelectedDay] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [language, setLanguage] = useState<AppLanguage>(() => {
    const saved = readPreference("morocco-wx-language");
    return languageOptions.some(option => option.value === saved) ? saved as AppLanguage : "en";
  });
  const t = (key: string) => translate(language, key);
  useEffect(() => {
    const selected = languageOptions.find(option => option.value === language)!;
    document.documentElement.lang = language;
    document.documentElement.dir = selected.dir;
    document.documentElement.dataset.language = language;
    writePreference("morocco-wx-language", language);
  }, [language]);
  const [temperatureUnit, setTemperatureUnit] = useState<"C" | "F">("C");
  const [windUnit, setWindUnit] = useState<"kmh" | "mph" | "ms">("kmh");
  const [rainUnit, setRainUnit] = useState<"mm" | "in">("mm");
  const [clockFormat, setClockFormat] = useState<"24" | "12">("24");
  const [theme, setTheme] = useState<"dark" | "light">(() => readPreference("morocco-wx-theme") === "light" ? "light" : "dark");
  useEffect(() => { writePreference("morocco-wx-theme", theme); }, [theme]);
  const [forecastHours, setForecastHours] = useState<24 | 48>(48);
  const [forecastView, setForecastView] = useState<"simple" | "pro">("simple");
  const [forecastModel, setForecastModel] = useState<ForecastModel>("ecmwf_ifs_hres");
  const activeForecastModel = forecastModels.find(model => model.id === forecastModel)!;
  const forecastQuery = useEcmwfForecast(place.coords[1], place.coords[0], forecastModel);
  const forecast = forecastQuery.data;
  const supplementalDiagnosticsQuery = useSupplementalDiagnostics(
    place.coords[1], place.coords[0], forecastModel !== "ncep_gfs_global",
  );
  const supplementalDiagnostics = supplementalDiagnosticsQuery.data;
  const ensembleQuery = useEnsembleForecast(place.coords[1], place.coords[0], ensembleEnabled);
  useEffect(() => {
    const panel = ensemblePanelRef.current;
    if (!panel || ensembleEnabled) return;
    if (typeof IntersectionObserver === "undefined") { setEnsembleEnabled(true); return; }
    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) {
        setEnsembleEnabled(true);
        observer.disconnect();
      }
    }, { rootMargin: "300px 0px" });
    observer.observe(panel);
    return () => observer.disconnect();
  }, [ensembleEnabled]);
  const currentDisplayTimezone = forecast?.timezone === "Africa/Casablanca" && new Date().toISOString().slice(0, 10) >= "2026-09-20" ? "UTC" : forecast?.timezone ?? "Africa/Casablanca";
  const currentLocalHour = forecast ? new Date().toLocaleString("sv-SE", { timeZone: currentDisplayTimezone }).replace(" ", "T").slice(0, 13) : "";
  const rawFirstIndex = forecast ? forecast.hourly.time.findIndex(t => t.slice(0, 13) >= currentLocalHour) : 0;
  const firstIndex = Math.max(0, rawFirstIndex);
  const hourIndices = useMemo(() => Array.from({ length: forecastHours }, (_, i) => Math.min(firstIndex + i, Math.max(0, (forecast?.hourly.time.length ?? 1) - 1))), [forecastHours, firstIndex, forecast?.hourly.time.length]);
  const visibleHourIndices = useMemo(() => selectedDay && forecast ? forecast.hourly.time.map((time, index) => time.slice(0, 10) === selectedDay ? index : -1).filter(index => index >= 0) : hourIndices, [selectedDay, forecast?.hourly.time, hourIndices]);
  const precipitationChartRows = useMemo(() => forecast?.hourly.time ? visibleHourIndices.slice(0, 24).map(index => ({
    index,
    amount: forecast.hourly.precipitation[index] ?? null,
    time: forecast.hourly.time[index] ?? "",
  })) : [], [visibleHourIndices, forecast?.hourly.precipitation, forecast?.hourly.time]);
  const precipitationChartMax = Math.max(0.1, ...precipitationChartRows.map(row => row.amount ?? 0));
  const hasPrecipitationChartValues = precipitationChartRows.some(row => row.amount != null);
  const insightReadings = visibleHourIndices.slice(0, 24).map(index => ({
    rain: forecast?.hourly.precipitation[index] ?? null,
    snow: forecast?.hourly.snowfall[index] ?? null,
    wind: forecast?.hourly.wind_speed_10m[index] ?? null,
  }));
  const validRain = insightReadings.map(item => item.rain).filter((value): value is number => value != null && Number.isFinite(value));
  const validSnow = insightReadings.map(item => item.snow).filter((value): value is number => value != null && Number.isFinite(value));
  const validWind = insightReadings.map(item => item.wind).filter((value): value is number => value != null && Number.isFinite(value));
  const rainTotal24h = validRain.reduce((sum, value) => sum + value, 0);
  const snowTotal24h = validSnow.reduce((sum, value) => sum + value, 0);
  const maxWind24h = validWind.length ? Math.max(...validWind) : null;
  const forecastInsight = !forecast
    ? "Waiting for forecast data."
    : validRain.length < 12
      ? "Not enough hourly data is available to summarise this forecast window reliably."
      : snowTotal24h >= 0.5
        ? `The selected model forecasts about ${snowTotal24h.toFixed(1)} cm of snowfall in this window.`
        : rainTotal24h >= 5
          ? `The selected model forecasts about ${rainTotal24h.toFixed(1)} mm of precipitation in this window.`
          : maxWind24h != null && maxWind24h >= 45
            ? `A windy period is indicated, with modelled 10 m wind reaching ${Math.round(maxWind24h)} km/h.`
            : rainTotal24h < 0.5
              ? "Mostly dry conditions are indicated by the selected model in this forecast window."
              : `Some precipitation is indicated, with a modelled total near ${rainTotal24h.toFixed(1)} mm.`;
  const hourLabels = useMemo(() => visibleHourIndices.map(i => {
    if (!forecast) return "--:--";
    return formatForecastTime(forecast.hourly.time[i], forecast.timezone, clockFormat);
  }), [visibleHourIndices, forecast?.hourly.time, clockFormat]);
  const selectedForecastIndex = visibleHourIndices[hour] ?? 0;
  const ensembleRows = useMemo(() => {
    const targetTime = forecast?.hourly.time[selectedForecastIndex];
    if (!targetTime || !ensembleQuery.data?.length) return [];
    const targetMs = Date.parse(targetTime);
    const rows = ensembleQuery.data.map(dataset => {
      let nearestIndex = 0;
      let nearestGap = Number.POSITIVE_INFINITY;
      dataset.hourly.time.forEach((time, index) => {
        const gap = Math.abs(Date.parse(time) - targetMs);
        if (gap < nearestGap) { nearestGap = gap; nearestIndex = index; }
      });
      // Compare only genuinely aligned valid hours. A six-hour tolerance can
      // mix different parts of a changing temperature curve and create false
      // inter-model outliers. Open-Meteo interpolates ensemble output hourly.
      if (nearestGap > 90 * 60 * 1000) return null;
      const memberSeries = (variable: string) => Object.entries(dataset.hourly)
        .filter(([key, values]) => new RegExp("^" + variable + "_member\\d+$").test(key) && Array.isArray(values))
        .map(([, values]) => values as unknown[]);
      const readMembers = (variable: string) => memberSeries(variable)
        .map(values => values[nearestIndex])
        .filter((value): value is number => typeof value === "number" && Number.isFinite(value));
      const accumulationMembers = (variable: string, hours: number) => {
        const baseMs = Date.parse(dataset.hourly.time[nearestIndex]);
        const futureIndices = dataset.hourly.time.map((time, index) => ({
          index,
          offset: Date.parse(time) - baseMs,
        })).filter(point => point.offset > 0 && point.offset <= hours * 60 * 60 * 1000);
        // Only calculate an hourly accumulation when the feed really supplies
        // every future hour. Coarser or incomplete timelines are not summed
        // as though each data point represented one hour.
        if (futureIndices.length !== hours || futureIndices.some((point, index) => point.offset !== (index + 1) * 60 * 60 * 1000)) return [];
        return memberSeries(variable)
          .map(values => {
            const window = futureIndices.map(point => values[point.index]);
            if (window.some(value => typeof value !== "number" || !Number.isFinite(value))) return null;
            return (window as number[]).reduce((sum, value) => sum + value, 0);
          })
          .filter((value): value is number => value != null && Number.isFinite(value));
      };
      const temperatures = readMembers("temperature_2m");
      const precipitation = readMembers("precipitation");
      const snowfall = readMembers("snowfall");
      const rain24h = accumulationMembers("rain", 24);
      const rain72h = accumulationMembers("rain", 72);
      const snow24h = accumulationMembers("snowfall", 24);
      const snow72h = accumulationMembers("snowfall", 72);
      const probability = (values: number[], predicate: (value: number) => boolean) =>
        values.length ? Math.round(values.filter(predicate).length / values.length * 100) : null;
      const quantile = (values: number[], fraction: number) => {
        if (!values.length) return null;
        const sorted = [...values].sort((a, b) => a - b);
        return sorted[Math.min(sorted.length - 1, Math.max(0, Math.round((sorted.length - 1) * fraction)))];
      };
      const range = (values: number[]) => {
        const low = quantile(values, 0.1);
        const high = quantile(values, 0.9);
        return low == null || high == null ? null : low.toFixed(1) + "–" + high.toFixed(1);
      };
      return {
        id: dataset.id,
        label: dataset.label,
        members: temperatures.length,
        temperatureLow: quantile(temperatures, 0.1),
        temperatureMedian: quantile(temperatures, 0.5),
        temperatureHigh: quantile(temperatures, 0.9),
        timeOffsetMinutes: Math.round((Date.parse(dataset.hourly.time[nearestIndex]) - targetMs) / 60_000),
        precipitationChance: probability(precipitation, value => value > 0.1),
        snowChance: probability(snowfall, value => value > 0.1),
        freezingChance: probability(temperatures, value => value <= 0),
        rain24hChance1: probability(rain24h, value => value >= 1),
        rain24hChance10: probability(rain24h, value => value >= 10),
        rain72hChance10: probability(rain72h, value => value >= 10),
        snow24hChance1: probability(snow24h, value => value >= 1),
        snow72hChance5: probability(snow72h, value => value >= 5),
        rain24hRange: range(rain24h),
        snow24hRange: range(snow24h),
      };
    }).filter((row): row is NonNullable<typeof row> => row !== null && row.members > 0);
    const modelMedians = rows.map(row => row.temperatureMedian).filter((value): value is number => value != null);
    const sortedMedians = [...modelMedians].sort((a, b) => a - b);
    const acrossQuantile = (fraction: number) => sortedMedians.length
      ? sortedMedians[Math.min(sortedMedians.length - 1, Math.max(0, Math.round((sortedMedians.length - 1) * fraction)))]
      : null;
    const interModelMedian = acrossQuantile(0.5);
    const interModelIqr = acrossQuantile(0.75) != null && acrossQuantile(0.25) != null
      ? acrossQuantile(0.75)! - acrossQuantile(0.25)!
      : null;
    const outlierThreshold = interModelIqr == null ? 3 : Math.max(3, 1.5 * interModelIqr);
    return rows.map(row => ({
      ...row,
      temperatureOutlier: modelMedians.length >= 4 && interModelMedian != null &&
        row.temperatureMedian != null && Math.abs(row.temperatureMedian - interModelMedian) > outlierThreshold,
    }));
  }, [ensembleQuery.data, forecast?.hourly.time, selectedForecastIndex]);
  const ensembleSpreadSummary = useMemo(() => {
    const precipitationValues = ensembleRows.map(row => row.precipitationChance).filter((value): value is number => value != null);
    const lows = ensembleRows.map(row => row.temperatureLow).filter((value): value is number => value != null);
    const highs = ensembleRows.map(row => row.temperatureHigh).filter((value): value is number => value != null);
    const modelMedians = ensembleRows.map(row => row.temperatureMedian).filter((value): value is number => value != null).sort((a, b) => a - b);
    const quantile = (fraction: number) => modelMedians.length
      ? modelMedians[Math.min(modelMedians.length - 1, Math.max(0, Math.round((modelMedians.length - 1) * fraction)))]
      : null;
    const interModelMedian = quantile(0.5);
    const interModelIqr = quantile(0.75) != null && quantile(0.25) != null ? quantile(0.75)! - quantile(0.25)! : null;
    return {
      precipitationMin: precipitationValues.length ? Math.min(...precipitationValues) : null,
      precipitationMax: precipitationValues.length ? Math.max(...precipitationValues) : null,
      temperatureMin: lows.length ? Math.min(...lows) : null,
      temperatureMax: highs.length ? Math.max(...highs) : null,
      interModelMedian,
      interModelIqr,
      outlierCount: ensembleRows.filter(row => row.temperatureOutlier).length,
      systems: ensembleRows.length,
    };
  }, [ensembleRows]);
  const mountainSnowChanceRange = useMemo(() => {
    const values = ensembleRows.map(row => row.snowChance).filter((value): value is number => value != null);
    return values.length
      ? Math.min(...values) + "–" + Math.max(...values) + "%"
      : "Not available";
  }, [ensembleRows]);
  const selectedTemp = forecast?.hourly.temperature_2m[selectedForecastIndex];
  const selectedRain = forecast?.hourly.rain[selectedForecastIndex];
  const selectedWind = forecast?.hourly.wind_speed_10m[selectedForecastIndex];
  const selectedSnow = forecast?.hourly.snowfall[selectedForecastIndex];
  const selectedCloud = forecast?.hourly.cloud_cover[selectedForecastIndex];
  const selectedPressure = forecast?.hourly.pressure_msl[selectedForecastIndex];
  const selectedHumidity = forecast?.hourly.relative_humidity_2m[selectedForecastIndex];
  const selectedDewPoint = forecast?.hourly.dew_point_2m[selectedForecastIndex];
  const selectedGust = forecast?.hourly.wind_gusts_10m[selectedForecastIndex];
  const selectedUvIndex = forecast?.hourly.uv_index[selectedForecastIndex];
  type DiagnosticKey = "cape" | "convective_inhibition" | "lifted_index" | "freezing_level_height" | "visibility";
  const diagnosticTime = forecast?.hourly.time[selectedForecastIndex];
  const supplementalIndex = useMemo(() => {
    if (!diagnosticTime || !supplementalDiagnostics?.time.length) return -1;
    const exact = supplementalDiagnostics.time.indexOf(diagnosticTime);
    if (exact >= 0) return exact;
    const target = Date.parse(diagnosticTime);
    let nearest = -1;
    let nearestGap = Number.POSITIVE_INFINITY;
    supplementalDiagnostics.time.forEach((time, index) => {
      const gap = Math.abs(Date.parse(time) - target);
      if (gap < nearestGap) { nearestGap = gap; nearest = index; }
    });
    return nearestGap <= 2 * 60 * 60 * 1000 ? nearest : -1;
  }, [diagnosticTime, supplementalDiagnostics?.time]);
  const getDiagnostic = (key: DiagnosticKey) => {
    const nativeValue = forecast?.hourly[key]?.[selectedForecastIndex];
    if (typeof nativeValue === "number" && Number.isFinite(nativeValue)) {
      return { value: nativeValue, source: activeForecastModel.label, pending: false };
    }
    const fallbackValue = supplementalIndex >= 0 ? supplementalDiagnostics?.[key][supplementalIndex] : null;
    if (typeof fallbackValue === "number" && Number.isFinite(fallbackValue)) {
      return { value: fallbackValue, source: t("GFS fallback"), pending: false };
    }
    return {
      value: null,
      source: forecastModel === "ncep_gfs_global"
        ? activeForecastModel.label
        : supplementalDiagnosticsQuery.isError ? t("GFS fallback unavailable") : t("GFS fallback"),
      pending: supplementalDiagnosticsQuery.isLoading,
    };
  };
  const selectedCape = getDiagnostic("cape");
  const selectedCin = getDiagnostic("convective_inhibition");
  const selectedLiftedIndex = getDiagnostic("lifted_index");
  const selectedFreezingLevel = getDiagnostic("freezing_level_height");
  const selectedVisibility = getDiagnostic("visibility");
  const diagnosticText = (reading: ReturnType<typeof getDiagnostic>, format: (value: number) => string) =>
    reading.value == null ? (reading.pending ? t("Loading…") : t("No data")) : format(reading.value);
  const selectedValue = layer === "temperature" ? selectedTemp : layer === "precipitation" ? selectedRain : layer === "wind" ? selectedWind : layer === "snow" ? selectedSnow : selectedCloud;
  // Display the model value directly after rounding; do not invent an
  // uncertainty interval that the forecast provider did not supply.
  const tempValue = (v: number) => {
    const value = Math.round(temperatureUnit === "F" ? v * 9 / 5 + 32 : v);
    const unit = temperatureUnit === "F" ? "°F" : "°C";
    return `${value}${unit}`;
  };
  const windValue = (v: number) => windUnit === "mph" ? `${Math.round(v * 0.621371)} mph` : windUnit === "ms" ? `${(v / 3.6).toFixed(1)} m/s` : `${Math.round(v)} km/h`;
  const rainValue = (v: number) => rainUnit === "in" ? `${(v / 25.4).toFixed(2)} in` : `${v.toFixed(1)} mm`;
  const displayValue = selectedValue == null ? (forecastQuery.isLoading ? "…" : "—") : layer === "temperature" ? tempValue(selectedValue) : layer === "precipitation" ? rainValue(selectedValue) : layer === "wind" ? windValue(selectedValue) : layer === "snow" ? `${selectedValue.toFixed(1)} cm` : `${Math.round(selectedValue)}%`;
  const dailyRows = useMemo(() => forecast?.daily.time.slice(0, 5).map((date, i) => {
    const dayHours = forecast.hourly.time.map((time, index) => time.slice(0, 10) === date ? index : -1).filter(index => index >= 0);
    const noonIndex = dayHours.find(index => forecast.hourly.time[index].slice(11, 13) === "12") ?? dayHours[0];
    const fallbackUvIndex = supplementalDiagnostics?.dailyTime.indexOf(date) ?? -1;
    const modelUv = forecast.daily.uv_index_max[i];
    const gfsUv = fallbackUvIndex >= 0 ? supplementalDiagnostics?.uv_index_max[fallbackUvIndex] ?? null : null;
    return { date, hi: forecast.daily.temperature_2m_max[i], lo: forecast.daily.temperature_2m_min[i], rain: forecast.daily.precipitation_sum[i], snow: forecast.daily.snowfall_sum[i], sunrise: forecast.daily.sunrise[i], sunset: forecast.daily.sunset[i], uvMax: modelUv ?? gfsUv, uvSource: modelUv != null ? activeForecastModel.label : gfsUv != null ? "GFS fallback" : "Unavailable", weatherCode: forecast.daily.weather_code[i] ?? (noonIndex == null ? null : forecast.hourly.weather_code[noonIndex]) };
  }) ?? [], [forecast?.daily, forecast?.hourly.time, forecast?.hourly.weather_code, supplementalDiagnostics?.dailyTime, supplementalDiagnostics?.uv_index_max, activeForecastModel.label]);
  const requestLocation = () => {
    setLocationError("");
    if (!navigator.geolocation) {
      setLocationStatus("Location is not supported by this browser");
      setLocationError("Your browser does not support location access. Choose a city instead.");
      return;
    }
    setLocationStatus("Finding your location…");
    navigator.geolocation.getCurrentPosition(
      position => {
        const latitude = position.coords.latitude;
        const longitude = position.coords.longitude;
        if (!isWithinNorthAfricaCoverage(longitude, latitude)) {
          setLocationStatus("Outside supported North Africa coverage");
          setLocationError("Your device location is outside this app's North Africa coverage area. Choose a supported city instead.");
          return;
        }
        setPlace({ name: "Your location", region: "GPS-based local forecast", coords: [longitude, latitude], temp: 0, rain: 0, wind: 0, snow: 0, condition: "" });
        setQuery("");
        setSearchOpen(false);
        setCityPickerOpen(false);
        setHour(0);
        setSelectedDay(null);
        setLocationStatus("Using your device location");
      },
      error => {
        const message = error.code === error.PERMISSION_DENIED
          ? "Location permission was denied. You can still choose any supported North African city."
          : error.code === error.TIMEOUT
            ? "Location request timed out. Try again or choose a city."
            : "Could not determine your location. Choose a city instead.";
        setLocationStatus("Choose a city");
        setLocationError(message);
      },
      { enableHighAccuracy: false, timeout: 12000, maximumAge: 300000 }
    );
  };

  useEffect(() => {
    const controller = new AbortController();
    let cancelled = false;
    const loadWeatherGridMetadata = async () => {
      for (let attempt = 0; attempt < 3; attempt++) {
        try {
          const requestSignal = AbortSignal.any([controller.signal, AbortSignal.timeout(12_000)]);
          const response = await fetch("https://openmeteo.s3.amazonaws.com/data_spatial/ecmwf_ifs/latest.json", { signal: requestSignal });
          if (!response.ok) throw new Error("Weather grid metadata returned " + response.status);
          const data = await response.json();
          const rawValidTimes: unknown = data.valid_times;
          if (!Array.isArray(rawValidTimes) || !rawValidTimes.length ||
              !rawValidTimes.every((value: unknown): value is string => typeof value === "string" && Number.isFinite(Date.parse(value))) ||
              new Set(rawValidTimes).size !== rawValidTimes.length) {
            throw new Error("Weather grid metadata contains missing, invalid or duplicate valid times");
          }
          const rawVariables: unknown = data.variables;
          if (!Array.isArray(rawVariables) || !rawVariables.length ||
              !rawVariables.every((value: unknown) => typeof value === "string")) {
            throw new Error("Weather grid metadata did not include valid variable names");
          }
          if (cancelled) return;
          setWeatherValidTimes(rawValidTimes);
          setWeatherGridVariables(rawVariables);
          setWeatherMapStatus("ECMWF grid metadata ready");
          return;
        } catch (error) {
          if (controller.signal.aborted || cancelled) return;
          if (attempt === 2) {
            console.warn("Morocco WX weather-grid metadata unavailable after retries:", error);
            setWeatherMapStatus("Weather grid temporarily unavailable");
            return;
          }
          await new Promise(resolve => window.setTimeout(resolve, 500 * (attempt + 1)));
        }
      }
    };
    void loadWeatherGridMetadata();
    return () => {
      cancelled = true;
      controller.abort();
    };
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    const requestSignal = AbortSignal.any([controller.signal, AbortSignal.timeout(15_000)]);
    fetch("https://communes.pages.dev/data/v1/geometry/regions.geojson", {
      headers: { Accept: "application/geo+json, application/json" },
      signal: requestSignal,
    }).then(response => {
      if (!response.ok) throw new Error("Administrative boundary source returned " + response.status);
      return response.json();
    }).then(data => {
      if (data?.type === "FeatureCollection" && Array.isArray(data.features)) {
        regionBoundaryDataRef.current = data;
        setRegionBoundaryData(data);
      }
      else throw new Error("Administrative boundary source returned invalid GeoJSON");
    }).catch(error => {
      if (error.name !== "AbortError") console.warn("Morocco WX region boundaries unavailable:", error);
    });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (!mapNode.current || mapRef.current) return;
    const map = new maplibregl.Map({
      container: mapNode.current,
      style: mapStyles.topographic,
      center: [8.0, 28.0],
      zoom: 3.4,
      minZoom: 3,
      maxZoom: 13,
      maxBounds: [[-20.0, 2.0], [40.0, 40.0]],
      renderWorldCopies: false,
      attributionControl: false,
      fadeDuration: 0,
      refreshExpiredTiles: false,
      maxTileCacheSize: 64,
      trackResize: true,
      canvasContextAttributes: { antialias: false, preserveDrawingBuffer: false, powerPreference: "high-performance" },
    });
    map.addControl(new maplibregl.NavigationControl({ showCompass: true, visualizePitch: false }), "bottom-right");
    map.addControl(new maplibregl.AttributionControl({ compact: true }), "top-right");
    map.on("error", (event) => {
      console.warn("Morocco WX map resource error:", event.error || event);
    });
    map.on("load", () => {
      map.fitBounds(NORTH_AFRICA_BOUNDS, { padding: { top: 72, right: 48, bottom: 72, left: 48 }, duration: 0 });
      setMapStyleLoaded(true);
    });
    map.on("click", event => {
      const { lng, lat } = event.lngLat;
      if (!isWithinNorthAfricaCoverage(lng, lat)) {
        setLocationError("That point is outside the North Africa coverage area. Choose a point within the supported region.");
        setLocationStatus("Choose a point inside North Africa");
        return;
      }
      setLocationError("");
      setPlace({ name: "Map point", region: lat.toFixed(3) + "°N, " + Math.abs(lng).toFixed(3) + "°" + (lng < 0 ? "W" : "E"), coords: [lng, lat], temp: 0, rain: 0, wind: 0, snow: 0, condition: "" });
      setHour(0);
      setSelectedDay(null);
      setLocationStatus("Forecast for selected map coordinates");
    });
    mapRef.current = map;
    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapStyleLoaded || !regionBoundaryData) return;
    try {
      if (!map.getSource("morocco-wx-region-boundaries")) {
        map.addSource("morocco-wx-region-boundaries", { type: "geojson", data: regionBoundaryData as GeoJSON.FeatureCollection });
      }
      if (!map.getLayer("morocco-wx-region-boundaries-line")) {
        map.addLayer({
          id: "morocco-wx-region-boundaries-line",
          type: "line",
          source: "morocco-wx-region-boundaries",
          paint: { "line-color": "#d4e4e9", "line-width": ["interpolate", ["linear"], ["zoom"], 4, 0.45, 8, 1.1, 11, 1.6], "line-opacity": 0.58 },
        });
      }
    } catch (error) {
      console.warn("Morocco WX administrative boundary layer error:", error);
    }
  }, [mapStyleLoaded, regionBoundaryData, baseMapStyle]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    setMapStyleLoaded(false);
    map.setStyle(mapStyles[baseMapStyle]);
    map.once("style.load", () => {
      map.fitBounds(NORTH_AFRICA_BOUNDS, { padding: { top: 72, right: 48, bottom: 72, left: 48 }, duration: 250 });
      setMapStyleLoaded(true);
    });
  }, [baseMapStyle]);

  useEffect(() => {
    const map = mapRef.current;
    const selectedTime = forecast?.hourly.time[selectedForecastIndex];
    const selectedLayer = layers.find(item => item.id === layer);
    const sourceId = "morocco-wx-weather";
    const layerId = "morocco-wx-weather-layer";
    const hideWeatherLayer = () => {
      if (map?.getLayer(layerId)) map.setLayoutProperty(layerId, "visibility", "none");
    };

    if (!map || !mapStyleLoaded) return;
    if (!weatherValidTimes.length || !selectedTime || !selectedLayer) {
      hideWeatherLayer();
      if (!weatherValidTimes.length) setWeatherMapStatus("ECMWF grid times unavailable");
      else if (!selectedTime) setWeatherMapStatus("Waiting for forecast time");
      return;
    }

    const targetTime = forecastTimeToEpoch(selectedTime, forecast?.timezone ?? "Africa/Casablanca");
    let validIndex = 0;
    let smallestGap = Number.POSITIVE_INFINITY;
    weatherValidTimes.forEach((time, index) => {
      const gap = Math.abs(Date.parse(time) - targetTime);
      if (gap < smallestGap) { smallestGap = gap; validIndex = index; }
    });
    if (!Number.isFinite(smallestGap) || smallestGap > 3 * 60 * 60 * 1000) {
      hideWeatherLayer();
      setWeatherMapStatus("No matching ECMWF grid time for this forecast hour");
      return;
    }

    const variable = selectedLayer.mapVariable;
    if (!variableAvailable(variable, new Set(weatherGridVariables))) {
      hideWeatherLayer();
      setWeatherMapStatus("ECMWF grid does not publish " + variable + " for this run");
      return;
    }

    const sourceUrl = "om://https://openmeteo.s3.amazonaws.com/data_spatial/ecmwf_ifs/latest.json?time_step=valid_times_" + validIndex + "&variable=" + encodeURIComponent(variable) + "&interpolation=linear" + (baseMapStyle === "satellite" ? "&dark=true" : "");
    try {
      // Keep the last successfully rendered frame visible while MapLibre fetches
      // the next ECMWF grid tiles. Hiding it here creates a guaranteed blank-map
      // interval on every hour/layer change, especially on mobile connections.
      const existing = map.getSource(sourceId) as { setUrl?: (url: string) => void } | undefined;
      if (existing?.setUrl) {
        existing.setUrl(sourceUrl);
        if (map.getLayer(layerId)) map.setLayoutProperty(layerId, "visibility", "visible");
      } else {
        // Only the first frame (or a source implementation without setUrl) needs
        // a source creation. Do not tear down a valid source during normal updates.
        if (existing && map.getLayer(layerId)) map.removeLayer(layerId);
        if (existing) map.removeSource(sourceId);
        map.addSource(sourceId, { type: "raster", url: sourceUrl, tileSize: 256 });
        map.addLayer({ id: layerId, type: "raster", source: sourceId, layout: { visibility: "visible" }, paint: { "raster-opacity": 0.76, "raster-fade-duration": 0 } });
      }
      setWeatherMapStatus("ECMWF IFS · " + new Intl.DateTimeFormat(undefined, { timeZone: forecast?.timezone === "Africa/Casablanca" && weatherValidTimes[validIndex].slice(0, 10) >= "2026-09-20" ? "UTC" : forecast?.timezone ?? "UTC", weekday: "short", day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit", hourCycle: clockFormat === "24" ? "h23" : "h12" }).format(new Date(weatherValidTimes[validIndex])) + " · " + selectedLayer.unit + " · " + variable);
    } catch (error) {
      hideWeatherLayer();
      console.warn("Morocco WX weather layer error:", error);
      setWeatherMapStatus("Weather layer temporarily unavailable");
    }
  }, [mapStyleLoaded, weatherValidTimes, weatherGridVariables, forecast?.hourly.time, forecast?.timezone, selectedForecastIndex, layer, baseMapStyle, clockFormat]);

  useEffect(() => {
    const map = mapRef.current;
    if (map && isWithinNorthAfricaCoverage(place.coords[0], place.coords[1])) map.easeTo({ center: place.coords, zoom: Math.max(map.getZoom(), 7.2), duration: 650 });
  }, [place]);

  const filteredPlaces = useMemo(() => selectableLocations.filter(p => `${p.name} ${p.region} ${p.country ?? ""}`.toLowerCase().includes(query.toLowerCase())), [query]);
  const activeLayer = layers.find(l => l.id === layer)!;
  const mapTimelineHours = useMemo(() => forecast?.hourly.time.map((time, index) => ({ index, time })) ?? [], [forecast?.hourly.time]);
  const choosePlace = (p: Place) => { setPlace(p); setQuery(""); setSearchOpen(false); setCityPickerOpen(false); setMenuOpen(false); setHour(0); setSelectedDay(null); setLocationStatus("Manual city selected"); setLocationError(""); };

  return (
    <main dir={languageOptions.find(option => option.value === language)?.dir ?? "ltr"} lang={language} className={`${styles.appShell} ${theme === "light" ? styles.lightTheme : ""}`}>
      <header className={styles.topbar}>
        <div className={styles.brand}><div className={styles.brandMark}><Activity size={20}/></div><div><div className={styles.brandName}>NORTH AFRICA <span>WX</span></div><div className={styles.brandSub}>FORECAST WORKSTATION</div></div></div>
        <div className={styles.modelStatus}><span className={styles.liveDot}/><span>{activeForecastModel.label}</span><span className={styles.modelResolution}>{activeForecastModel.resolution.toUpperCase()}</span></div>
        <div className={styles.headerActions}><Button variant="ghost" size="icon-sm" onClick={() => forecastQuery.refetch()} aria-label={t("Refresh forecast")} disabled={forecastQuery.isFetching}><RefreshCw size={16}/></Button><Button variant="ghost" size="icon-sm" onClick={() => { setHelpOpen(true); setSettingsOpen(false); }} aria-label={t("Help and guide")}><HelpCircle size={17}/></Button><Button variant="ghost" size="icon-sm" onClick={() => { setSettingsOpen(true); setHelpOpen(false); }} aria-label="Settings"><Settings size={17}/></Button><Button variant="ghost" size="icon" className={styles.mobileMenu} onClick={() => setMenuOpen(!menuOpen)} aria-label="Toggle menu">{menuOpen ? <X size={19}/> : <Menu size={19}/>}</Button></div>
        <div className={styles.topMeta}><span>{t("MODEL DATA")}</span><strong title={forecastQuery.error instanceof Error ? forecastQuery.error.message : undefined}>{forecast ? t("MODEL FORECAST") : forecastQuery.isLoading ? t("CONNECTING") : t("UNAVAILABLE")}</strong><span className={styles.utc}>{forecast?.timezone_abbreviation ?? activeForecastModel.label}</span></div>
      </header>

      <section className={`${styles.workspace} ${menuOpen ? styles.menuOpen : ""}`}>
        <aside className={`${styles.sidebar} ${menuOpen ? styles.sidebarOpen : ""}`}>
          <div className={styles.sideHeading}><span>{t("LOCATION")}</span><span className={styles.countryTag}>{place.country === "Morocco" ? "MA / MOROCCO" : place.country ?? "NORTH AFRICA"}</span></div>
          <div className={styles.searchWrap}><Search size={16}/><Input value={query} onChange={e => { setQuery(e.target.value); setSearchOpen(true); }} onFocus={() => setSearchOpen(true)} placeholder={t("Search North African cities…")} aria-label={t("Search North African cities…")}/><kbd>⌕</kbd></div>
          {searchOpen && query && <div className={styles.searchResults}>{filteredPlaces.length ? filteredPlaces.map(p => <button key={`${p.country}-${p.name}`} onClick={() => choosePlace(p)} className={styles.searchResult}><span>{p.name}</span><small>{p.country} · {p.region}</small></button>) : <div className={styles.noResults}>No North African city found</div>}</div>}
          <div className={styles.selectedPlace}><div className={styles.placePin}><MapIcon size={17}/></div><div className={styles.placeInfo}><strong>{place.name}</strong><span>{place.country ? place.country + " · " : ""}{place.region}</span></div><Button variant="ghost" size="icon-sm" onClick={() => mapRef.current?.fitBounds(NORTH_AFRICA_BOUNDS, { padding: 48, duration: 650 })} aria-label="Show all North Africa"><LocateFixed size={16}/></Button></div>
          <div className={styles.sideDivider}/>
          <div className={styles.sectionLabel}>MODEL DETAILS</div>
          <div className={styles.modelCard}><div className={styles.modelRow}><span>Forecast model</span><strong>{activeForecastModel.label}</strong></div><div className={styles.modelRow}><span>Grid spacing</span><strong>{activeForecastModel.resolution}</strong></div><div className={styles.modelRow}><span>Data status</span><strong className={styles.demoText}>{forecast ? "Live API data" : forecastQuery.isLoading ? "Loading…" : "Unavailable"}</strong></div><div className={styles.modelNote}>Point forecasts come from the selected global model via Open-Meteo. Map overlays use the ECMWF IFS grid only when the current run metadata confirms that variable and a matching forecast time are available.</div></div>
          <div className={styles.sidebarFooter}><span>NORTH AFRICA WX</span><span>v0.1 · PREVIEW</span></div>
        </aside>

        <div className={styles.mapArea} inert={menuOpen}>
          <div className={styles.weatherLayerPicker}>
            <button type="button" className={styles.weatherLayerTrigger} onClick={() => setLayerPickerOpen(open => !open)} aria-expanded={layerPickerOpen} aria-controls="weather-layer-options">
              <span className={styles.weatherLayerTriggerIcon}>{activeLayer.icon}</span>
              <span><small>{t("WEATHER LAYER")}</small><strong>{t(activeLayer.label)}</strong></span>
              <ChevronDown size={16} className={layerPickerOpen ? styles.layerChevronOpen : ""}/>
            </button>
            {layerPickerOpen && <div className={styles.weatherLayerMenu} id="weather-layer-options" role="group" aria-label="Choose weather layer">
              {layers.map(item => <button type="button" key={item.id} onClick={() => { setLayer(item.id); setLayerPickerOpen(false); setHour(0); setSelectedDay(null); }} className={layer === item.id ? styles.weatherLayerOptionActive : ""} aria-pressed={layer === item.id}>
                <span className={styles.weatherLayerOptionIcon}>{item.icon}</span><span>{t(item.label)}</span><small>{item.unit} · MAP</small>{layer === item.id && <span className={styles.weatherLayerCheck}>✓</span>}
              </button>)}
            </div>}
          </div>
          <div ref={mapNode} className={styles.mapCanvas} aria-label="Interactive map of Morocco"/>
          <MapLegendTimeline
            layer={activeLayer}
            hours={mapTimelineHours}
            selectedTime={forecast?.hourly.time[selectedForecastIndex]}
            darkMap={baseMapStyle === "satellite"}
            onSelectHour={(index, date) => {
              const dayIndices = forecast?.hourly.time
                .map((time, position) => time.slice(0, 10) === date ? position : -1)
                .filter(position => position >= 0) ?? [];
              setSelectedDay(date);
              setHour(Math.max(0, dayIndices.indexOf(index)));
              setLayerPickerOpen(false);
            }}
          />
          <div className={styles.weatherMapStamp} aria-live="polite">{weatherMapStatus}</div>
          <div className={styles.baseMapSwitcher} role="group" aria-label="Choose map style">
            <button type="button" className={baseMapStyle === "topographic" ? styles.baseMapActive : ""} aria-pressed={baseMapStyle === "topographic"} onClick={() => setBaseMapStyle("topographic")}>{t("Topo")}</button>
            <button type="button" className={baseMapStyle === "satellite" ? styles.baseMapActive : ""} aria-pressed={baseMapStyle === "satellite"} onClick={() => setBaseMapStyle("satellite")}>{t("Satellite")}</button>
            <button type="button" className={baseMapStyle === "street" ? styles.baseMapActive : ""} aria-pressed={baseMapStyle === "street"} onClick={() => setBaseMapStyle("street")}>{t("Street")}</button>
          </div>
        </div>

        <aside className={styles.detailPanel} id="weather-results">
          <div className={styles.panelHeader}>
            <div className={styles.locationHeading}>
              <span className={styles.panelEyebrow}>{t("LOCAL FORECAST · SELECT LOCATION")}</span>
              <div className={styles.locationTitleRow}><h1>{place.name}</h1><button type="button" className={styles.cityPickerToggle} onClick={() => { setCityPickerOpen(!cityPickerOpen); setQuery(""); }} aria-label="Choose forecast city" aria-expanded={cityPickerOpen}><ChevronDown size={17}/></button></div>
              <p>{place.region}</p>
              {place.name === "Your location" && <span className={styles.locationBadge}><Crosshair size={11}/> {t("DEVICE LOCATION")}</span>}
              {cityPickerOpen && <div className={styles.cityPickerMenu}>
                <div className={styles.cityPickerTop}><strong>Choose a place</strong><span>Morocco</span></div>
                <button type="button" className={styles.useLocationButton} onClick={requestLocation}><Crosshair size={15}/><span>Use my current location</span></button>
                <div className={styles.cityPickerSearch}><Search size={15}/><input value={query} onChange={e => setQuery(e.target.value)} placeholder="Search cities…" aria-label="Search forecast cities" autoFocus/></div>
                <div className={styles.cityPickerList}>{filteredPlaces.map(p => <button type="button" key={p.name} onClick={() => choosePlace(p)}><span>{p.name}</span><small>{p.country ? p.country + " · " : ""}{p.region}</small></button>)}</div>
                {locationError && <p className={styles.locationError}>{locationError}</p>}
              </div>}
              {!cityPickerOpen && locationError && <p className={styles.locationError}>{locationError}</p>}
            </div>
            <div className={styles.weatherGlyph}>{weatherIcon(forecast?.hourly.weather_code[selectedForecastIndex] ?? null, 29)}</div>
          </div>
          <div className={styles.currentReading}><div className={styles.readingMain}><span>{t(activeLayer.label).toUpperCase()}</span><strong>{displayValue}</strong><small>{forecast ? `${activeForecastModel.label} · ${formatForecastDateTime(forecast.hourly.time[selectedForecastIndex], forecast.timezone, clockFormat)}` : forecastQuery.isError ? "Forecast unavailable" : "Fetching model output…"}</small></div><div className={styles.readingMetrics}><div><Wind size={15}/><span>Wind</span><strong>{selectedWind == null ? "—" : windValue(selectedWind)}</strong></div><div><Droplets size={15}/><span>Rain</span><strong>{selectedRain == null ? "—" : rainValue(selectedRain)}</strong></div><div><Activity size={15}/><span>Gusts</span><strong>{selectedGust == null ? "—" : windValue(selectedGust)}</strong></div></div></div>
          <section className={styles.forecastExplorer} aria-label="Forecast explorer">
          <div className={styles.forecastHead}><div><span className={styles.panelEyebrow}>FORECAST EXPLORER</span><h2>Hourly outlook</h2></div><div style={{display:"flex",alignItems:"center",gap:6}}><div role="group" aria-label="Forecast detail level" style={{display:"flex",padding:3,border:"1px solid #294152",borderRadius:8,gap:3}}><button type="button" onClick={() => setForecastView("simple")} aria-pressed={forecastView === "simple"} style={{border:0,borderRadius:5,padding:"6px 8px",fontSize:10,background:forecastView === "simple" ? "#24485b" : "transparent",color:"#e4eef5"}}>Simple</button><button type="button" onClick={() => setForecastView("pro")} aria-pressed={forecastView === "pro"} style={{border:0,borderRadius:5,padding:"6px 8px",fontSize:10,background:forecastView === "pro" ? "#24485b" : "transparent",color:"#e4eef5"}}>Pro</button></div><span className={styles.demoPill}>{forecast ? activeForecastModel.label : "WAITING"}</span></div></div>
          <div className={styles.forecastDate}>{forecast ? `${selectedDay ? forecastLocalDate(selectedDay).toLocaleDateString([], { timeZone: "UTC", weekday: "long", month: "short", day: "numeric" }).toUpperCase() + " · " : ""}LOCAL TIME · ${forecast.timezone}` : "WAITING FOR MODEL DATA"}</div>
          <div role="status" aria-live="polite" style={{margin:"10px 0",padding:"10px 12px",border:"1px solid #294657",borderRadius:8,background:"#102432"}}><strong style={{display:"block",fontSize:10,letterSpacing:".08em",color:"#69c9d5",marginBottom:4}}>FORECAST INSIGHT · RULE-BASED</strong><span style={{fontSize:12,color:"#d9e6ee"}}>{forecastInsight}</span><small style={{display:"block",marginTop:5,fontSize:9,color:"#7894a7"}}>Derived from available hourly values for the selected model and forecast window; not an official warning.</small></div>
          {!selectedDay && forecastHours === 48 && forecast && <div className={styles.hourDayHeaders}><span>Day 1 · {forecast.hourly.time[hourIndices[0]]?.slice(0, 10)}</span><span>Day 2 · {forecast.hourly.time[hourIndices[24]]?.slice(0, 10) ?? forecast.hourly.time[hourIndices[0]]?.slice(0, 10)}</span></div>}
          <div className={styles.hourStrip}>{(selectedDay ? (() => { const matches = visibleHourIndices.map((index, position) => ({ index, position })).filter(({ index }) => ["00", "06", "12", "18"].includes(forecast?.hourly.time[index]?.slice(11, 13) ?? "")); return matches.length ? matches : visibleHourIndices.slice(0, 1).map((index, position) => ({ index, position })); })() : [0, 6, 12, 18, 24, 30, 36, 42].filter(i => i < forecastHours).map(position => ({ index: hourIndices[position], position }))).map(({ index, position }) => <button key={`${forecast?.hourly.time[index] ?? position}`} onClick={() => setHour(position)} className={`${styles.hourCell} ${hour === position ? styles.hourSelected : ""}`}><span>{selectedDay ? forecast && formatForecastTime(forecast.hourly.time[index], forecast.timezone, clockFormat) : hourLabels[position]}</span>{weatherIcon(forecast?.hourly.weather_code[index] ?? null)}<strong>{forecast?.hourly.temperature_2m[index] == null ? "—" : tempValue(forecast.hourly.temperature_2m[index]!)}</strong></button>)}</div>
          <div className={styles.timelineLabel}><span>{selectedDay ? "EXPLORE THIS DAY · 24 HOURS" : `MOVE THROUGH THE NEXT ${forecastHours} HOURS`}</span><strong>{forecast && visibleHourIndices[hour] != null ? formatForecastTime(forecast.hourly.time[visibleHourIndices[hour]], forecast.timezone, clockFormat, true) : "--"}</strong></div>
          <Slider min={0} max={Math.max(0, visibleHourIndices.length - 1)} step={1} value={[Math.min(hour, Math.max(0, visibleHourIndices.length - 1))]} onValueChange={v => setHour(v[0] ?? 0)} aria-label="Forecast hour" className={styles.timeSlider}/>
          <div className={styles.timeReadings}><span><CloudRain size={14}/> {t("Rain")} <strong>{selectedRain == null ? "—" : rainValue(selectedRain)}</strong></span><span><CloudSnow size={14}/> {t("Snow")} <strong>{selectedSnow == null ? "—" : `${selectedSnow.toFixed(1)} cm`}</strong></span><span><Wind size={14}/> {t("Wind")} <strong>{selectedWind == null ? "—" : windValue(selectedWind)}</strong></span></div>
          <section className={styles.precipChartPanel} aria-label={t("Hourly precipitation analysis")}>
            <div className={styles.precipChartHeading}><strong>{t("Hourly precipitation")}</strong><span>{t("FIRST 24 HOURS")} · {rainUnit === "in" ? "IN" : "MM"}</span></div>
            {precipitationChartRows.length && hasPrecipitationChartValues ? <div className={styles.precipBars} role="img" aria-label={"Hourly precipitation totals. Maximum in this view: " + rainValue(precipitationChartMax)}>
              {precipitationChartRows.map(row => <div className={styles.precipBarColumn} key={row.index} title={(forecast ? formatForecastTime(row.time, forecast.timezone, clockFormat) : row.time.slice(11, 16)) + " · " + (row.amount == null ? "Unavailable" : rainValue(row.amount))}>
                <div className={styles.precipBarTrack}><span style={{ height: Math.max((row.amount ?? 0) > 0 ? 4 : 0, (row.amount ?? 0) / precipitationChartMax * 100) + "%" }}/></div>
                <small>{forecast ? formatForecastTime(row.time, forecast.timezone, clockFormat) : row.time.slice(11, 13)}</small>
              </div>)}
            </div> : <p className={styles.precipChartEmpty}>{precipitationChartRows.length ? "Hourly precipitation values are unavailable for this forecast." : "Hourly precipitation data is loading."}</p>}
          </section>
           {forecastView === "pro" && forecast && <Meteogram
             times={visibleHourIndices.slice(0, 48).map(index => formatForecastTime(forecast.hourly.time[index], forecast.timezone, clockFormat, true))}
             temperature={visibleHourIndices.slice(0, 48).map(index => {
               const value = forecast.hourly.temperature_2m[index];
               return value == null ? null : temperatureUnit === "F" ? value * 9 / 5 + 32 : value;
             })}
             precipitation={visibleHourIndices.slice(0, 48).map(index => forecast.hourly.precipitation[index] ?? null)}
             cloudCover={visibleHourIndices.slice(0, 48).map(index => forecast.hourly.cloud_cover[index] ?? null)}
             windSpeed={visibleHourIndices.slice(0, 48).map(index => forecast.hourly.wind_speed_10m[index] ?? null)}
             windDirection={visibleHourIndices.slice(0, 48).map(index => forecast.hourly.wind_direction_10m[index] ?? null)}
             unitLabel={temperatureUnit === "F" ? "°F" : "°C"}
           />}
          <div className={styles.panelDivider}/>
          <div className={styles.forecastHead}><div><span className={styles.panelEyebrow}>EXTENDED</span><h2>{t("Next 5 days")}</h2></div><span className={styles.smallMuted}>{forecast ? activeForecastModel.label : "NO DATA"}</span></div>
          <div className={styles.dayList}>{dailyRows.length ? dailyRows.map(day => <button type="button" className={`${styles.dayRow} ${selectedDay === day.date ? styles.daySelected : ""}`} key={day.date} onClick={() => { setSelectedDay(day.date); setHour(0); }} aria-pressed={selectedDay === day.date} title={`View hourly forecast for ${day.date}`}><strong>{forecastLocalDate(day.date).toLocaleDateString([], { timeZone: "UTC", weekday: "short" })}</strong><span className={styles.dayIcon}>{weatherIcon(day.weatherCode ?? null, 17)}</span><span className={styles.dayCondition}>{(day.snow ?? 0) > 0 ? `${day.snow?.toFixed(1)} cm snow` : (day.rain ?? 0) >= 0.1 ? `${t(weatherCodeLabel(day.weatherCode))} · ${day.rain?.toFixed(1)} mm` : t(weatherCodeLabel(day.weatherCode))}</span><span className={styles.dayTemp}>{day.hi == null ? "—" : tempValue(day.hi)} <i>{day.lo == null ? "—" : tempValue(day.lo)}</i></span></button>) : <div className={styles.dayRow}><span>{forecastQuery.isError ? "Forecast unavailable" : "Loading forecast…"}</span></div>}</div>
           {dailyRows[0] && <div className={styles.modelNote}>Today · Sunrise {dailyRows[0].sunrise && forecast ? formatForecastTime(dailyRows[0].sunrise, forecast.timezone, clockFormat) : "—"} · Sunset {dailyRows[0].sunset && forecast ? formatForecastTime(dailyRows[0].sunset, forecast.timezone, clockFormat) : "—"} · Maximum UV {dailyRows[0].uvMax == null ? "—" : dailyRows[0].uvMax.toFixed(1)}{dailyRows[0].uvSource === "GFS fallback" ? " · GFS fallback" : ""}</div>}
          <div className={styles.panelFootnote}><span className={styles.infoMark}>i</span><span>{forecast ? "Live point forecasts are from the selected global model via Open-Meteo. The selected weather-map overlay uses ECMWF IFS grid data when its variable and valid time are available. It is a forecast, not live radar." : `Waiting for ${activeForecastModel.label} data. No sample values are being presented as a real forecast.`}</span></div>
          </section>
          <section className={styles.atmospherePanel} aria-label="Atmospheric diagnostics">
            <div className={styles.atmosphereHeading}><strong>{t("Atmospheric analysis")}</strong><span>{t("MODEL DIAGNOSTICS")}</span></div>
            <div className={styles.atmosphereGrid}>
              <div><span>{t("Sea-level pressure")}</span><strong>{selectedPressure == null ? "—" : `${Math.round(selectedPressure)} hPa`}</strong></div>
              <div><span>{t("Model terrain elevation")}</span><strong>{typeof forecast?.elevation === "number" ? `${Math.round(forecast.elevation)} m` : "—"}</strong><small>90 m DEM reference</small></div>
              <div><span>{t("Relative humidity")}</span><strong>{selectedHumidity == null ? "—" : `${Math.round(selectedHumidity)}%`}</strong></div>
              <div><span>{t("Dew point")}</span><strong>{selectedDewPoint == null ? "—" : `${selectedDewPoint.toFixed(1)} °C`}</strong></div>
              <div><span>UV index</span><strong>{selectedUvIndex == null ? "—" : selectedUvIndex.toFixed(1)}</strong></div>
              <div><span>CAPE</span><strong>{diagnosticText(selectedCape, value => `${Math.round(value)} J/kg`)}</strong><small>{selectedCape.source}</small></div>
              <div><span>CIN</span><strong>{diagnosticText(selectedCin, value => `${Math.round(value)} J/kg`)}</strong><small>{selectedCin.source}</small></div>
              <div><span>{t("Lifted index")}</span><strong>{diagnosticText(selectedLiftedIndex, value => `${value.toFixed(1)} K`)}</strong><small>{selectedLiftedIndex.source}</small></div>
              <div><span>{t("Freezing level")}</span><strong>{diagnosticText(selectedFreezingLevel, value => `${Math.round(value)} m`)}</strong><small>{selectedFreezingLevel.source}</small></div>
              <div><span>{t("Visibility")}</span><strong>{diagnosticText(selectedVisibility, value => `${(value / 1000).toFixed(1)} km`)}</strong><small>{selectedVisibility.source}</small></div>
            </div>
            <p>Point forecast diagnostics for the selected location and forecast hour. Each field shows its source; GFS fallback values come from a separate model and may differ from the selected primary forecast. CAPE and CIN indicate convective potential, not a guaranteed storm.</p>
          </section>
          {typeof forecast?.elevation === "number" && forecast.elevation >= 700 && <section className={styles.atmospherePanel} aria-label="Mountain weather intelligence">
            <div className={styles.atmosphereHeading}><strong>Mountain conditions</strong><span>HIGH-ELEVATION POINT GUIDANCE</span></div>
            <div className={styles.atmosphereGrid}>
              <div><span>Model terrain elevation</span><strong>{Math.round(forecast.elevation)} m</strong><small>90 m DEM reference</small></div>
              <div><span>Temperature</span><strong>{selectedTemp == null ? "—" : tempValue(selectedTemp)}</strong></div>
              <div><span>Snowfall rate</span><strong>{selectedSnow == null ? "—" : selectedSnow.toFixed(2) + " cm/h"}</strong></div>
              <div><span>Daily snowfall</span><strong>{(dailyRows.find(day => day.date === selectedDay) ?? dailyRows[0])?.snow == null ? "—" : ((dailyRows.find(day => day.date === selectedDay) ?? dailyRows[0])!.snow!.toFixed(1) + " cm")}</strong></div>
              <div><span>Freezing level</span><strong>{selectedFreezingLevel.value == null ? "—" : Math.round(selectedFreezingLevel.value) + " m"}</strong><small>{selectedFreezingLevel.source}</small></div>
              <div><span>Wind gusts</span><strong>{selectedGust == null ? "—" : windValue(selectedGust)}</strong></div>
              <div><span>Snow probability range</span><strong>{mountainSnowChanceRange}</strong><small>Across available ensemble systems</small></div>
            </div>
            <p>Point guidance for this selected location and hour. Elevation uses the provider's terrain model; snow probabilities are raw ensemble frequencies, not calibrated local probabilities. This is not a trail, avalanche or route-safety assessment.</p>
          </section>}
          <React.Suspense fallback={<section className={styles.atmospherePanel}>Loading upper-air analysis…</section>}><UpperAirPanel latitude={place.coords[1]} longitude={place.coords[0]} selectedTime={forecast?.hourly.time[selectedForecastIndex]} /></React.Suspense>
          <section ref={ensemblePanelRef} className={styles.ensemblePanel} aria-label="Ensemble forecast probabilities">
            <div className={styles.ensembleHeading}><strong>{t("Ensemble outlook")}</strong><span>{t("PROBABILISTIC GUIDANCE")}</span></div>
            <div className={styles.ensembleSubhead}>{forecast?.hourly.time[selectedForecastIndex] ? `Nearest ensemble time · ${formatForecastTime(forecast.hourly.time[selectedForecastIndex], forecast.timezone, clockFormat, true)}` : "Waiting for selected forecast time"}</div>
            {ensembleSpreadSummary.systems > 0 && <div className={styles.ensembleSpread}>
              <strong>Guidance spread · {ensembleSpreadSummary.systems} ensemble systems</strong>
              <span>Precipitation frequency range: {ensembleSpreadSummary.precipitationMin ?? "—"}–{ensembleSpreadSummary.precipitationMax ?? "—"}%</span>
              <span>Combined P10–P90 temperature envelope: {ensembleSpreadSummary.temperatureMin == null || ensembleSpreadSummary.temperatureMax == null ? "—" : Math.round(ensembleSpreadSummary.temperatureMin) + "–" + Math.round(ensembleSpreadSummary.temperatureMax) + "°C"}</span>
              <span>Inter-model median: {ensembleSpreadSummary.interModelMedian == null ? "—" : ensembleSpreadSummary.interModelMedian.toFixed(1) + "°C"} · IQR: {ensembleSpreadSummary.interModelIqr == null ? "—" : ensembleSpreadSummary.interModelIqr.toFixed(1) + "°C"} · flagged outliers: {ensembleSpreadSummary.outlierCount}</span>
              <small>Outlier flags identify model medians more than max(3°C, 1.5×IQR) from the inter-model median. No model is removed; this is a diagnostic, not proof that a forecast is wrong.</small>
            </div>}
            {!ensembleEnabled && <p className={styles.ensembleMessage}>Ensemble feeds load when this section comes into view, keeping initial map and forecast loading lighter.</p>}
            {ensembleEnabled && ensembleQuery.isLoading && !ensembleRows.length && <p className={styles.ensembleMessage}>Loading global ensemble guidance…</p>}
            {ensembleQuery.data && ensembleQuery.data.length < 7 && <p className={styles.ensembleMessage}>Partial ensemble coverage: {ensembleQuery.data.length} of 7 model feeds responded. Missing feeds are excluded from these results.</p>}
            {ensembleQuery.isError && !ensembleRows.length && <p className={styles.ensembleMessage}>Ensemble feeds are temporarily unavailable. The main forecast remains available.</p>}
            {ensembleEnabled && !ensembleQuery.isLoading && !ensembleRows.length && !ensembleQuery.isError && <p className={styles.ensembleMessage}>No matching ensemble time is available for this hour.</p>}
            <div className={styles.ensembleModels}>
              {ensembleRows.map(model => {
                const temperatureBand = model.temperatureLow == null || model.temperatureHigh == null
                  ? "—"
                  : `${Math.round(temperatureUnit === "F" ? model.temperatureLow * 9 / 5 + 32 : model.temperatureLow)}–${Math.round(temperatureUnit === "F" ? model.temperatureHigh * 9 / 5 + 32 : model.temperatureHigh)}°${temperatureUnit}`;
                const chance = (value: number | null) => value == null ? "—" : `${value}%`;
                return <article className={styles.ensembleModel} key={model.id}>
                  <div className={styles.ensembleModelTitle}><strong>{model.label}</strong><span>{model.members} scenarios</span>{model.temperatureOutlier && <span style={{ color: "#f0bf65", fontSize: 9, fontWeight: 700 }}>TEMPERATURE OUTLIER</span>}{model.timeOffsetMinutes !== 0 && <small>Time offset {model.timeOffsetMinutes > 0 ? "+" : ""}{model.timeOffsetMinutes} min</small>}</div>
                  <div className={styles.ensembleStats}>
                    <div><span>{t("Precipitation · selected hour")}</span><strong>{chance(model.precipitationChance)}</strong></div>
                    <div><span>{t("Snow · selected hour")}</span><strong>{chance(model.snowChance)}</strong></div>
                    <div><span>{t("Below 0°C · selected hour")}</span><strong>{chance(model.freezingChance)}</strong></div>
                    <div><span>Temperature · P10–P90</span><strong>{temperatureBand}</strong></div>
                    <div><span>Rain next 24h · ≥1 mm</span><strong>{chance(model.rain24hChance1)}</strong></div>
                    <div><span>Rain next 24h · ≥10 mm</span><strong>{chance(model.rain24hChance10)}</strong></div>
                    <div><span>Rain next 72h · ≥10 mm</span><strong>{chance(model.rain72hChance10)}</strong></div>
                    <div><span>Snow next 24h · ≥1 cm</span><strong>{chance(model.snow24hChance1)}</strong></div>
                    <div><span>Snow next 72h · ≥5 cm</span><strong>{chance(model.snow72hChance5)}</strong></div>
                    <div><span>Rain 24h · P10–P90</span><strong>{model.rain24hRange ? String(model.rain24hRange) + " mm" : "—"}</strong></div>
                    <div><span>Snow 24h · P10–P90</span><strong>{model.snow24hRange ? String(model.snow24hRange) + " cm" : "—"}</strong></div>
                  </div>
                </article>;
              })}
            </div>
            <p className={styles.ensembleFootnote}>Percentages are raw member frequencies, not locally calibrated probabilities. Accumulation probabilities use complete 24- or 72-hour member windows from the selected forecast hour; incomplete windows are omitted. P10–P90 shows the central 80% range. Source: Open-Meteo ensemble data.</p>
          </section>
          <React.Suspense fallback={<section className={styles.atmospherePanel}>Loading forecast verification…</section>}><ForecastAccuracy key={`${place.coords[1]}-${place.coords[0]}`} latitude={place.coords[1]} longitude={place.coords[0]} locationName={place.name} /></React.Suspense>
          <React.Suspense fallback={<section className={styles.atmospherePanel}>Loading model comparison…</section>}><ModelComparison key={`${place.coords[1]}-${place.coords[0]}`} latitude={place.coords[1]} longitude={place.coords[0]} selectedTime={forecast?.hourly.time[selectedForecastIndex]} /></React.Suspense>
          <React.Suspense fallback={<section className={styles.atmospherePanel}>Loading air-quality guidance…</section>}><AirQualityPanel key={`${place.coords[1]}-${place.coords[0]}`} latitude={place.coords[1]} longitude={place.coords[0]} /></React.Suspense>
          <React.Suspense fallback={<section className={styles.atmospherePanel}>Loading advanced weather intelligence…</section>}>
          <AdvancedOutlook
            key={`advanced-${place.coords[1]}-${place.coords[0]}`}
            point={{ latitude: place.coords[1], longitude: place.coords[0], name: place.name, elevation: forecast?.elevation }}
            selectedTime={forecast?.hourly.time[selectedForecastIndex]}
            timezone={forecast?.timezone}
            cape={selectedCape.value}
            cin={selectedCin.value}
            liftedIndex={selectedLiftedIndex.value}
            freezingLevel={selectedFreezingLevel.value}
            rain={selectedRain}
            gust={selectedGust}
          />
          </React.Suspense>

          <React.Suspense fallback={<section className={styles.atmospherePanel}>Loading historical climate centre…</section>}><HistoricalClimatePanel latitude={place.coords[1]} longitude={place.coords[0]} locationName={place.name} /></React.Suspense>
          <React.Suspense fallback={<section className={styles.atmospherePanel}>Loading national weather monitor…</section>}><NationalWeatherPanel locations={northAfricaLocations.map(item => ({ name: item.name, region: item.region, country: item.country ?? "Morocco", latitude: item.coords[1], longitude: item.coords[0] }))} /></React.Suspense>
          <div className={styles.locationStatusLine}><Crosshair size={13}/><span>{place.name === "Your location" ? t("Forecast for your device location") : locationStatus}</span><button type="button" onClick={requestLocation}>{t("Locate me")}</button></div>
          <div className={styles.panelDivider}/>
          {place.country === "Morocco" && <>
          <section className={styles.weatherWatch} aria-label="Morocco official observation network">
            <div className={styles.watchHeading}><strong>Morocco observation network</strong><span>DGM · PUBLISHED NETWORK OVERVIEW</span></div>
            <div className={styles.dgmSummary}><strong>National observation infrastructure</strong><p>The DGM describes 48 staffed synoptic stations, 156 automatic stations, 7 weather radars and 8 lightning-detection sensors. These are network totals, not live readings in this app.</p></div>
            <a className={styles.dgmLink} href="https://www.marocmeteo.ma/fr/observation" target="_blank" rel="noopener noreferrer">Open official DGM observation information ↗</a>
            <small>Morocco WX does not currently have an authorized live station-data feed. Model forecasts and official station observations remain separate.</small>
          </section>
          <section className={styles.weatherWatch} aria-label="Official DGM weather warnings">
            <div className={styles.watchHeading}><strong>{t("Official Morocco weather alerts")}</strong><span>DGM · OFFICIAL SOURCE</span></div>
            <div className={styles.dgmStatus}><strong>Live source · open official bulletin</strong><span>Not mirrored or cached by Morocco WX</span></div>
            <div className={styles.dgmSummary}><strong>Current alert status is not independently available inside this app</strong><p>The DGM vigilance page requires its own live JavaScript service. A candidate feed path has been mentioned publicly, but its response format, browser access, update semantics and reuse permission are not verified. This panel therefore does not consume it or guess current province alerts.</p></div>
            <div className={styles.dgmLevels}><strong>Official vigilance levels</strong><span><i className={styles.levelGreen}/> Green — No particular risk</span><span><i className={styles.levelYellow}/> Yellow — Locally hazardous conditions possible</span><span><i className={styles.levelOrange}/> Orange — Significant danger; increased monitoring</span><span><i className={styles.levelRed}/> Red — Extreme danger; urgent public information</span></div>
            <a className={styles.dgmLink} href="https://www.marocmeteo.ma/fr/vigilance/generale" target="_blank" rel="noopener noreferrer">{t("Open live DGM general vigilance ↗")}</a>
            <small>Official source: Direction Générale de la Météorologie. Its guidance says vigilance covers the next 24–48 hours and is prepared at least three times daily (06:00, 10:00 and 16:00), with updates when conditions change.</small>
          </section>
          </>}
          
        </aside>
      </section>
      {(settingsOpen || helpOpen) && <div className={styles.modalBackdrop} onMouseDown={e => { if (e.target === e.currentTarget) { setSettingsOpen(false); setHelpOpen(false); } }}><section className={styles.modalPanel} role="dialog" aria-modal="true" aria-label={settingsOpen ? "Weather settings" : "Help and guide"}><div className={styles.modalHeader}><div><span className={styles.panelEyebrow}>NORTH AFRICA WX · {settingsOpen ? "PREFERENCES" : "QUICK GUIDE"}</span><h2>{settingsOpen ? t("Settings") : t("How it works")}</h2></div><Button variant="ghost" size="icon" onClick={() => { setSettingsOpen(false); setHelpOpen(false); }} aria-label="Close"><X size={18}/></Button></div>
        {settingsOpen ? <div className={styles.settingsContent}><div className={styles.settingRow}><div><strong>{t("Language")}</strong><small>{t("Choose the interface language")}</small></div><Select value={language} onValueChange={v => setLanguage(v as AppLanguage)}><SelectTrigger className={styles.settingSelect}><SelectValue/></SelectTrigger><SelectContent>{languageOptions.map(option => <SelectItem key={option.value} value={option.value}>{option.nativeLabel}{option.beta ? " · Beta" : ""}</SelectItem>)}</SelectContent></Select></div><div className={styles.settingRow}><div><strong>{t("Forecast model")}</strong><small>{t("All options below have global coverage including Morocco")}</small></div><Select value={forecastModel} onValueChange={v => { setForecastModel(v as ForecastModel); setHour(0); setSelectedDay(null); }}><SelectTrigger className={styles.settingSelect}><SelectValue/></SelectTrigger><SelectContent>{forecastModels.map(model => <SelectItem key={model.id} value={model.id}>{model.label} · {model.resolution}</SelectItem>)}</SelectContent></Select></div><div className={styles.settingNote}>{activeForecastModel.description}. Model outputs can differ; compare forecasts rather than assuming one is always best.</div><div className={styles.settingRow}><div><strong>{t("Appearance")}</strong><small>{t("Choose the most comfortable display")}</small></div><Select value={theme} onValueChange={v => setTheme(v as "dark" | "light")}><SelectTrigger className={styles.settingSelect}><SelectValue/></SelectTrigger><SelectContent><SelectItem value="dark">{t("Dark · easy on the eyes")}</SelectItem><SelectItem value="light">{t("Light · daylight")}</SelectItem></SelectContent></Select></div><div className={styles.settingRow}><div><strong>{t("Temperature")}</strong><small>{t("Choose how temperatures are displayed")}</small></div><Select value={temperatureUnit} onValueChange={v => setTemperatureUnit(v as "C" | "F")}><SelectTrigger className={styles.settingSelect}><SelectValue/></SelectTrigger><SelectContent><SelectItem value="C">Celsius °C</SelectItem><SelectItem value="F">Fahrenheit °F</SelectItem></SelectContent></Select></div><div className={styles.settingRow}><div><strong>{t("Wind speed")}</strong><small>{t("Measurement for wind readings")}</small></div><Select value={windUnit} onValueChange={v => setWindUnit(v as "kmh" | "mph" | "ms")}><SelectTrigger className={styles.settingSelect}><SelectValue/></SelectTrigger><SelectContent><SelectItem value="kmh">km/h</SelectItem><SelectItem value="mph">mph</SelectItem><SelectItem value="ms">m/s</SelectItem></SelectContent></Select></div><div className={styles.settingRow}><div><strong>{t("Precipitation")}</strong><small>{t("Precipitation amount units")}</small></div><Select value={rainUnit} onValueChange={v => setRainUnit(v as "mm" | "in")}><SelectTrigger className={styles.settingSelect}><SelectValue/></SelectTrigger><SelectContent><SelectItem value="mm">Millimetres (mm)</SelectItem><SelectItem value="in">Inches (in)</SelectItem></SelectContent></Select></div><div className={styles.settingRow}><div><strong>{t("Clock format")}</strong><small>{t("Local forecast time display")}</small></div><Select value={clockFormat} onValueChange={v => setClockFormat(v as "24" | "12")}><SelectTrigger className={styles.settingSelect}><SelectValue/></SelectTrigger><SelectContent><SelectItem value="24">24-hour</SelectItem><SelectItem value="12">12-hour</SelectItem></SelectContent></Select></div><div className={styles.settingRow}><div><strong>{t("Forecast timeline")}</strong><small>{t("How many upcoming hours to explore")}</small></div><Select value={String(forecastHours)} onValueChange={v => { setForecastHours(Number(v) as 24 | 48); setHour(0); }}><SelectTrigger className={styles.settingSelect}><SelectValue/></SelectTrigger><SelectContent><SelectItem value="24">24 hours</SelectItem><SelectItem value="48">48 hours</SelectItem></SelectContent></Select></div><Button variant="outline" className={styles.resetSettings} onClick={() => { setLanguage("en"); setForecastModel("ecmwf_ifs_hres"); setTheme("dark"); setTemperatureUnit("C"); setWindUnit("kmh"); setRainUnit("mm"); setClockFormat("24"); setForecastHours(48); setHour(0); setSelectedDay(null); setLayer("temperature"); setBaseMapStyle("topographic"); }}>{t("Reset all preferences")}</Button><div className={styles.settingNote}>Location access is requested by your browser. Your coordinates are sent to Open-Meteo to fetch the forecast and are not saved by Morocco WX; choose a city manually any time.</div></div> : <div className={styles.helpContent}><article><span>01</span><div><strong>{t("Choose a North African city")}</strong><p>{t("Choose a location below the map using the location selector or search for a city in any of the six supported countries. All results update to that exact point.")}</p></div></article><article><span>02</span><div><strong>{t("Explore the forecast timeline")}</strong><p>{t("Drag the hourly slider or tap one of the hour shortcuts. Rain, snow, wind and the selected weather value update for that forecast time.")}</p></div></article><article><span>03</span><div><strong>{t("Switch weather layers")}</strong><p>{t("Choose a weather layer from the button above the map. The detailed point forecast below updates to the selected variable. Only layers with a verified gridded feed are drawn over the map.")}</p></div></article><article><span>04</span><div><strong>{t("Change the map")}</strong><p>{t("The geographic background can switch between topographic, satellite and street maps. Tap anywhere in the North Africa coverage area to load a point forecast.")}</p></div></article><article><span>05</span><div><strong>{t("Understand the data")}</strong><p>Point forecasts are fetched from the selected global model through Open-Meteo. Forecasts are model estimates, not guarantees. The Temperature, Rain, Wind, Snowfall and Cloud layers use ECMWF IFS gridded overlays only when the current run metadata advertises the selected variable and a matching valid time. If a grid is unavailable, the map reports that clearly rather than substituting point data. The timeline is a forecast, not live radar. Timestamps show forecast valid times; the current provider response does not expose a reliable model initialization time.</p></div></article><div className={styles.helpSource}>MODEL: {activeForecastModel.label} · POINT FORECAST DATA · NORTH AFRICA COVERAGE</div></div>}
      </section></div>}
      <footer className={styles.footer}><span>© NORTH AFRICA WX</span><span>MAP TILES © ESRI · MAP DATA ATTRIBUTION IN MAP</span><span>REGION BOUNDARIES © OPENSTREETMAP CONTRIBUTORS · ODbL</span><span>{activeForecastModel.label} · LIVE POINT FORECASTS · OPEN-METEO</span></footer>
    </main>
  );
}