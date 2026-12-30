# Weather and Bike-Sharing Usage Patterns (Ljubljana)

**Authors:** Marko Horvat, Urša Keše, Maj Kikelj

## About

A web dashboard for exploring historical bike-sharing trips in Ljubljana alongside hourly weather data (temperature and precipitation).

Main views:
- **Station map:** Shows departures or net flow (arrivals - departures) per station, top city-wide flows, per-station destinations, and route details.
- **Temporal chart:** Compares overall, dry, and wet average trips/hr by hour of day (with drag-to-filter by hour), weekday, or month.
- **Temporal OD flows:** Flowstrates-style heatmap of the top 30 routes across 24 hours, linked to the map on hover and click.
- **Daily timeline:** Shows daily departures from August 2022 to July 2023 (marking missing days) with drag-to-filter by date.
- **Filters:** Date range, hour range, temperature, weekday/weekend, season, and precipitation (dry/wet and mm/h threshold).

## Data Sources

- Bike-sharing trips and stations: [TUM European Bike-Sharing Dataset](https://github.com/TUMFTM/european-bike-sharing-dataset) (`data/trips_ljubljana.csv`, `data/stations_ljubljana.csv`)
- Historical hourly weather: [Open-Meteo Archive API](https://open-meteo.com/) for Ljubljana (`data/weather_ljubljana_hourly.csv`)

## Running the Dashboard

Requires Node.js:

```bash
cd app
npm install
npm run dev
```

## Libraries Used

- React + Vite
- Tailwind CSS
- Leaflet (OpenStreetMap tiles)
- D3.js
