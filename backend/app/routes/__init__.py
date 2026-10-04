# routes/__init__.py
# Centralised import of every router — main.py pulls from here.

from app.routes import (
    auth,
    palaces,
    banquet_halls,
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
    voting,
    ads,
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
