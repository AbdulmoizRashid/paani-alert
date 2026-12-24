import streamlit as st

from adapters import db
from services import seed
from views import flood, map as report_map, report, staff, tanker

st.set_page_config(page_title="Paani Alert", page_icon="💧")
db.init()
seed()

st.navigation([
    st.Page(report.render, title="Report", url_path="report", default=True),
    st.Page(report_map.render, title="Map", url_path="map"),
    st.Page(tanker.render, title="Tanker", url_path="tanker"),
    st.Page(flood.render, title="Flood warning", url_path="flood"),
    st.Page(staff.render, title="Staff", url_path="staff"),
]).run()
