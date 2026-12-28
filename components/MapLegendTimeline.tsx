import React, { useEffect, useMemo, useRef, useState } from "react";
import { ChevronDown, Pause, Play } from "lucide-react";
import { getColorScale } from "@openmeteo/weather-map-layer";
import styles from "./MapLegendTimeline.module.css";

type LayerId = "temperature" | "precipitation" | "wind" | "snow" | "clouds";
type LayerInfo = {
  id: LayerId;
  label: string;
  unit: string;
  legend: { value: number; label: string }[];
  scaleMin: number;
  scaleMax: number;
  mapVariable: string;
};
type HourPoint = { index: number; time: string };

type Props = {
  layer: LayerInfo;
  hours: HourPoint[];
  selectedTime?: string;
  darkMap: boolean;
  onSelectHour: (index: number, date: string) => void;
};

function colorCss(color: readonly number[]) {
  return `rgba(${color[0]},${color[1]},${color[2]},${color[3]})`;
}

// Read the exact colour scale used by the map renderer. This prevents the
// legend drifting away from the raster palette when Open-Meteo updates it.
function makeGradient(layer: LayerInfo, darkMap: boolean) {
  const scale = getColorScale(layer.mapVariable, darkMap);
  const span = layer.scaleMax - layer.scaleMin;

  if (scale.type === "breakpoint") {
    let firstIndex = 0;
    scale.breakpoints.forEach((value, index) => {
      if (value <= layer.scaleMin) firstIndex = index;
    });
    const points = [
      { value: layer.scaleMin, color: scale.colors[firstIndex] },
      ...scale.breakpoints
        .map((value, index) => ({ value, color: scale.colors[index] }))
        .filter(point => point.value > layer.scaleMin && point.value <= layer.scaleMax),
    ];
    const cssStops = points.map((point, index) => {
      const start = ((point.value - layer.scaleMin) / span) * 100;
      const endValue = points[index + 1]?.value ?? layer.scaleMax;
      const end = ((endValue - layer.scaleMin) / span) * 100;
      // The map renderer uses hard breakpoint bands, so keep each band flat.
      return `${colorCss(point.color)} ${start}% ${end}%`;
    });
    return `linear-gradient(90deg,${cssStops.join(",")})`;
  }

  const cssStops = scale.colors.map((color, index) => {
    const start = (index / scale.colors.length) * 100;
    const end = ((index + 1) / scale.colors.length) * 100;
    return `${colorCss(color)} ${start}% ${end}%`;
  });
  return `linear-gradient(90deg,${cssStops.join(",")})`;
}

function dayLabel(date: string) {
  return new Date(date + "T12:00:00Z").toLocaleDateString("en-GB", {
    weekday: "long", day: "numeric", month: "short", timeZone: "UTC",
  });
}

