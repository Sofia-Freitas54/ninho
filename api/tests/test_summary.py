from tests.helpers import active_user

ITEMS = "/api/v1/items"


def test_resumo_de_gastos(client, outbox) -> None:  # noqa: ANN001
    headers = active_user(client, outbox)
    rooms = {r["name"]: r["id"] for r in client.get("/api/v1/rooms", headers=headers).json()}

    def add(room: str, name: str, **extra) -> None:  # noqa: ANN003
        body = {"room_id": rooms[room], "name": name, **extra}
        assert client.post(ITEMS, json=body, headers=headers).status_code == 201

    add("Cozinha", "Copo", quantity=6, estimated_price="5.00", priority="alta")  # 30 pendente
    add(
        "Cozinha",
        "Talheres",
        estimated_price="70.00",
        purchased=True,
        paid_price="60.00",
        priority="alta",
    )
    add("Cozinha", "Peneira", priority="media")  # sem preço
    add("Sala", "Sofá", estimated_price="2000.00", already_owned=True)  # fora dos valores
    add("Banheiro", "Toalha", estimated_price="285.00", priority="baixa")

    resumo = client.get("/api/v1/summary", headers=headers).json()
    assert resumo["total"] == {
        "estimated": "385.00",
        "spent": "60.00",
        "remaining": "315.00",
        "items": 5,
        "missing": 3,
        "without_price": 1,
    }
    assert resumo["purchased"] == 1
    assert resumo["owned"] == 1

    por_comodo = {r["name"]: r for r in resumo["by_room"]}
    assert [r["name"] for r in resumo["by_room"]][:2] == ["Cozinha", "Sala"]
    assert por_comodo["Cozinha"]["estimated"] == "100.00"
    assert por_comodo["Cozinha"]["spent"] == "60.00"
    assert por_comodo["Cozinha"]["missing"] == 2
    assert por_comodo["Sala"]["estimated"] == "0.00"
    assert por_comodo["Sala"]["items"] == 1
    assert por_comodo["Quarto"]["items"] == 0

    alta, media, baixa = resumo["by_priority"]
    assert alta["priority"] == "alta"
    assert alta["remaining"] == "30.00"
    assert media["without_price"] == 1
    assert baixa["remaining"] == "285.00"


def test_resumo_so_da_propria_conta(client, outbox) -> None:  # noqa: ANN001
    outro = active_user(client, outbox, email="outro@example.com")
    sala = client.get("/api/v1/rooms", headers=outro).json()[0]["id"]
    client.post(
        ITEMS, json={"room_id": sala, "name": "TV", "estimated_price": "3000"}, headers=outro
    )

    headers = active_user(client, outbox)
    resumo = client.get("/api/v1/summary", headers=headers).json()
    assert resumo["total"]["items"] == 0
    assert resumo["total"]["estimated"] == "0.00"
