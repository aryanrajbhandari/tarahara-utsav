"""
Legacy route alias module.
Delegates to app.routes.palaces.
"""
from app.routes.palaces import (
    router,
    PalaceCreate,
    PalaceUpdate,
)

HotelCreate = PalaceCreate
HotelUpdate = PalaceUpdate

__all__ = ["router", "HotelCreate", "HotelUpdate", "PalaceCreate", "PalaceUpdate"]
