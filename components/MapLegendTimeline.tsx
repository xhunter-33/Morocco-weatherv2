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
  temperature: "linear-gradient(90deg,#426fbd 0%,#54b9c2 25%,#9bcf8b 48%,#f0d36c 68%,#e98b50 84%,#c94c55 100%)",
  precipitation: "linear-gradient(90deg,#203f75 0%,#287fc1 28%,#39bfd0 58%,#8ce0c5 82%,#e7f4c7 100%)",
  wind: "linear-gradient(90deg,#3a9b91 0%,#7caa9e 28%,#8c9fd0 58%,#a77bc2 80%,#d77e9b 100%)",
  snow: "linear-gradient(90deg,#536f9d 0%,#83b6df 45%,#d6efff 78%,#ffffff 100%)",
  clouds: "linear-gradient(90deg,#263e53 0%,#60798f 35%,#9eafbc 70%,#e0e7ec 100%)",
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
                    {hour}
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
