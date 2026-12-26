"""Cômodos e itens do enxoval. Tudo pertence a um usuário (user_id)."""

import enum
import uuid
from datetime import date, datetime
from decimal import Decimal

from sqlalchemy import (
    CheckConstraint,
    Date,
    DateTime,
    Enum,
    ForeignKey,
    Index,
    Numeric,
    String,
    Text,
    UniqueConstraint,
    Uuid,
    func,
    text,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db import Base

# Dinheiro: sempre decimal(12,2), nunca float
Money = Numeric(12, 2)


class Priority(enum.StrEnum):
    ALTA = "alta"
    MEDIA = "media"
    BAIXA = "baixa"


class Room(Base):
    __tablename__ = "rooms"
    __table_args__ = (UniqueConstraint("user_id", "name", name="uq_rooms_user_id_name"),)

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), index=True
    )
    name: Mapped[str] = mapped_column(String(80))
    icon: Mapped[str | None] = mapped_column(String(40))
    position: Mapped[int] = mapped_column(default=0, server_default=text("0"))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )

    items: Mapped[list["Item"]] = relationship(back_populates="room", passive_deletes=True)


class Item(Base):
    __tablename__ = "items"
    __table_args__ = (
        CheckConstraint("quantity > 0", name="quantidade_positiva"),
        CheckConstraint("estimated_price >= 0", name="estimado_nao_negativo"),
        CheckConstraint("paid_price >= 0", name="pago_nao_negativo"),
        Index("ix_items_user_id_room_id", "user_id", "room_id"),
    )

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    # user_id repetido no item para toda consulta filtrar pelo dono sem precisar do cômodo
    user_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"))
    # Sem cascata: excluir um cômodo com itens exige mover ou excluir os itens antes
    room_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("rooms.id"), index=True)
    name: Mapped[str] = mapped_column(String(120))
    quantity: Mapped[int] = mapped_column(default=1, server_default=text("1"))
    estimated_price: Mapped[Decimal | None] = mapped_column(Money)
    paid_price: Mapped[Decimal | None] = mapped_column(Money)
    # Loja física, para compras presenciais (texto livre)
    store_name: Mapped[str | None] = mapped_column(String(200))
    store_url: Mapped[str | None] = mapped_column(String(2048))
    priority: Mapped[Priority] = mapped_column(
        Enum(Priority, name="item_priority", values_callable=lambda e: [m.value for m in e]),
        default=Priority.MEDIA,
        server_default=Priority.MEDIA.value,
    )
    purchased: Mapped[bool] = mapped_column(default=False, server_default=text("false"))
    purchased_at: Mapped[date | None] = mapped_column(Date)
    # Item que a pessoa já tinha: conta como pronto, mas não entra no gasto
    already_owned: Mapped[bool] = mapped_column(default=False, server_default=text("false"))
    planned_date: Mapped[date | None] = mapped_column(Date)
    notes: Mapped[str | None] = mapped_column(Text)
    position: Mapped[int] = mapped_column(default=0, server_default=text("0"))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )

    room: Mapped[Room] = relationship(back_populates="items")
