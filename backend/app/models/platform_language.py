from datetime import UTC, datetime

from sqlalchemy import Column, DateTime, Integer, String

from app.database.session import Base


class PlatformLanguage(Base):
    __tablename__ = "platform_languages"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(50), nullable=False, unique=True, index=True)
    tmdb_code = Column(String(10), nullable=False)
    original_code = Column(String(10), nullable=False)
    created_at = Column(DateTime, default=lambda: datetime.now(UTC), nullable=False)
