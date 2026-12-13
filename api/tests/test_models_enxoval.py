from decimal import Decimal

import pytest
from pydantic import ValidationError
from sqlalchemy.exc import IntegrityError

from app.models import Item, Priority, Room, User
from app.schemas.enxoval import ItemCreate, RoomCreate


def _user(db, email="ana@exemplo.com") -> User:  # noqa: ANN001
    user = User(name="Ana", email=email, password_hash="x")
    db.add(user)
    db.flush()
    return user


def test_item_guarda_dinheiro_em_decimal(db) -> None:  # noqa: ANN001
    user = _user(db)
    room = Room(user_id=user.id, name="Cozinha")
    db.add(room)
    db.flush()
    item = Item(user_id=user.id, room_id=room.id, name="Panela", estimated_price=Decimal("199.90"))
    db.add(item)
    db.flush()
    db.refresh(item)

    assert item.estimated_price == Decimal("199.90")
    assert item.priority is Priority.MEDIA
    assert item.quantity == 1
    assert item.purchased is False


def test_nome_do_comodo_e_unico_por_usuario(db) -> None:  # noqa: ANN001
    ana, bia = _user(db), _user(db, "bia@exemplo.com")
    db.add_all([Room(user_id=ana.id, name="Sala"), Room(user_id=bia.id, name="Sala")])
    db.flush()  # mesmo nome em contas diferentes pode

    db.add(Room(user_id=ana.id, name="Sala"))
    with pytest.raises(IntegrityError):
        db.flush()


def test_banco_recusa_quantidade_zero(db) -> None:  # noqa: ANN001
    user = _user(db)
    room = Room(user_id=user.id, name="Quarto")
    db.add(room)
    db.flush()
    db.add(Item(user_id=user.id, room_id=room.id, name="Lençol", quantity=0))
    with pytest.raises(IntegrityError):
        db.flush()


def test_schema_valida_item() -> None:
    room_id = "00000000-0000-0000-0000-000000000001"
    item = ItemCreate(room_id=room_id, name="  Jogo de toalhas ", estimated_price="89.9")
    assert item.name == "Jogo de toalhas"
    assert item.estimated_price == Decimal("89.9")

    for bad in (
        {"estimated_price": "-1"},
        {"estimated_price": "1.999"},
        {"quantity": 0},
        {"priority": "urgente"},
        {"store_url": "javascript:alert(1)"},
        {"name": "   "},
    ):
        with pytest.raises(ValidationError):
            ItemCreate(**{"room_id": room_id, "name": "Toalha", **bad})


def test_schema_valida_comodo() -> None:
    assert RoomCreate(name=" Varanda ").name == "Varanda"
    with pytest.raises(ValidationError):
        RoomCreate(name="x" * 81)
