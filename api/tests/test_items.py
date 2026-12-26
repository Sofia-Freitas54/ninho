from datetime import date

from tests.helpers import active_user

ITEMS = "/api/v1/items"


def _rooms(client, headers) -> dict[str, str]:  # noqa: ANN001
    return {r["name"]: r["id"] for r in client.get("/api/v1/rooms", headers=headers).json()}


def _add(client, headers, room_id: str, name: str, **extra):  # noqa: ANN001, ANN003, ANN201
    response = client.post(ITEMS, json={"room_id": room_id, "name": name, **extra}, headers=headers)
    assert response.status_code == 201, response.json()
    return response.json()


def test_criar_ler_editar_e_excluir(client, outbox) -> None:  # noqa: ANN001
    headers = active_user(client, outbox)
    cozinha = _rooms(client, headers)["Cozinha"]

    item = _add(client, headers, cozinha, "Jogo de panelas", estimated_price="459.90", quantity=1)
    assert item["estimated_price"] == "459.90"
    assert item["priority"] == "media"
    assert item["purchased"] is False
    assert item["position"] == 0
    assert _add(client, headers, cozinha, "Talheres")["position"] == 1

    assert client.get(f"{ITEMS}/{item['id']}", headers=headers).json()["name"] == "Jogo de panelas"

    comprado = client.patch(
        f"{ITEMS}/{item['id']}", json={"purchased": True, "paid_price": "399.00"}, headers=headers
    ).json()
    assert comprado["purchased"] is True
    assert comprado["paid_price"] == "399.00"
    assert comprado["purchased_at"] == date.today().isoformat()

    desmarcado = client.patch(
        f"{ITEMS}/{item['id']}", json={"purchased": False}, headers=headers
    ).json()
    assert desmarcado["purchased_at"] is None
    assert desmarcado["estimated_price"] == "459.90"  # o resto fica igual

    sem_link = client.patch(
        f"{ITEMS}/{item['id']}", json={"notes": "Inox", "store_url": None}, headers=headers
    ).json()
    assert sem_link["notes"] == "Inox"

    nome_vazio = client.patch(f"{ITEMS}/{item['id']}", json={"name": None}, headers=headers)
    assert nome_vazio.status_code == 400
    assert nome_vazio.json()["detail"]["code"] == "field_required"

    assert client.delete(f"{ITEMS}/{item['id']}", headers=headers).status_code == 204
    assert client.get(f"{ITEMS}/{item['id']}", headers=headers).status_code == 404


def test_validacoes(client, outbox) -> None:  # noqa: ANN001
    headers = active_user(client, outbox)
    cozinha = _rooms(client, headers)["Cozinha"]

    for bad in (
        {"estimated_price": "-5"},
        {"quantity": 0},
        {"priority": "urgente"},
        {"store_url": "ftp://loja.com"},
    ):
        response = client.post(
            ITEMS, json={"room_id": cozinha, "name": "Item", **bad}, headers=headers
        )
        assert response.status_code == 422, bad

    inexistente = client.post(
        ITEMS,
        json={"room_id": "00000000-0000-0000-0000-000000000000", "name": "Item"},
        headers=headers,
    )
    assert inexistente.status_code == 404
    assert inexistente.json()["detail"]["code"] == "room_not_found"


def test_filtros_busca_e_ordenacao(client, outbox) -> None:  # noqa: ANN001
    headers = active_user(client, outbox)
    rooms = _rooms(client, headers)
    _add(
        client,
        headers,
        rooms["Cozinha"],
        "Panela de pressão",
        estimated_price="250",
        priority="alta",
    )
    _add(client, headers, rooms["Cozinha"], "Pano de prato", estimated_price="30", priority="baixa")
    _add(
        client,
        headers,
        rooms["Quarto"],
        "Jogo de lençol",
        estimated_price="180",
        purchased=True,
        planned_date="2027-02-01",
    )
    _add(client, headers, rooms["Sala"], "Tapete 100%", planned_date="2027-01-10")

    def names(**params) -> list[str]:  # noqa: ANN003
        response = client.get(ITEMS, params=params, headers=headers)
        assert response.status_code == 200, response.json()
        return [i["name"] for i in response.json()]

    assert names(room_id=rooms["Cozinha"]) == ["Panela de pressão", "Pano de prato"]
    assert names(purchased="true") == ["Jogo de lençol"]
    assert len(names(purchased="false")) == 3
    assert names(priority=["alta", "baixa"], sort="name") == ["Panela de pressão", "Pano de prato"]
    assert names(q="PAN", sort="name") == ["Panela de pressão", "Pano de prato"]
    assert names(q="100%") == ["Tapete 100%"]
    assert names(q="%") == ["Tapete 100%"]  # % é texto, não curinga
    assert names(sort="-estimated_price") == [
        "Panela de pressão",
        "Jogo de lençol",
        "Pano de prato",
        "Tapete 100%",  # sem valor vai para o fim
    ]
    assert names(sort="priority")[0] == "Panela de pressão"
    assert names(sort="-priority")[0] == "Pano de prato"
    assert names(sort="planned_date")[:2] == ["Tapete 100%", "Jogo de lençol"]

    assert client.get(ITEMS, params={"sort": "preco"}, headers=headers).status_code == 422


