# Weather and Bike-Sharing Usage Patterns (Ljubljana)

**Authors:** Marko Horvat, Urša Keše, Maj Kikelj

## About

A web dashboard for exploring historical bike-sharing trips in Ljubljana alongside hourly weather data (temperature and rainfall).

Main views:
- **Station map:** Station circle size shows the number of departures. Clicking a station shows its most common destinations, and clicking a route inspects that route across all views.
- **Hourly chart:** Compares average departures per hour of day for dry hours (< 0.1 mm rain) and rainy hours (>= 0.1 mm rain).
- **Daily timeline:** Shows total daily departures from August 2022 to July 2023, marks the 13 days with no recorded trips, and supports dragging to filter by date.
- **Filters:** Date range, temperature, weekday/weekend, season, and rainfall (rainfall filters the map and timeline while keeping both lines visible on the hourly chart).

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
