# North Africa Weather

A mobile-first weather workstation covering 140 curated city-centre forecast points across Morocco, Algeria, Tunisia, Libya, Egypt, Mauritania and Sudan. Point forecasts can use six global deterministic models through the Open-Meteo API, with separate multi-model ensemble guidance. Morocco remains the default landing area.

## Live website

https://xhunter-33.github.io/Morocco-weatherv2/

## Independent source repository

This repository contains the editable React, TypeScript and Vite application. The original Floot deployment is separate and remains available as a rollback backup.

## Run locally

Requirements: Node.js 22 or newer.

```bash
npm install
npm run dev
```

Before publishing, run all quality gates:

```bash
npm run typecheck
npm run test:geo
npm run test:specialist-api
npm run build
```

## Free deployment

GitHub Actions deploys the `dist` folder to GitHub Pages whenever code is pushed to `main`. The workflow must pass TypeScript type-checking and the production build before it can publish.

## Data and attribution

- Point forecasts: global numerical weather prediction models through the Open-Meteo API.
- Map rendering: MapLibre GL.
- Map styles and tiles are supplied by their respective providers; keep provider attribution visible.
- Forecasts are model output, not official warnings or guaranteed observations.
- No API key is embedded in this public repository.

## Atmospheric diagnostics

The location forecast requests model-specific hourly diagnostics where documented by the selected provider. Common fields include mean sea-level pressure (hPa), relative humidity, dew point and wind gusts. Additional fields vary by model: ECMWF IFS HRES supplies CAPE, convective inhibition and visibility; ICON Global supplies CAPE and freezing-level height; UKMO Global supplies convective inhibition; ECMWF AIFS supplies CAPE; CMA GRAPES supplies CAPE, convective inhibition, lifted index and visibility; GFS supplies CAPE, convective inhibition, lifted index, freezing-level height and visibility.

A diagnostic that is unavailable for a model is normalized to a null time series and displayed as unavailable, rather than blocking the entire forecast response. A live API smoke test found that ECMWF AIFS currently returns no numeric 10 m wind-gust values for the El Jadida test point; the app therefore displays gusts as unavailable for that model when the provider supplies nulls. These are point-forecast diagnostics, not gridded map analyses or official warnings. CAPE and CIN describe convective potential and must not be interpreted as a deterministic storm prediction.

## Current known limitation

The five weather-map selections now use ECMWF IFS gridded overlays when the current run metadata publishes the requested variable and a matching valid time; unavailable fields are clearly reported instead of silently substituting point data. Regional outlines are loaded from the Morocco administrative-boundary dataset maintained by zkousama/morocco-communes (HCP geographic codes with OpenStreetMap-derived geometry; ODbL attribution applies). Official DGM vigilance remains linked directly because no authorized, stable machine-readable alert feed has been verified. The app also shows DGM-published observation-network totals, but does not claim to display live station measurements. When the administrative GeoJSON is available and valid, map taps and device coordinates are checked against its Polygon and MultiPolygon geometries (including interior holes); the coarse coverage outline is retained only as a fallback if that boundary source is unavailable or unusable. This improves geographic consistency but does not establish legal sovereignty or official service coverage. See [the major-update roadmap](docs/MAJOR_UPDATE_ROADMAP.md).

## Languages

The interface includes English, French, Arabic (right-to-left), Spanish and German. Tamazight is included as an early beta with Tifinagh script support; untranslated interface copy falls back to English while the translation is completed and reviewed. The selected language is saved locally in the browser.

## Morocco-wide city monitor

- A lazily loaded national comparison panel requests current ECMWF IFS HRES conditions for all 40 preset cities and mountain locations in one multi-coordinate request.
- Includes region and city filters, sortable temperature/rain/precipitation/snowfall/wind columns, and national high/low summaries.
- Values are model-derived current conditions, not DGM station observations; unavailable fields remain blank.

## Historical climate archive

- Interactive ERA5 / ERA5-Land daily archive for the selected Moroccan coordinate, with selectable date ranges and daily temperature, precipitation, snowfall, wind and sunshine records.
- ERA5 provides temperature, precipitation, snowfall, wind and sunshine summaries. ERA5-Land is restricted to supported temperature fields in this panel; unsupported values remain blank.
- ERA5 and ERA5-Land have an approximately five-day publication delay.
- The archive is explicitly labelled as reanalysis, not live station observations; ERA5 begins in 1940 and ERA5-Land begins in 1950. The latest daily records may be revised or unavailable.

## Forecast exploration

- Hourly precipitation chart for the next 24 visible forecast hours, with missing values kept distinct from zero.
- Ensemble spread summary showing the range of precipitation-member frequencies and the across-system temperature envelope; these are guidance-spread indicators, not calibrated confidence scores.
- Forecast date and time labels preserve the selected location's local forecast clock, independent of the device timezone.
- Ensemble requests are deferred until the ensemble panel approaches the viewport to reduce initial mobile network and CPU load.



## Advanced weather intelligence

- Six-model deterministic comparison now includes ECMWF IFS HRES, ECMWF AIFS, NOAA GFS, DWD ICON, UKMO Global and CMA GRAPES. The selected valid hour is aligned where model time steps permit; a separate spread summary shows model disagreement, not confidence.
- Ensemble outlook adds member-based probabilities for 24-hour and 72-hour rain/snow accumulation thresholds plus P10–P90 accumulation ranges. Probabilities are raw member frequencies and are not locally calibrated.
- Upper-air laboratory uses ECMWF IFS 0.25° pressure-level fields: 850 hPa temperature, humidity and wind; 700 hPa vertical velocity; and 500 hPa geopotential height. It is a separate ~25 km pressure-level feed, not the 9 km HRES surface grid.
- Model terrain elevation is surfaced from the provider's default 90 m digital elevation model; it is a model downscaling reference, not a surveyed elevation for every mountain trail.

- Six-model deterministic comparison with selected-time model disagreement ranges, while missing model values remain distinct from zero.
- CAMS Global air-quality guidance for US AQI, PM2.5, PM10 and Saharan dust. These are atmospheric-model estimates, not local station measurements.
- Hourly UV index plus daily UV maximum, sunrise and sunset from the selected weather forecast model.
- Regional administrative outlines are a separate reference layer; they do not yet replace the coarse coordinate-coverage guard.
- Weather map overlays use Open-Meteo's OM file protocol. Its upstream package is documented as under construction, so every variable is checked against the current run metadata and missing overlays fail closed.

## Reliability features

- Runtime validation of forecast responses and aligned time-series arrays.
- Model-specific variable requests to avoid asking a provider for unsupported diagnostics.
- Missing diagnostic series are represented as null values without breaking core forecast data.
- Request cancellation and timeout handling.
- Cached point forecasts and graceful UI error recovery.
- Installable web-app metadata and a limited offline app-shell cache.
- Automated type-check and production build before deployment.

Offline mode only caches the website shell and same-origin static assets. It does not claim that live forecasts or third-party map tiles are available offline.

## Source structure

- `pages/`: main weather interface
- `components/`: shared UI controls and error boundary
- `helpers/`: forecast query lifecycle
- `endpoints/`: forecast request and runtime response validation
- `public/`: web app manifest, icon, service worker and crawler files
- `docs/`: engineering roadmap
- `.github/workflows/`: automated build and deployment
