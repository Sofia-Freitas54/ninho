"""Modelos de e-mail do Ninho, em português, com versão HTML e texto simples.

O HTML usa só estilos inline e tabelas, para aparecer bem no Gmail, Outlook e celular.
"""

from html import escape

from app.email.sender import Email

# Identidade do Ninho
FUNDO = "#F4EFE3"
CARD = "#FFFFFF"
TEXTO = "#1F3B2E"
TEXTO_SECUNDARIO = "#45584A"
BOTAO = "#3C5A3A"
DESTAQUE = "#C7D5A6"
BORDA = "#DCD2B5"
FONTE = "'Plus Jakarta Sans', Arial, Helvetica, sans-serif"

ASSINATURA_TEXTO = (
    "\n\n—\nNinho · o enxoval da sua casa nova\n"
    "Este e-mail foi enviado automaticamente, não precisa responder."
)


def _paragrafo(texto: str) -> str:
    return f'<p style="margin:0 0 16px;font-size:16px;line-height:24px;color:{TEXTO};">{texto}</p>'


def _nota(texto: str) -> str:
    return (
        f'<p style="margin:0 0 16px;font-size:14px;line-height:20px;'
        f'color:{TEXTO_SECUNDARIO};">{texto}</p>'
    )


def _botao(texto: str, url: str) -> str:
    return (
        '<table role="presentation" cellpadding="0" cellspacing="0" style="margin:8px 0 24px;">'
        f'<tr><td style="border-radius:12px;background:{BOTAO};">'
        f'<a href="{escape(url, quote=True)}" style="display:inline-block;padding:14px 28px;'
        f"font-family:{FONTE};font-size:16px;font-weight:600;color:#FFFFFF;"
        f'text-decoration:none;border-radius:12px;">{escape(texto)}</a>'
        "</td></tr></table>"
        + _nota(
            "Se o botão não funcionar, copie e cole este endereço no navegador:<br>"
            f'<a href="{escape(url, quote=True)}" style="color:{BOTAO};word-break:break-all;">'
            f"{escape(url)}</a>"
        )
    )


def _caixa_senha(senha: str) -> str:
    return (
        f'<div style="margin:0 0 16px;padding:16px;border-radius:12px;background:{DESTAQUE};'
        f'text-align:center;">'
        f'<div style="font-size:13px;color:{TEXTO_SECUNDARIO};margin-bottom:4px;">'
        "Sua senha provisória</div>"
        f'<div style="font-family:Consolas,Menlo,monospace;font-size:22px;font-weight:700;'
        f'letter-spacing:2px;color:{TEXTO};">{escape(senha)}</div></div>'
    )


def _layout(titulo: str, previa: str, corpo: str) -> str:
    return f"""<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{escape(titulo)}</title>
</head>
<body style="margin:0;padding:0;background:{FUNDO};font-family:{FONTE};">
<div style="display:none;max-height:0;overflow:hidden;">{escape(previa)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:{FUNDO};">
<tr><td align="center" style="padding:32px 16px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;">
<tr><td style="padding:0 8px 16px;font-size:22px;font-weight:700;color:{TEXTO};">Ninho</td></tr>
<tr><td style="background:{CARD};border:1px solid {BORDA};border-radius:18px;padding:32px;">
<h1 style="margin:0 0 16px;font-size:22px;line-height:28px;color:{TEXTO};">{escape(titulo)}</h1>
{corpo}
</td></tr>
<tr><td style="padding:16px 8px;font-size:12px;line-height:18px;color:{TEXTO_SECUNDARIO};">
Ninho · o enxoval da sua casa nova<br>
Este e-mail foi enviado automaticamente, não precisa responder.
</td></tr>
</table>
</td></tr>
</table>
</body>
</html>"""


def _primeiro_nome(nome: str) -> str:
    return nome.strip().split(" ")[0] if nome.strip() else "olá"


