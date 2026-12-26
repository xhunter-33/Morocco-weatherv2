# Morocco Weather

A mobile-first weather website focused on Moroccan locations, using ECMWF forecast data through the Open-Meteo API.

## Independent source repository

This repository contains the application source and its Vite build setup. The original Floot deployment remains untouched while this independent version is tested.

## Run locally

Requirements: Node.js 22 or newer.

```bash
npm install
npm run dev
```

Create a production build:

```bash
npm run build
```

## Deploy free with GitHub Pages

1. Open this repository's **Settings → Pages**.
2. Under **Build and deployment**, choose **GitHub Actions** as the source.
3. Push to the `main` branch (or run the **Deploy Morocco Weather** workflow manually).
4. GitHub Actions builds the site and publishes the `dist` folder.

The expected address is:

`https://xhunter-33.github.io/Morocco-weatherv2/`

## Forecast data

The browser requests ECMWF forecast data from the public Open-Meteo API. No API key is embedded in the source. Forecast availability and terms depend on the upstream provider; keep its attribution and applicable terms.

## Current limitations

- The location forecast and map are included, but the map's weather-layer selector/legend is not yet a live gridded weather overlay.
- The independent build and deployment still need to be run and verified before this site should replace the original Floot deployment.
- Keep the original Floot site online until the independent version has been tested on desktop and Android.

## Source structure

- `pages/`: main Morocco Weather interface
- `components/`: UI controls used by the interface
- `helpers/`: forecast query hook
- `endpoints/`: forecast schema and legacy Floot endpoint reference
- `main.tsx`, `vite.config.ts`, `package.json`: independent Vite application setup
