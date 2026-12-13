"""Dados separados por usuário.

Regra: toda consulta de cômodos e itens passa por aqui e filtra por `user_id`. Recurso de
outra pessoa responde 404 (igual a não existir), para não revelar que ele existe.
"""

import uuid
from datetime import UTC, datetime
from typing import Annotated

from fastapi import Depends
from sqlalchemy import Select, select
from sqlalchemy.orm import Session

from app.db import DbSession
from app.deps import ActiveUser
from app.errors import not_found
from app.models import Item, Room, User

INITIAL_ROOMS = ("Cozinha", "Sala", "Quarto", "Banheiro", "Área de serviço")


def rooms_of(user: User) -> Select[tuple[Room]]:
    return select(Room).where(Room.user_id == user.id)


def items_of(user: User) -> Select[tuple[Item]]:
    return select(Item).where(Item.user_id == user.id)


def get_room(db: Session, user: User, room_id: uuid.UUID) -> Room:
    room = db.scalar(rooms_of(user).where(Room.id == room_id))
    if room is None:
        raise not_found("room_not_found", "Cômodo não encontrado.")
    return room


def get_item(db: Session, user: User, item_id: uuid.UUID) -> Item:
    item = db.scalar(items_of(user).where(Item.id == item_id))
    if item is None:
        raise not_found("item_not_found", "Item não encontrado.")
    return item


def seed_initial_rooms(db: Session, user: User) -> None:
    """Cria a lista inicial de cômodos no primeiro acesso. Só uma vez por conta."""
    if user.rooms_seeded_at is not None:
        return
    # Trava a linha do usuário: duas requisições ao mesmo tempo não criam a lista em dobro
    locked = db.scalar(select(User).where(User.id == user.id).with_for_update())
    if locked is None or locked.rooms_seeded_at is not None:
        return
    for position, name in enumerate(INITIAL_ROOMS):
        db.add(Room(user_id=user.id, name=name, position=position))
    locked.rooms_seeded_at = datetime.now(UTC)
    db.commit()


def get_owner(db: DbSession, user: ActiveUser) -> User:
    """Usuário logado, com senha definitiva e com a lista inicial de cômodos já criada."""
    seed_initial_rooms(db, user)
    return user


Owner = Annotated[User, Depends(get_owner)]
