from pydantic import BaseModel

GENERIC_REGISTER_MESSAGE = (
    "Se o e-mail for válido, você vai receber as instruções para entrar no Ninho."
)


class MessageOut(BaseModel):
    message: str
