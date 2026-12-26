from collections.abc import Iterable
from decimal import Decimal

from sqlalchemy.orm import Session

from app.models import Item, Priority, Room, User
from app.schemas.summary import PrioritySummary, RoomSummary, Summary, Totals
from app.services.ownership import items_of, rooms_of

ZERO = Decimal("0.00")


def _totals(items: Iterable[Item]) -> dict:
    estimated = spent = remaining = ZERO
    count = missing = without_price = 0
    for item in items:
        count += 1
        if item.already_owned:
            continue
        price = (item.estimated_price or ZERO) * item.quantity
        estimated += price
        if item.purchased:
            spent += item.paid_price or ZERO
        else:
            missing += 1
            remaining += price
            if item.estimated_price is None:
                without_price += 1
    return {
        "estimated": estimated,
        "spent": spent,
        "remaining": remaining,
        "items": count,
        "missing": missing,
        "without_price": without_price,
    }


def get_summary(db: Session, user: User) -> Summary:
    items = list(db.scalars(items_of(user)))
    rooms = list(db.scalars(rooms_of(user).order_by(Room.position, Room.created_at)))
    return Summary(
        total=Totals(**_totals(items)),
        purchased=sum(1 for i in items if i.purchased),
        owned=sum(1 for i in items if i.already_owned),
        by_room=[
            RoomSummary(
                room_id=room.id,
                name=room.name,
                **_totals(i for i in items if i.room_id == room.id),
            )
            for room in rooms
        ],
        by_priority=[
            PrioritySummary(
                priority=priority, **_totals(i for i in items if i.priority == priority)
            )
            for priority in (Priority.ALTA, Priority.MEDIA, Priority.BAIXA)
        ],
    )
