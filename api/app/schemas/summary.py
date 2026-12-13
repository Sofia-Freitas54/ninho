import uuid
from decimal import Decimal

from pydantic import BaseModel

from app.models import Priority


class Totals(BaseModel):
    """Valores de um grupo de itens. Itens que já temos ficam fora dos valores."""

    estimated: Decimal
    """Soma do valor estimado × quantidade (sem os itens que já temos)."""
    spent: Decimal
    """Soma do valor pago dos comprados."""
    remaining: Decimal
    """Estimado do que ainda falta comprar."""
    items: int
    missing: int
    """Itens que faltam comprar."""
    without_price: int
    """Itens que faltam comprar e ainda não têm valor estimado."""


class RoomSummary(Totals):
    room_id: uuid.UUID
    name: str


class PrioritySummary(Totals):
    priority: Priority


class Summary(BaseModel):
    total: Totals
    purchased: int
    owned: int
    by_room: list[RoomSummary]
    by_priority: list[PrioritySummary]
