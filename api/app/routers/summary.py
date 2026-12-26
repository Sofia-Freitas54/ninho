from fastapi import APIRouter

from app.db import DbSession
from app.schemas.summary import Summary
from app.services import summary as service
from app.services.ownership import Owner

router = APIRouter(prefix="/summary", tags=["resumo"])


@router.get("", response_model=Summary)
def get_summary(db: DbSession, user: Owner) -> Summary:
    """Resumo de gastos: total, por cômodo e por prioridade.

    - **Estimado**: valor estimado × quantidade. Itens que já temos ficam fora.
    - **Gasto**: soma do valor pago dos itens comprados.
    - **Falta comprar**: estimado dos itens que ainda não foram comprados.
    - **Sem preço**: itens que faltam comprar e ainda não têm valor estimado.
    """
    return service.get_summary(db, user)
