import React from "react";

type Props = {
  times: string[];
  temperature: (number | null)[];
  precipitation: (number | null)[];
  cloudCover: (number | null)[];
  windSpeed: (number | null)[];
  windDirection: (number | null)[];
  unitLabel?: string;
};

const finite = (value: number | null | undefined): value is number =>
  typeof value === "number" && Number.isFinite(value);

export default function Meteogram({
  times, temperature, precipitation, cloudCover, windSpeed, windDirection, unitLabel = "°C",
}: Props) {
  const count = Math.min(48, times.length, temperature.length, precipitation.length, cloudCover.length, windSpeed.length, windDirection.length);
  if (count < 2) return <p style={{ color: "#8da4b5", fontSize: 12 }}>Not enough hourly data for a meteogram.</p>;

  const temps = temperature.slice(0, count).filter(finite);
  const tMin = temps.length ? Math.floor(Math.min(...temps) - 2) : 0;
  const tMax = temps.length ? Math.ceil(Math.max(...temps) + 2) : 10;
  const tRange = Math.max(4, tMax - tMin);
  const rainMax = Math.max(1, ...precipitation.slice(0, count).filter(finite));
  const x = (index: number) => 24 + index * (672 / Math.max(1, count - 1));
  const tempY = (value: number) => 20 + ((tMax - value) / tRange) * 92;
  const tempPath = temperature.slice(0, count).map((value, index) =>
    finite(value) ? `${index === 0 || !temperature.slice(0, index).some(finite) ? "M" : "L"} ${x(index).toFixed(1)} ${tempY(value).toFixed(1)}` : ""
  ).filter(Boolean).join(" ");
  const rainBars = precipitation.slice(0, count).map((value, index) => finite(value) ? {
    x: x(index) - Math.max(2, 5 - count / 18), y: 176 - Math.max(1, value / rainMax * 40),
    height: Math.max(1, value / rainMax * 40), value, index,
  } : null).filter((item): item is NonNullable<typeof item> => item !== null);
  const cloudPoints = cloudCover.slice(0, count).map((value, index) =>
    finite(value) ? `${x(index).toFixed(1)},${204 - value * 0.13}` : null
  ).filter((value): value is string => value !== null);
  const cloudPath = cloudPoints.length ? `M ${cloudPoints.join(" L ")} L ${x(count - 1)},205 L 24,205 Z` : "";
  const tickStep = count > 24 ? 6 : 3;

  return (
    <section aria-label="48-hour weather meteogram" style={{ marginTop: 14, padding: "13px 12px 10px", border: "1px solid #263d4d", borderRadius: 10, background: "#0c1a26" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, marginBottom: 8 }}>
        <strong style={{ fontSize: 12, color: "#e4eef5" }}>48-hour meteogram</strong>
        <span style={{ fontSize: 9, letterSpacing: ".08em", color: "#7894a7" }}>MODEL HOURLY GUIDANCE</span>
      </div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: "8px 14px", fontSize: 10, color: "#a9bfce", marginBottom: 5 }}>
        <span><i style={{ display: "inline-block", width: 13, height: 3, background: "#f0b85a", verticalAlign: "middle", marginRight: 5 }} />Temperature ({unitLabel})</span>
        <span><i style={{ display: "inline-block", width: 8, height: 8, background: "#45b8d1", verticalAlign: "middle", marginRight: 5 }} />Precipitation</span>
        <span><i style={{ display: "inline-block", width: 13, height: 5, background: "#8096b0", verticalAlign: "middle", marginRight: 5 }} />Cloud cover</span>
        <span>↗ Wind direction · speed in tooltip</span>
      </div>
      <svg viewBox="0 0 720 224" role="img" aria-label="Temperature curve, hourly precipitation bars, cloud cover ribbon and wind direction markers" style={{ display: "block", width: "100%", height: "auto", overflow: "visible" }}>
        {[20, 66, 112, 176, 205].map(y => <line key={y} x1="24" x2="696" y1={y} y2={y} stroke="#263b4b" strokeWidth="1" strokeDasharray={y === 176 ? "0" : "3 5"} />)}
        <path d={cloudPath} fill="#8096b0" opacity=".22" />
        {rainBars.map(bar => <rect key={bar.index} x={bar.x} y={bar.y} width={Math.max(2, 10 - count / 9)} height={bar.height} rx="1.5" fill="#45b8d1"><title>{times[bar.index]} · precipitation {bar.value.toFixed(1)} mm</title></rect>)}
        {tempPath && <path d={tempPath} fill="none" stroke="#f0b85a" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />}
        {temperature.slice(0, count).map((value, index) => finite(value) && index % tickStep === 0 ? <circle key={index} cx={x(index)} cy={tempY(value)} r="3" fill="#f0b85a"><title>{times[index]} · {value.toFixed(1)}{unitLabel}</title></circle> : null)}
        {windDirection.slice(0, count).map((direction, index) => finite(direction) && index % tickStep === 0 ? <text key={index} x={x(index)} y="151" textAnchor="middle" fill="#a9c8d8" fontSize="13" transform={`rotate(${(direction + 180) % 360} ${x(index)} 146)`}><title>{times[index]} · wind ${finite(windSpeed[index]) ? windSpeed[index].toFixed(0) : "—"} km/h · direction ${direction.toFixed(0)}°</title>↗</text> : null)}
        {temperature.slice(0, count).map((value, index) => finite(value) && index % tickStep === 0 ? <text key={`label-${index}`} x={x(index)} y="13" textAnchor="middle" fill="#e9c47f" fontSize="10">{Math.round(value)}°</text> : null)}
        {times.map((time, index) => index % tickStep === 0 ? <text key={`time-${index}`} x={x(index)} y="220" textAnchor="middle" fill="#8da4b5" fontSize="9">{time}</text> : null)}
      </svg>
      <p style={{ margin: "4px 0 0", color: "#7894a7", fontSize: 9, lineHeight: 1.45 }}>Precipitation bars show hourly totals (mm). Cloud ribbon shows cloud cover (%). Wind arrows point downwind; hover/tap markers for speed and source direction. Forecast guidance, not observations.</p>
    </section>
  );
}
