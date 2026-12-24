import json
from pathlib import Path

import folium
import streamlit as st
from streamlit_folium import st_folium

from adapters import db
from adapters.weather import rain_next_24h
from core.rules import flood_level, flooding_near, spots_near
from views.common import KARACHI, location_input

SPOTS = json.loads((Path(__file__).parent.parent / "data" / "hotspots.json").read_text(encoding="utf-8"))
forecast = st.cache_data(ttl=900, show_spinner=False)(rain_next_24h)


def render():
    st.header("Flood warning")
    simulate = st.toggle("Simulate heavy rain (demo)")
    rain = st.slider("Simulated rain in mm", 0, 60, 25) if simulate else forecast(*KARACHI)
    if simulate:
        st.warning("SIMULATION. This is not a real forecast.")
    if rain is None:
        st.error("Forecast is not available. Check official PMD or NDMA alerts.")
        return
    st.metric("Simulated rain" if simulate else "Rain forecast, next 24 hours", f"{rain} mm")
    st.write("Set your home, work or school:")
    point = location_input("flood")
    if not point:
        return
    level = flood_level(rain, flooding_near(db.fetch_all("reports"), point))
    nearby = spots_near(SPOTS, point)
    if level == "warning":
        st.error("WARNING: avoid flood spots. Stay out of standing water near electric poles.")
    elif level == "watch":
        st.warning("WATCH: rain expected. Plan your route.")
    else:
        st.success("No flood alert for your place right now.")
    if nearby:
        st.write("Places near you that often flood:")
        chart = folium.Map(location=point, zoom_start=13)
        folium.Marker(point, tooltip="You").add_to(chart)
        for spot in nearby:
            folium.CircleMarker((spot["lat"], spot["lon"]), radius=10, tooltip=spot["name"]).add_to(chart)
            st.write(f"- {spot['name']} ({spot['distance_m'] / 1000:.1f} km)")
        st_folium(chart, height=300, use_container_width=True, key="spots", returned_objects=[])
    st.caption("Spot locations are approximate. Forecast: Open-Meteo.com (CC BY 4.0).")
