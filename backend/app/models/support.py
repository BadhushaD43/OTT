from datetime import datetime, UTC
from sqlalchemy import Boolean, Column, DateTime, ForeignKey, Integer, String, Text, UniqueConstraint
from sqlalchemy.orm import relationship

from app.database.session import Base

class SupportMessage(Base):
    __tablename__ = "support_messages"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    movie_id = Column(Integer, nullable=True)
    category = Column(String(50), default="support", nullable=False)
    movie_name = Column(String(255), nullable=True)
    preferred_language = Column(String(50), nullable=True)
    message = Column(Text, nullable=False)
    status = Column(String(30), default="processing", nullable=False)
    admin_response = Column(Text, nullable=True)
    created_at = Column(DateTime, default=lambda: datetime.now(UTC), nullable=False)
    resolved_at = Column(DateTime, nullable=True)

    user = relationship("User", back_populates="support_messages")