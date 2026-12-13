import uuid
from typing import Annotated, Literal

from fastapi import APIRouter, Query, Response, status

from app.db import DbSession
from app.schemas.enxoval import RoomCreate, RoomOut, RoomReorder, RoomUpdate
from app.services import rooms as service
from app.services.ownership import Owner

router = APIRouter(prefix="/rooms", tags=["cômodos"])


@router.get("", response_model=list[RoomOut])
def list_rooms(db: DbSession, user: Owner) -> list[RoomOut]:
    """Cômodos da conta na ordem de exibição, com quantos itens têm e quantos já foram comprados.

    No primeiro acesso a lista inicial (Cozinha, Sala, Quarto, Banheiro, Área de serviço) é
    criada automaticamente.
    """
    return service.list_rooms(db, user)


@router.post("", status_code=status.HTTP_201_CREATED, response_model=RoomOut)
def create_room(data: RoomCreate, db: DbSession, user: Owner) -> RoomOut:
    """Cria um cômodo no fim da lista. Nome único na conta (sem diferenciar maiúsculas)."""
    room = service.create_room(db, user, data)
    return service.room_out(db, user, room)


@router.put("/order", response_model=list[RoomOut])
def reorder_rooms(data: RoomReorder, db: DbSession, user: Owner) -> list[RoomOut]:
    """Reordena: envie os ids de todos os seus cômodos na ordem nova."""
    service.reorder_rooms(db, user, data.ids)
    return service.list_rooms(db, user)


@router.patch("/{room_id}", response_model=RoomOut)
def update_room(room_id: uuid.UUID, data: RoomUpdate, db: DbSession, user: Owner) -> RoomOut:
    """Renomeia ou troca o ícone."""
    room = service.update_room(db, user, room_id, data)
    return service.room_out(db, user, room)


@router.delete("/{room_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_room(
    room_id: uuid.UUID,
    db: DbSession,
    user: Owner,
    items: Annotated[
        Literal["move", "delete"] | None,
        Query(description="Se o cômodo tiver itens: `move` (com move_to) ou `delete`."),
    ] = None,
    move_to: Annotated[uuid.UUID | None, Query(description="Cômodo que recebe os itens.")] = None,
) -> Response:
    """Exclui o cômodo. Com itens, responde 409 `room_not_empty` até escolher mover ou excluir."""
    service.delete_room(db, user, room_id, items, move_to)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
