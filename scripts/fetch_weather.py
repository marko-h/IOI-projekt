"""Fetch historical hourly weather data for Ljubljana from Open-Meteo Archive API.

Data source: Open-Meteo Historical Weather API (https://open-meteo.com/)
Location: Ljubljana city center (lat=46.0569, lon=14.5058)
"""

from __future__ import annotations

import csv
import json
import urllib.parse
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT_CSV = ROOT / "data" / "weather_ljubljana_hourly.csv"

# Ljubljana city center coordinates
LATITUDE = 46.0569
LONGITUDE = 14.5058

# 1-day buffer around the trip range (2022-08-26 to 2023-07-15) in UTC
START_DATE = "2022-08-25"
END_DATE = "2023-07-16"

HOURLY_VARS = [
    "temperature_2m",
    "precipitation",
    "rain",
    "snowfall",
    "wind_speed_10m",
    "weather_code",
]


def fetch_open_meteo() -> dict:
    params = urllib.parse.urlencode(
        {
            "latitude": LATITUDE,
            "longitude": LONGITUDE,
            "start_date": START_DATE,
            "end_date": END_DATE,
            "hourly": ",".join(HOURLY_VARS),
            "timezone": "UTC",
        }
    )
    url = f"https://archive-api.open-meteo.com/v1/archive?{params}"
    print(f"Requesting Open-Meteo Archive API:\n  {url}")
    req = urllib.request.Request(url, headers={"User-Agent": "IOI-Ljubljana-BikeVis/1.0"})
    with urllib.request.urlopen(req, timeout=60) as resp:
        return json.loads(resp.read().decode("utf-8"))


def main() -> None:
    payload = fetch_open_meteo()
    hourly = payload["hourly"]
    times = hourly["time"]
    n = len(times)
    print(f"Received {n} hourly records (UTC) from {times[0]} to {times[-1]}.")

    OUT_CSV.parent.mkdir(parents=True, exist_ok=True)
    fieldnames = ["time_utc", *HOURLY_VARS]
    with OUT_CSV.open("w", newline="", encoding="utf-8") as f:
        writer = csv.writer(f)
        writer.writerow(fieldnames)
        for i in range(n):
            row = [times[i]] + [hourly[var][i] for var in HOURLY_VARS]
            writer.writerow(row)

    print(f"Saved weather data to {OUT_CSV}")


if __name__ == "__main__":
    main()
