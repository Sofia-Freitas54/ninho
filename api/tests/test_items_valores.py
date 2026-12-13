"""Valores em dinheiro e contadores dos cômodos."""

from tests.helpers import active_user

ITEMS = "/api/v1/items"


def test_dinheiro_sem_erro_de_arredondamento(client, outbox) -> None:  # noqa: ANN001
    headers = active_user(client, outbox)
    room = client.get("/api/v1/rooms", headers=headers).json()[0]["id"]

    for price in ("0.10", "0.20", "9999999999.99"):
        item = client.post(
            ITEMS, json={"room_id": room, "name": "X", "estimated_price": price}, headers=headers
        )
        assert item.status_code == 201
        assert item.json()["estimated_price"] == price

    muito_grande = client.post(
        ITEMS,
        json={"room_id": room, "name": "X", "estimated_price": "10000000000.00"},
        headers=headers,
    )
    assert muito_grande.status_code == 422


def test_contadores_do_comodo(client, outbox) -> None:  # noqa: ANN001
    headers = active_user(client, outbox)
    room = client.get("/api/v1/rooms", headers=headers).json()[0]
    for name, purchased in (("A", True), ("B", False), ("C", True)):
        client.post(
            ITEMS,
            json={"room_id": room["id"], "name": name, "purchased": purchased},
            headers=headers,
        )

    cozinha = client.get("/api/v1/rooms", headers=headers).json()[0]
    assert (cozinha["item_count"], cozinha["purchased_count"]) == (3, 2)
