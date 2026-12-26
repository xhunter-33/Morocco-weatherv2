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
import ForecastAccuracy from "../components/ForecastAccuracy";
import ModelComparison from "../components/ModelComparison";
import AirQualityPanel from "../components/AirQualityPanel";
import UpperAirPanel from "../components/UpperAirPanel";
import MapLegendTimeline from "../components/MapLegendTimeline";
import { languageOptions, translate, type AppLanguage } from "../helpers/i18n";

type Layer = "temperature" | "precipitation" | "wind" | "snow" | "clouds";
type Place = { name: string; region: string; coords: [number, number]; temp: number; rain: number; wind: number; snow: number; condition: string };

const moroccoLocations: Place[] = [
  { name: "Marrakech", region: "Marrakech-Safi", coords: [-7.99, 31.63], temp: 0, rain: 0, wind: 0, snow: 0, condition: "" },
  { name: "Agadir", region: "Souss-Massa", coords: [-9.60, 30.43], temp: 0, rain: 0, wind: 0, snow: 0, condition: "" },
  { name: "Casablanca", region: "Casablanca-Settat", coords: [-7.59, 33.57], temp: 0, rain: 0, wind: 0, snow: 0, condition: "" },
  { name: "Tangier", region: "Tanger-Tétouan-Al Hoceïma", coords: [-5.81, 35.76], temp: 0, rain: 0, wind: 0, snow: 0, condition: "" },
  { name: "Fes", region: "Fès-Meknès", coords: [-5.00, 34.03], temp: 0, rain: 0, wind: 0, snow: 0, condition: "" },
  { name: "Rabat", region: "Rabat-Salé-Kénitra", coords: [-6.84, 34.02], temp: 0, rain: 0, wind: 0, snow: 0, condition: "" },
  { name: "Essaouira", region: "Marrakech-Safi", coords: [-9.77, 31.51], temp: 0, rain: 0, wind: 0, snow: 0, condition: "" },
  { name: "Ouarzazate", region: "Drâa-Tafilalet", coords: [-6.91, 30.92], temp: 0, rain: 0, wind: 0, snow: 0, condition: "" },
  { name: "Chefchaouen", region: "Tanger-Tétouan-Al Hoceïma", coords: [-5.27, 35.17], temp: 0, rain: 0, wind: 0, snow: 0, condition: "" },
  { name: "Meknes", region: "Fès-Meknès", coords: [-5.55, 33.89], temp: 0, rain: 0, wind: 0, snow: 0, condition: "" },
  { name: "Tetouan", region: "Tanger-Tétouan-Al Hoceïma", coords: [-5.37, 35.57], temp: 0, rain: 0, wind: 0, snow: 0, condition: "" },
  { name: "El Jadida", region: "Casablanca-Settat", coords: [-8.50, 33.25], temp: 0, rain: 0, wind: 0, snow: 0, condition: "" },
  { name: "Safi", region: "Marrakech-Safi", coords: [-9.24, 32.30], temp: 0, rain: 0, wind: 0, snow: 0, condition: "" },
  { name: "Oujda", region: "Oriental", coords: [-1.91, 34.68], temp: 0, rain: 0, wind: 0, snow: 0, condition: "" },
  { name: "Nador", region: "Oriental", coords: [-2.93, 35.17], temp: 0, rain: 0, wind: 0, snow: 0, condition: "" },
  { name: "Al Hoceima", region: "Tanger-Tétouan-Al Hoceïma", coords: [-3.93, 35.25], temp: 0, rain: 0, wind: 0, snow: 0, condition: "" },
  { name: "Kenitra", region: "Rabat-Salé-Kénitra", coords: [-6.58, 34.26], temp: 0, rain: 0, wind: 0, snow: 0, condition: "" },
  { name: "Settat", region: "Casablanca-Settat", coords: [-7.62, 33.00], temp: 0, rain: 0, wind: 0, snow: 0, condition: "" },
  { name: "Beni Mellal", region: "Béni Mellal-Khénifra", coords: [-6.35, 32.34], temp: 0, rain: 0, wind: 0, snow: 0, condition: "" },
  { name: "Ifrane", region: "Fès-Meknès · Middle Atlas", coords: [-5.11, 33.53], temp: 0, rain: 0, wind: 0, snow: 0, condition: "" },
  { name: "Midelt", region: "Drâa-Tafilalet", coords: [-4.74, 32.68], temp: 0, rain: 0, wind: 0, snow: 0, condition: "" },
  { name: "Errachidia", region: "Drâa-Tafilalet", coords: [-4.43, 31.93], temp: 0, rain: 0, wind: 0, snow: 0, condition: "" },
  { name: "Merzouga", region: "Drâa-Tafilalet · Sahara", coords: [-4.01, 31.10], temp: 0, rain: 0, wind: 0, snow: 0, condition: "" },
  { name: "Zagora", region: "Drâa-Tafilalet", coords: [-5.84, 30.33], temp: 0, rain: 0, wind: 0, snow: 0, condition: "" },
  { name: "Tinghir", region: "Drâa-Tafilalet", coords: [-5.53, 31.51], temp: 0, rain: 0, wind: 0, snow: 0, condition: "" },
  { name: "Taroudant", region: "Souss-Massa", coords: [-8.88, 30.47], temp: 0, rain: 0, wind: 0, snow: 0, condition: "" },
  { name: "Tiznit", region: "Souss-Massa", coords: [-9.73, 29.70], temp: 0, rain: 0, wind: 0, snow: 0, condition: "" },
  { name: "Sidi Ifni", region: "Guelmim-Oued Noun", coords: [-10.17, 29.38], temp: 0, rain: 0, wind: 0, snow: 0, condition: "" },
  { name: "Dakhla", region: "Dakhla-Oued Ed-Dahab", coords: [-15.96, 23.71], temp: 0, rain: 0, wind: 0, snow: 0, condition: "" },
  { name: "Laayoune", region: "Laâyoune-Sakia El Hamra", coords: [-13.20, 27.15], temp: 0, rain: 0, wind: 0, snow: 0, condition: "" },
  { name: "Guelmim", region: "Guelmim-Oued Noun", coords: [-10.06, 28.99], temp: 0, rain: 0, wind: 0, snow: 0, condition: "" },
  { name: "Asilah", region: "Tanger-Tétouan-Al Hoceïma", coords: [-6.03, 35.47], temp: 0, rain: 0, wind: 0, snow: 0, condition: "" },
  { name: "Larache", region: "Tanger-Tétouan-Al Hoceïma", coords: [-6.16, 35.19], temp: 0, rain: 0, wind: 0, snow: 0, condition: "" },
  { name: "Taza", region: "Fès-Meknès", coords: [-4.01, 34.21], temp: 0, rain: 0, wind: 0, snow: 0, condition: "" },
  { name: "Khouribga", region: "Béni Mellal-Khénifra", coords: [-6.91, 32.88], temp: 0, rain: 0, wind: 0, snow: 0, condition: "" },
  { name: "Mohammedia", region: "Casablanca-Settat", coords: [-7.39, 33.69], temp: 0, rain: 0, wind: 0, snow: 0, condition: "" },
  { name: "Azrou", region: "Fès-Meknès · Middle Atlas", coords: [-5.22, 33.43], temp: 0, rain: 0, wind: 0, snow: 0, condition: "" },
  { name: "Imlil", region: "Marrakech-Safi · High Atlas", coords: [-7.92, 31.14], temp: 0, rain: 0, wind: 0, snow: 0, condition: "" },
  { name: "Oukaimeden", region: "Marrakech-Safi · High Atlas", coords: [-7.86, 31.20], temp: 0, rain: 0, wind: 0, snow: 0, condition: "" },
  { name: "Azemmour", region: "Casablanca-Settat", coords: [-8.34, 33.29], temp: 0, rain: 0, wind: 0, snow: 0, condition: "" },
];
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
  { id: "ncep_gfs_global", label: "NOAA GFS", resolution: "~22 km", description: "Global · independent US model" },
  { id: "icon_global", label: "DWD ICON Global", resolution: "~13 km", description: "Global · German model" },
  { id: "ukmo_global_deterministic_10km", label: "UKMO Global", resolution: "10 km", description: "Global · UK Met Office" },
  { id: "ecmwf_aifs025_single", label: "ECMWF AIFS", resolution: "~28 km", description: "Global · AI forecast" },
  { id: "cma_grapes_global", label: "CMA GRAPES", resolution: "~15 km", description: "Global · Chinese model" },
];
const MOROCCO_BOUNDS: [[number, number], [number, number]] = [[-16.5, 23.2], [-1.0, 36.1]];
// Coarse supported-area outline, used as a geographic guard rather than a cadastral border.
const MOROCCO_COVERAGE_POLYGON: [number, number][] = [
  [-17.2, 21.0], [-17.2, 23.3], [-17.2, 24.2], [-16.5, 26.0],
  [-13.4, 27.2], [-12.0, 28.0], [-11.0, 29.0], [-10.2, 29.5],
  [-10.0, 30.5], [-10.0, 31.5], [-9.5, 32.3], [-8.7, 33.25],
  [-7.8, 33.6], [-7.0, 34.05], [-6.2, 35.5], [-5.95, 35.8],
  [-5.3, 36.0], [-4.8, 35.2], [-4.0, 35.35], [-3.0, 35.4],
  [-2.0, 35.3], [-1.0, 34.8], [-1.0, 32.0], [-2.4, 30.0],
  [-3.8, 28.0], [-5.5, 26.0], [-8.0, 24.0], [-10.5, 22.0],
  [-13.0, 21.0], [-17.2, 21.0],
];
function isWithinMoroccoCoverage(longitude: number, latitude: number): boolean {
  if (!Number.isFinite(longitude) || !Number.isFinite(latitude)) return false;
  let inside = false;
  for (let i = 0, j = MOROCCO_COVERAGE_POLYGON.length - 1; i < MOROCCO_COVERAGE_POLYGON.length; j = i++) {
    const [xi, yi] = MOROCCO_COVERAGE_POLYGON[i];
    const [xj, yj] = MOROCCO_COVERAGE_POLYGON[j];
    const crosses = (yi > latitude) !== (yj > latitude) &&
      longitude < ((xj - xi) * (latitude - yi)) / ((yj - yi) || Number.EPSILON) + xi;
    if (crosses) inside = !inside;
  }
  return inside;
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
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: timezone, year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23",
  }).formatToParts(new Date(naiveUtc));
  const part = (type: string) => Number(parts.find(item => item.type === type)?.value ?? 0);
  const representedUtc = Date.UTC(part("year"), part("month") - 1, part("day"), part("hour"), part("minute"), part("second"));
  return naiveUtc - (representedUtc - naiveUtc);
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
  const [place, setPlace] = useState<Place>(moroccoLocations.find(p => p.name === "Casablanca") ?? moroccoLocations[0]);
  const [cityPickerOpen, setCityPickerOpen] = useState(false);
  const [locationStatus, setLocationStatus] = useState("Finding your location…");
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
    if (typeof window === "undefined") return "en";
    const saved = window.localStorage.getItem("morocco-wx-language");
    return languageOptions.some(option => option.value === saved) ? saved as AppLanguage : "en";
  });
  const t = (key: string) => translate(language, key);
  useEffect(() => {
    const selected = languageOptions.find(option => option.value === language)!;
    document.documentElement.lang = language;
    document.documentElement.dir = selected.dir;
    document.documentElement.dataset.language = language;
    window.localStorage.setItem("morocco-wx-language", language);
  }, [language]);
  const [temperatureUnit, setTemperatureUnit] = useState<"C" | "F">("C");
  const [windUnit, setWindUnit] = useState<"kmh" | "mph" | "ms">("kmh");
  const [rainUnit, setRainUnit] = useState<"mm" | "in">("mm");
  const [clockFormat, setClockFormat] = useState<"24" | "12">("24");
  const [theme, setTheme] = useState<"dark" | "light">(() => typeof window !== "undefined" && window.localStorage.getItem("morocco-wx-theme") === "light" ? "light" : "dark");
  useEffect(() => { if (typeof window !== "undefined") window.localStorage.setItem("morocco-wx-theme", theme); }, [theme]);
  const [forecastHours, setForecastHours] = useState<24 | 48>(48);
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
  const currentLocalHour = forecast ? new Date().toLocaleString("sv-SE", { timeZone: forecast.timezone }).replace(" ", "T").slice(0, 13) : "";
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
  const hourLabels = useMemo(() => visibleHourIndices.map(i => {
    if (!forecast) return "--:--";
    const [hours, minutes] = forecast.hourly.time[i].slice(11, 16).split(":").map(Number);
    if (clockFormat === "24") return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`;
    return `${hours % 12 || 12}:${String(minutes).padStart(2, "0")} ${hours >= 12 ? "PM" : "AM"}`;
  }), [visibleHourIndices, forecast?.hourly.time, clockFormat]);
  const selectedForecastIndex = visibleHourIndices[hour] ?? 0;
  const ensembleRows = useMemo(() => {
    const targetTime = forecast?.hourly.time[selectedForecastIndex];
    if (!targetTime || !ensembleQuery.data?.length) return [];
    const targetMs = Date.parse(targetTime);
    return ensembleQuery.data.map(dataset => {
      let nearestIndex = 0;
      let nearestGap = Number.POSITIVE_INFINITY;
      dataset.hourly.time.forEach((time, index) => {
        const gap = Math.abs(Date.parse(time) - targetMs);
        if (gap < nearestGap) { nearestGap = gap; nearestIndex = index; }
      });
      if (nearestGap > 6 * 60 * 60 * 1000) return null;
      const memberSeries = (variable: string) => Object.entries(dataset.hourly)
        .filter(([key, values]) => new RegExp(`^${variable}_member\\d+import React, { useEffect, useMemo, useRef, useState } from "react";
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
import ForecastAccuracy from "../components/ForecastAccuracy";
import ModelComparison from "../components/ModelComparison";
import AirQualityPanel from "../components/AirQualityPanel";
import UpperAirPanel from "../components/UpperAirPanel";
import MapLegendTimeline from "../components/MapLegendTimeline";
import { languageOptions, translate, type AppLanguage } from "../helpers/i18n";

type Layer = "temperature" | "precipitation" | "wind" | "snow" | "clouds";
type Place = { name: string; region: string; coords: [number, number]; temp: number; rain: number; wind: number; snow: number; condition: string };

const moroccoLocations: Place[] = [
  { name: "Marrakech", region: "Marrakech-Safi", coords: [-7.99, 31.63], temp: 0, rain: 0, wind: 0, snow: 0, condition: "" },
  { name: "Agadir", region: "Souss-Massa", coords: [-9.60, 30.43], temp: 0, rain: 0, wind: 0, snow: 0, condition: "" },
  { name: "Casablanca", region: "Casablanca-Settat", coords: [-7.59, 33.57], temp: 0, rain: 0, wind: 0, snow: 0, condition: "" },
  { name: "Tangier", region: "Tanger-Tétouan-Al Hoceïma", coords: [-5.81, 35.76], temp: 0, rain: 0, wind: 0, snow: 0, condition: "" },
  { name: "Fes", region: "Fès-Meknès", coords: [-5.00, 34.03], temp: 0, rain: 0, wind: 0, snow: 0, condition: "" },
  { name: "Rabat", region: "Rabat-Salé-Kénitra", coords: [-6.84, 34.02], temp: 0, rain: 0, wind: 0, snow: 0, condition: "" },
  { name: "Essaouira", region: "Marrakech-Safi", coords: [-9.77, 31.51], temp: 0, rain: 0, wind: 0, snow: 0, condition: "" },
  { name: "Ouarzazate", region: "Drâa-Tafilalet", coords: [-6.91, 30.92], temp: 0, rain: 0, wind: 0, snow: 0, condition: "" },
  { name: "Chefchaouen", region: "Tanger-Tétouan-Al Hoceïma", coords: [-5.27, 35.17], temp: 0, rain: 0, wind: 0, snow: 0, condition: "" },
  { name: "Meknes", region: "Fès-Meknès", coords: [-5.55, 33.89], temp: 0, rain: 0, wind: 0, snow: 0, condition: "" },
  { name: "Tetouan", region: "Tanger-Tétouan-Al Hoceïma", coords: [-5.37, 35.57], temp: 0, rain: 0, wind: 0, snow: 0, condition: "" },
  { name: "El Jadida", region: "Casablanca-Settat", coords: [-8.50, 33.25], temp: 0, rain: 0, wind: 0, snow: 0, condition: "" },
  { name: "Safi", region: "Marrakech-Safi", coords: [-9.24, 32.30], temp: 0, rain: 0, wind: 0, snow: 0, condition: "" },
  { name: "Oujda", region: "Oriental", coords: [-1.91, 34.68], temp: 0, rain: 0, wind: 0, snow: 0, condition: "" },
  { name: "Nador", region: "Oriental", coords: [-2.93, 35.17], temp: 0, rain: 0, wind: 0, snow: 0, condition: "" },
  { name: "Al Hoceima", region: "Tanger-Tétouan-Al Hoceïma", coords: [-3.93, 35.25], temp: 0, rain: 0, wind: 0, snow: 0, condition: "" },
  { name: "Kenitra", region: "Rabat-Salé-Kénitra", coords: [-6.58, 34.26], temp: 0, rain: 0, wind: 0, snow: 0, condition: "" },
  { name: "Settat", region: "Casablanca-Settat", coords: [-7.62, 33.00], temp: 0, rain: 0, wind: 0, snow: 0, condition: "" },
  { name: "Beni Mellal", region: "Béni Mellal-Khénifra", coords: [-6.35, 32.34], temp: 0, rain: 0, wind: 0, snow: 0, condition: "" },
  { name: "Ifrane", region: "Fès-Meknès · Middle Atlas", coords: [-5.11, 33.53], temp: 0, rain: 0, wind: 0, snow: 0, condition: "" },
  { name: "Midelt", region: "Drâa-Tafilalet", coords: [-4.74, 32.68], temp: 0, rain: 0, wind: 0, snow: 0, condition: "" },
  { name: "Errachidia", region: "Drâa-Tafilalet", coords: [-4.43, 31.93], temp: 0, rain: 0, wind: 0, snow: 0, condition: "" },
  { name: "Merzouga", region: "Drâa-Tafilalet · Sahara", coords: [-4.01, 31.10], temp: 0, rain: 0, wind: 0, snow: 0, condition: "" },
  { name: "Zagora", region: "Drâa-Tafilalet", coords: [-5.84, 30.33], temp: 0, rain: 0, wind: 0, snow: 0, condition: "" },
  { name: "Tinghir", region: "Drâa-Tafilalet", coords: [-5.53, 31.51], temp: 0, rain: 0, wind: 0, snow: 0, condition: "" },
  { name: "Taroudant", region: "Souss-Massa", coords: [-8.88, 30.47], temp: 0, rain: 0, wind: 0, snow: 0, condition: "" },
  { name: "Tiznit", region: "Souss-Massa", coords: [-9.73, 29.70], temp: 0, rain: 0, wind: 0, snow: 0, condition: "" },
  { name: "Sidi Ifni", region: "Guelmim-Oued Noun", coords: [-10.17, 29.38], temp: 0, rain: 0, wind: 0, snow: 0, condition: "" },
  { name: "Dakhla", region: "Dakhla-Oued Ed-Dahab", coords: [-15.96, 23.71], temp: 0, rain: 0, wind: 0, snow: 0, condition: "" },
  { name: "Laayoune", region: "Laâyoune-Sakia El Hamra", coords: [-13.20, 27.15], temp: 0, rain: 0, wind: 0, snow: 0, condition: "" },
  { name: "Guelmim", region: "Guelmim-Oued Noun", coords: [-10.06, 28.99], temp: 0, rain: 0, wind: 0, snow: 0, condition: "" },
  { name: "Asilah", region: "Tanger-Tétouan-Al Hoceïma", coords: [-6.03, 35.47], temp: 0, rain: 0, wind: 0, snow: 0, condition: "" },
  { name: "Larache", region: "Tanger-Tétouan-Al Hoceïma", coords: [-6.16, 35.19], temp: 0, rain: 0, wind: 0, snow: 0, condition: "" },
  { name: "Taza", region: "Fès-Meknès", coords: [-4.01, 34.21], temp: 0, rain: 0, wind: 0, snow: 0, condition: "" },
  { name: "Khouribga", region: "Béni Mellal-Khénifra", coords: [-6.91, 32.88], temp: 0, rain: 0, wind: 0, snow: 0, condition: "" },
  { name: "Mohammedia", region: "Casablanca-Settat", coords: [-7.39, 33.69], temp: 0, rain: 0, wind: 0, snow: 0, condition: "" },
  { name: "Azrou", region: "Fès-Meknès · Middle Atlas", coords: [-5.22, 33.43], temp: 0, rain: 0, wind: 0, snow: 0, condition: "" },
  { name: "Imlil", region: "Marrakech-Safi · High Atlas", coords: [-7.92, 31.14], temp: 0, rain: 0, wind: 0, snow: 0, condition: "" },
  { name: "Oukaimeden", region: "Marrakech-Safi · High Atlas", coords: [-7.86, 31.20], temp: 0, rain: 0, wind: 0, snow: 0, condition: "" },
  { name: "Azemmour", region: "Casablanca-Settat", coords: [-8.34, 33.29], temp: 0, rain: 0, wind: 0, snow: 0, condition: "" },
];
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
  { id: "ncep_gfs_global", label: "NOAA GFS", resolution: "~22 km", description: "Global · independent US model" },
  { id: "icon_global", label: "DWD ICON Global", resolution: "~13 km", description: "Global · German model" },
  { id: "ukmo_global_deterministic_10km", label: "UKMO Global", resolution: "10 km", description: "Global · UK Met Office" },
  { id: "ecmwf_aifs025_single", label: "ECMWF AIFS", resolution: "~28 km", description: "Global · AI forecast" },
  { id: "cma_grapes_global", label: "CMA GRAPES", resolution: "~15 km", description: "Global · Chinese model" },
];
const MOROCCO_BOUNDS: [[number, number], [number, number]] = [[-16.5, 23.2], [-1.0, 36.1]];
// Coarse supported-area outline, used as a geographic guard rather than a cadastral border.
const MOROCCO_COVERAGE_POLYGON: [number, number][] = [
  [-17.2, 21.0], [-17.2, 23.3], [-17.2, 24.2], [-16.5, 26.0],
  [-13.4, 27.2], [-12.0, 28.0], [-11.0, 29.0], [-10.2, 29.5],
  [-10.0, 30.5], [-10.0, 31.5], [-9.5, 32.3], [-8.7, 33.25],
  [-7.8, 33.6], [-7.0, 34.05], [-6.2, 35.5], [-5.95, 35.8],
  [-5.3, 36.0], [-4.8, 35.2], [-4.0, 35.35], [-3.0, 35.4],
  [-2.0, 35.3], [-1.0, 34.8], [-1.0, 32.0], [-2.4, 30.0],
  [-3.8, 28.0], [-5.5, 26.0], [-8.0, 24.0], [-10.5, 22.0],
  [-13.0, 21.0], [-17.2, 21.0],
];
function isWithinMoroccoCoverage(longitude: number, latitude: number): boolean {
  if (!Number.isFinite(longitude) || !Number.isFinite(latitude)) return false;
  let inside = false;
  for (let i = 0, j = MOROCCO_COVERAGE_POLYGON.length - 1; i < MOROCCO_COVERAGE_POLYGON.length; j = i++) {
    const [xi, yi] = MOROCCO_COVERAGE_POLYGON[i];
    const [xj, yj] = MOROCCO_COVERAGE_POLYGON[j];
    const crosses = (yi > latitude) !== (yj > latitude) &&
      longitude < ((xj - xi) * (latitude - yi)) / ((yj - yi) || Number.EPSILON) + xi;
    if (crosses) inside = !inside;
  }
  return inside;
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
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: timezone, year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23",
  }).formatToParts(new Date(naiveUtc));
  const part = (type: string) => Number(parts.find(item => item.type === type)?.value ?? 0);
  const representedUtc = Date.UTC(part("year"), part("month") - 1, part("day"), part("hour"), part("minute"), part("second"));
  return naiveUtc - (representedUtc - naiveUtc);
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
  const [place, setPlace] = useState<Place>(moroccoLocations.find(p => p.name === "Casablanca") ?? moroccoLocations[0]);
  const [cityPickerOpen, setCityPickerOpen] = useState(false);
  const [locationStatus, setLocationStatus] = useState("Finding your location…");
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
    if (typeof window === "undefined") return "en";
    const saved = window.localStorage.getItem("morocco-wx-language");
    return languageOptions.some(option => option.value === saved) ? saved as AppLanguage : "en";
  });
  const t = (key: string) => translate(language, key);
  useEffect(() => {
    const selected = languageOptions.find(option => option.value === language)!;
    document.documentElement.lang = language;
    document.documentElement.dir = selected.dir;
    document.documentElement.dataset.language = language;
    window.localStorage.setItem("morocco-wx-language", language);
  }, [language]);
  const [temperatureUnit, setTemperatureUnit] = useState<"C" | "F">("C");
  const [windUnit, setWindUnit] = useState<"kmh" | "mph" | "ms">("kmh");
  const [rainUnit, setRainUnit] = useState<"mm" | "in">("mm");
  const [clockFormat, setClockFormat] = useState<"24" | "12">("24");
  const [theme, setTheme] = useState<"dark" | "light">(() => typeof window !== "undefined" && window.localStorage.getItem("morocco-wx-theme") === "light" ? "light" : "dark");
  useEffect(() => { if (typeof window !== "undefined") window.localStorage.setItem("morocco-wx-theme", theme); }, [theme]);
  const [forecastHours, setForecastHours] = useState<24 | 48>(48);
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
  const currentLocalHour = forecast ? new Date().toLocaleString("sv-SE", { timeZone: forecast.timezone }).replace(" ", "T").slice(0, 13) : "";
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
  const hourLabels = useMemo(() => visibleHourIndices.map(i => {
    if (!forecast) return "--:--";
    const [hours, minutes] = forecast.hourly.time[i].slice(11, 16).split(":").map(Number);
    if (clockFormat === "24") return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`;
    return `${hours % 12 || 12}:${String(minutes).padStart(2, "0")} ${hours >= 12 ? "PM" : "AM"}`;
  }), [visibleHourIndices, forecast?.hourly.time, clockFormat]);
  const selectedForecastIndex = visibleHourIndices[hour] ?? 0;
).test(key) && Array.isArray(values))
        .map(([, values]) => values as unknown[]);
      const readMembers = (variable: string) => memberSeries(variable)
        .map(values => values[nearestIndex])
        .filter((value): value is number => typeof value === "number" && Number.isFinite(value));
      const accumulationMembers = (variable: string, hours: number) => memberSeries(variable)
        .map(values => {
          const window = values.slice(nearestIndex, nearestIndex + hours);
          if (window.length !== hours || window.some(value => typeof value !== "number" || !Number.isFinite(value))) return null;
          return (window as number[]).reduce((sum, value) => sum + value, 0);
        })
        .filter((value): value is number => value != null && Number.isFinite(value));
      const temperatures = readMembers("temperature_2m");
      const precipitation = readMembers("precipitation");
      const snowfall = readMembers("snowfall");
      const rain24h = accumulationMembers("precipitation", 24);
      const rain72h = accumulationMembers("precipitation", 72);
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
        return low == null || high == null ? null : `${low.toFixed(1)}–${high.toFixed(1)}`;
      };
      return {
        id: dataset.id,
        label: dataset.label,
        members: temperatures.length,
        temperatureLow: quantile(temperatures, 0.1),
        temperatureHigh: quantile(temperatures, 0.9),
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
  }, [ensembleQuery.data, forecast?.hourly.time, selectedForecastIndex]);
  const ensembleSpreadSummary = useMemo(() => {
    const precipitationValues = ensembleRows.map(row => row.precipitationChance).filter((value): value is number => value != null);
    const lows = ensembleRows.map(row => row.temperatureLow).filter((value): value is number => value != null);
    const highs = ensembleRows.map(row => row.temperatureHigh).filter((value): value is number => value != null);
    return {
      precipitationMin: precipitationValues.length ? Math.min(...precipitationValues) : null,
      precipitationMax: precipitationValues.length ? Math.max(...precipitationValues) : null,
      temperatureMin: lows.length ? Math.min(...lows) : null,
      temperatureMax: highs.length ? Math.max(...highs) : null,
      systems: ensembleRows.length,
    };
  }, [ensembleRows]);
  const selectedTemp = forecast?.hourly.temperature_2m[selectedForecastIndex];
  const selectedRain = forecast?.hourly.rain[selectedForecastIndex];
  const selectedPrecipitation = forecast?.hourly.precipitation[selectedForecastIndex];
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
  // Show a small ±1° forecast band instead of implying false precision.
  // Example: 19°C becomes 18–20°C, and 9°C becomes 8–10°C.
  const tempValue = (v: number) => {
    const center = Math.round(temperatureUnit === "F" ? v * 9 / 5 + 32 : v);
    const unit = temperatureUnit === "F" ? "°F" : "°C";
    return `${center - 1}–${center + 1}${unit}`;
  };
  const windValue = (v: number) => windUnit === "mph" ? `${Math.round(v * 0.621371)} mph` : windUnit === "ms" ? `${(v / 3.6).toFixed(1)} m/s` : `${Math.round(v)} km/h`;
  const rainValue = (v: number) => rainUnit === "in" ? `${(v / 25.4).toFixed(2)} in` : `${v.toFixed(1)} mm`;
  const displayValue = selectedValue == null ? (forecastQuery.isLoading ? "…" : "—") : layer === "temperature" ? tempValue(selectedValue) : layer === "precipitation" ? rainValue(selectedValue) : layer === "wind" ? windValue(selectedValue) : layer === "snow" ? `${selectedValue.toFixed(1)} cm` : `${Math.round(selectedValue)}%`;
  const dailyRows = useMemo(() => forecast?.daily.time.slice(0, 5).map((date, i) => {
    const dayHours = forecast.hourly.time.map((time, index) => time.slice(0, 10) === date ? index : -1).filter(index => index >= 0);
    const noonIndex = dayHours.find(index => forecast.hourly.time[index].slice(11, 13) === "12") ?? dayHours[0];
    return { date, hi: forecast.daily.temperature_2m_max[i], lo: forecast.daily.temperature_2m_min[i], rain: forecast.daily.precipitation_sum[i], snow: forecast.daily.snowfall_sum[i], sunrise: forecast.daily.sunrise[i], sunset: forecast.daily.sunset[i], uvMax: forecast.daily.uv_index_max[i], weatherCode: noonIndex == null ? null : forecast.hourly.weather_code[noonIndex] };
  }) ?? [], [forecast?.daily, forecast?.hourly.time, forecast?.hourly.weather_code]);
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
        if (!isWithinMoroccoCoverage(longitude, latitude)) {
          setLocationStatus("Outside supported Morocco coverage");
          setLocationError("Your device location is outside this app's approximate Morocco coverage area. Choose a supported Moroccan city instead.");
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
          ? "Location permission was denied. You can still choose any Moroccan city."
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
    fetch("https://openmeteo.s3.amazonaws.com/data_spatial/ecmwf_ifs/latest.json", { signal: controller.signal })
      .then(response => {
        if (!response.ok) throw new Error("Weather grid metadata returned " + response.status);
        return response.json();
      })
      .then(data => {
        if (Array.isArray(data.valid_times) && data.valid_times.length) {
          setWeatherValidTimes(data.valid_times);
          setWeatherGridVariables(Array.isArray(data.variables) ? data.variables.filter((value: unknown): value is string => typeof value === "string") : []);
          setWeatherMapStatus("ECMWF grid ready");
        } else setWeatherMapStatus("ECMWF grid times unavailable");
      })
      .catch(error => {
        if (error.name !== "AbortError") {
          console.warn("Morocco WX weather-grid metadata unavailable:", error);
          setWeatherMapStatus("Weather grid temporarily unavailable");
        }
      });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (typeof navigator !== "undefined" && "geolocation" in navigator) requestLocation();
    else setLocationStatus("Choose a city");
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    fetch("https://communes.pages.dev/data/v1/geometry/regions.geojson", {
      headers: { Accept: "application/geo+json, application/json" },
      signal: controller.signal,
    }).then(response => {
      if (!response.ok) throw new Error("Administrative boundary source returned " + response.status);
      return response.json();
    }).then(data => {
      if (data?.type === "FeatureCollection" && Array.isArray(data.features)) setRegionBoundaryData(data);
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
      center: [-6.7, 31.7],
      zoom: 4.5,
      minZoom: 3,
      maxZoom: 13,
      maxBounds: [[-17.5, 20.5], [1.5, 37.8]],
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
      map.fitBounds(MOROCCO_BOUNDS, { padding: { top: 72, right: 48, bottom: 72, left: 48 }, duration: 0 });
      setMapStyleLoaded(true);
    });
    map.on("click", event => {
      const { lng, lat } = event.lngLat;
      if (!isWithinMoroccoCoverage(lng, lat)) {
        setLocationError("That point is outside the approximate Morocco coverage area. Tap on land within the supported region.");
        setLocationStatus("Choose a point inside Morocco");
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
      map.fitBounds(MOROCCO_BOUNDS, { padding: { top: 72, right: 48, bottom: 72, left: 48 }, duration: 250 });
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
      setWeatherMapStatus("ECMWF IFS · " + new Date(weatherValidTimes[validIndex]).toLocaleString([], { weekday: "short", hour: "2-digit", minute: "2-digit" }) + " · " + selectedLayer.unit + " · " + variable);
    } catch (error) {
      hideWeatherLayer();
      console.warn("Morocco WX weather layer error:", error);
      setWeatherMapStatus("Weather layer temporarily unavailable");
    }
  }, [mapStyleLoaded, weatherValidTimes, weatherGridVariables, forecast?.hourly.time, forecast?.timezone, selectedForecastIndex, layer, baseMapStyle]);

  useEffect(() => {
    const map = mapRef.current;
    if (map && place.coords[0] >= -17.5 && place.coords[0] <= 1.5 && place.coords[1] >= 20.5 && place.coords[1] <= 37.8) map.easeTo({ center: place.coords, zoom: Math.max(map.getZoom(), 7.2), duration: 650 });
  }, [place]);

  const filteredPlaces = useMemo(() => moroccoLocations.filter(p => `${p.name} ${p.region}`.toLowerCase().includes(query.toLowerCase())), [query]);
  const activeLayer = layers.find(l => l.id === layer)!;
  const mapTimelineHours = useMemo(() => forecast?.hourly.time.map((time, index) => ({ index, time })) ?? [], [forecast?.hourly.time]);
  const choosePlace = (p: Place) => { setPlace(p); setQuery(""); setSearchOpen(false); setCityPickerOpen(false); setMenuOpen(false); setHour(0); setSelectedDay(null); setLocationStatus("Manual city selected"); setLocationError(""); };

  return (
    <main dir={languageOptions.find(option => option.value === language)?.dir ?? "ltr"} lang={language} className={`${styles.appShell} ${theme === "light" ? styles.lightTheme : ""}`}>
      <header className={styles.topbar}>
        <div className={styles.brand}><div className={styles.brandMark}><Activity size={20}/></div><div><div className={styles.brandName}>MOROCCO<span>WX</span></div><div className={styles.brandSub}>FORECAST WORKSTATION</div></div></div>
        <div className={styles.modelStatus}><span className={styles.liveDot}/><span>{activeForecastModel.label}</span><span className={styles.modelResolution}>{activeForecastModel.resolution.toUpperCase()}</span></div>
        <div className={styles.headerActions}><Button variant="ghost" size="icon-sm" onClick={() => forecastQuery.refetch()} aria-label={t("Refresh forecast")} disabled={forecastQuery.isFetching}><RefreshCw size={16}/></Button><Button variant="ghost" size="icon-sm" onClick={() => { setHelpOpen(true); setSettingsOpen(false); }} aria-label={t("Help and guide")}><HelpCircle size={17}/></Button><Button variant="ghost" size="icon-sm" onClick={() => { setSettingsOpen(true); setHelpOpen(false); }} aria-label="Settings"><Settings size={17}/></Button><Button variant="ghost" size="icon" className={styles.mobileMenu} onClick={() => setMenuOpen(!menuOpen)} aria-label="Toggle menu">{menuOpen ? <X size={19}/> : <Menu size={19}/>}</Button></div>
        <div className={styles.topMeta}><span>{t("MODEL DATA")}</span><strong>{forecast ? t("MODEL FORECAST") : forecastQuery.isLoading ? t("CONNECTING") : t("UNAVAILABLE")}</strong><span className={styles.utc}>{forecast?.timezone_abbreviation ?? activeForecastModel.label}</span></div>
      </header>

      <section className={styles.workspace}>
        <aside className={`${styles.sidebar} ${menuOpen ? styles.sidebarOpen : ""}`}>
          <div className={styles.sideHeading}><span>{t("LOCATION")}</span><span className={styles.countryTag}>MA / MOROCCO</span></div>
          <div className={styles.searchWrap}><Search size={16}/><Input value={query} onChange={e => { setQuery(e.target.value); setSearchOpen(true); }} onFocus={() => setSearchOpen(true)} placeholder={t("Search Moroccan towns…")} aria-label={t("Search Moroccan towns…")}/><kbd>⌕</kbd></div>
          {searchOpen && query && <div className={styles.searchResults}>{filteredPlaces.length ? filteredPlaces.map(p => <button key={p.name} onClick={() => choosePlace(p)} className={styles.searchResult}><span>{p.name}</span><small>{p.region}</small></button>) : <div className={styles.noResults}>{t("No Moroccan location found")}</div>}</div>}
          <div className={styles.selectedPlace}><div className={styles.placePin}><MapIcon size={17}/></div><div className={styles.placeInfo}><strong>{place.name}</strong><span>{place.region}</span></div><Button variant="ghost" size="icon-sm" onClick={() => mapRef.current?.fitBounds(MOROCCO_BOUNDS, { padding: 48, duration: 650 })} aria-label="Show all Morocco"><LocateFixed size={16}/></Button></div>
          <div className={styles.sideDivider}/>
          <div className={styles.sectionLabel}>MODEL DETAILS</div>
          <div className={styles.modelCard}><div className={styles.modelRow}><span>Forecast model</span><strong>{activeForecastModel.label}</strong></div><div className={styles.modelRow}><span>Grid spacing</span><strong>{activeForecastModel.resolution}</strong></div><div className={styles.modelRow}><span>Data status</span><strong className={styles.demoText}>{forecast ? "Live API data" : forecastQuery.isLoading ? "Loading…" : "Unavailable"}</strong></div><div className={styles.modelNote}>Point forecasts come from the selected global model via Open-Meteo. Map overlays use the ECMWF IFS grid only when the current run metadata confirms that variable and a matching forecast time are available.</div></div>
          <div className={styles.sidebarFooter}><span>BUILT FOR MOROCCO</span><span>v0.1 · PREVIEW</span></div>
        </aside>

        <div className={styles.mapArea}>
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
                <div className={styles.cityPickerList}>{filteredPlaces.map(p => <button type="button" key={p.name} onClick={() => choosePlace(p)}><span>{p.name}</span><small>{p.region}</small></button>)}</div>
                {locationError && <p className={styles.locationError}>{locationError}</p>}
              </div>}
              {!cityPickerOpen && locationError && <p className={styles.locationError}>{locationError}</p>}
            </div>
            <div className={styles.weatherGlyph}>{weatherIcon(forecast?.hourly.weather_code[selectedForecastIndex] ?? null, 29)}</div>
          </div>
          <div className={styles.currentReading}><div className={styles.readingMain}><span>{t(activeLayer.label).toUpperCase()}</span><strong>{displayValue}</strong><small>{forecast ? `${activeForecastModel.label} · ${forecast.hourly.time[selectedForecastIndex]}` : forecastQuery.isError ? "Forecast unavailable" : "Fetching model output…"}</small></div><div className={styles.readingMetrics}><div><Wind size={15}/><span>Wind</span><strong>{selectedWind == null ? "—" : windValue(selectedWind)}</strong></div><div><Droplets size={15}/><span>Rain</span><strong>{selectedRain == null ? "—" : rainValue(selectedRain)}</strong></div><div><Activity size={15}/><span>Gusts</span><strong>{selectedGust == null ? "—" : windValue(selectedGust)}</strong></div></div></div>
          <section className={styles.forecastExplorer} aria-label="Forecast explorer">
          <div className={styles.forecastHead}><div><span className={styles.panelEyebrow}>FORECAST EXPLORER</span><h2>Hourly outlook</h2></div><span className={styles.demoPill}>{forecast ? activeForecastModel.label : "WAITING"}</span></div>
          <div className={styles.forecastDate}>{forecast ? `${selectedDay ? forecastLocalDate(selectedDay).toLocaleDateString([], { timeZone: "UTC", weekday: "long", month: "short", day: "numeric" }).toUpperCase() + " · " : ""}LOCAL TIME · ${forecast.timezone}` : "WAITING FOR MODEL DATA"}</div>
          <div className={styles.hourStrip}>{(selectedDay ? visibleHourIndices.map((index, position) => ({ index, position })).filter(({ index }) => ["00", "06", "12", "18"].includes(forecast?.hourly.time[index]?.slice(11, 13) ?? "")) : [0, 6, 12, 18, 24, 30, 36, 42].filter(i => i < forecastHours).map(position => ({ index: hourIndices[position], position }))).map(({ index, position }) => <button key={`${forecast?.hourly.time[index] ?? position}`} onClick={() => setHour(position)} className={`${styles.hourCell} ${hour === position ? styles.hourSelected : ""}`}><span>{selectedDay ? forecast?.hourly.time[index]?.slice(11, 16) : hourLabels[position]}</span>{weatherIcon(forecast?.hourly.weather_code[index] ?? null)}<strong>{forecast?.hourly.temperature_2m[index] == null ? "—" : tempValue(forecast.hourly.temperature_2m[index]!)}</strong></button>)}</div>
          <div className={styles.timelineLabel}><span>{selectedDay ? "EXPLORE THIS DAY · 24 HOURS" : `MOVE THROUGH THE NEXT ${forecastHours} HOURS`}</span><strong>{forecast && visibleHourIndices[hour] != null ? forecastLocalDate(forecast.hourly.time[visibleHourIndices[hour]]).toLocaleString([], { timeZone: "UTC", weekday: "short", hour: "2-digit", minute: "2-digit", hour12: clockFormat === "12" }) : "--"}</strong></div>
          <Slider min={0} max={Math.max(0, visibleHourIndices.length - 1)} step={1} value={[Math.min(hour, Math.max(0, visibleHourIndices.length - 1))]} onValueChange={v => setHour(v[0] ?? 0)} aria-label="Forecast hour" className={styles.timeSlider}/>
          <div className={styles.timeReadings}><span><CloudRain size={14}/> {t("Rain")} <strong>{selectedRain == null ? "—" : rainValue(selectedRain)}</strong></span><span><CloudSnow size={14}/> {t("Snow")} <strong>{selectedSnow == null ? "—" : `${selectedSnow.toFixed(1)} cm`}</strong></span><span><Wind size={14}/> {t("Wind")} <strong>{selectedWind == null ? "—" : windValue(selectedWind)}</strong></span></div>
          <section className={styles.precipChartPanel} aria-label={t("Hourly precipitation analysis")}>
            <div className={styles.precipChartHeading}><strong>{t("Hourly precipitation")}</strong><span>{t("FIRST 24 HOURS")} · {rainUnit === "in" ? "IN" : "MM"}</span></div>
            {precipitationChartRows.length && hasPrecipitationChartValues ? <div className={styles.precipBars} role="img" aria-label={"Hourly precipitation totals. Maximum in this view: " + rainValue(precipitationChartMax)}>
              {precipitationChartRows.map(row => <div className={styles.precipBarColumn} key={row.index} title={row.time.slice(11, 16) + " · " + (row.amount == null ? "Unavailable" : rainValue(row.amount))}>
                <div className={styles.precipBarTrack}><span style={{ height: Math.max((row.amount ?? 0) > 0 ? 4 : 0, (row.amount ?? 0) / precipitationChartMax * 100) + "%" }}/></div>
                <small>{row.time.slice(11, 13)}</small>
              </div>)}
            </div> : <p className={styles.precipChartEmpty}>{precipitationChartRows.length ? "Hourly precipitation values are unavailable for this forecast." : "Hourly precipitation data is loading."}</p>}
          </section>
          <div className={styles.panelDivider}/>
          <div className={styles.forecastHead}><div><span className={styles.panelEyebrow}>EXTENDED</span><h2>{t("Next 5 days")}</h2></div><span className={styles.smallMuted}>{forecast ? activeForecastModel.label : "NO DATA"}</span></div>
          <div className={styles.dayList}>{dailyRows.length ? dailyRows.map(day => <button type="button" className={`${styles.dayRow} ${selectedDay === day.date ? styles.daySelected : ""}`} key={day.date} onClick={() => { setSelectedDay(day.date); setHour(0); }} aria-pressed={selectedDay === day.date} title={`View hourly forecast for ${day.date}`}><strong>{forecastLocalDate(day.date).toLocaleDateString([], { timeZone: "UTC", weekday: "short" })}</strong><span className={styles.dayIcon}>{weatherIcon(day.weatherCode ?? null, 17)}</span><span className={styles.dayCondition}>{(day.snow ?? 0) > 0 ? `${day.snow?.toFixed(1)} cm snow` : (day.rain ?? 0) > 0 ? `${day.rain?.toFixed(1)} mm precipitation` : t("Low precipitation")}</span><span className={styles.dayTemp}>{day.hi == null ? "—" : tempValue(day.hi)} <i>{day.lo == null ? "—" : tempValue(day.lo)}</i></span></button>) : <div className={styles.dayRow}><span>{forecastQuery.isError ? "Forecast unavailable" : "Loading forecast…"}</span></div>}</div>
           {dailyRows[0] && <div className={styles.modelNote}>Today · Sunrise {dailyRows[0].sunrise?.slice(11, 16) ?? "—"} · Sunset {dailyRows[0].sunset?.slice(11, 16) ?? "—"} · Maximum UV {dailyRows[0].uvMax == null ? "—" : dailyRows[0].uvMax.toFixed(1)}</div>}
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
          <UpperAirPanel latitude={place.coords[1]} longitude={place.coords[0]} selectedTime={forecast?.hourly.time[selectedForecastIndex]} />
          <section ref={ensemblePanelRef} className={styles.ensemblePanel} aria-label="Ensemble forecast probabilities">
            <div className={styles.ensembleHeading}><strong>{t("Ensemble outlook")}</strong><span>{t("PROBABILISTIC GUIDANCE")}</span></div>
            <div className={styles.ensembleSubhead}>{forecast?.hourly.time[selectedForecastIndex] ? `Nearest ensemble time · ${forecastLocalDate(forecast.hourly.time[selectedForecastIndex]).toLocaleString([], { timeZone: "UTC", weekday: "short", hour: "2-digit", minute: "2-digit" })}` : "Waiting for selected forecast time"}</div>
            {ensembleSpreadSummary.systems > 0 && <div className={styles.ensembleSpread}>
              <strong>Guidance spread · {ensembleSpreadSummary.systems} ensemble systems</strong>
              <span>Precipitation frequency range: {ensembleSpreadSummary.precipitationMin ?? "—"}–{ensembleSpreadSummary.precipitationMax ?? "—"}%</span>
              <span>Combined P10–P90 temperature envelope: {ensembleSpreadSummary.temperatureMin == null || ensembleSpreadSummary.temperatureMax == null ? "—" : Math.round(ensembleSpreadSummary.temperatureMin) + "–" + Math.round(ensembleSpreadSummary.temperatureMax) + "°C"}</span>
              <small>This is a range across model ensembles, not a calibrated confidence score or a single probability.</small>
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
                  <div className={styles.ensembleModelTitle}><strong>{model.label}</strong><span>{model.members} scenarios</span></div>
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
                    <div><span>Rain 24h · P10–P90</span><strong>{model.rain24hRange ? `${model.rain24hRange} mm` : "—"}</strong></div>
                    <div><span>Snow 24h · P10–P90</span><strong>{model.snow24hRange ? `${model.snow24hRange} cm` : "—"}</strong></div>
                  </div>
                </article>;
              })}
            </div>
            <p className={styles.ensembleFootnote}>Percentages are raw member frequencies, not locally calibrated probabilities. Accumulation probabilities use complete 24- or 72-hour member windows from the selected forecast hour; unavailable or incomplete windows are omitted. P10–P90 shows the central 80% range. Source: Open-Meteo ensemble data.</p>
          </section>
          <ForecastAccuracy key={`${place.coords[1]}-${place.coords[0]}`} latitude={place.coords[1]} longitude={place.coords[0]} locationName={place.name} />
          <ModelComparison key={`${place.coords[1]}-${place.coords[0]}`} latitude={place.coords[1]} longitude={place.coords[0]} selectedTime={forecast?.hourly.time[selectedForecastIndex]} />
          <AirQualityPanel key={`${place.coords[1]}-${place.coords[0]}`} latitude={place.coords[1]} longitude={place.coords[0]} />
          <div className={styles.locationStatusLine}><Crosshair size={13}/><span>{place.name === "Your location" ? t("Forecast for your device location") : locationStatus}</span><button type="button" onClick={requestLocation}>{t("Locate me")}</button></div>
          <div className={styles.panelDivider}/>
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
          
        </aside>
      </section>
      {(settingsOpen || helpOpen) && <div className={styles.modalBackdrop} onMouseDown={e => { if (e.target === e.currentTarget) { setSettingsOpen(false); setHelpOpen(false); } }}><section className={styles.modalPanel} role="dialog" aria-modal="true" aria-label={settingsOpen ? "Weather settings" : "Help and guide"}><div className={styles.modalHeader}><div><span className={styles.panelEyebrow}>MOROCCO WX · {settingsOpen ? "PREFERENCES" : "QUICK GUIDE"}</span><h2>{settingsOpen ? t("Settings") : t("How it works")}</h2></div><Button variant="ghost" size="icon" onClick={() => { setSettingsOpen(false); setHelpOpen(false); }} aria-label="Close"><X size={18}/></Button></div>
        {settingsOpen ? <div className={styles.settingsContent}><div className={styles.settingRow}><div><strong>{t("Language")}</strong><small>{t("Choose the interface language")}</small></div><Select value={language} onValueChange={v => setLanguage(v as AppLanguage)}><SelectTrigger className={styles.settingSelect}><SelectValue/></SelectTrigger><SelectContent>{languageOptions.map(option => <SelectItem key={option.value} value={option.value}>{option.nativeLabel}{option.beta ? " · Beta" : ""}</SelectItem>)}</SelectContent></Select></div><div className={styles.settingRow}><div><strong>{t("Forecast model")}</strong><small>{t("All options below have global coverage including Morocco")}</small></div><Select value={forecastModel} onValueChange={v => { setForecastModel(v as ForecastModel); setHour(0); setSelectedDay(null); }}><SelectTrigger className={styles.settingSelect}><SelectValue/></SelectTrigger><SelectContent>{forecastModels.map(model => <SelectItem key={model.id} value={model.id}>{model.label} · {model.resolution}</SelectItem>)}</SelectContent></Select></div><div className={styles.settingNote}>{activeForecastModel.description}. Model outputs can differ; compare forecasts rather than assuming one is always best.</div><div className={styles.settingRow}><div><strong>{t("Appearance")}</strong><small>{t("Choose the most comfortable display")}</small></div><Select value={theme} onValueChange={v => setTheme(v as "dark" | "light")}><SelectTrigger className={styles.settingSelect}><SelectValue/></SelectTrigger><SelectContent><SelectItem value="dark">{t("Dark · easy on the eyes")}</SelectItem><SelectItem value="light">{t("Light · daylight")}</SelectItem></SelectContent></Select></div><div className={styles.settingRow}><div><strong>{t("Temperature")}</strong><small>{t("Choose how temperatures are displayed")}</small></div><Select value={temperatureUnit} onValueChange={v => setTemperatureUnit(v as "C" | "F")}><SelectTrigger className={styles.settingSelect}><SelectValue/></SelectTrigger><SelectContent><SelectItem value="C">Celsius °C</SelectItem><SelectItem value="F">Fahrenheit °F</SelectItem></SelectContent></Select></div><div className={styles.settingRow}><div><strong>{t("Wind speed")}</strong><small>{t("Measurement for wind readings")}</small></div><Select value={windUnit} onValueChange={v => setWindUnit(v as "kmh" | "mph" | "ms")}><SelectTrigger className={styles.settingSelect}><SelectValue/></SelectTrigger><SelectContent><SelectItem value="kmh">km/h</SelectItem><SelectItem value="mph">mph</SelectItem><SelectItem value="ms">m/s</SelectItem></SelectContent></Select></div><div className={styles.settingRow}><div><strong>{t("Precipitation")}</strong><small>{t("Precipitation amount units")}</small></div><Select value={rainUnit} onValueChange={v => setRainUnit(v as "mm" | "in")}><SelectTrigger className={styles.settingSelect}><SelectValue/></SelectTrigger><SelectContent><SelectItem value="mm">Millimetres (mm)</SelectItem><SelectItem value="in">Inches (in)</SelectItem></SelectContent></Select></div><div className={styles.settingRow}><div><strong>{t("Clock format")}</strong><small>{t("Local forecast time display")}</small></div><Select value={clockFormat} onValueChange={v => setClockFormat(v as "24" | "12")}><SelectTrigger className={styles.settingSelect}><SelectValue/></SelectTrigger><SelectContent><SelectItem value="24">24-hour</SelectItem><SelectItem value="12">12-hour</SelectItem></SelectContent></Select></div><div className={styles.settingRow}><div><strong>{t("Forecast timeline")}</strong><small>{t("How many upcoming hours to explore")}</small></div><Select value={String(forecastHours)} onValueChange={v => { setForecastHours(Number(v) as 24 | 48); setHour(0); }}><SelectTrigger className={styles.settingSelect}><SelectValue/></SelectTrigger><SelectContent><SelectItem value="24">24 hours</SelectItem><SelectItem value="48">48 hours</SelectItem></SelectContent></Select></div><Button variant="outline" className={styles.resetSettings} onClick={() => { setForecastModel("ecmwf_ifs_hres"); setTemperatureUnit("C"); setWindUnit("kmh"); setRainUnit("mm"); setClockFormat("24"); setForecastHours(48); setHour(0); setLayer("temperature"); }}>{t("Reset all preferences")}</Button><div className={styles.settingNote}>Location access is requested by your browser. Your coordinates are sent to Open-Meteo to fetch the forecast and are not saved by Morocco WX; choose a city manually any time.</div></div> : <div className={styles.helpContent}><article><span>01</span><div><strong>{t("Choose a Moroccan location")}</strong><p>{t("Choose a location below the map using the location selector or search for a Moroccan town. All results update to that exact point.")}</p></div></article><article><span>02</span><div><strong>{t("Explore the forecast timeline")}</strong><p>{t("Drag the hourly slider or tap one of the hour shortcuts. Rain, snow, wind and the selected weather value update for that forecast time.")}</p></div></article><article><span>03</span><div><strong>{t("Switch weather layers")}</strong><p>{t("Choose a weather layer from the button above the map. The detailed point forecast below updates to the selected variable. Only layers with a verified gridded feed are drawn over the map.")}</p></div></article><article><span>04</span><div><strong>{t("Change the map")}</strong><p>{t("The geographic background can switch between topographic, satellite and street maps. Tap anywhere in Morocco to load a point forecast.")}</p></div></article><article><span>05</span><div><strong>{t("Understand the data")}</strong><p>Point forecasts are fetched from the selected global model through Open-Meteo. Forecasts are model estimates, not guarantees. The Temperature, Rain, Wind, Snowfall and Cloud layers use ECMWF IFS gridded overlays only when the current run metadata advertises the selected variable and a matching valid time. If a grid is unavailable, the map reports that clearly rather than substituting point data. The timeline is a forecast, not live radar. Timestamps show forecast valid times; the current provider response does not expose a reliable model initialization time.</p></div></article><div className={styles.helpSource}>MODEL: {activeForecastModel.label} · POINT FORECAST DATA · MOROCCO FOCUS</div></div>}
      </section></div>}
      <footer className={styles.footer}><span>© MOROCCO WX</span><span>MAP TILES © ESRI · MAP DATA ATTRIBUTION IN MAP</span><span>REGION BOUNDARIES © OPENSTREETMAP CONTRIBUTORS · ODbL</span><span>{activeForecastModel.label} · LIVE POINT FORECASTS · OPEN-METEO</span></footer>
    </main>
  );
}