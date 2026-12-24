from functools import partial

import streamlit as st

from adapters.gemini import rate_photo
from services import shrink, submit_report
from core.rules import REPORT_TYPES
from views.common import location_input, setting


def render():
    st.header("Report a water problem")
    kind = st.selectbox("What is wrong?", REPORT_TYPES)
    upload = st.file_uploader("Photo", type=["jpg", "jpeg", "png"])
    note = st.text_input("Note (optional)", max_chars=200)
    point = location_input("report")
    if not st.button("Send report", type="primary"):
        return
    if not upload or not point:
        st.error("Add a photo and a location.")
        return
    rate = partial(rate_photo, setting("GEMINI_API_KEY"), setting("GEMINI_MODEL", "gemini-flash-latest"))
    with st.spinner("Checking the photo..."):
        report_id, merged = submit_report(kind, note, point, shrink(upload.getvalue()), rate)
    if merged:
        st.success(f"Already reported as #{report_id}. Your confirmation was added.")
    else:
        st.success(f"Report #{report_id} is on the map.")
