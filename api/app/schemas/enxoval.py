"""Entrada e saída de cômodos e itens."""

import uuid
from datetime import date, datetime
from decimal import Decimal
from typing import Annotated, Literal

from pydantic import AfterValidator, BaseModel, ConfigDict, Field, StringConstraints

from app.models import Priority

Name80 = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=80)]
Name120 = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=120)]
Money = Annotated[Decimal, Field(ge=0, max_digits=12, decimal_places=2)]


def _http_url(value: str | None) -> str | None:
    if value is None:
        return None
    value = value.strip()
    if not value:
        return None
    if not value.lower().startswith(("http://", "https://")):
        raise ValueError("O link precisa começar com http:// ou https://")
    return value


StoreUrl = Annotated[str | None, Field(max_length=2048), AfterValidator(_http_url)]


def _blank_to_none(value: str | None) -> str | None:
    return value.strip() or None if value is not None else None


# Loja física (compra presencial): texto livre, até 200 caracteres
StoreName = Annotated[str | None, Field(max_length=200), AfterValidator(_blank_to_none)]


# ---------- Cômodos ----------


class RoomCreate(BaseModel):
    name: Name80
    icon: Annotated[str | None, Field(max_length=40)] = None


class RoomUpdate(BaseModel):
    name: Name80 | None = None
    icon: Annotated[str | None, Field(max_length=40)] = None


class RoomOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    name: str
    icon: str | None
    position: int
    item_count: int = 0
    purchased_count: int = 0
    owned_count: int = 0
    created_at: datetime
    updated_at: datetime


class RoomReorder(BaseModel):
    """Todos os cômodos do usuário, na ordem nova."""

    ids: list[uuid.UUID] = Field(min_length=1)


# ---------- Itens ----------


class ItemBase(BaseModel):
    quantity: Annotated[int, Field(gt=0, le=9999)] = 1
    estimated_price: Money | None = None
    paid_price: Money | None = None
    store_url: StoreUrl = None
    store_name: StoreName = None
    priority: Priority = Priority.MEDIA
    purchased: bool = False
    purchased_at: date | None = None
    already_owned: bool = False
    planned_date: date | None = None
    notes: Annotated[str | None, Field(max_length=2000)] = None


class ItemCreate(ItemBase):
    room_id: uuid.UUID
    name: Name120


class ItemUpdate(BaseModel):
    """Só os campos enviados mudam. Para limpar um campo opcional, envie null."""

    room_id: uuid.UUID | None = None
    name: Name120 | None = None
    quantity: Annotated[int, Field(gt=0, le=9999)] | None = None
    estimated_price: Money | None = None
    paid_price: Money | None = None
    store_url: StoreUrl = None
    store_name: StoreName = None
    priority: Priority | None = None
    purchased: bool | None = None
    purchased_at: date | None = None
    already_owned: bool | None = None
    planned_date: date | None = None
    notes: Annotated[str | None, Field(max_length=2000)] = None


class ItemOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    room_id: uuid.UUID
    name: str
    quantity: int
    estimated_price: Decimal | None
    paid_price: Decimal | None
    store_url: str | None
    store_name: str | None
    priority: Priority
    purchased: bool
    purchased_at: date | None
    already_owned: bool
    planned_date: date | None
    notes: str | None
    position: int
    created_at: datetime
    updated_at: datetime


ItemSort = Literal[
    "position",
    "name",
    "priority",
    "-priority",
    "estimated_price",
    "-estimated_price",
    "planned_date",
    "-planned_date",
    "created_at",
    "-created_at",
]
