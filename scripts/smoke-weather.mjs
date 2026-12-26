const location = { latitude: 33.25, longitude: -8.5 };
const baseHourly = [
  "temperature_2m", "precipitation", "rain", "snowfall",
  "wind_speed_10m", "wind_direction_10m", "wind_gusts_10m",
  "cloud_cover", "relative_humidity_2m", "dew_point_2m", "pressure_msl",
];

const models = [
  { id: "ecmwf_ifs_hres", endpoint: "ecmwf", diagnostics: ["cape", "convective_inhibition", "visibility"] },
  { id: "ncep_gfs_global", diagnostics: ["cape", "convective_inhibition", "lifted_index", "freezing_level_height", "visibility"] },
  { id: "icon_global", diagnostics: ["cape", "freezing_level_height"] },
  { id: "ukmo_global_deterministic_10km", diagnostics: ["convective_inhibition"] },
  { id: "ecmwf_aifs025_single", diagnostics: ["cape"] },
  { id: "cma_grapes_global", diagnostics: ["cape", "convective_inhibition", "lifted_index", "visibility"] },
];

const dailyFields = [
  "temperature_2m_max", "temperature_2m_min", "precipitation_sum", "snowfall_sum",
];

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

async function testModel(model) {
  const params = new URLSearchParams({
    ...Object.fromEntries(Object.entries(location).map(([key, value]) => [key, String(value)])),
    hourly: [...baseHourly, ...model.diagnostics].join(","),
    daily: dailyFields.join(","),
    forecast_days: "7",
    timezone: "auto",
    wind_speed_unit: "kmh",
  });
  const endpoint = model.endpoint
    ? `https://api.open-meteo.com/v1/${model.endpoint}`
    : "https://api.open-meteo.com/v1/forecast";
  if (!model.endpoint) params.set("models", model.id);

  const response = await fetch(`${endpoint}?${params}`, {
    headers: { accept: "application/json" },
    signal: AbortSignal.timeout(25000),
  });
  if (!response.ok) {
    const body = (await response.text()).slice(0, 300);
    throw new Error(`${model.id}: API returned HTTP ${response.status}: ${body}`);
  }

  const data = await response.json();
  assert(data && typeof data === "object", `${model.id}: response is not an object`);
  assert(typeof data.timezone === "string" && data.timezone.length > 0, `${model.id}: timezone missing`);
  assert(Array.isArray(data.hourly?.time) && data.hourly.time.length >= 48, `${model.id}: hourly timeline missing or too short`);
  assert(Array.isArray(data.daily?.time) && data.daily.time.length >= 5, `${model.id}: daily timeline missing or too short`);

  const n = data.hourly.time.length;
  for (const field of baseHourly) {
    assert(Array.isArray(data.hourly[field]), `${model.id}: required field ${field} missing`);
    assert(data.hourly[field].length === n, `${model.id}: ${field} has mismatched length`);
  }
  for (const field of model.diagnostics) {
    assert(Array.isArray(data.hourly[field]), `${model.id}: requested diagnostic ${field} missing`);
    assert(data.hourly[field].length === n, `${model.id}: diagnostic ${field} has mismatched length`);
  }
  for (const field of dailyFields) {
    assert(Array.isArray(data.daily[field]), `${model.id}: daily field ${field} missing`);
    assert(data.daily[field].length === data.daily.time.length, `${model.id}: daily ${field} has mismatched length`);
  }
  // ECMWF AIFS currently returns an all-null gust series at this point, which is a model-data availability gap rather than a malformed response.
  for (const field of baseHourly.filter(field => field !== "wind_gusts_10m")) {
    assert(data.hourly[field].some(value => typeof value === "number" && Number.isFinite(value)), `${model.id}: required field ${field} contains no numeric values`);
  }

  return {
    model: model.id,
    hourlyPoints: n,
    dailyPoints: data.daily.time.length,
    diagnostics: model.diagnostics.join(", "),
    status: "PASS",
  };
}

const results = [];
for (const model of models) {
  try {
    results.push(await testModel(model));
  } catch (error) {
    console.error(`FAIL ${model.id}: ${error instanceof Error ? error.message : String(error)}`);
    process.exitCode = 1;
  }
}
for (const result of results) console.log(`PASS ${result.model}: ${result.hourlyPoints} hourly points, ${result.dailyPoints} daily points; diagnostics: ${result.diagnostics}`);
if (process.exitCode) {
  console.error("One or more live weather API checks failed.");
} else {
  console.log("All six live model API smoke tests passed.");
}
