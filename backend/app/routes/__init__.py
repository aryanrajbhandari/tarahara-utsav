# routes/__init__.py
# Centralised import of every router — main.py pulls from here.

from app.routes import (
    auth,
    hotels,
    rooms,
    bookings,
    events,
    tickets,
    products,
    orders,
    users,
    admin,
    payments,
    reviews,
    upload,
)

__all__ = [
    "auth",
    "hotels",
    "rooms",
    "bookings",
    "events",
    "tickets",
    "products",
    "orders",
    "users",
    "admin",
    "payments",
    "reviews",
    "upload",
]
