from tests.helpers import active_user

ROOMS = "/api/v1/rooms"


def _names(client, headers) -> list[str]:  # noqa: ANN001
    return [r["name"] for r in client.get(ROOMS, headers=headers).json()]


def test_primeiro_acesso_cria_a_lista_inicial(client, outbox) -> None:  # noqa: ANN001
    headers = active_user(client, outbox)

    response = client.get(ROOMS, headers=headers)

    assert response.status_code == 200
    rooms = response.json()
    assert [r["name"] for r in rooms] == [
        "Cozinha",
        "Sala",
        "Quarto",
        "Banheiro",
        "Área de serviço",
    ]
    assert [r["position"] for r in rooms] == [0, 1, 2, 3, 4]
    assert rooms[0]["item_count"] == 0
    assert len(client.get(ROOMS, headers=headers).json()) == 5  # não duplica


def test_criar_renomear_e_nome_repetido(client, outbox) -> None:  # noqa: ANN001
    headers = active_user(client, outbox)

    created = client.post(ROOMS, json={"name": " Varanda ", "icon": "planta"}, headers=headers)
    assert created.status_code == 201
    assert created.json()["name"] == "Varanda"
    assert created.json()["position"] == 5

    repetido = client.post(ROOMS, json={"name": "cozinha"}, headers=headers)
    assert repetido.status_code == 409
    assert repetido.json()["detail"]["code"] == "room_name_taken"

    room_id = created.json()["id"]
    renamed = client.patch(f"{ROOMS}/{room_id}", json={"name": "Varanda gourmet"}, headers=headers)
    assert renamed.status_code == 200
    assert renamed.json()["name"] == "Varanda gourmet"
    assert renamed.json()["icon"] == "planta"

    vazio = client.patch(f"{ROOMS}/{room_id}", json={"name": "  "}, headers=headers)
    assert vazio.status_code == 422


def test_reordenar(client, outbox) -> None:  # noqa: ANN001
    headers = active_user(client, outbox)
    rooms = client.get(ROOMS, headers=headers).json()
    ids = [r["id"] for r in reversed(rooms)]

    response = client.put(f"{ROOMS}/order", json={"ids": ids}, headers=headers)

    assert response.status_code == 200
    assert [r["id"] for r in response.json()] == ids
    assert _names(client, headers)[0] == "Área de serviço"

    faltando = client.put(f"{ROOMS}/order", json={"ids": ids[:-1]}, headers=headers)
    assert faltando.status_code == 400
    assert faltando.json()["detail"]["code"] == "invalid_order"
    repetido = client.put(f"{ROOMS}/order", json={"ids": [*ids[:-1], ids[0]]}, headers=headers)
    assert repetido.status_code == 400


def test_excluir_comodo_vazio(client, outbox) -> None:  # noqa: ANN001
    headers = active_user(client, outbox)
    sala = client.get(ROOMS, headers=headers).json()[1]

    assert client.delete(f"{ROOMS}/{sala['id']}", headers=headers).status_code == 204
    assert "Sala" not in _names(client, headers)
    assert client.delete(f"{ROOMS}/{sala['id']}", headers=headers).status_code == 404


def test_precisa_de_login_e_senha_definitiva(client, outbox) -> None:  # noqa: ANN001
    from tests.helpers import auth, login, register_and_confirm

    assert client.get(ROOMS).status_code == 401
    temp = register_and_confirm(client, outbox, email="bia@exemplo.com")
    token = login(client, "bia@exemplo.com", temp).json()["access_token"]
    response = client.get(ROOMS, headers=auth(token))
    assert response.status_code == 403
    assert response.json()["detail"]["code"] == "password_change_required"
