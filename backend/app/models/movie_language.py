from datetime import datetime, UTC
from sqlalchemy import Boolean, Column, DateTime, ForeignKey, Integer, String, Text, UniqueConstraint
from sqlalchemy.orm import relationship

from app.database.session import Base

class MovieDubbedLanguage(Base):
    __tablename__ = "movie_dubbed_languages"
    __table_args__ = (
        UniqueConstraint("movie_id", "language", name="uq_movie_dubbed_language"),
    )

    id = Column(Integer, primary_key=True, index=True)
    movie_id = Column(Integer, nullable=False, index=True)
    language = Column(String(50), nullable=False)
    created_at = Column(DateTime, default=lambda: datetime.now(UTC), nullable=False)

