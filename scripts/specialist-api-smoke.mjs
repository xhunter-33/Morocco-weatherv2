const checks = [
  {
    name: "ECMWF EC46 seasonal outlook",
    url: "https://seasonal-api.open-meteo.com/v1/seasonal?latitude=31.14&longitude=-7.92&hourly=precipitation&daily=temperature_2m_mean%2Csnowfall_sum&forecast_days=46&timezone=auto&models=ecmwf_ec46",
    required: [["hourly", "precipitation"], ["daily", "temperature_2m_mean"], ["daily", "snowfall_sum"]],
  },
  {
    name: "ECMWF previous-day forecast vintage",
    url: "https://previous-runs-api.open-meteo.com/v1/forecast?latitude=31.14&longitude=-7.92&hourly=temperature_2m_previous_day1%2Cprecipitation_previous_day1%2Cwind_speed_10m_previous_day1&models=ecmwf_ifs&past_days=7&forecast_days=7&timezone=auto",
    required: [["hourly", "temperature_2m_previous_day1"], ["hourly", "precipitation_previous_day1"], ["hourly", "wind_speed_10m_previous_day1"]],
  },
];

for (const check of checks) {
  const response = await fetch(check.url, { signal: AbortSignal.timeout(25000) });
  const body = await response.json().catch(() => null);
  if (response.status === 429) {
    console.log(`SKIP ${check.name}: provider rate limit (429); application must show unavailable guidance gracefully.`);
    continue;
  }
  if (!response.ok || !body || body.error) {
    throw new Error(`${check.name} failed with HTTP ${response.status}: ${body?.reason ?? "invalid JSON response"}`);
  }
  for (const [section, variable] of check.required) {
    if (!Array.isArray(body?.[section]?.[variable])) {
      throw new Error(`${check.name} returned no ${section}.${variable} series.`);
    }
  }
  console.log(`PASS ${check.name}: HTTP ${response.status}; expected variables present.`);
}
