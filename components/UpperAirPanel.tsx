import { useEffect, useMemo, useRef, useState } from "react";
import { useUpperAirDiagnostics } from "../helpers/useEcmwfForecast";
import styles from "./UpperAirPanel.module.css";

function valueText(value: number | null | undefined, suffix: string, digits = 0) {
  return value == null || !Number.isFinite(value) ? "—" : value.toFixed(digits) + suffix;
}
function compassDirection(degrees: number | null | undefined): string {
  if (degrees == null || !Number.isFinite(degrees)) return "direction unavailable";
  return ["N","NNE","NE","ENE","E","ESE","SE","SSE","S","SSW","SW","WSW","W","WNW","NW","NNW"][Math.round(degrees / 22.5) % 16];
}

export default function UpperAirPanel({
  latitude,
  longitude,
  selectedTime,
}: {
  latitude: number;
  longitude: number;
  selectedTime?: string;
}) {
  const panelRef = useRef<HTMLElement | null>(null);
  const [enabled, setEnabled] = useState(false);
  const query = useUpperAirDiagnostics(latitude, longitude, enabled);
  useEffect(() => {
    const panel = panelRef.current;
    if (!panel || enabled) return;
    if (typeof IntersectionObserver === "undefined") { setEnabled(true); return; }
    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) {
        setEnabled(true);
        observer.disconnect();
      }
    }, { rootMargin: "250px 0px" });
    observer.observe(panel);
    return () => observer.disconnect();
  }, [enabled]);
  const selected = useMemo(() => {
    const times = query.data?.time;
    if (!selectedTime || !times?.length) return -1;
    const target = Date.parse(selectedTime);
    let nearest = -1;
    let gap = Number.POSITIVE_INFINITY;
    times.forEach((time, index) => {
      const next = Math.abs(Date.parse(time) - target);
      if (next < gap) { gap = next; nearest = index; }
    });
    return gap <= 3 * 60 * 60 * 1000 ? nearest : -1;
  }, [query.data?.time, selectedTime]);
  const data = query.data;
  const read = (key: keyof Omit<NonNullable<typeof data>, "time">) =>
    selected >= 0 ? data?.[key][selected] ?? null : null;

  return <section ref={panelRef} className={styles.panel} aria-label="Upper-air atmospheric analysis">
    <div className={styles.heading}>
      <div><strong>Upper-air laboratory</strong><span>ECMWF IFS 0.25° · PRESSURE-LEVEL GUIDANCE</span></div>
      <span className={styles.status}>{!enabled ? "ON DEMAND" : query.isLoading ? "LOADING" : query.isError ? "UNAVAILABLE" : data ? "MODEL DATA" : "WAITING"}</span>
    </div>
    {!enabled && <p className={styles.message}>Upper-air fields load when this panel approaches the screen, keeping the initial map lighter.</p>}
    {query.isLoading && <p className={styles.message}>Loading pressure-level fields…</p>}
    {query.isError && <p className={styles.message}>Upper-air fields are temporarily unavailable. Surface forecasts remain separate and unaffected.</p>}
    {data && selected < 0 && <p className={styles.message}>No upper-air time within three hours of the selected forecast hour.</p>}
    {data && selected >= 0 && <div className={styles.grid}>
      <div><span>850 hPa temperature</span><strong>{valueText(read("temperature_850hPa"), " °C", 1)}</strong><small>Approx. 1.5 km above sea level</small></div>
      <div><span>850 hPa humidity</span><strong>{valueText(read("relative_humidity_850hPa"), "%")}</strong><small>Relative humidity</small></div>
      <div><span>850 hPa wind</span><strong>{valueText(read("wind_speed_850hPa"), " km/h")}</strong><small>{valueText(read("wind_direction_850hPa"), "°")} · {compassDirection(read("wind_direction_850hPa"))}</small></div>
      <div><span>700 hPa vertical velocity</span><strong>{valueText(read("vertical_velocity_700hPa"), " m/s", 2)}</strong><small>Model-derived vertical motion</small></div>
      <div><span>500 hPa geopotential height</span><strong>{valueText(read("geopotential_height_500hPa"), " m")}</strong><small>Mid-tropospheric height field</small></div>
      <div><span>500 hPa temperature</span><strong>{valueText(read("temperature_500hPa"), " °C", 1)}</strong><small>Mid-tropospheric thermal structure</small></div>
    </div>}
    <p className={styles.footnote}>These are pressure-level model fields from ECMWF IFS 0.25° (about 25 km), not the 9 km HRES surface grid and not direct balloon or station observations. Pressure-level altitude varies with atmospheric conditions.</p>
  </section>;
}
