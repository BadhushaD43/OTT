from app.models import User, Watchlist, SupportMessage, MovieDubbedLanguage


def test_create_user(db):
    user = User(
        name="John Doe",
        email="john@example.com",
        phone="1234567890",
        password="hashedpassword",
        language="English",
        region="US"
    )

    db.add(user)
    db.commit()
    db.refresh(user)

    assert user.id is not None
    assert user.email == "john@example.com"


def test_user_watchlist_relationship(db):
    user = User(
        name="Jane",
        email="jane@example.com",
        phone="9999999999",
        password="pass",
        language="English",
        region="IN"
    )
    db.add(user)
    db.commit()
    db.refresh(user)

    watch = Watchlist(
        user_id=user.id,
        movie_id=101,
        movie_title="Inception"
    )

    db.add(watch)
    db.commit()

    assert len(user.watchlist_items) == 1
    assert user.watchlist_items[0].movie_title == "Inception"


def test_support_message(db):
    user = User(
        name="SupportUser",
        email="support@example.com",
        phone="8888888888",
        password="pass",
        language="Tamil",
        region="IN"
    )
    db.add(user)
    db.commit()
    db.refresh(user)

    message = SupportMessage(
        user_id=user.id,
        message="Need help"
    )

    db.add(message)
    db.commit()

    assert message.id is not None
    assert message.status == "processing"


def test_movie_dubbed_language_unique_constraint(db):
    entry1 = MovieDubbedLanguage(movie_id=1, language="Tamil")
    entry2 = MovieDubbedLanguage(movie_id=1, language="Tamil")

    db.add(entry1)
    db.commit()

    db.add(entry2)

    import pytest
    with pytest.raises(Exception):
        db.commit()
