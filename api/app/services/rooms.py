import uuid

from sqlalchemy import case, delete, func, select, update
from sqlalchemy.orm import Session

from app.errors import bad_request, conflict
from app.models import Item, Room, User
from app.schemas.enxoval import RoomCreate, RoomOut, RoomUpdate
from app.services.ownership import get_room, rooms_of


def _ensure_unique_name(
    db: Session, user: User, name: str, ignore: uuid.UUID | None = None
) -> None:
    query = rooms_of(user).where(func.lower(Room.name) == name.lower())
    if ignore is not None:
        query = query.where(Room.id != ignore)
    if db.scalar(query) is not None:
        raise conflict("room_name_taken", "Você já tem um cômodo com esse nome.")


def list_rooms(db: Session, user: User) -> list[RoomOut]:
    counts = (
        select(
            Item.room_id,
            func.count().label("item_count"),
            func.count(case((Item.purchased, 1))).label("purchased_count"),
            func.count(case((Item.already_owned, 1))).label("owned_count"),
        )
        .where(Item.user_id == user.id)
        .group_by(Item.room_id)
        .subquery()
    )
    rows = db.execute(
        select(Room, counts.c.item_count, counts.c.purchased_count, counts.c.owned_count)
        .outerjoin(counts, counts.c.room_id == Room.id)
        .where(Room.user_id == user.id)
        .order_by(Room.position, Room.created_at)
    ).all()
    return [
        RoomOut.model_validate(room).model_copy(
            update={
                "item_count": total or 0,
                "purchased_count": purchased or 0,
                "owned_count": owned or 0,
            }
        )
        for room, total, purchased, owned in rows
    ]


def room_out(db: Session, user: User, room: Room) -> RoomOut:
    return next(r for r in list_rooms(db, user) if r.id == room.id)


def create_room(db: Session, user: User, data: RoomCreate) -> Room:
    _ensure_unique_name(db, user, data.name)
    last = db.scalar(select(func.max(Room.position)).where(Room.user_id == user.id))
    position = 0 if last is None else last + 1
    room = Room(user_id=user.id, name=data.name, icon=data.icon, position=position)
    db.add(room)
    db.commit()
    return room


def update_room(db: Session, user: User, room_id: uuid.UUID, data: RoomUpdate) -> Room:
    room = get_room(db, user, room_id)
    changes = data.model_dump(exclude_unset=True)
    if changes.get("name") is None:
        changes.pop("name", None)  # nome não pode ficar vazio
    if "name" in changes:
        _ensure_unique_name(db, user, changes["name"], ignore=room.id)
    for field, value in changes.items():
        setattr(room, field, value)
    db.commit()
    return room


def delete_room(
    db: Session,
    user: User,
    room_id: uuid.UUID,
    items: str | None,
    move_to: uuid.UUID | None,
) -> None:
    room = get_room(db, user, room_id)
    item_count = db.scalar(
        select(func.count()).where(Item.user_id == user.id, Item.room_id == room.id)
    )
    if item_count:
        if items == "move":
            if move_to is None or move_to == room.id:
                raise bad_request(
                    "move_target_required", "Escolha outro cômodo para onde mover os itens."
                )
            target = get_room(db, user, move_to)
            db.execute(
                update(Item)
                .where(Item.user_id == user.id, Item.room_id == room.id)
                .values(room_id=target.id)
            )
        elif items == "delete":
            db.execute(delete(Item).where(Item.user_id == user.id, Item.room_id == room.id))
        else:
            raise conflict(
                "room_not_empty",
                "Este cômodo tem itens. Escolha mover os itens para outro cômodo ou excluí-los.",
                item_count=item_count,
            )
    db.delete(room)
    db.commit()


def reorder_rooms(db: Session, user: User, ids: list[uuid.UUID]) -> None:
    rooms = {room.id: room for room in db.scalars(rooms_of(user))}
    if len(ids) != len(set(ids)) or set(ids) != set(rooms):
        raise bad_request(
            "invalid_order", "Envie todos os seus cômodos, cada um uma vez, na ordem nova."
        )
    for position, room_id in enumerate(ids):
        rooms[room_id].position = position
    db.commit()