def welcome_email(*, to: str, name: str, confirm_url: str, temp_password: str) -> Email:
    """Boas-vindas: link de confirmação (24 h) e senha provisória (48 h)."""
    nome = _primeiro_nome(name)
    titulo = "Confirme seu e-mail"
    html = _layout(
        titulo,
        "Confirme seu e-mail e use a senha provisória para entrar.",
        _paragrafo(f"Oi, {escape(nome)}! Que bom ter você no Ninho.")
        + _paragrafo("Para ativar sua conta, confirme seu e-mail:")
        + _botao("Confirmar e-mail", confirm_url)
        + _nota("O link vale por 24 horas.")
        + _paragrafo("Depois de confirmar, entre com esta senha provisória:")
        + _caixa_senha(temp_password)
        + _nota(
            "Ela vale por 48 horas. No primeiro acesso, o Ninho vai pedir para você "
            "criar uma senha nova só sua."
        )
        + _nota("Se não foi você que criou esta conta, é só ignorar este e-mail."),
    )
    text = (
        f"Oi, {nome}! Que bom ter você no Ninho.\n\n"
        f"Para ativar sua conta, confirme seu e-mail (o link vale por 24 horas):\n{confirm_url}\n\n"
        f"Depois, entre com esta senha provisória: {temp_password}\n"
        "Ela vale por 48 horas. No primeiro acesso, o Ninho vai pedir para você criar uma "
        "senha nova só sua.\n\n"
        "Se não foi você que criou esta conta, é só ignorar este e-mail." + ASSINATURA_TEXTO
    )
    return Email(to=to, subject="Bem-vindo(a) ao Ninho: confirme seu e-mail", text=text, html=html)


def resend_confirmation_email(*, to: str, name: str, confirm_url: str, temp_password: str) -> Email:
    """Reenvio: novo link de confirmação e nova senha provisória (as anteriores param de valer)."""
    nome = _primeiro_nome(name)
    titulo = "Seu novo link de confirmação"
    html = _layout(
        titulo,
        "Novo link de confirmação e nova senha provisória.",
        _paragrafo(f"Oi, {escape(nome)}! Aqui está um novo link para confirmar seu e-mail:")
        + _botao("Confirmar e-mail", confirm_url)
        + _nota("O link vale por 24 horas. Os links e senhas anteriores não valem mais.")
        + _paragrafo("Sua nova senha provisória:")
        + _caixa_senha(temp_password)
        + _nota("Ela vale por 48 horas e precisa ser trocada no primeiro acesso.")
        + _nota("Se não foi você que pediu, é só ignorar este e-mail."),
    )
    text = (
        f"Oi, {nome}! Aqui está um novo link para confirmar seu e-mail "
        f"(vale por 24 horas):\n{confirm_url}\n\n"
        f"Sua nova senha provisória: {temp_password}\n"
        "Ela vale por 48 horas e precisa ser trocada no primeiro acesso. "
        "Os links e senhas anteriores não valem mais.\n\n"
        "Se não foi você que pediu, é só ignorar este e-mail." + ASSINATURA_TEXTO
    )
    return Email(to=to, subject="Ninho: novo link de confirmação", text=text, html=html)


def reset_password_email(*, to: str, name: str, reset_url: str) -> Email:
    """Esqueci minha senha: link para criar uma senha nova (1 h)."""
    nome = _primeiro_nome(name)
    titulo = "Redefinir sua senha"
    html = _layout(
        titulo,
        "Use o link para criar uma senha nova.",
        _paragrafo(f"Oi, {escape(nome)}! Recebemos um pedido para redefinir a senha do Ninho.")
        + _botao("Criar senha nova", reset_url)
        + _nota("O link vale por 1 hora e só pode ser usado uma vez.")
        + _nota("Se não foi você que pediu, ignore este e-mail: sua senha continua a mesma."),
    )
    text = (
        f"Oi, {nome}! Recebemos um pedido para redefinir a senha do Ninho.\n\n"
        f"Crie uma senha nova por este link (vale por 1 hora e só pode ser usado uma vez):\n"
        f"{reset_url}\n\n"
        "Se não foi você que pediu, ignore este e-mail: sua senha continua a mesma."
        + ASSINATURA_TEXTO
    )
    return Email(to=to, subject="Ninho: redefinir sua senha", text=text, html=html)


def password_changed_email(*, to: str, name: str) -> Email:
    """Aviso de segurança depois de qualquer troca de senha."""
    nome = _primeiro_nome(name)
    titulo = "Sua senha foi alterada"
    html = _layout(
        titulo,
        "A senha da sua conta no Ninho foi alterada.",
        _paragrafo(f"Oi, {escape(nome)}! A senha da sua conta no Ninho acabou de ser alterada.")
        + _paragrafo("Se foi você, está tudo certo e não precisa fazer nada.")
        + _nota(
            "Se não foi você, use a opção <strong>Esqueci minha senha</strong> na tela de "
            "entrada para criar uma senha nova agora."
        ),
    )
    text = (
        f"Oi, {nome}! A senha da sua conta no Ninho acabou de ser alterada.\n\n"
        "Se foi você, está tudo certo e não precisa fazer nada.\n"
        'Se não foi você, use a opção "Esqueci minha senha" na tela de entrada para criar '
        "uma senha nova agora." + ASSINATURA_TEXTO
    )
    return Email(to=to, subject="Ninho: sua senha foi alterada", text=text, html=html)
