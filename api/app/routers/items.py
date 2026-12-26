import uuid
from typing import Annotated

from fastapi import APIRouter, Query, Response, status

from app.db import DbSession
from app.models import Priority
from app.schemas.enxoval import ItemCreate, ItemOut, ItemSort, ItemUpdate
from app.services import items as service
from app.services.ownership import Owner, get_item

router = APIRouter(prefix="/items", tags=["itens"])


@router.get("", response_model=list[ItemOut])
def list_items(
    db: DbSession,
    user: Owner,
    room_id: Annotated[uuid.UUID | None, Query(description="Só deste cômodo.")] = None,
    purchased: Annotated[
        bool | None, Query(description="true = comprados, false = pendentes.")
    ] = None,
    already_owned: Annotated[
        bool | None, Query(description="true = itens que já tínhamos.")
    ] = None,
    priority: Annotated[
        list[Priority] | None,
        Query(description="Uma ou mais prioridades (repita o parâmetro)."),
    ] = None,
    q: Annotated[str | None, Query(max_length=120, description="Busca no nome.")] = None,
    sort: Annotated[
        ItemSort, Query(description="Campo; com `-` na frente fica em ordem decrescente.")
    ] = "position",
) -> list[ItemOut]:
    """Itens da conta, com filtros, busca por nome e ordenação."""
    items = service.list_items(
        db,
        user,
        room_id=room_id,
        purchased=purchased,
        already_owned=already_owned,
        priorities=priority,
        q=q,
        sort=sort,
    )
    return [ItemOut.model_validate(item) for item in items]


@router.post("", status_code=status.HTTP_201_CREATED, response_model=ItemOut)
def create_item(data: ItemCreate, db: DbSession, user: Owner) -> ItemOut:
    """Cria um item no fim do cômodo. Marcado como comprado sem data, usa a data de hoje."""
    return ItemOut.model_validate(service.create_item(db, user, data))


@router.get("/{item_id}", response_model=ItemOut)
def read_item(item_id: uuid.UUID, db: DbSession, user: Owner) -> ItemOut:
    return ItemOut.model_validate(get_item(db, user, item_id))


@router.patch("/{item_id}", response_model=ItemOut)
def update_item(item_id: uuid.UUID, data: ItemUpdate, db: DbSession, user: Owner) -> ItemOut:
    """Muda só os campos enviados. Desmarcar "comprado" limpa a data da compra."""
    return ItemOut.model_validate(service.update_item(db, user, item_id, data))


@router.delete("/{item_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_item(item_id: uuid.UUID, db: DbSession, user: Owner) -> Response:
    service.delete_item(db, user, item_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
