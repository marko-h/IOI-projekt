# Weather and Bike-Sharing Usage Patterns (Ljubljana)

**Authors:** Marko Horvat, Urša Keše, Maj Kikelj

## About

A web dashboard for exploring historical bike-sharing trips in Ljubljana alongside hourly weather data (temperature and precipitation).

Main views:
- **Station map:** Shows departures per station, top destinations when a station is selected, and route details when a route is clicked.
- **Hourly chart:** Compares average departures per hour of day between dry and wet hours.
- **Daily timeline:** Shows daily departures from August 2022 to July 2023 (marking missing days) with drag-to-filter by date.
- **Filters:** Date range, temperature, weekday/weekend, season, and precipitation (dry/wet and mm/h threshold).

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
