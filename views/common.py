"""Shared UI helpers."""
import os

import folium
import streamlit as st
from streamlit_folium import st_folium
from streamlit_js_eval import get_geolocation

KARACHI = (24.8607, 67.0011)


def setting(name, default=""):
    try:
        return st.secrets[name]
    except (KeyError, FileNotFoundError):
        return os.environ.get(name, default)


def location_input(key):
    """GPS or a tap on the map. Return (lat, lon) or None."""
    state = f"point_{key}"
    if st.checkbox("Use my phone location", key=f"gps_{key}"):
        found = get_geolocation(component_key=f"geo_{key}")
        if found and "coords" in found:
            st.session_state[state] = (found["coords"]["latitude"], found["coords"]["longitude"])
        else:
            st.caption("Waiting for location. Allow it in the browser, or tap the map.")
    point = st.session_state.get(state)
    st.caption("Tap the map to set or correct the spot.")
    chart = folium.Map(location=point or KARACHI, zoom_start=15 if point else 11)
    if point:
        folium.Marker(point).add_to(chart)
    result = st_folium(chart, height=300, use_container_width=True, key=f"map_{key}",
                       returned_objects=["last_clicked"])
    clicked = (result or {}).get("last_clicked")
    if clicked and clicked != st.session_state.get(f"click_{key}"):
        st.session_state[f"click_{key}"] = clicked
        st.session_state[state] = (clicked["lat"], clicked["lng"])
        st.rerun()
    return point
