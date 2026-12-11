import uuid
from datetime import datetime
from typing import Annotated

from pydantic import BaseModel, ConfigDict, EmailStr, Field, StringConstraints, field_validator

Nome = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=120)]


class UserCreate(BaseModel):
    """Dados do cadastro: só nome e e-mail (a senha provisória é gerada pela API)."""

    name: Nome
    email: EmailStr = Field(max_length=254)

    @field_validator("email")
    @classmethod
    def _email_minusculo(cls, value: str) -> str:
        return value.strip().lower()


class UserOut(BaseModel):
    """O que a API devolve sobre a pessoa. Nunca inclui hash de senha."""

    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    name: str
    email: EmailStr
    email_confirmed: bool
    must_change_password: bool
    created_at: datetime
