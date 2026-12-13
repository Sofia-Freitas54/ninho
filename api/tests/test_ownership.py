import uuid

import pytest
from sqlalchemy import func, select

from app.errors import ApiError
from app.models import Item, Room, User
from app.services.ownership import (
    INITIAL_ROOMS,
    get_item,
    get_room,
    items_of,
    rooms_of,
    seed_initial_rooms,
)


def _user(db, email: str) -> User:  # noqa: ANN001
    user = User(name=email.split("@")[0], email=email, password_hash="x")
    db.add(user)
    db.flush()
    return user


def test_lista_inicial_e_criada_uma_vez_so(db) -> None:  # noqa: ANN001
    ana = _user(db, "ana@exemplo.com")

    seed_initial_rooms(db, ana)
    rooms = db.scalars(rooms_of(ana).order_by(Room.position)).all()
    assert [r.name for r in rooms] == list(INITIAL_ROOMS)
    assert ana.rooms_seeded_at is not None

    # Mesmo depois de apagar tudo, não volta
    for room in rooms:
        db.delete(room)
    db.flush()
    seed_initial_rooms(db, ana)
    assert db.scalar(select(func.count()).select_from(rooms_of(ana).subquery())) == 0


def test_cada_um_ve_so_o_que_e_seu(db) -> None:  # noqa: ANN001
    ana, bia = _user(db, "ana@exemplo.com"), _user(db, "bia@exemplo.com")
    sala_da_bia = Room(user_id=bia.id, name="Sala")
    db.add(sala_da_bia)
    db.flush()
    sofa = Item(user_id=bia.id, room_id=sala_da_bia.id, name="Sofá")
    db.add(sofa)
    db.flush()

    assert db.scalars(rooms_of(ana)).all() == []
    assert db.scalars(items_of(ana)).all() == []
    assert get_room(db, bia, sala_da_bia.id) is sala_da_bia

    with pytest.raises(ApiError) as erro:
        get_room(db, ana, sala_da_bia.id)
    assert erro.value.status_code == 404
    assert erro.value.detail["code"] == "room_not_found"

    with pytest.raises(ApiError) as erro:
        get_item(db, ana, sofa.id)
    assert erro.value.status_code == 404

    with pytest.raises(ApiError):
        get_item(db, bia, uuid.uuid4())
