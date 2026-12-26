# Morocco Weather

A mobile-first weather website focused on Moroccan locations. Point forecasts use ECMWF IFS data through the Open-Meteo API.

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

Before publishing, run both quality gates:

```bash
npm run typecheck
npm run build
```

## Free deployment

GitHub Actions deploys the `dist` folder to GitHub Pages whenever code is pushed to `main`. The workflow must pass TypeScript type-checking and the production build before it can publish.

## Data and attribution

- Point forecasts: ECMWF IFS through the Open-Meteo API.
- Map rendering: MapLibre GL.
- Map styles and tiles are supplied by their respective providers; keep provider attribution visible.
- Forecasts are model output, not official warnings or guaranteed observations.
- No API key is embedded in this public repository.

## Atmospheric diagnostics

The location forecast now requests additional hourly model fields where the selected provider supports them: mean sea-level pressure (hPa), relative humidity, dew point, wind gusts, CAPE, convective inhibition (CIN), lifted index, freezing-level height and visibility. Unsupported fields may be returned as null by a model. These are point-forecast diagnostics, not a gridded map analysis or an official warning. CAPE/CIN describe convective potential and must not be interpreted as a deterministic storm prediction.

## Current known limitation

The coloured weather-layer selector is still illustrative; it is not yet connected to a real gridded weather tile source. Point forecasts for selected cities are separate from that map overlay. See [the major-update roadmap](docs/MAJOR_UPDATE_ROADMAP.md).

## Reliability features

- Runtime validation of forecast responses and aligned time-series arrays.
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
