import uuid
from datetime import date

from sqlalchemy import case, func, select
from sqlalchemy.orm import Session

from app.errors import bad_request
from app.models import Item, Priority, User
from app.schemas.enxoval import ItemCreate, ItemSort, ItemUpdate
from app.services.ownership import get_item, get_room, items_of

# Alta primeiro
PRIORITY_RANK = case(
    (Item.priority == Priority.ALTA, 0),
    (Item.priority == Priority.MEDIA, 1),
    else_=2,
)

SORTS = {
    "position": [Item.position.asc()],
    "name": [func.lower(Item.name).asc()],
    "priority": [PRIORITY_RANK.asc()],
    "-priority": [PRIORITY_RANK.desc()],
    "estimated_price": [Item.estimated_price.asc().nulls_last()],
    "-estimated_price": [Item.estimated_price.desc().nulls_last()],
    "planned_date": [Item.planned_date.asc().nulls_last()],
    "-planned_date": [Item.planned_date.desc().nulls_last()],
    "created_at": [Item.created_at.asc()],
    "-created_at": [Item.created_at.desc()],
}

# Campos que não aceitam null no PATCH
REQUIRED_FIELDS = ("room_id", "name", "quantity", "priority", "purchased", "already_owned")


def _escape_like(term: str) -> str:
    return term.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")


def list_items(
    db: Session,
    user: User,
    *,
    room_id: uuid.UUID | None = None,
    purchased: bool | None = None,
    already_owned: bool | None = None,
    priorities: list[Priority] | None = None,
    q: str | None = None,
    sort: ItemSort = "position",
) -> list[Item]:
    query = items_of(user)
    if room_id is not None:
        query = query.where(Item.room_id == get_room(db, user, room_id).id)
    if purchased is not None:
        query = query.where(Item.purchased.is_(purchased))
    if already_owned is not None:
        query = query.where(Item.already_owned.is_(already_owned))
    if priorities:
        query = query.where(Item.priority.in_(priorities))
    if q and q.strip():
        query = query.where(Item.name.ilike(f"%{_escape_like(q.strip())}%", escape="\\"))
    order = [*SORTS[sort], Item.position.asc(), Item.created_at.asc(), Item.id.asc()]
    return list(db.scalars(query.order_by(*order)))


def _next_position(db: Session, user: User, room_id: uuid.UUID) -> int:
    last = db.scalar(
        select(func.max(Item.position)).where(Item.user_id == user.id, Item.room_id == room_id)
    )
    return 0 if last is None else last + 1


def _check_owned(changes: dict) -> None:
    if changes.get("purchased") and changes.get("already_owned"):
        raise bad_request(
            "owned_and_purchased",
            "Um item não pode estar comprado e marcado como “já temos” ao mesmo tempo.",
        )


def _sync_owned(item: Item, changes: dict) -> None:
    """Comprado e "já temos" se excluem: marcar um desmarca o outro."""
    if changes.get("already_owned"):
        item.purchased = False
        item.purchased_at = None
        item.paid_price = None
    elif changes.get("purchased"):
        item.already_owned = False


def _sync_purchase_date(item: Item, purchased_changed: bool) -> None:
    if item.purchased and item.purchased_at is None:
        item.purchased_at = date.today()
    elif not item.purchased and purchased_changed:
        item.purchased_at = None


def create_item(db: Session, user: User, data: ItemCreate) -> Item:
    _check_owned(data.model_dump())
    room = get_room(db, user, data.room_id)
    item = Item(
        user_id=user.id,
        position=_next_position(db, user, room.id),
        **data.model_dump(),
    )
    _sync_owned(item, data.model_dump())
    _sync_purchase_date(item, purchased_changed=True)
    db.add(item)
    db.commit()
    db.refresh(item)
    return item


def update_item(db: Session, user: User, item_id: uuid.UUID, data: ItemUpdate) -> Item:
    item = get_item(db, user, item_id)
    changes = data.model_dump(exclude_unset=True)
    _check_owned(changes)
    for field in REQUIRED_FIELDS:
        if field in changes and changes[field] is None:
            raise bad_request("field_required", f"O campo {field} não pode ficar vazio.")
    if "room_id" in changes and changes["room_id"] != item.room_id:
        room = get_room(db, user, changes["room_id"])
        item.position = _next_position(db, user, room.id)
    purchased_changed = "purchased" in changes and changes["purchased"] != item.purchased
    for field, value in changes.items():
        setattr(item, field, value)
    _sync_owned(item, changes)
    _sync_purchase_date(item, purchased_changed)
    db.commit()
    db.refresh(item)
    return item


def delete_item(db: Session, user: User, item_id: uuid.UUID) -> None:
    db.delete(get_item(db, user, item_id))
    db.commit()
