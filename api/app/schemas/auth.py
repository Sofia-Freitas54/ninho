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


class LoginIn(BaseModel):
    email: EmailStr
    password: str = Field(min_length=1, max_length=128)

    @field_validator("email")
    @classmethod
    def _minusculo(cls, value: str) -> str:
        return value.strip().lower()


class RefreshIn(BaseModel):
    refresh_token: str = Field(min_length=10, max_length=200)


class TokenPairOut(BaseModel):
    access_token: str
    refresh_token: str
    token_type: str = "bearer"
    expires_in: int  # segundos até o token de acesso vencer
    must_change_password: bool


class ChangePasswordIn(BaseModel):
    current_password: str = Field(min_length=1, max_length=128)
    new_password: str = Field(min_length=1, max_length=256)


class ResetPasswordIn(BaseModel):
    token: str = Field(min_length=10, max_length=200)
    new_password: str = Field(min_length=1, max_length=256)


GENERIC_FORGOT_MESSAGE = (
    "Se houver uma conta com esse e-mail, enviamos um link para criar uma senha nova."
)
PASSWORD_RESET_MESSAGE = "Senha redefinida. Agora é só entrar com a senha nova."
