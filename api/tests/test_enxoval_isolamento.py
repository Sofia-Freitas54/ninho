"""Dados separados por usuário, de ponta a ponta pela API (NIN-64 / NIN-10)."""

import pytest

from tests.helpers import active_user

ROOMS = "/api/v1/rooms"
ITEMS = "/api/v1/items"


@pytest.fixture
def ana_e_bia(client, outbox):  # noqa: ANN001, ANN201
    ana = active_user(client, outbox, email="ana@exemplo.com", name="Ana")
    bia = active_user(client, outbox, email="bia@exemplo.com", name="Bia")
    sala_da_bia = next(r for r in client.get(ROOMS, headers=bia).json() if r["name"] == "Sala")
    sofa = client.post(
        ITEMS, json={"room_id": sala_da_bia["id"], "name": "Sofá"}, headers=bia
    ).json()
    return ana, bia, sala_da_bia["id"], sofa["id"]


def test_cada_conta_tem_a_sua_lista(client, ana_e_bia) -> None:  # noqa: ANN001
    ana, bia, _, _ = ana_e_bia
    ids_ana = {r["id"] for r in client.get(ROOMS, headers=ana).json()}
    ids_bia = {r["id"] for r in client.get(ROOMS, headers=bia).json()}
    assert len(ids_ana) == len(ids_bia) == 5
    assert ids_ana.isdisjoint(ids_bia)
    assert client.get(ITEMS, headers=ana).json() == []
    assert len(client.get(ITEMS, headers=bia).json()) == 1


@pytest.mark.parametrize(
    ("method", "path", "body"),
    [
        ("GET", "item", None),
        ("PATCH", "item", {"name": "Meu"}),
        ("DELETE", "item", None),
        ("PATCH", "room", {"name": "Minha"}),
        ("DELETE", "room", None),
    ],
)
def test_recurso_de_outra_pessoa_responde_404(client, ana_e_bia, method, path, body) -> None:  # noqa: ANN001
    ana, bia, sala_da_bia, sofa = ana_e_bia
    url = f"{ITEMS}/{sofa}" if path == "item" else f"{ROOMS}/{sala_da_bia}"

    response = client.request(method, url, json=body, headers=ana)

    assert response.status_code == 404
    # e nada mudou para a Bia
    assert client.get(f"{ITEMS}/{sofa}", headers=bia).json()["name"] == "Sofá"


def test_nao_cria_nem_move_item_para_comodo_alheio(client, ana_e_bia) -> None:  # noqa: ANN001
    ana, _, sala_da_bia, _ = ana_e_bia
    cozinha_da_ana = client.get(ROOMS, headers=ana).json()[0]["id"]
    meu = client.post(ITEMS, json={"room_id": cozinha_da_ana, "name": "Panela"}, headers=ana)

    criar = client.post(ITEMS, json={"room_id": sala_da_bia, "name": "Intruso"}, headers=ana)
    mover = client.patch(f"{ITEMS}/{meu.json()['id']}", json={"room_id": sala_da_bia}, headers=ana)
    filtrar = client.get(ITEMS, params={"room_id": sala_da_bia}, headers=ana)
    excluir_movendo = client.delete(
        f"{ROOMS}/{cozinha_da_ana}", params={"items": "move", "move_to": sala_da_bia}, headers=ana
    )

    for response in (criar, mover, filtrar, excluir_movendo):
        assert response.status_code == 404
        assert response.json()["detail"]["code"] == "room_not_found"


def test_reordenar_nao_aceita_comodo_alheio(client, ana_e_bia) -> None:  # noqa: ANN001
    ana, _, sala_da_bia, _ = ana_e_bia
    ids = [r["id"] for r in client.get(ROOMS, headers=ana).json()]

    response = client.put(f"{ROOMS}/order", json={"ids": [*ids[:-1], sala_da_bia]}, headers=ana)

    assert response.status_code == 400


def test_mesmo_nome_de_comodo_em_contas_diferentes(client, ana_e_bia) -> None:  # noqa: ANN001
    ana, bia, _, _ = ana_e_bia
    assert client.post(ROOMS, json={"name": "Varanda"}, headers=ana).status_code == 201
    assert client.post(ROOMS, json={"name": "Varanda"}, headers=bia).status_code == 201


def test_busca_nao_vaza_itens_alheios(client, ana_e_bia) -> None:  # noqa: ANN001
    ana, _, _, _ = ana_e_bia
    assert client.get(ITEMS, params={"q": "Sofá"}, headers=ana).json() == []
