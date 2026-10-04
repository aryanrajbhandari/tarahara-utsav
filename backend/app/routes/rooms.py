"""
Legacy route alias module.
Delegates to app.routes.banquet_halls.
"""
from app.routes.banquet_halls import (
    router,
    BanquetHallCreate,
    BanquetHallUpdate,
)

RoomCreate = BanquetHallCreate
RoomUpdate = BanquetHallUpdate

__all__ = ["router", "RoomCreate", "RoomUpdate", "BanquetHallCreate", "BanquetHallUpdate"]
