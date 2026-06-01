from fastapi import APIRouter, Depends, Header, HTTPException, Query, status
from datetime import datetime, timezone
from sqlalchemy.orm import Session

from app.services.tmdb_service import (
    LANGUAGE_NAME_TO_CODE,
    get_best_movies_for_codes,
    get_movie_details,
    get_movie_cards_by_ids,
    get_movies_by_genre_pages,
    get_movie_videos,
    get_new_release_movies,
    SUPPORTED_LANGUAGE_NAMES,
    get_today_collection_movies,
    get_recommended_by_region,
    get_trending_movies,
    get_upcoming_movies,
    resolve_language_code,
    resolve_original_language_code,
    resolve_region_code,
    search_movies,
)
from app.models import MovieDubbedLanguage, PlatformLanguage, User
from app.database.session import get_db
from app.utils.auth import get_user_id_from_token

router = APIRouter(prefix="/movies", tags=["Movies"])


def _merge_unique_movies(*movie_lists: list[dict]) -> list[dict]:
    seen_ids: set[int] = set()
    merged: list[dict] = []

    for movie_list in movie_lists:
        for movie in movie_list:
            movie_id = movie.get("id")
            if not movie_id or movie_id in seen_ids:
                continue
            seen_ids.add(movie_id)
            merged.append(movie)

    return merged


def _display_language_name(value: str) -> str:
    text = (value or "").strip()
    return text[:1].upper() + text[1:] if text else ""


def _get_language_config(language_name: str | None, db: Session) -> tuple[str, str]:
    name = (language_name or "English").strip()
    entry = (
        db.query(PlatformLanguage)
        .filter(PlatformLanguage.name.ilike(name))
        .first()
    )
    if entry:
        return entry.tmdb_code, entry.original_code

    lowered = name.lower()
    if lowered in LANGUAGE_NAME_TO_CODE:
        return resolve_language_code(name), resolve_original_language_code(name)

    return "en-US", "en"

def get_optional_user(
    authorization: str | None = Header(default=None),
    db: Session = Depends(get_db)
) -> User | None:
    if not authorization or not authorization.lower().startswith("bearer "):
        return None
    try:
        token = authorization.split(" ", 1)[1].strip()
        user_id = get_user_id_from_token(token)
        if user_id:
            return db.query(User).filter(User.id == user_id, User.is_active.is_(True)).first()
    except:
        pass
    return None


