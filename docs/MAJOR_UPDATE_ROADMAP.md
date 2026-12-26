# Morocco Weather — Current Architecture and Remaining Work

This repository is the independent React, TypeScript and Vite application. GitHub Pages publishes only the `main` branch; work on feature branches remains unpublished until merged.

## Current architecture

- React + TypeScript + Vite frontend with TanStack Query.
- MapLibre map with Esri topographic, satellite and street basemaps.
- Six selectable global deterministic forecast models through Open-Meteo: ECMWF IFS HRES, NOAA GFS, DWD ICON, UKMO Global, ECMWF AIFS and CMA GRAPES.
- Seven ensemble model feeds, requested only when the ensemble panel approaches the viewport; member-based 24 h / 72 h precipitation and snowfall threshold frequencies and P10–P90 accumulation ranges are shown when complete windows are available.
- Forty Moroccan city/town presets, map-coordinate selection and optional device geolocation.
- Map taps and device coordinates use the loaded administrative GeoJSON Polygon/MultiPolygon geometries when valid, including exclusion of interior holes; the approximate coverage polygon is a fallback only when the external boundary payload is unavailable or unusable. This is a geographic data guard, not a legal sovereignty determination.
- ECMWF IFS precipitation raster shading is available when the selected forecast hour matches a published grid time. Temperature, wind, snowfall and cloud selections are point-forecast values, not gridded map overlays.
- Forecast Accuracy Lab compares archived forecast vintages with ERA5 reanalysis. ERA5 is a reanalysis proxy, not independent station observations.
- GitHub Actions type-check/build/deploy pipeline and GitHub Pages static hosting.

## Reliability and experience features

- Runtime validation of upstream forecast payloads and aligned hourly/daily series.
- Request cancellation, timeouts, query caching and graceful error states.
- Specialist panels use React.lazy/Suspense boundaries and separate cacheable chunks for heavy dependencies (MapLibre, React, Open-Meteo weather-grid, TanStack Query and icons).
- CI runs geographic regression tests (Polygon/MultiPolygon, holes, edges, invalid payloads and fallback) plus live seasonal and previous-runs API contract smoke tests.
- WMO weather-code icons for current, hourly and daily forecasts.
- Forecast date/time display preserves the selected location's local forecast clock independently of the device timezone.
- Map timeline supports Play/Pause playback, advancing the selected model frame and point forecast together.
- High-elevation locations (provider DEM elevation ≥700 m) receive a dedicated mountain-conditions panel with selected-hour snow, freezing-level and wind guidance plus ensemble snow-frequency spread.
- Hourly precipitation chart for the first 24 visible forecast hours.
- Ensemble guidance shows raw member-frequency probabilities for selected-hour precipitation/snow/freezing conditions, 24 h / 72 h rain and snow accumulation thresholds, and P10–P90 ranges. These are not locally calibrated probabilities.
- Six-model deterministic comparison includes IFS HRES, AIFS, GFS, ICON, UKMO and CMA GRAPES, with selected-time model disagreement ranges. Disagreement is not a calibrated confidence score.
- Upper-air laboratory uses ECMWF IFS 0.25° pressure-level temperature, humidity, wind, vertical velocity and geopotential height. This is a separate ~25 km global feed, not HRES 9 km surface output.
- Model terrain elevation is surfaced from the provider's default 90 m DEM downscaling reference.
- Accuracy leaderboard uses Day 1 rows consistently; detailed rows show separate matched sample counts for temperature, precipitation, wind and snowfall.
- DGM alerts are linked directly to the official live vigilance page. The official page requires its own JavaScript service, and no stable public data endpoint has been verified for automatic in-app import; the app therefore does not fabricate or reuse stale alerts.
- Service worker caches only the app shell and same-origin static assets; live forecast APIs and third-party map tiles are not cached as if current.

## Latest implementation status (feature branch)

### Implemented in this update
- All five map layer selections are wired to ECMWF IFS OM-file raster overlays. A variable is rendered only when the current metadata advertises it and a valid time matches the selected forecast hour; otherwise the layer is hidden and the UI reports why.
- Added six-model deterministic comparison for ECMWF IFS HRES, ECMWF AIFS, NOAA GFS, DWD ICON, UKMO Global and CMA GRAPES. Partial upstream failures remain visible as missing rows rather than being treated as zero.
- Added CAMS Global current-condition guidance for US AQI, PM2.5, PM10 and Saharan dust, explicitly labelled as model estimates.
- Added hourly UV index, daily maximum UV, sunrise and sunset to the selected model forecast.
- Added Moroccan regional outline GeoJSON using HCP-coded administrative reference data with ODbL geometry attribution.
- Added a DGM observation-network overview using the DGM's published counts. It is clearly not presented as live station data.
- Updated browser CI to build and test the pull-request preview rather than accidentally testing only the already-published website; corrected the Fahrenheit settings selector in the smoke test.

