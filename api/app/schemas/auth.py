from pydantic import BaseModel, EmailStr, Field, field_validator

GENERIC_REGISTER_MESSAGE = (
    "Se o e-mail for válido, você vai receber as instruções para entrar no Ninho."
)


class MessageOut(BaseModel):
    message: str


class TokenIn(BaseModel):
    token: str = Field(min_length=10, max_length=200)


class EmailIn(BaseModel):
    email: EmailStr

    @field_validator("email")
    @classmethod
    def _minusculo(cls, value: str) -> str:
        return value.strip().lower()


GENERIC_RESEND_MESSAGE = (
    "Se houver uma conta aguardando confirmação com esse e-mail, enviamos um novo link."
)
EMAIL_CONFIRMED_MESSAGE = "E-mail confirmado. Agora é só entrar com a senha provisória."
