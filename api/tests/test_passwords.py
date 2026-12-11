from datetime import UTC, datetime, timedelta

from app.security.passwords import (
    TEMP_PASSWORD_ALPHABET,
    TEMP_PASSWORD_TTL,
    generate_temp_password,
    hash_password,
    is_temp_password_expired,
    temp_password_expires_at,
    validate_new_password,
    verify_password,
)


def test_hash_argon2_e_verificacao() -> None:
    hashed = hash_password("casaNova2027")

    assert hashed.startswith("$argon2id$")
    assert "casaNova2027" not in hashed
    assert verify_password("casaNova2027", hashed)
    assert not verify_password("outraSenha1", hashed)


def test_hash_muda_a_cada_vez() -> None:
    assert hash_password("casaNova2027") != hash_password("casaNova2027")


def test_verificacao_com_hash_invalido_retorna_falso() -> None:
    assert not verify_password("qualquer1", "isso-nao-e-um-hash")


def test_senha_provisoria_tem_12_caracteres_sem_confusos() -> None:
    for _ in range(200):
        senha = generate_temp_password()
        assert len(senha) == 12
        assert set(senha) <= set(TEMP_PASSWORD_ALPHABET)
        assert not set(senha) & set("0O1lIo")
        assert any(c.isalpha() for c in senha)
        assert any(c.isdigit() for c in senha)


def test_senhas_provisorias_sao_diferentes() -> None:
    assert len({generate_temp_password() for _ in range(100)}) == 100


def test_senha_provisoria_vale_48_horas() -> None:
    agora = datetime(2026, 12, 11, 12, 0, tzinfo=UTC)
    expira = temp_password_expires_at(agora)

    assert TEMP_PASSWORD_TTL == timedelta(hours=48)
    assert expira == agora + timedelta(hours=48)
    assert not is_temp_password_expired(expira, agora + timedelta(hours=47, minutes=59))
    assert is_temp_password_expired(expira, agora + timedelta(hours=48))
    assert not is_temp_password_expired(None, agora)


def test_senha_nova_valida() -> None:
    assert validate_new_password("casaNova2027") == []


def test_senha_nova_curta_sem_numero_sem_letra() -> None:
    assert any("8 caracteres" in p for p in validate_new_password("abc1"))
    assert any("número" in p for p in validate_new_password("somenteletras"))
    assert any("letra" in p for p in validate_new_password("12345678"))


def test_senha_nova_igual_a_provisoria() -> None:
    provisoria = generate_temp_password()

    problemas = validate_new_password(provisoria, temp_password=provisoria)

    assert any("diferente da senha provisória" in p for p in problemas)
