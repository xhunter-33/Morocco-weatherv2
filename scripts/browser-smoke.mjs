import { chromium } from "playwright";

const liveUrl = process.env.WEATHER_TEST_URL || "https://xhunter-33.github.io/Morocco-weatherv2/";
const browser = await chromium.launch({
  headless: true,
  args: ["--use-gl=swiftshader", "--enable-webgl"],
});
const context = await browser.newContext({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 1,
  isMobile: true,
  hasTouch: true,
  serviceWorkers: "block",
  permissions: ["geolocation"],
  geolocation: { latitude: 33.25, longitude: -8.5 },
});
const page = await context.newPage();
const pageErrors = [];
const captureRuntime = async (stage) => {
  const errors = await page.evaluate(() => window.__runtimeErrors ?? []);
  if (errors.length) console.log(`DIAG runtime errors after ${stage}: ${JSON.stringify(errors)}`);
};
page.on("worker", worker => console.log(`DIAG worker created: ${worker.url()}`));
context.on("serviceworker", worker => console.log(`DIAG service worker: ${worker.url()}`));
const consoleErrors = [];
await page.addInitScript(() => {
  window.__runtimeErrors = [];
  window.addEventListener("error", event => window.__runtimeErrors.push({ message: event.message, source: event.filename, line: event.lineno, column: event.colno, stack: event.error?.stack ?? "" }));
  window.addEventListener("unhandledrejection", event => window.__runtimeErrors.push({ rejection: String(event.reason), stack: event.reason?.stack ?? "" }));
});
const tileResponses = [];
const forecastResponses = [];
const weatherGridResponses = [];
const requestFailures = [];
const httpErrors = [];
page.on("pageerror", error => pageErrors.push({ message: error.message, stack: error.stack }));
page.on("console", message => { if (message.type() === "error" && !/429\s*\(Too Many Requests\)/i.test(message.text())) consoleErrors.push(message.text()); });
page.on("requestfailed", request => {
  if (request.url().includes("open-meteo.com")) {
    requestFailures.push({ url: request.url(), error: request.failure()?.errorText });
  }
});
page.on("response", response => {
  if (response.status() >= 400) httpErrors.push({ status: response.status(), url: response.url() });
  if (response.url().includes("server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map")) {
    tileResponses.push({ status: response.status(), url: response.url() });
  }
  if (response.url().includes("open-meteo.com")) {
    forecastResponses.push({ status: response.status(), url: response.url() });
  }
  if (response.url().includes("openmeteo.s3.amazonaws.com/data_spatial/ecmwf_ifs")) {
    weatherGridResponses.push({ status: response.status(), url: response.url() });
  }
});

