# Morocco Weather — Current Architecture and Remaining Work

This repository is the independent React, TypeScript and Vite application. GitHub Pages publishes only the `main` branch; work on feature branches remains unpublished until merged.

## Current architecture

- React + TypeScript + Vite frontend with TanStack Query.
- MapLibre map with Esri topographic, satellite and street basemaps.
- Six selectable global deterministic forecast models through Open-Meteo: ECMWF IFS HRES, NOAA GFS, DWD ICON, UKMO Global, ECMWF AIFS and CMA GRAPES.
- Seven ensemble model feeds, requested only when the ensemble panel approaches the viewport.
- Forty Moroccan city/town presets, map-coordinate selection and optional device geolocation.
- An approximate Morocco coverage polygon guards map taps and device coordinates. It is not an authoritative administrative boundary.
- ECMWF IFS precipitation raster shading is available when the selected forecast hour matches a published grid time. Temperature, wind, snowfall and cloud selections are point-forecast values, not gridded map overlays.
- Forecast Accuracy Lab compares archived forecast vintages with ERA5 reanalysis. ERA5 is a reanalysis proxy, not independent station observations.
- GitHub Actions type-check/build/deploy pipeline and GitHub Pages static hosting.

## Reliability and experience features

- Runtime validation of upstream forecast payloads and aligned hourly/daily series.
- Request cancellation, timeouts, query caching and graceful error states.
- WMO weather-code icons for current, hourly and daily forecasts.
- Forecast date/time display preserves the selected location's local forecast clock independently of the device timezone.
- Hourly precipitation chart for the first 24 visible forecast hours.
- Ensemble spread summary shows raw precipitation-frequency ranges and an across-system temperature envelope. It is not a calibrated confidence score.
- Accuracy leaderboard uses Day 1 rows consistently; detailed rows show separate matched sample counts for temperature, precipitation, wind and snowfall.
- DGM alerts are linked directly to the official live vigilance page. The official page requires its own JavaScript service, and no stable public data endpoint has been verified for automatic in-app import; the app therefore does not fabricate or reuse stale alerts.
- Service worker caches only the app shell and same-origin static assets; live forecast APIs and third-party map tiles are not cached as if current.

## Latest implementation status (feature branch)

### Implemented in this update
- All five map layer selections are wired to ECMWF IFS OM-file raster overlays. A variable is rendered only when the current metadata advertises it and a valid time matches the selected forecast hour; otherwise the layer is hidden and the UI reports why.
- Added four-model deterministic comparison for ECMWF IFS HRES, NOAA GFS, DWD ICON and UKMO Global. Partial upstream failures remain visible as missing rows rather than being treated as zero.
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
- A four-model comparison, UV index and daylight times are now included. Add model initialization/run timestamps only when the provider exposes them reliably; current responses expose forecast-valid times but not a dependable initialization timestamp.
- Keep forecast values separate from observations, radar and official warnings.

### 5. Engineering verification
- Run TypeScript type-check, production build, live API smoke tests and browser/mobile smoke tests before merging.
- Add focused tests for timezone conversion, polygon containment, weather-code mapping, unit conversion and precipitation chart missing-data handling.
- Keep dependency and API compatibility checks current.

## Important limitations

- The DGM panel opens the official source; it does not claim to display a live in-app mirror or live station readings.
- Weather overlays are conditional on current ECMWF IFS metadata and valid-time coverage; the OM protocol package remains under construction.
- Geographic containment is approximate until a vetted boundary dataset is integrated.
- Accuracy scores are based on ERA5 reanalysis grid comparisons, not independent Moroccan station observations.
- Ensemble frequencies and spread are not locally calibrated probabilities.
- The timeline is a forecast, not live radar.
