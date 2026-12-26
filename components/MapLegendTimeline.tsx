import React, { useMemo } from "react";
import styles from "./MapLegendTimeline.module.css";

type LayerId = "temperature" | "precipitation" | "wind" | "snow" | "clouds";
type LayerInfo = {
  id: LayerId;
  label: string;
  unit: string;
  legend: number[];
  scaleMin: number;
  scaleMax: number;
};
type HourPoint = { index: number; time: string };
type ColorStop = readonly [number, string];

type Props = {
  layer: LayerInfo;
  hours: HourPoint[];
  selectedTime?: string;
  darkMap: boolean;
  onSelectHour: (index: number, date: string) => void;
};

// These stops follow Open-Meteo Weather Map Layer's published colour scales.
// The positions are the source breakpoints, not evenly spaced guesses.
const palettes: Record<Exclude<LayerId, "clouds">, ColorStop[]> = {
  temperature: [
    [-10,"rgb(0 52 255)"],[-8,"rgb(35 99 251)"],[-6,"rgb(69 139 247)"],[-4,"rgb(102 171 245)"],[-2,"rgb(134 197 245)"],
    [0,"rgb(114 232 165)"],[2,"rgb(78 232 133)"],[4,"rgb(40 233 96)"],[6,"rgb(17 220 61)"],[8,"rgb(9 191 36)"],
    [10,"rgb(4 160 15)"],[12,"rgb(0 128 0)"],[14,"rgb(40 160 0)"],[16,"rgb(96 192 0)"],[18,"rgb(167 223 0)"],
    [20,"rgb(255 255 0)"],[22,"rgb(255 237 0)"],[24,"rgb(255 219 0)"],[26,"rgb(255 201 0)"],[28,"rgb(255 183 0)"],
    [30,"rgb(255 165 0)"],[32,"rgb(255 138 0)"],[34,"rgb(255 110 0)"],[36,"rgb(255 83 0)"],[38,"rgb(255 55 0)"],[40,"rgb(255 27 0)"],
  ],
  precipitation: [
    [0,"rgba(225,243,254,0)"],[0.055,"rgba(133,204,250,.4)"],[0.2,"rgba(113,184,250,.604)"],[1,"rgba(0,0,255,.637)"],
    [2,"rgba(10,148,10,.678)"],[3,"rgba(66,182,8,.718)"],[4.5,"rgba(197,236,3,.78)"],[6,"rgba(255,238,0,.826)"],
    [8,"rgba(255,204,0,.872)"],[10,"rgba(255,170,0,.911)"],[12,"rgba(255,136,0,.943)"],[16,"rgba(255,68,0,.986)"],
    [20,"rgba(255,0,0,1)"],[25,"rgba(255,0,0,1)"],[30,"rgba(255,0,0,1)"],
  ],
  wind: [
    [0,"rgba(70,130,180,0)"],[0.3,"rgba(64,137,179,.1)"],[0.6,"rgba(58,144,177,.143)"],[1,"rgba(51,155,175,.2)"],
    [1.5,"rgba(42,169,172,.267)"],[2,"rgba(34,167,150,.333)"],[3,"rgba(20,157,100,.467)"],[4,"rgba(9,144,48,.6)"],
    [5,"rgba(0,128,0,.733)"],[6,"rgba(28,146,0,.867)"],[7,"rgb(64 164 0)"],[8,"rgb(106 182 0)"],
    [10,"rgb(211 219 0)"],[12,"rgb(255 165 0)"],[14,"rgb(255 110 0)"],[16,"rgb(255 55 0)"],
    [18,"rgb(255 0 0)"],[21,"rgb(201 0 86)"],[25,"rgb(128 0 128)"],[30,"rgb(124 2 83)"],[40,"rgb(116 5 5)"],
  ],
  snow: [
    [0,"rgba(255,255,255,0)"],[0.1,"rgba(76,216,251,.6)"],[0.5,"rgba(43,136,252,.778)"],[1,"rgb(0 0 255)"],
    [2,"rgb(0 118 236)"],[3,"rgb(0 218 218)"],[5,"rgb(0 180 0)"],[7,"rgb(25 190 0)"],
    [10,"rgb(68 205 0)"],[15,"rgb(153 230 0)"],[20,"rgb(255 255 0)"],[30,"rgb(255 223 0)"],[40,"rgb(255 191 0)"],
  ],
};

