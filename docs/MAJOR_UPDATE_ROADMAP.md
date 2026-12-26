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

## Remaining workstreams

### 1. Official warning integration
- A candidate DGM feed path has been referenced publicly, but its response format, stability, browser access and reuse permission remain unverified. Validate with DGM or obtain an authorized feed before integrating it.
- Preserve issue time, valid period, hazard type, alert level, affected areas and source attribution.
- Never present an expired bulletin as current.

### 2. Full weather-map coverage
- Add independently verified gridded overlays for temperature, wind, snowfall and cloud cover if reliable feeds and licensing permit.
- Keep each overlay's valid time, units, source and opacity synchronized with the selected timeline.
- Do not imply that point forecasts are map-wide raster analyses.

### 3. Geographic precision
- Replace the coarse coverage outline with a vetted GeoJSON boundary appropriate to the app's declared geographic scope.
- Document the chosen boundary source and treatment of disputed or special administrative areas.
- Validate city presets and map-tap coverage against that geometry.

### 4. Forecast provenance
- Add model initialization/run timestamps only when the provider exposes them reliably. The current point-forecast response exposes forecast-valid times but not a dependable initialization timestamp.
- Keep forecast values separate from observations, radar and official warnings.

### 5. Engineering verification
- Run TypeScript type-check, production build, live API smoke tests and browser/mobile smoke tests before merging.
- Add focused tests for timezone conversion, polygon containment, weather-code mapping, unit conversion and precipitation chart missing-data handling.
- Keep dependency and API compatibility checks current.

## Important limitations

- The DGM panel opens the official source; it does not claim to display a live in-app mirror.
- Only precipitation currently has a verified weather raster. Other layer selections show point forecast values.
- Geographic containment is approximate until a vetted boundary dataset is integrated.
- Accuracy scores are based on ERA5 reanalysis grid comparisons, not independent Moroccan station observations.
- Ensemble frequencies and spread are not locally calibrated probabilities.
- The timeline is a forecast, not live radar.
