import folium
import streamlit as st
from streamlit_folium import st_folium

from adapters import db
from services import move_report
from views.common import KARACHI

LOOK = {
    "new": ("red", "New"),
    "in_progress": ("orange", "In progress"),
    "fix_submitted": ("orange", "In progress: waiting for a neighbour"),
    "fixed": ("green", "Fixed"),
}


def popup(report):
    return f"#{report['id']} {report['type']} | {LOOK[report['status']][1]} | urgency {report['urgency']}/5"


def marker(report):
    return folium.Marker(
        (report["lat"], report["lon"]),
        tooltip=popup(report),
        icon=folium.Icon(color=LOOK[report["status"]][0]),
    )


def show_report(report):
    with st.expander(popup(report)):
        source = "Gemini" if report["by_ai"] else "Default rule"
        st.write(f"**{source}:** {report['reason']}")
        st.write(f"Confirmed by {report['confirms']} person(s).")
        if report["note"]:
            st.text(report["note"])
        if report["photo"]:
            st.image(report["photo"], caption="Before")
        if report["status"] != "fix_submitted":
            return
        st.image(report["fix_photo"], caption="After (sent by staff)")
        yes, no = st.columns(2)
        if yes.button("Yes, it is fixed", key=f"yes_{report['id']}"):
            move_report(report["id"], "confirm")
            st.rerun()
        if no.button("No, still broken", key=f"no_{report['id']}"):
            move_report(report["id"], "reject")
            st.rerun()


def render():
    st.header("Reports map")
    reports = db.fetch_all("reports")
    chart = folium.Map(location=KARACHI, zoom_start=11)
    for report in reports:
        marker(report).add_to(chart)
    st_folium(chart, height=420, use_container_width=True, key="all_reports", returned_objects=[])
    st.caption("Red: new. Orange: in progress. Green: fixed.")
    for report in sorted(reports, key=lambda r: (r["status"] == "fixed", -r["urgency"])):
        show_report(report)
