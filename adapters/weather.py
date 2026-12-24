"""Rain forecast from Open-Meteo (https://open-meteo.com), CC BY 4.0."""
import requests

URL = "https://api.open-meteo.com/v1/forecast"


def rain_next_24h(lat, lon):
    """Total forecast rain in mm, or None when the service cannot be reached."""
    params = {
        "latitude": lat,
        "longitude": lon,
        "hourly": "precipitation",
        "forecast_hours": 24,
        "timezone": "Asia/Karachi",
    }
    try:
        response = requests.get(URL, params=params, timeout=8)
        response.raise_for_status()
        return round(sum(v or 0 for v in response.json()["hourly"]["precipitation"]), 1)
    except (requests.RequestException, KeyError, ValueError):
        return None
