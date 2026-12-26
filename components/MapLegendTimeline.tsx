import React, { useMemo } from "react";
import styles from "./MapLegendTimeline.module.css";

type LayerId = "temperature" | "precipitation" | "wind" | "snow" | "clouds";
type LayerInfo = { id: LayerId; label: string; unit: string; legend: string[] };
type HourPoint = { index: number; time: string };

type Props = {
  layer: LayerInfo;
  hours: HourPoint[];
  selectedTime?: string;
  onSelectHour: (index: number, date: string) => void;
};

const gradients: Record<LayerId, string> = {
  temperature: "linear-gradient(90deg,#2363fb 0%,#66abf5 16.7%,#72e8a5 33.3%,#09bf24 50%,#60c000 66.7%,#ffff00 75%,#ffb700 83.3%,#ff3700 91.7%,#93001a 100%)",
  precipitation: "linear-gradient(90deg,#85ccfa 0%,#0000ff 18%,#0a940a 34%,#c5ec03 52%,#ffee00 65%,#ffaa00 78%,#ff4400 91%,#ff0000 100%)",
  wind: "linear-gradient(90deg,#339baf 0%,#229f64 25%,#40a400 42%,#d3db00 60%,#ffa500 72%,#ff3700 82%,#800080 92%,#740253 100%)",
  snow: "linear-gradient(90deg,#ffffff 0%,#4cd8fb 10%,#2b88fc 22%,#0000ff 34%,#00dada 48%,#00b400 62%,#ffff00 78%,#ff8000 90%,#ff0000 100%)",
  clouds: "linear-gradient(90deg,rgba(31,43,64,.12) 0%,rgba(59,71,89,.4) 22%,rgba(120,131,148,.55) 48%,rgba(177,183,193,.7) 72%,rgba(226,232,239,.93) 100%)",
};

function dayLabel(date: string) {
  return new Date(date + "T12:00:00Z").toLocaleDateString("en-GB", {
    weekday: "long", day: "numeric", month: "short", timeZone: "UTC",
  });
}

export default function MapLegendTimeline({ layer, hours, selectedTime, onSelectHour }: Props) {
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

  return (
    <section className={styles.panel} aria-label="Map legend and forecast timeline">
      <div className={styles.legend}>
        <div className={styles.legendHeading}>
          <strong>{layer.label} colours</strong>
          <span>{layer.unit}</span>
        </div>
        <div className={styles.gradient} style={{ background: gradients[layer.id] }} />
        <div className={styles.ticks}>
          {layer.legend.map((tick, index) => <span key={index}>{tick}</span>)}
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
