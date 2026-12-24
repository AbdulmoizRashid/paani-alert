import streamlit as st

from adapters import db
from core.rules import eta_minutes, queue_position
from services import dispute_delivery, request_tanker

AREAS = ("Gulshan-e-Iqbal", "Gulistan-e-Jauhar", "North Nazimabad", "North Karachi",
         "Liaquatabad", "Korangi", "Landhi", "Malir", "Orangi", "Lyari", "Saddar", "Clifton")


def show_order(order_id, orders):
    order = next((o for o in orders if o["id"] == order_id), None)
    if not order:
        return
    with st.container(border=True):
        st.subheader(f"Order #{order_id}: {order['gallons']} gallons, {order['area']}")
        position = queue_position(orders, order_id)
        if position:
            st.metric("Your place in the queue", position)
            st.caption(f"About {eta_minutes(position)} minutes (demo estimate).")
            st.info(f"Delivery code: **{order['code']}**. Give it to the driver only after the water arrives.")
        else:
            st.write(f"Status: **{order['status']}**")
        if order["status"] != "disputed" and st.button("Not received or short", key=f"d_{order_id}"):
            dispute_delivery(order_id)
            st.rerun()


def render():
    st.header("Water tanker")
    with st.form("tanker", clear_on_submit=True):
        name = st.text_input("Your name", max_chars=60)
        area = st.selectbox("Area", AREAS)
        gallons = st.selectbox("Gallons", (1000, 2000, 3000))
        sent = st.form_submit_button("Request tanker", type="primary")
    mine = st.session_state.setdefault("my_orders", [])
    if sent:
        if name.strip():
            order_id, _ = request_tanker(name.strip(), area, gallons)
            mine.append(order_id)
        else:
            st.error("Enter your name.")
    orders = db.fetch_all("requests")
    for order_id in reversed(mine):
        show_order(order_id, orders)