const cloudPalettes: Record<"light" | "dark", ColorStop[]> = {
  light: [
    [0,"rgba(255,255,255,0)"],[10,"rgba(249,251,253,.141)"],[20,"rgba(244,247,250,.4)"],[30,"rgba(233,239,244,.475)"],
    [40,"rgba(220,226,233,.55)"],[50,"rgba(209,213,219,.625)"],[60,"rgba(188,193,202,.7)"],[70,"rgba(166,173,184,.775)"],
    [80,"rgba(138,147,162,.85)"],[90,"rgba(104,115,133,.925)"],
  ],
  dark: [
    [0,"rgba(11,18,32,0)"],[10,"rgba(31,43,64,.141)"],[20,"rgba(59,71,89,.4)"],[30,"rgba(89,100,116,.475)"],
    [40,"rgba(120,131,148,.55)"],[50,"rgba(156,163,175,.625)"],[60,"rgba(177,183,193,.7)"],[70,"rgba(198,203,210,.775)"],
    [80,"rgba(214,219,226,.85)"],[90,"rgba(226,232,239,.925)"],
  ],
};

function makeGradient(layer: LayerInfo, darkMap: boolean) {
  const stops = layer.id === "clouds" ? cloudPalettes[darkMap ? "dark" : "light"] : palettes[layer.id];
  const span = layer.scaleMax - layer.scaleMin;
  const visibleStops = stops.filter(([value]) => value <= layer.scaleMax);
  const cssStops = visibleStops.map(([value, color], index) => {
    const start = Math.max(0, Math.min(100, ((value - layer.scaleMin) / span) * 100));
    const nextValue = visibleStops[index + 1]?.[0];
    const end = nextValue == null ? 100 : Math.max(start, Math.min(100, ((nextValue - layer.scaleMin) / span) * 100));
    // OM renders breakpoint palettes as discrete bands; keep the legend stepped too.
    return `${color} ${start}% ${end}%`;
  });
  return `linear-gradient(90deg,${cssStops.join(",")})`;
}

function dayLabel(date: string) {
  return new Date(date + "T12:00:00Z").toLocaleDateString("en-GB", {
    weekday: "long", day: "numeric", month: "short", timeZone: "UTC",
  });
}

export default function MapLegendTimeline({ layer, hours, selectedTime, darkMap, onSelectHour }: Props) {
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

  const gradient = useMemo(() => makeGradient(layer, darkMap), [layer, darkMap]);

  return (
    <section className={styles.panel} aria-label="Map legend and forecast timeline">
      <div className={styles.legend}>
        <div className={styles.legendHeading}>
          <strong>{layer.label} colour scale</strong>
          <span>{layer.unit}</span>
        </div>
        <div className={styles.gradient} style={{ background: gradient }} role="img" aria-label={`${layer.label} colour scale from ${layer.scaleMin} to ${layer.scaleMax} ${layer.unit}`} />
        <div className={styles.ticks}>
          {layer.legend.map((tick, index) => {
            const position = ((tick - layer.scaleMin) / (layer.scaleMax - layer.scaleMin)) * 100;
            const edge = index === 0 ? "start" : index === layer.legend.length - 1 ? "end" : "middle";
            return <span key={tick} className={styles.tick} data-edge={edge} style={{ left: `${position}%` }}>{tick}</span>;
          })}
        </div>
      </div>
      <div className={styles.timeline} aria-label="Choose forecast day and hour">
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