export default function MapLegendTimeline({ layer, hours, selectedTime, darkMap, onSelectHour }: Props) {
  const selectedHourRef = useRef<HTMLButtonElement | null>(null);
  const [playing, setPlaying] = useState(false);
  const [showLegend, setShowLegend] = useState(false);
  const currentHourIndex = useMemo(() => hours.findIndex(point => point.time === selectedTime), [hours, selectedTime]);
  const days = useMemo(() => {
    const grouped = new Map<string, HourPoint[]>();
    for (const hour of hours) {
      const date = hour.time.slice(0, 10);
      const list = grouped.get(date) ?? [];
      list.push(hour);
      grouped.set(date, list);
    }
    return [...grouped.entries()].map(([date, points]) => ({ date, points }));
  }, [hours]);

  const colorScale = useMemo(() => getColorScale(layer.mapVariable, darkMap), [layer.mapVariable, darkMap]);
  const gradient = useMemo(() => makeGradient(layer, darkMap), [layer, darkMap]);

  useEffect(() => {
    if (!playing || hours.length < 2) return;
    const interval = window.setInterval(() => {
      const current = hours.findIndex(point => point.time === selectedTime);
      const next = current + 1;
      if (next >= hours.length) {
        setPlaying(false);
        return;
      }
      const point = hours[next];
      onSelectHour(point.index, point.time.slice(0, 10));
    }, 900);
    return () => window.clearInterval(interval);
  }, [playing, hours, selectedTime, onSelectHour]);

  const togglePlayback = () => {
    if (playing) {
      setPlaying(false);
      return;
    }
    if (currentHourIndex >= hours.length - 1 && hours[0]) {
      onSelectHour(hours[0].index, hours[0].time.slice(0, 10));
    }
    setPlaying(true);
  };

  useEffect(() => {
    selectedHourRef.current?.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "smooth" });
  }, [selectedTime]);

  return (
    <section className={`${styles.panel} ${showLegend ? "" : styles.panelCollapsed}`} aria-label="Map legend and forecast timeline">
      <div className={`${styles.legend} ${showLegend ? "" : styles.legendCollapsed}`}>
        {showLegend ? (
          <>
            <div className={styles.legendHeading}>
              <strong>{layer.label} colour scale</strong>
              <span>{colorScale.unit}</span>
              <button type="button" className={styles.legendToggle} onClick={() => setShowLegend(false)} aria-label="Hide colour scale" title="Hide colour scale">
                <ChevronDown size={15}/>
              </button>
            </div>
            <div className={styles.gradient} style={{ background: gradient }} role="img" aria-label={`${layer.label} colour scale from ${layer.scaleMin} to ${layer.scaleMax} ${colorScale.unit}`} />
            <div className={styles.ticks}>
              {layer.legend.map((tick, index) => {
                const position = ((tick.value - layer.scaleMin) / (layer.scaleMax - layer.scaleMin)) * 100;
                const edge = index === 0 ? "start" : index === layer.legend.length - 1 ? "end" : "middle";
                return <span key={tick.value} className={styles.tick} data-edge={edge} style={{ left: `${position}%` }}>{tick.label}</span>;
              })}
            </div>
          </>
        ) : (
          <button type="button" className={styles.legendDot} onClick={() => setShowLegend(true)} style={{ background: gradient }} aria-label={`Show ${layer.label.toLowerCase()} colour scale`} title={`Show ${layer.label.toLowerCase()} colour scale`} />
        )}
      </div>
      <div className={styles.timeline} aria-label="Choose forecast day and hour">
        <div className={styles.playbackHeader}>
          <span>FORECAST PLAYBACK · {hours.length} HOURS</span>
          <button type="button" className={styles.playbackButton} onClick={togglePlayback} disabled={hours.length < 2} aria-label={playing ? "Pause forecast animation" : "Play forecast animation"} aria-pressed={playing}>
            {playing ? <Pause size={12}/> : <Play size={12}/>}<span>{playing ? "Pause" : "Play"}</span>
          </button>
        </div>
        {days.length ? days.map(day => (
          <div className={styles.day} key={day.date}>
            <strong className={styles.dayLabel}>{dayLabel(day.date)}</strong>
            <div className={styles.hours}>
              {day.points.map(point => {
                const hour = point.time.slice(11, 13);
                const hourLabel = Number(hour) === 0 ? "00" : String(Number(hour));
                const selected = point.time === selectedTime;
                return (
                  <button
                    type="button"
                    ref={selected ? selectedHourRef : undefined}
                    key={point.time}
                    className={selected ? styles.hourSelected : ""}
                    aria-pressed={selected}
                    aria-label={dayLabel(day.date) + " " + hour + ":00"}
                    title={dayLabel(day.date) + " · " + hour + ":00"}
                    onClick={() => onSelectHour(point.index, day.date)}
                  >
                    {hourLabel}
                  </button>
                );
              })}
            </div>
          </div>
        )) : <span className={styles.empty}>Hourly forecast loading…</span>}
      </div>
    </section>
  );
}
