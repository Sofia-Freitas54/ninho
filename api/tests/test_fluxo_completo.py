"""Fluxo completo da autenticação, do cadastro ao logout, como o site e o app vão usar."""

from tests.helpers import auth, temp_password_from, token_from

EMAIL = "ana.souza@exemplo.com"
API = "/api/v1/auth"


def test_fluxo_completo_de_autenticacao(client, outbox) -> None:
    # 1. Cadastro com nome e e-mail
    r = client.post(f"{API}/register", json={"name": "Ana Souza", "email": EMAIL})
    assert r.status_code == 202

    # 2. Chega o e-mail com o link de confirmação e a senha provisória
    boas_vindas = outbox.last_to(EMAIL)
    provisoria = temp_password_from(boas_vindas)
    confirmacao = token_from(boas_vindas, "/confirmar-email")

    # 3. Antes de confirmar, o login é bloqueado
    r = client.post(f"{API}/login", json={"email": EMAIL, "password": provisoria})
    assert r.status_code == 403
    assert r.json()["detail"]["code"] == "email_not_confirmed"

    # 4. Confirma o e-mail
    assert client.post(f"{API}/confirm-email", json={"token": confirmacao}).status_code == 200

    # 5. Entra com a senha provisória
    r = client.post(f"{API}/login", json={"email": EMAIL, "password": provisoria})
    assert r.status_code == 200
    sessao = r.json()
    assert sessao["must_change_password"] is True

    # 6. /me funciona, mas as rotas comuns pedem a troca de senha
    me = client.get(f"{API}/me", headers=auth(sessao["access_token"]))
    assert me.status_code == 200
    assert me.json()["must_change_password"] is True

    # 7. Cria a senha nova
    r = client.post(
        f"{API}/change-password",
        json={"current_password": provisoria, "new_password": "minhaCasa2027"},
        headers=auth(sessao["access_token"]),
    )
    assert r.status_code == 200
    sessao = r.json()
    assert sessao["must_change_password"] is False
    assert "alterada" in outbox.last_to(EMAIL).subject

    # 8. Acesso liberado
    me = client.get(f"{API}/me", headers=auth(sessao["access_token"]))
    assert me.json()["must_change_password"] is False

    # 9. Renova a sessão (refresh com rotação)
    r = client.post(f"{API}/refresh", json={"refresh_token": sessao["refresh_token"]})
    assert r.status_code == 200
    renovada = r.json()
    assert renovada["refresh_token"] != sessao["refresh_token"]

    # 10. Sai: o refresh token deixa de valer
    assert (
        client.post(f"{API}/logout", json={"refresh_token": renovada["refresh_token"]}).status_code
        == 204
    )
    r = client.post(f"{API}/refresh", json={"refresh_token": renovada["refresh_token"]})
    assert r.status_code == 401

    # 11. Esqueceu a senha: link por e-mail e senha nova
    assert client.post(f"{API}/forgot-password", json={"email": EMAIL}).status_code == 202
    reset = token_from(outbox.last_to(EMAIL), "/redefinir-senha")
    r = client.post(f"{API}/reset-password", json={"token": reset, "new_password": "novaCasa2028"})
    assert r.status_code == 200

    # 12. Entra com a senha nova; a antiga não vale mais
    assert (
        client.post(f"{API}/login", json={"email": EMAIL, "password": "minhaCasa2027"}).status_code
        == 401
    )
    r = client.post(f"{API}/login", json={"email": EMAIL, "password": "novaCasa2028"})
    assert r.status_code == 200
    assert r.json()["must_change_password"] is False