@router.get("/trending")
def list_trending_movies(
    language: str | None = Query(default=None),
    page: int = Query(default=1, ge=1),
    current_user: User | None = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    lang = current_user.language if current_user else (language or "English")
    ui_language, _ = _get_language_config(lang, db)
    return {"results": get_trending_movies(language=ui_language, page=page)}


@router.get("/trending-by-language")
def list_trending_movies_by_language(
    languages: str = Query(default="English,Spanish,French,German,Japanese,Chinese,Tamil"),
    db: Session = Depends(get_db),
):
    names = [value.strip() for value in languages.split(",") if value.strip()]
    response: dict[str, list[dict]] = {}

    for name in names:
        ui_language, original_language = _get_language_config(name, db)
        dubbed_movie_ids = [
            row[0]
            for row in db.query(MovieDubbedLanguage.movie_id)
            .filter(MovieDubbedLanguage.language.ilike(name))
            .order_by(MovieDubbedLanguage.created_at.desc())
            .limit(10)
            .all()
        ]
        dubbed_movies = get_movie_cards_by_ids(dubbed_movie_ids, language=ui_language, limit=10)
        tmdb_movies = get_best_movies_for_codes(
            ui_language=ui_language,
            original_language=original_language,
            page=1,
            limit=10,
            cache_key=name,
        )
        response[name] = _merge_unique_movies(dubbed_movies, tmdb_movies)[:10]

    return response


@router.get("/languages")
def list_movie_languages(
    db: Session = Depends(get_db),
):
    dubbed_languages = [
        _display_language_name(row[0])
        for row in db.query(MovieDubbedLanguage.language)
        .distinct()
        .order_by(MovieDubbedLanguage.language.asc())
        .all()
        if row[0]
    ]
    platform_languages = [
        row[0]
        for row in db.query(PlatformLanguage.name)
        .order_by(PlatformLanguage.name.asc())
        .all()
        if row[0]
    ]

    names: list[str] = []
    seen: set[str] = set()
    for language in [*SUPPORTED_LANGUAGE_NAMES, *platform_languages, *dubbed_languages]:
        key = language.strip().lower()
        if not key or key in seen:
            continue
        seen.add(key)
        names.append(language)

    return {"results": names}


@router.get("/upcoming")
def list_upcoming_movies(
    language: str | None = Query(default=None),
    region: str | None = Query(default=None),
    page: int = Query(default=1, ge=1),
    current_user: User | None = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    lang = current_user.language if current_user else (language or "English")
    reg = current_user.region if current_user else (region or "USA")
    ui_language, _ = _get_language_config(lang, db)
    return {
        "results": get_upcoming_movies(
            language=ui_language,
            region=resolve_region_code(reg),
            page=page,
        )
    }


@router.get("/new-releases")
def list_new_releases(
    language: str | None = Query(default=None),
    region: str | None = Query(default=None),
    page: int = Query(default=1, ge=1),
    current_user: User | None = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    lang = current_user.language if current_user else (language or "English")
    reg = current_user.region if current_user else (region or "USA")
    ui_language, _ = _get_language_config(lang, db)
    return {
        "results": get_new_release_movies(
            language=ui_language,
            region=resolve_region_code(reg),
            page=page,
        )
    }


@router.get("/today-collection")
def list_today_collection(
    language: str | None = Query(default=None),
    region: str | None = Query(default=None),
    page: int = Query(default=1, ge=1),
    current_user: User | None = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    lang = current_user.language if current_user else (language or "English")
    reg = current_user.region if current_user else (region or "USA")
    ui_language, _ = _get_language_config(lang, db)
    today = datetime.now(timezone.utc).date().isoformat()
    return {
        "source": "TMDB",
        "today_date": today,
        "fetched_at": datetime.now(timezone.utc).isoformat(),
        "results": get_today_collection_movies(
            language=ui_language,
            region=resolve_region_code(reg),
            page=page,
        ),
    }


@router.get("/search")
def movie_search(
    query: str = Query(min_length=1),
    language: str | None = Query(default=None),
    page: int = Query(default=1, ge=1),
    current_user: User | None = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    lang = current_user.language if current_user else (language or "English")
    ui_language, _ = _get_language_config(lang, db)
    return {"results": search_movies(query=query, language=ui_language, page=page)}


@router.get("/recommendations")
def region_recommendations(
    language: str | None = Query(default=None),
    region: str | None = Query(default=None),
    page: int = Query(default=1, ge=1),
    current_user: User | None = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    lang = current_user.language if current_user else (language or "English")
    reg = current_user.region if current_user else (region or "USA")
    ui_language, _ = _get_language_config(lang, db)
    return {
        "results": get_recommended_by_region(
            language=ui_language,
            region=resolve_region_code(reg),
            page=page,
        )
    }


@router.get("/by-genre")
def movies_by_genre(
    genre_id: int = Query(ge=1),
    language: str | None = Query(default=None),
    pages: int = Query(default=4, ge=1, le=8),
    limit: int = Query(default=60, ge=1, le=120),
    current_user: User | None = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    lang = current_user.language if current_user else (language or "English")
    ui_language, _ = _get_language_config(lang, db)
    return {
        "results": get_movies_by_genre_pages(
            language=ui_language,
            genre_id=genre_id,
            pages=pages,
            limit=limit,
        )
    }


@router.get("/{movie_id}")
def movie_details(
    movie_id: int,
    language: str | None = Query(default=None),
    current_user: User | None = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    lang = current_user.language if current_user else (language or "English")
    ui_language, _ = _get_language_config(lang, db)
    details = get_movie_details(movie_id=movie_id, language=ui_language)
    if not details.get("id"):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Movie not found.")
    dubbed = (
        db.query(MovieDubbedLanguage.language)
        .filter(MovieDubbedLanguage.movie_id == movie_id)
        .all()
    )
    details["dubbed_languages"] = [row[0] for row in dubbed]
    return details


@router.get("/{movie_id}/videos")
def movie_videos(
    movie_id: int,
    language: str | None = Query(default=None),
    current_user: User | None = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    lang = current_user.language if current_user else (language or "English")
    ui_language, _ = _get_language_config(lang, db)
    return {"results": get_movie_videos(movie_id=movie_id, language=ui_language)}
