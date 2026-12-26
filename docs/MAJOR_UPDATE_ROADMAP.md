# Morocco Weather — Major Update Preparation

This repository is the independent application source. The published Floot site is a separate backup and is not modified by this repository.

## Current architecture

- React + TypeScript + Vite frontend.
- MapLibre map with Morocco-focused city markers and base-map styles.
- ECMWF IFS point forecasts requested from Open-Meteo.
- TanStack Query for request caching and lifecycle management.
- GitHub Actions type-check/build/deploy pipeline.
- GitHub Pages static hosting.
- Installable web-app metadata and a small offline app-shell cache.

## Reliability work already in place

- Runtime validation of upstream forecast payloads.
- Consistency checks for hourly and daily time-series lengths.
- Request cancellation when a city query is superseded.
- A 15-second forecast request timeout.
- Cached forecast data retained for one hour in the query client.
- React error boundary with a recovery action.
- Service worker caches the app shell and same-origin static assets only; live weather API responses and third-party map tiles are deliberately not cached as if they were current.
- Deployment is blocked unless TypeScript type-checking and the production build both pass.

## Major-update workstreams

### 1. Weather data platform
- Add a provider adapter layer so ECMWF, ICON and GFS can be compared without coupling UI components to one API.
- Record model run time, provider, resolution, units and forecast-valid time separately.
- Add provider health checks, request diagnostics and graceful fallback messaging.
- Keep model forecasts distinct from observations and warnings.

### 2. Real weather map
- Replace illustrative legends with genuine gridded weather data.
- Use a documented tile/vector/raster source with clear licensing and attribution.
- Support temperature, precipitation, snowfall, wind and cloud fields with matching units and valid times.
- Ensure the selected timeline hour actually changes the map layer.

### 3. Forecast experience
- Add model comparison, hourly precipitation probability where available, gusts, pressure and visibility.
- Add forecast charts, elevation-aware mountain location handling and clear forecast issue times.
- Keep point forecasts and gridded map values visibly distinct.

### 4. Engineering quality
- Add automated unit tests for unit conversions, time selection, input validation and API response parsing.
- Add browser smoke tests for map startup, city search, forecast loading and mobile navigation.
- Add a dependency lockfile and dependency update checks.
- Add accessibility checks and performance budgets.

### 5. Product readiness
- Add a clear About/Data Sources page with model/provider attribution.
- Add privacy and offline behaviour notes.
- Test mobile layouts, slow connections and unsupported map tile providers.
- Keep the existing live deployment as rollback until the new version passes acceptance tests.

## Important current limitation

The point forecast API is live, but the map's coloured weather shading is still illustrative. Do not describe it as a live radar or gridded forecast layer until a real map data source has been integrated and tested.
