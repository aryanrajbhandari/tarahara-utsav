"""
Legacy model alias module.
PartyPalace and BanquetHall in app.models.palace are the primary models.
"""
from app.models.palace import PartyPalace, BanquetHall, PalaceAddress, Hotel, Room

HotelAddress = PalaceAddress

__all__ = ["PartyPalace", "BanquetHall", "PalaceAddress", "Hotel", "Room", "HotelAddress"]
