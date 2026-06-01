from datetime import datetime

from pydantic import BaseModel, Field, field_validator


class AdminLanguageCreateRequest(BaseModel):
    name: str = Field(min_length=2, max_length=50)
    tmdb_code: str = Field(min_length=2, max_length=10)
    original_code: str | None = Field(default=None, min_length=2, max_length=10)

    @field_validator("name", "tmdb_code", "original_code")
    @classmethod
    def normalize_text(cls, value: str | None) -> str | None:
        if value is None:
            return None
        text = value.strip()
        return text or None


class AdminLanguageResponse(BaseModel):
    id: int
    name: str
    tmdb_code: str
    original_code: str
    created_at: datetime

    class Config:
        from_attributes = True
