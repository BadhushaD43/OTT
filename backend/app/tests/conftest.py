import pytest
import sys
import os
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from app.database.session import Base
from app.models import User, Watchlist, SupportMessage, MovieDubbedLanguage

sys.path.append(os.path.abspath(os.path.join(os.path.dirname(__file__), "../../")))

TEST_DATABASE_URL = "mysql+pymysql://root:Basha1510%40.@localhost:3306/ottdb"

engine = create_engine(TEST_DATABASE_URL)
TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


@pytest.fixture(scope="function")
def db():
    # Create tables
    Base.metadata.create_all(bind=engine)

    session = TestingSessionLocal()
    try:
        yield session
    finally:
        session.close()
        Base.metadata.drop_all(bind=engine)