### Still gated by source access or further validation
- **Official DGM alerts:** the app still links to the live official vigilance page. No authorized, stable, documented machine-readable alert feed has been verified, so no automatic alert mirroring is claimed.
- **Station observations:** DGM confirms a national network, but live station values require authorized data access through the DGM network. CAMS and forecast models are not substitutes for observations.
- **Administrative precision:** regional outlines are displayed, but map taps and geolocation still use the approximate coverage polygon. Replacing that guard requires robust polygon containment, edge-case testing, and an explicit treatment of coverage/border scope.
- **Model initialization time:** show only forecast valid times until a dependable initialization timestamp is exposed by the selected provider.
- **OM map protocol:** the upstream package describes itself as under construction. Metadata validation and fail-closed behavior are used, but browser verification is required before release.

## Historical climate archive centre

- Added a date-range-driven ERA5 / ERA5-Land daily archive for the selected map location.
- ERA5 includes daily mean/max/min temperature, precipitation, snowfall, maximum wind and sunshine. ERA5-Land is limited to its supported temperature fields in this panel; unsupported precipitation, snow, wind and radiation fields remain unavailable.
- Keeps reanalysis clearly separated from observations and operational forecasts; dataset start dates differ (ERA5 1940, ERA5-Land 1950), and both products publish with an approximately five-day delay.
- Remaining enhancement: add multi-year monthly climatology and anomaly comparison only after the relevant climate API variables and response contracts are independently validated.

## Remaining workstreams

### 1. Official warning integration
- A candidate DGM feed path has been referenced publicly, but its response format, stability, browser access and reuse permission remain unverified. Validate with DGM or obtain an authorized feed before integrating it.
- Preserve issue time, valid period, hazard type, alert level, affected areas and source attribution.
- Never present an expired bulletin as current.

### 2. Full weather-map coverage
- Map overlays are now implemented conditionally for temperature, precipitation, wind, snowfall and cloud cover, gated by the current ECMWF IFS run's published variable list and time coverage.
- Keep each overlay's valid time, units, source and opacity synchronized with the selected timeline.
- Do not imply that point forecasts are map-wide raster analyses.

### 3. Geographic precision
- Regional outlines are now shown from the HCP-coded Morocco administrative dataset; replace the coarse point-in-country guard with tested polygon containment and document geographic scope.
- Document the chosen boundary source and treatment of disputed or special administrative areas.
- Validate city presets and map-tap coverage against that geometry.

### 4. Forecast provenance
- A six-model comparison, UV index and daylight times are now included. Add model initialization/run timestamps only when the provider exposes them reliably; current responses expose forecast-valid times but not a dependable initialization timestamp.
- Keep forecast values separate from observations, radar and official warnings.

### 5. Engineering verification
- Run TypeScript type-check, production build, live API smoke tests and browser/mobile smoke tests before merging.
- Add focused tests for timezone conversion, polygon containment, weather-code mapping, unit conversion and precipitation chart missing-data handling.
- Keep dependency and API compatibility checks current.

## Important limitations

- Upper-air fields use ECMWF IFS 0.25° (~25 km), not native HRES 9 km. Pressure-level heights vary with atmospheric conditions.
- Ensemble accumulation frequencies require complete 24 h / 72 h member windows; missing/incomplete windows are omitted. These raw frequencies are not calibrated local probabilities.
- Model disagreement ranges summarize differences among model outputs; they do not estimate a statistical probability of forecast error.

- The DGM panel opens the official source; it does not claim to display a live in-app mirror or live station readings.
- Weather overlays are conditional on current ECMWF IFS metadata and valid-time coverage; the OM protocol package remains under construction.
- Geographic containment prefers the loaded administrative GeoJSON and falls back to an approximate supported-area outline only if the source is unavailable or invalid. Boundary-source scope still requires review.
- Accuracy scores are based on ERA5 reanalysis grid comparisons, not independent Moroccan station observations.
- Ensemble frequencies and spread are not locally calibrated probabilities.
- The timeline is a forecast, not live radar. Playback animates model forecast frames; it does not create or imply observed radar imagery.
- Mountain conditions are point guidance at the selected coordinate, not a route/trail forecast or avalanche assessment.