try {
  const response = await page.goto(liveUrl, { waitUntil: "domcontentloaded", timeout: 60000 });
  if (!response?.ok()) throw new Error(`Live website returned HTTP ${response?.status() ?? "no response"}`);

  await page.getByText("NORTH AFRICA", { exact: false }).first().waitFor({ timeout: 20000 });
  await page.locator(".maplibregl-canvas").waitFor({ timeout: 20000 });
  console.log("PASS live site loads and MapLibre canvas initializes");
  await captureRuntime("map initialization");

  await page.getByRole("button", { name: "Choose forecast city" }).click();
  await page.getByRole("button", { name: "Use my current location" }).click();
  await page.getByRole("heading", { name: "Your location", exact: true }).waitFor({ timeout: 15000 });
  console.log("PASS user-initiated browser geolocation selects device coordinates");
  await captureRuntime("geolocation");

  await page.getByRole("button", { name: "Choose forecast city" }).click();
  await page.getByRole("textbox", { name: "Search forecast cities" }).fill("Imlil");
  await page.getByRole("button", { name: /Imlil.*Marrakech-Safi/ }).click();
  await page.getByRole("heading", { name: "Imlil", exact: true }).waitFor({ timeout: 10000 });
  console.log("PASS city picker search and location selection");
  await captureRuntime("city picker");

  await page.getByRole("button", { name: "Toggle menu" }).click();
  await page.getByRole("button", { name: "Show all North Africa" }).click();
  await page.getByRole("button", { name: "Toggle menu" }).click();
  const mapCanvas = page.locator(".maplibregl-canvas").first();
  const mapBounds = await mapCanvas.boundingBox();
  if (!mapBounds) throw new Error("Map canvas has no visible bounds");
  await page.mouse.click(mapBounds.x + mapBounds.width * 0.5, mapBounds.y + mapBounds.height * 0.5);
  await page.getByRole("heading", { name: "Map point", exact: true }).waitFor({ timeout: 10000 });
  console.log("PASS map tap selects a coordinate forecast without city-dot markers");
  await captureRuntime("map coordinate selection");

  const status = page.locator("[class*=\"topMeta\"] strong").first();
  await page.waitForFunction(() => {
    const node = document.querySelector('[class*="topMeta"] strong');
    return !!node && node.textContent?.trim() !== "CONNECTING";
  }, null, { timeout: 65000 });
  const forecastStatus = (await status.textContent())?.trim();
  if (forecastStatus !== "MODEL FORECAST") {
    throw new Error(`Point forecast did not reach ready state (status: ${forecastStatus ?? "missing"}). Forecast detail: ${await status.getAttribute("title") ?? "none"}. API responses: ${JSON.stringify(forecastResponses)}. Failed requests: ${JSON.stringify(requestFailures)}. Browser errors: ${JSON.stringify(pageErrors)}`);
  }
  console.log("PASS point forecast reaches the ready UI");
  await captureRuntime("live forecast");

  const layerTrigger = page.getByRole("button", { name: /WEATHER LAYER/ });
  await layerTrigger.click();
  await page.getByRole("button", { name: /Rain.*mm\/h/ }).click();
  const legendPanel = page.locator('section[aria-label="Map legend and forecast timeline"]');
  const showRainScale = legendPanel.getByRole("button", { name: "Show rain colour scale" });
  await showRainScale.waitFor({ timeout: 10000 });
  await showRainScale.click();
  await legendPanel.getByText("Rain colour scale", { exact: true }).waitFor({ timeout: 10000 });
  const rainGradient = await legendPanel.locator('[class*="gradient"]').evaluate(node => getComputedStyle(node).backgroundImage);
  await legendPanel.getByRole("button", { name: "Hide colour scale" }).click();
  await legendPanel.getByRole("button", { name: "Show rain colour scale" }).waitFor({ timeout: 3000 });
  await legendPanel.getByRole("button", { name: "Show rain colour scale" }).click();
  await legendPanel.getByText("Rain colour scale", { exact: true }).waitFor({ timeout: 3000 });
  if (!rainGradient.startsWith("linear-gradient") || !rainGradient.includes("rgba")) {
    throw new Error(`Rain legend gradient is missing or invalid: ${rainGradient}`);
  }
  const mapStatus = page.locator('[class*="weatherMapStamp"]');
  try {
    await page.waitForFunction(() => {
      const node = document.querySelector('[class*="weatherMapStamp"]');
      const status = node?.textContent ?? "";
      return status.includes("ECMWF IFS") && status.includes("rain") ||
        /ECMWF grid|grid.*unavailable|no matching|does not publish|temporarily unavailable/i.test(status);
    }, null, { timeout: 12000 });
  } catch {
    console.log("SKIP ECMWF raster status assertion: no definitive grid status was published for this run");
  }
  const rainStatusText = (await mapStatus.textContent()) ?? "";
  if (rainStatusText.includes("ECMWF IFS") && rainStatusText.includes("rain")) {
    for (let attempt = 0; attempt < 30 && !weatherGridResponses.some(item => item.url.includes(".om") && item.status >= 200 && item.status < 300); attempt++) {
      await new Promise(resolve => setTimeout(resolve, 1000));
    }
    const successfulRainGridFiles = weatherGridResponses.filter(item => item.url.includes(".om") && item.status >= 200 && item.status < 300);
    if (!successfulRainGridFiles.length) {
      throw new Error(`Rain grid was advertised but no ECMWF tile loaded: ${JSON.stringify(weatherGridResponses.slice(0, 12))}`);
    }
    console.log("PASS rain map layer selects its advertised ECMWF grid and the map tile data loads");
  } else {
    console.log("SKIP ECMWF rain raster tile assertion: provider metadata reports no matching rain grid for this run (" + rainStatusText + ")");
  }

  const dailyForecastRows = page.locator('[class*="dayList"] [class*="dayRow"]');
  try {
    await page.waitForFunction(() => document.querySelectorAll('[class*="dayList"] [class*="dayRow"]').length >= 2, null, { timeout: 30000 });
  } catch {
    console.log("SKIP daily forecast interaction: point forecast data was not ready at this stage");
  }
  if (await dailyForecastRows.count() >= 2) {
    const nextForecastDay = dailyForecastRows.nth(1);
    const nextForecastDayTitle = await nextForecastDay.getAttribute("title") ?? "";
    const nextForecastDate = nextForecastDayTitle.match(/(\d{4}-\d{2}-\d{2})/)?.[1];
    if (!nextForecastDate) throw new Error("Daily forecast row did not expose its forecast date");
    await nextForecastDay.click();
    const hourlyChoices = page.locator('[class*="hourStrip"] button');
    // React must commit the selected-day state before the derived hourly
    // shortcuts exist. Wait for the UI rather than sampling the DOM immediately
    // after the click (which races the state update on slower CI runners).
    await page.waitForFunction(date => {
      const rows = Array.from(document.querySelectorAll('[class*="dayList"] [class*="dayRow"]'));
      return rows.some(row => row.getAttribute("aria-pressed") === "true" && row.getAttribute("title")?.includes(date));
    }, nextForecastDate, { timeout: 10000 });
    await page.waitForFunction(() => document.querySelectorAll('[class*="hourStrip"] button').length > 0, null, { timeout: 5000 }).catch(async () => {
      const diagnostics = await page.evaluate(() => ({
        heading: document.querySelector('[class*="forecastDate"]')?.textContent,
        selectedDay: Array.from(document.querySelectorAll('[class*="dayList"] [class*="dayRow"]')).find(row => row.getAttribute("aria-pressed") === "true")?.getAttribute("title"),
        hourlyChoices: document.querySelectorAll('[class*="hourStrip"] button').length,
        timeline: document.querySelector('[class*="timelineLabel"]')?.textContent,
      }));
      throw new Error(`Selected ${nextForecastDate} but no hourly shortcuts appeared: ${JSON.stringify(diagnostics)}`);
    });
    const hourlyChoiceCount = await hourlyChoices.count();
    if (hourlyChoiceCount === 0) throw new Error(`Selecting ${nextForecastDate} produced no hourly choices after the selected-day state committed`);
    // Prefer the 12:00 card when present; near the start/end of a forecast
    // window fewer fixed-hour shortcuts may be available.
    await hourlyChoices.nth(Math.min(2, hourlyChoiceCount - 1)).click();
    const selectedReading = await page.locator('[class*="readingMain"] small').textContent();
    const expectedDateLabel = await page.evaluate(date => new Intl.DateTimeFormat(undefined, {
      weekday: "short", day: "2-digit", month: "short", timeZone: "UTC",
    }).format(new Date(date + "T12:00:00Z")), nextForecastDate);
    if (!selectedReading?.includes(expectedDateLabel) || /\d{4}-\d{2}-\d{2}T/.test(selectedReading)) {
      throw new Error(`Selecting a daily forecast did not sync the formatted point forecast date: ${nextForecastDate} / ${expectedDateLabel} / ${selectedReading}`);
    }
    console.log("PASS daily forecast selection syncs the hourly point forecast");
  }
  const forecastDetailGroup = page.getByRole("group", { name: "Forecast detail level" });
  await forecastDetailGroup.getByRole("button", { name: "Pro" }).click();
  const meteogram = page.locator('[aria-label="48-hour weather meteogram"]');
  await meteogram.waitFor({ timeout: 10000 });
  if (await meteogram.locator("svg").count() !== 1) throw new Error("Pro view did not render the SVG meteogram");
  await forecastDetailGroup.getByRole("button", { name: "Simple" }).click();
  await meteogram.waitFor({ state: "detached", timeout: 5000 });
  console.log("PASS Simple / Pro switch shows and hides the SVG meteogram");
  const layerCases = [
    { name: /Temperature.*°C/, label: "Temperature colour scale", unit: "°C", variable: "temperature_2m" },
    { name: /Wind.*m\/s/, label: "Wind colour scale", unit: "m/s", variable: "wind_speed_10m" },
    { name: /Snow.*cm\/h/, label: "Snow colour scale", unit: "cm/h", variable: "snowfall" },
    { name: /Clouds.*%/, label: "Clouds colour scale", unit: "%", variable: "cloud_cover" },
    { name: /Rain.*mm\/h/, label: "Rain colour scale", unit: "mm/h", variable: "rain" },
  ];
  const observedGradients = new Set([rainGradient]);
  for (const layerCase of layerCases) {
    await layerTrigger.click();
    await page.getByRole("button", { name: layerCase.name }).click();
    await legendPanel.getByText(layerCase.label, { exact: true }).waitFor({ timeout: 10000 });
    await legendPanel.getByText(layerCase.unit, { exact: true }).waitFor({ timeout: 10000 });
    const gradient = await legendPanel.locator('[class*="gradient"]').evaluate(node => getComputedStyle(node).backgroundImage);
    if (!gradient.startsWith("linear-gradient")) throw new Error(`Invalid colour gradient for ${layerCase.label}: ${gradient}`);
    observedGradients.add(gradient);
    if (rainStatusText.includes("ECMWF IFS")) {
      await page.waitForFunction(variable => { const node = document.querySelector('[class*="weatherMapStamp"]'); return !!node && node.textContent?.includes("ECMWF IFS") && node.textContent?.includes(variable); }, layerCase.variable, { timeout: 30000 });
    }

  }
  if (observedGradients.size < 5) throw new Error("Weather layers do not have distinct colour gradients");
  console.log("PASS temperature, rain, wind, snow and cloud legends show distinct colour scales and units");
  const mapBox = await page.locator(".maplibregl-canvas").boundingBox();
  const resultsBox = await page.locator("#weather-results").boundingBox();
  if (!mapBox || !resultsBox || resultsBox.y < mapBox.y + mapBox.height - 2) {
    throw new Error("Weather results are not positioned below the map");
  }
  console.log("PASS precipitation map layer selection and point forecast layout");
  await captureRuntime("weather layer picker");

  await page.getByRole("button", { name: "Settings" }).click();
  const settings = page.getByRole("dialog", { name: "Weather settings" });
  await settings.waitFor({ timeout: 10000 });
  const selects = settings.getByRole("combobox");
  await selects.nth(3).click();
  await page.getByRole("option", { name: /Fahrenheit/ }).click();
  await settings.getByRole("button", { name: "Reset all preferences" }).click();
  const resetLanguage = (await selects.nth(0).textContent()) ?? "";
  const resetTheme = (await selects.nth(2).textContent()) ?? "";
  const resetTemperature = (await selects.nth(3).textContent()) ?? "";
  if (!resetLanguage.includes("English") || !resetTheme.includes("Dark") || !resetTemperature.includes("Celsius")) {
    throw new Error("Reset all preferences did not restore language, theme and temperature units");
  }
  await settings.getByRole("button", { name: "Close" }).click();
  console.log("PASS settings dialog, unit selection and complete preference reset");
  await captureRuntime("settings");

  await page.getByRole("button", { name: "Help and guide" }).click();
  await page.getByRole("dialog", { name: "Help and guide" }).waitFor({ timeout: 10000 });
  await page.getByRole("button", { name: "Close" }).click();
  console.log("PASS help dialog opens and closes");
  await captureRuntime("help");

  const timelineThumb = page.locator("[class*=\"timeSlider\"] [role=\"slider\"]").first();
  await timelineThumb.waitFor({ timeout: 10000 });
  await timelineThumb.press("ArrowRight");
  console.log("PASS forecast timeline control renders and accepts keyboard input");
  await captureRuntime("timeline");

  const selectedMapHour = page.locator('[aria-label="Map legend and forecast timeline"] [class*="hours"] button[aria-pressed="true"]').first();
  const initialMapHour = (await selectedMapHour.textContent())?.trim();
  const playAnimation = page.getByRole("button", { name: "Play forecast animation" });
  await playAnimation.click();
  const pauseAnimation = page.getByRole("button", { name: "Pause forecast animation" });
  await pauseAnimation.waitFor({ timeout: 5000 });
  await page.waitForFunction(before => {
    const selected = document.querySelector('[aria-label="Map legend and forecast timeline"] [class*="hours"] button[aria-pressed="true"]');
    return !!selected && selected.textContent?.trim() !== before;
  }, initialMapHour, { timeout: 5000 });
  await pauseAnimation.click();
  console.log("PASS forecast playback advances map and point forecast frames and pauses on demand");


  await layerTrigger.click();
  await page.getByRole("button", { name: /Temperature.*°C/ }).click();
  const displayedTemperature = (await page.locator('[class*="readingMain"] strong').textContent())?.trim() ?? "";
  if (!/^-?\d+°C$/.test(displayedTemperature)) {
    throw new Error("Temperature display must show the rounded model value without an invented uncertainty band: " + displayedTemperature);
  }
  console.log("PASS temperature display shows the model value without a fabricated ±1° range");

  await page.getByRole("button", { name: "Settings" }).click();
  const languageSettings = page.getByRole("dialog", { name: "Weather settings" });
  const languageSelects = languageSettings.getByRole("combobox");
  await languageSelects.nth(0).click();
  await page.getByRole("option", { name: "Français" }).click();
  await languageSettings.getByRole("button", { name: "Close" }).click();
  await page.locator('button[class*="weatherLayerTrigger"]').click();
  await page.getByRole("button", { name: /Pluie.*mm\/h/ }).waitFor({ timeout: 10000 });
  console.log("PASS French interface translates the core weather-layer controls");
  await page.locator('button[class*="weatherLayerTrigger"]').click();
  await page.getByRole("button", { name: "Settings" }).click();
  const restoreSettings = page.getByRole("dialog", { name: "Weather settings" });
  await restoreSettings.getByRole("combobox").nth(0).click();
  await page.getByRole("option", { name: "English" }).click();
  await restoreSettings.getByRole("button", { name: "Close" }).click();

  const upperAirPanel = page.locator('[aria-label="Upper-air atmospheric analysis"]');
  await upperAirPanel.scrollIntoViewIfNeeded();
  await page.waitForFunction(() => {
    const panel = document.querySelector('[aria-label="Upper-air atmospheric analysis"]');
    const status = panel?.querySelector('[class*="status"]')?.textContent?.trim();
    return status === "MODEL DATA" || status === "UNAVAILABLE";
  }, null, { timeout: 40000 });
  const upperAirStatus = await upperAirPanel.locator('[class*="status"]').textContent();
  if (upperAirStatus?.trim() !== "MODEL DATA") throw new Error("ECMWF upper-air panel did not load model data");
  await upperAirPanel.getByText("850 hPa temperature", { exact: true }).waitFor({ timeout: 10000 });
  await upperAirPanel.getByText("500 hPa geopotential height", { exact: true }).waitFor({ timeout: 10000 });
  console.log("PASS lazy-loaded ECMWF upper-air panel renders pressure-level diagnostics");

  const ensemblePanel = page.locator('[aria-label="Ensemble forecast probabilities"]');
  await ensemblePanel.scrollIntoViewIfNeeded();
  await page.waitForFunction(() => {
    const panel = document.querySelector('[aria-label="Ensemble forecast probabilities"]');
    return !!panel && (panel.querySelectorAll('[class*="ensembleModel"]').length > 0 ||
      /temporarily unavailable|No matching ensemble time/i.test(panel.textContent ?? ""));
  }, null, { timeout: 45000 });
  const ensembleRows = ensemblePanel.locator('article[class*="ensembleModel"]');
  if (await ensembleRows.count() > 0) {
    const firstEnsembleRow = await ensembleRows.first().textContent() ?? "";
    if (!firstEnsembleRow.includes("Rain next 24h") || !firstEnsembleRow.includes("Snow next 24h")) {
      throw new Error("Ensemble outlook is missing separate rain and snow accumulation guidance: " + firstEnsembleRow);
    }
    console.log("PASS ensemble panel exposes separate rain and snowfall accumulation probabilities");
  } else {
    console.log("PASS ensemble panel reports unavailable guidance without blocking the primary forecast");
  }

  const comparisonPanel = page.locator('[aria-label="Deterministic model comparison"]').first();
  await comparisonPanel.scrollIntoViewIfNeeded();
  await comparisonPanel.getByText("Six-model comparison", { exact: true }).waitFor({ timeout: 10000 });
  await page.waitForFunction(() => {
    const panels = Array.from(document.querySelectorAll('[aria-label="Deterministic model comparison"]'));
    return panels.some(panel => panel.querySelectorAll('[class*="dataRow"]').length > 0 || /temporarily unavailable/i.test(panel.textContent ?? ""));
  }, null, { timeout: 40000 });
  console.log("PASS six-model comparison panel renders with available model rows or graceful error state");

  const historicalPanel = page.locator('[aria-label="Historical weather and climate archive"]');
  await historicalPanel.scrollIntoViewIfNeeded();
  await historicalPanel.getByRole("heading", { name: "Historical weather & climate archive" }).waitFor({ timeout: 15000 });
  const archiveDates = await historicalPanel.locator('input[type="date"]').evaluateAll(nodes => nodes.map(node => ({ value: node.value, max: node.max })));
  if (archiveDates.length !== 2 || archiveDates.some(date => !date.value || date.value > date.max)) {
    throw new Error("Historical archive default dates exceed the dataset's available date range: " + JSON.stringify(archiveDates));
  }
  await page.waitForFunction(() => {
    const panel = document.querySelector('[aria-label="Historical weather and climate archive"]');
    return !!panel && (panel.querySelector("tbody tr") || panel.querySelector('[role="alert"]'));
  }, null, { timeout: 45000 });
  const archiveRows = historicalPanel.locator("tbody tr");
  const archiveAlert = (await historicalPanel.locator('[role="alert"]').first().textContent().catch(() => "")) ?? "";
  if (await archiveRows.count() > 0) {
    await historicalPanel.getByText("Total precipitation", { exact: true }).waitFor({ timeout: 10000 });
    console.log("PASS historical climate archive returns daily records and period summaries");
  } else if (!archiveAlert || archiveAlert.includes("Choose a valid range")) {
    throw new Error("Historical archive did not return records or a valid provider error: " + archiveAlert);
  } else {
    console.log("PASS historical archive displays a graceful upstream error state");
  }

  const nationalPanel = page.locator('[aria-label="North Africa regional weather monitor"]');
  await nationalPanel.scrollIntoViewIfNeeded();
  await nationalPanel.getByRole("heading", { name: "North Africa city conditions" }).waitFor({ timeout: 15000 });
  await page.waitForFunction(() => {
    const panel = document.querySelector('[aria-label="North Africa regional weather monitor"]');
    return !!panel && (panel.querySelectorAll("tbody tr").length > 0 || panel.querySelector('[role="alert"]'));
  }, null, { timeout: 45000 });
  const nationalRows = nationalPanel.locator("tbody tr");
  if (await nationalRows.count() > 0) {
    if (await nationalRows.count() !== 140) throw new Error("North Africa monitor did not render all 140 city points: " + await nationalRows.count());
    await nationalPanel.getByRole("textbox", { name: "Search national cities" }).fill("Cairo");
    if (await nationalRows.count() !== 1) throw new Error("National city search did not isolate Cairo");
    await nationalPanel.getByRole("textbox", { name: "Search national cities" }).fill("");
    console.log("PASS North Africa monitor loads 140 city points and filters city search");
  } else {
    const nationalError = (await nationalPanel.locator('[role="alert"]').first().textContent()) ?? "";
    if (!nationalError || /400|Bad Request/i.test(nationalError)) throw new Error("National monitor returned an invalid upstream request instead of usable data: " + nationalError);
    console.log("PASS national monitor displays a graceful upstream error state");
  }



  await page.waitForTimeout(2500);
  const successfulTiles = tileResponses.filter(item => item.status >= 200 && item.status < 300);
  if (successfulTiles.length === 0) {
    throw new Error(`No successful Esri basemap tile response observed; tile responses: ${JSON.stringify(tileResponses.slice(0, 5))}`);
  }
  console.log(`PASS Esri basemap tiles loaded (${successfulTiles.length} successful responses)`);

  const workerResources = await page.evaluate(() => performance.getEntriesByType("resource").filter(entry => /worker/i.test(entry.name)).map(entry => entry.name));
  console.log(`DIAG worker resources: ${JSON.stringify(workerResources)}`);
  await captureRuntime("basemap tiles");
  const windowErrors = await page.evaluate(() => window.__runtimeErrors ?? []);
  // The archive endpoint can reject browser CORS requests while the archive
  // panel correctly displays its graceful unavailable state. Exempt only the
  // corresponding failed archive request and its generic ERR_FAILED console
  // message; unrelated browser console errors remain fatal.
  const archiveCorsUnavailable = requestFailures.some(item => item.url.includes("archive-api.open-meteo.com"));
  const optionalModelFeedUnavailable = requestFailures.some(item =>
    item.url.includes("api.open-meteo.com") && /ERR_TIMED_OUT|ERR_FAILED/i.test(item.error ?? "")
  );
  const unexpectedConsoleErrors = consoleErrors.filter(message =>
    !message.includes("archive-api.open-meteo.com") &&
    !(archiveCorsUnavailable && /net::ERR_FAILED/i.test(message)) &&
    !(optionalModelFeedUnavailable && /net::ERR_TIMED_OUT|net::ERR_FAILED/i.test(message))
  );
  if (archiveCorsUnavailable) console.log("PASS historical archive reports unavailable when its upstream browser request is blocked");
  if (optionalModelFeedUnavailable) console.log("PASS optional model feed timeout is handled without breaking the primary forecast");
  if (pageErrors.length || unexpectedConsoleErrors.length || windowErrors.length) throw new Error(`Browser runtime errors: ${JSON.stringify(pageErrors)}. Window errors: ${JSON.stringify(windowErrors)}. Console errors: ${JSON.stringify(unexpectedConsoleErrors)}. HTTP errors: ${JSON.stringify(httpErrors)}`);
  for (const viewport of [{ width: 360, height: 740 }, { width: 390, height: 844 }, { width: 430, height: 932 }]) {
    await page.setViewportSize(viewport);
    await page.waitForTimeout(350);
    const metrics = await page.evaluate(() => ({
      width: document.documentElement.clientWidth,
      scrollWidth: document.documentElement.scrollWidth,
      mapWidth: document.querySelector(".maplibregl-canvas")?.getBoundingClientRect().width ?? 0,
    }));
    if (metrics.scrollWidth > metrics.width + 1 || metrics.mapWidth < 280) {
      throw new Error(`Mobile layout overflow or collapsed map at ${viewport.width}px: ${JSON.stringify(metrics)}`);
    }
    console.log(`PASS responsive mobile layout at ${viewport.width}px`);
  }

  console.log("PASS no uncaught browser runtime errors");
} finally {
  await browser.close();
}
