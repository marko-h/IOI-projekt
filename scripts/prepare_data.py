import csv
import json
from datetime import datetime, timedelta, timezone
from pathlib import Path
from zoneinfo import ZoneInfo

ROOT = Path(__file__).resolve().parent.parent
DATA_DIR = ROOT / "data"
OUT_DIR = ROOT / "app" / "public" / "data"

LJUBLJANA_TZ = ZoneInfo("Europe/Ljubljana")
RAIN_THRESHOLD_MM = 0.1
SEASONS = ["Spring", "Summer", "Autumn", "Winter"]


def get_season(month):
    if month in (3, 4, 5):
        return "Spring"
    if month in (6, 7, 8):
        return "Summer"
    if month in (9, 10, 11):
        return "Autumn"
    return "Winter"


def load_stations():
    stations = []
    id_to_idx = {}

    with (DATA_DIR / "stations_ljubljana.csv").open("r", encoding="utf-8-sig", newline="") as f:
        for row in csv.DictReader(f):
            sid = row["id"].strip()
            id_to_idx[sid] = len(stations)
            stations.append({
                "id": sid,
                "name": row["name"].strip(),
                "appNumber": row["app_number"].strip(),
                "terminalType": row["terminal_type"].strip(),
                "bikeRacks": int(row["bike_racks"]) if row["bike_racks"].strip() else 0,
                "lon": round(float(row["lon"]), 6),
                "lat": round(float(row["lat"]), 6),
            })

    return stations, id_to_idx


def load_weather():
    weather_path = DATA_DIR / "weather_ljubljana_hourly.csv"
    if not weather_path.exists():
        raise FileNotFoundError("Weather CSV not found. Run scripts/fetch_weather.py first.")

    weather = {}
    with weather_path.open("r", encoding="utf-8", newline="") as f:
        for row in csv.DictReader(f):
            key = row["time_utc"].strip()
            weather[key] = {
                "temp": float(row["temperature_2m"]) if row["temperature_2m"] != "" else 0.0,
                "precip": float(row["precipitation"]) if row["precipitation"] != "" else 0.0,
            }
    return weather


def load_trips():
    trips = []
    with (DATA_DIR / "trips_ljubljana.csv").open("r", encoding="utf-8-sig", newline="") as f:
        for row in csv.DictReader(f):
            dt_utc = datetime.fromtimestamp(float(row["time_start"]), tz=timezone.utc)
            dt_local = dt_utc.astimezone(LJUBLJANA_TZ)

            trips.append({
                "utc_hour": dt_utc.strftime("%Y-%m-%dT%H:00"),
                "local_date": dt_local.strftime("%Y-%m-%d"),
                "start_id": row["station_id_start"].strip(),
                "end_id": row["station_id_end"].strip(),
                "duration": round(float(row["duration"])) if row["duration"].strip() else 0,
                "distance": round(float(row["distance"])) if row["distance"].strip() else 0,
            })
    return trips


def date_range(start_str, end_str):
    cur = datetime.strptime(start_str, "%Y-%m-%d").date()
    end = datetime.strptime(end_str, "%Y-%m-%d").date()
    dates = []
    while cur <= end:
        dates.append(cur.strftime("%Y-%m-%d"))
        cur += timedelta(days=1)
    return dates


def main():
    stations, station_id_to_idx = load_stations()
    weather = load_weather()
    raw_trips = load_trips()

    active_dates = sorted({t["local_date"] for t in raw_trips})
    active_date_set = set(active_dates)
    all_dates = date_range(active_dates[0], active_dates[-1])
    missing_dates = [d for d in all_dates if d not in active_date_set]
    date_to_idx = {d: i for i, d in enumerate(all_dates)}

    hours = []
    utc_hour_to_idx = {}

    for utc_key in sorted(weather.keys()):
        dt_utc = datetime.strptime(utc_key, "%Y-%m-%dT%H:00").replace(tzinfo=timezone.utc)
        dt_local = dt_utc.astimezone(LJUBLJANA_TZ)
        local_date = dt_local.strftime("%Y-%m-%d")
        if local_date not in date_to_idx:
            continue

        w = weather[utc_key]
        precip = round(w["precip"], 2)

        utc_hour_to_idx[utc_key] = len(hours)
        hours.append({
            "dateIdx": date_to_idx[local_date],
            "hour": dt_local.hour,
            "active": local_date in active_date_set,
            "temp": round(w["temp"], 1),
            "precip": precip,
            "isRainy": precip >= RAIN_THRESHOLD_MM,
            "isWeekend": dt_local.weekday() >= 5,
            "season": get_season(dt_local.month),
        })

    # Station IDs not in stations_ljubljana.csv (like 88154852 outside Ljubljana) map to None
    trips = [
        {
            "hourIdx": utc_hour_to_idx[t["utc_hour"]],
            "startIdx": station_id_to_idx.get(t["start_id"]),
            "endIdx": station_id_to_idx.get(t["end_id"]),
            "duration": t["duration"],
            "distance": t["distance"],
        }
        for t in raw_trips
    ]

    active_temps = [h["temp"] for h in hours if h["active"]]

    meta = {
        "totalTrips": len(trips),
        "stationCount": len(stations),
        "dateRange": [all_dates[0], all_dates[-1]],
        "totalCalendarDays": len(all_dates),
        "activeDays": len(active_dates),
        "missingDays": missing_dates,
        "rainThresholdMm": RAIN_THRESHOLD_MM,
        "tempBounds": [round(min(active_temps), 1), round(max(active_temps), 1)],
        "dates": all_dates,
        "seasons": SEASONS,
    }

    OUT_DIR.mkdir(parents=True, exist_ok=True)
    (OUT_DIR / "meta.json").write_text(json.dumps(meta, indent=2), encoding="utf-8")
    (OUT_DIR / "stations.json").write_text(json.dumps(stations, indent=2, ensure_ascii=False), encoding="utf-8")
    (OUT_DIR / "hours.json").write_text(json.dumps(hours, separators=(",", ":")), encoding="utf-8")
    (OUT_DIR / "trips.json").write_text(json.dumps(trips, separators=(",", ":")), encoding="utf-8")

    print(f"Exported {len(trips)} trips, {len(stations)} stations, {len(hours)} hours to {OUT_DIR}")
    print(f"Date range: {all_dates[0]} to {all_dates[-1]} ({len(active_dates)}/{len(all_dates)} days with trips)")


if __name__ == "__main__":
    main()