def test_mover_item_de_comodo_e_excluir_comodo_com_itens(client, outbox) -> None:  # noqa: ANN001
    headers = active_user(client, outbox)
    rooms = _rooms(client, headers)
    item = _add(client, headers, rooms["Sala"], "Sofá")
    _add(client, headers, rooms["Sala"], "Cortina")

    movido = client.patch(
        f"{ITEMS}/{item['id']}", json={"room_id": rooms["Quarto"]}, headers=headers
    ).json()
    assert movido["room_id"] == rooms["Quarto"]

    sala = f"/api/v1/rooms/{rooms['Sala']}"
    cheio = client.delete(sala, headers=headers)
    assert cheio.status_code == 409
    assert cheio.json()["detail"] == {
        "code": "room_not_empty",
        "message": cheio.json()["detail"]["message"],
        "item_count": 1,
    }
    sem_destino = client.delete(sala, params={"items": "move"}, headers=headers)
    assert sem_destino.status_code == 400

    moved = client.delete(
        sala, params={"items": "move", "move_to": rooms["Cozinha"]}, headers=headers
    )
    assert moved.status_code == 204
    cozinha = client.get(ITEMS, params={"room_id": rooms["Cozinha"]}, headers=headers).json()
    assert [i["name"] for i in cozinha] == ["Cortina"]

    quarto = f"/api/v1/rooms/{rooms['Quarto']}"
    assert client.delete(quarto, params={"items": "delete"}, headers=headers).status_code == 204
    assert client.get(f"{ITEMS}/{item['id']}", headers=headers).status_code == 404


def test_itens_que_ja_temos(client, outbox) -> None:  # noqa: ANN001
    headers = active_user(client, outbox)
    rooms = _rooms(client, headers)
    tinha = _add(client, headers, rooms["Sala"], "Sofá", already_owned=True)
    assert tinha["already_owned"] is True
    assert tinha["purchased"] is False
    assert tinha["purchased_at"] is None

    # Marcar comprado tira o "já temos"; marcar "já temos" limpa a compra
    item = _add(client, headers, rooms["Sala"], "Tapete")
    comprado = client.patch(
        f"{ITEMS}/{item['id']}", json={"purchased": True, "paid_price": "200.00"}, headers=headers
    ).json()
    assert comprado["purchased_at"] is not None
    ja_tinha = client.patch(
        f"{ITEMS}/{item['id']}", json={"already_owned": True}, headers=headers
    ).json()
    assert ja_tinha["already_owned"] is True
    assert ja_tinha["purchased"] is False
    assert ja_tinha["paid_price"] is None
    assert ja_tinha["purchased_at"] is None
    de_novo = client.patch(
        f"{ITEMS}/{tinha['id']}", json={"purchased": True}, headers=headers
    ).json()
    assert de_novo["already_owned"] is False

    # Os dois juntos não dá
    resposta = client.post(
        ITEMS,
        json={"room_id": rooms["Sala"], "name": "Rack", "purchased": True, "already_owned": True},
        headers=headers,
    )
    assert resposta.status_code == 400
    assert resposta.json()["detail"]["code"] == "owned_and_purchased"

    # Filtro e contagem por cômodo
    names = [
        i["name"]
        for i in client.get(ITEMS, params={"already_owned": "true"}, headers=headers).json()
    ]
    assert names == ["Tapete"]
    sala = next(
        r for r in client.get("/api/v1/rooms", headers=headers).json() if r["name"] == "Sala"
    )
    assert sala["owned_count"] == 1
    assert sala["purchased_count"] == 1


def test_loja_fisica(client, outbox) -> None:  # noqa: ANN001
    headers = active_user(client, outbox)
    sala = _rooms(client, headers)["Sala"]
    item = _add(client, headers, sala, "Cortina", store_name="  Tok&Stok do Shopping  ")
    assert item["store_name"] == "Tok&Stok do Shopping"
    assert item["store_url"] is None

    limpo = client.patch(f"{ITEMS}/{item['id']}", json={"store_name": "  "}, headers=headers)
    assert limpo.json()["store_name"] is None

    longo = client.post(
        ITEMS, json={"room_id": sala, "name": "Rack", "store_name": "x" * 201}, headers=headers
    )
    assert longo.status_code == 422
