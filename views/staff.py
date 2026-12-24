"""Demo only: these screens have no login."""
import streamlit as st

from adapters import db
from services import close_delivery, move_report, shrink


def report_row(report):
    with st.container(border=True):
        st.write(f"**#{report['id']} {report['type']}** | urgency {report['urgency']}/5 | {report['status']}")
        if report["status"] == "new" and st.button("Start work", key=f"s_{report['id']}"):
            move_report(report["id"], "start")
            st.rerun()
        if report["status"] == "in_progress":
            after = st.file_uploader("Photo after the fix", type=["jpg", "jpeg", "png"], key=f"f_{report['id']}")
            if after and st.button("Send for neighbour check", key=f"m_{report['id']}"):
                move_report(report["id"], "submit_fix", shrink(after.getvalue()))
                st.rerun()


def driver_row(order):
    with st.form(f"close_{order['id']}"):
        st.write(f"**Order #{order['id']}** | {order['name']} | {order['area']} | {order['gallons']} gallons")
        entered = st.text_input("Customer's code", max_chars=4)
        if st.form_submit_button("Close delivery"):
            status = close_delivery(order["id"], entered)
            if status == "delivered":
                st.success("Delivery confirmed.")
            elif status == "disputed":
                st.error("Too many wrong codes. Order sent to a supervisor.")
            else:
                st.error("Wrong code. The order stays open.")


def render():
    st.header("Staff and drivers")
    st.warning("Demo screen without login.")
    work, drive, disputes = st.tabs(["Reports", "Driver", "Disputes"])
    orders = db.fetch_all("requests")
    with work:
        open_reports = [r for r in db.fetch_all("reports") if r["status"] in ("new", "in_progress")]
        for report in sorted(open_reports, key=lambda r: -r["urgency"]):
            report_row(report)
    with drive:
        for order in (o for o in orders if o["status"] == "pending"):
            driver_row(order)
    with disputes:
        for order in (o for o in orders if o["status"] == "disputed"):
            st.write(f"#{order['id']} | {order['name']} | {order['area']} | {order['gallons']} gallons")
