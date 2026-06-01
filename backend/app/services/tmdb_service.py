from __future__ import annotations

from concurrent.futures import ThreadPoolExecutor
from datetime import date
from threading import Lock
import time
from typing import Any

import requests

from app.config.settings import settings

BASE_URL = "https://api.themoviedb.org/3"
SUPPORTED_LANGUAGE_NAMES = [
    "English",
    "Spanish",
    "French",
    "German",
    "Japanese",
    "Chinese",
    "Tamil",
]

LANGUAGE_NAME_TO_CODE = {
    "english": "en-US",
    "spanish": "es-ES",
    "french": "fr-FR",
    "german": "de-DE",
    "japanese": "ja-JP",
    "chinese": "zh-CN",
    "tamil": "ta-IN",
    "hindi": "hi-IN",
    "telugu": "te-IN",
    "malayalam": "ml-IN",
    "kannada": "kn-IN",
    "marathi": "mr-IN",
    "korean": "ko-KR",
    "italian": "it-IT",
    "portuguese": "pt-PT",
    "arabic": "ar-SA",
}

REGION_NAME_TO_CODE = {
    "india": "IN",
    "usa": "US",
    "us": "US",
    "uk": "GB",
    "united kingdom": "GB",
    "britain": "GB",
    "england": "GB",
    "europe": "FR",
    "japan": "JP",
    "china": "CN",
}

ORIGINAL_LANGUAGE_NAME_TO_CODE = {
    "english": "en",
    "spanish": "es",
    "french": "fr",
    "german": "de",
    "japanese": "ja",
    "chinese": "zh",
    "tamil": "ta",
    "hindi": "hi",
    "telugu": "te",
    "malayalam": "ml",
    "kannada": "kn",
    "marathi": "mr",
    "korean": "ko",
    "italian": "it",
    "portuguese": "pt",
    "arabic": "ar",
}

LANGUAGE_MOVIES_CACHE_TTL_SECONDS = 600
_language_movies_cache: dict[tuple[str, int], tuple[float, list[dict[str, Any]]]] = {}
_language_movies_cache_lock = Lock()
_genre_movies_cache: dict[tuple[str, int, int], tuple[float, list[dict[str, Any]]]] = {}
_genre_movies_cache_lock = Lock()

def _request(path: str, params: dict[str, Any]) -> dict[str, Any]:
    if not settings.tmdb_api_key:
        return {"results": []}

    merged_params = {"api_key": settings.tmdb_api_key, **params}
    try:
        response = requests.get(f"{BASE_URL}{path}", params=merged_params, timeout=10)
        response.raise_for_status()
        return response.json()
    except requests.RequestException:
        return {"results": []}


def _movie_card(movie: dict[str, Any]) -> dict[str, Any]:
    return {
        "id": movie.get("id"),
        "title": movie.get("title") or movie.get("name"),
        "overview": movie.get("overview"),
        "poster_path": movie.get("poster_path"),
        "backdrop_path": movie.get("backdrop_path"),
        "release_date": movie.get("release_date") or movie.get("first_air_date"),
        "rating": movie.get("vote_average"),
        "original_language": movie.get("original_language"),
        "genre_ids": movie.get("genre_ids", []),
    }


def _merge_unique_movies(*movie_lists: list[dict[str, Any]]) -> list[dict[str, Any]]:
    seen_ids: set[int] = set()
    merged: list[dict[str, Any]] = []

    for movie_list in movie_lists:
        for movie in movie_list:
            movie_id = movie.get("id")
            if not movie_id or movie_id in seen_ids:
                continue
            seen_ids.add(movie_id)
            merged.append(movie)

    return merged


def resolve_language_code(language: str) -> str:
    value = (language or "english").strip().lower()
    return LANGUAGE_NAME_TO_CODE.get(value, "en-US")


def resolve_region_code(region: str) -> str:
    value = (region or "usa").strip().lower()
    return REGION_NAME_TO_CODE.get(value, "US")


def resolve_original_language_code(language: str) -> str:
    value = (language or "english").strip().lower()
    if value in ORIGINAL_LANGUAGE_NAME_TO_CODE:
        return ORIGINAL_LANGUAGE_NAME_TO_CODE[value]
    return resolve_language_code(language).split("-")[0].lower()


def _get_cached_language_movies(language: str, page: int) -> list[dict[str, Any]] | None:
    key = (language.strip().lower(), page)
    with _language_movies_cache_lock:
        cached = _language_movies_cache.get(key)
        if not cached:
            return None
        expires_at, results = cached
        if expires_at < time.time():
            _language_movies_cache.pop(key, None)
            return None
        return list(results)


def _set_cached_language_movies(language: str, page: int, results: list[dict[str, Any]]) -> None:
    key = (language.strip().lower(), page)
    with _language_movies_cache_lock:
        _language_movies_cache[key] = (time.time() + LANGUAGE_MOVIES_CACHE_TTL_SECONDS, list(results))


def _get_cached_genre_movies(language: str, genre_id: int, page: int) -> list[dict[str, Any]] | None:
    key = (language.strip().lower(), genre_id, page)
    with _genre_movies_cache_lock:
        cached = _genre_movies_cache.get(key)
        if not cached:
            return None
        expires_at, results = cached
        if expires_at < time.time():
            _genre_movies_cache.pop(key, None)
            return None
        return list(results)


def _set_cached_genre_movies(language: str, genre_id: int, page: int, results: list[dict[str, Any]]) -> None:
    key = (language.strip().lower(), genre_id, page)
    with _genre_movies_cache_lock:
        _genre_movies_cache[key] = (time.time() + LANGUAGE_MOVIES_CACHE_TTL_SECONDS, list(results))


def get_trending_movies(language: str = "en-US", page: int = 1) -> list[dict[str, Any]]:
    today = date.today().isoformat()
    original_language = language.split("-")[0].lower()
    strict_data = _request(
        "/discover/movie",
        {
            "language": language,
            "with_original_language": original_language,
            "sort_by": "popularity.desc",
            "vote_count.gte": 100,
            "include_adult": False,
            "primary_release_date.lte": today,
            "page": page,
        },
    )
    strict_results = [_movie_card(item) for item in strict_data.get("results", [])]
    if len(strict_results) >= 18:
        return strict_results

    broad_data = _request(
        "/discover/movie",
        {
            "language": language,
            "sort_by": "popularity.desc",
            "vote_count.gte": 30,
            "include_adult": False,
            "primary_release_date.lte": today,
            "page": page,
        },
    )
    broad_results = [_movie_card(item) for item in broad_data.get("results", [])]
    return _merge_unique_movies(strict_results, broad_results)


def get_upcoming_movies(language: str = "en-US", region: str = "US", page: int = 1) -> list[dict[str, Any]]:
    today = date.today().isoformat()
    original_language = language.split("-")[0].lower()
    strict_data = _request(
        "/discover/movie",
        {
            "language": language,
            "with_original_language": original_language,
            "region": region,
            "sort_by": "popularity.desc",
            "include_adult": False,
            "primary_release_date.gte": today,
            "page": page,
        },
    )
    strict_results = [_movie_card(item) for item in strict_data.get("results", [])]
    if len(strict_results) >= 18:
        return strict_results

    broad_data = _request(
        "/discover/movie",
        {
            "language": language,
            "region": region,
            "sort_by": "popularity.desc",
            "include_adult": False,
            "primary_release_date.gte": today,
            "page": page,
        },
    )
    broad_results = [_movie_card(item) for item in broad_data.get("results", [])]
    return _merge_unique_movies(strict_results, broad_results)


def get_best_movies_by_language(language: str = "english", page: int = 1) -> list[dict[str, Any]]:
    original_language = resolve_original_language_code(language)
    ui_language = resolve_language_code(language)
    return get_best_movies_for_codes(
        ui_language=ui_language,
        original_language=original_language,
        page=page,
        limit=999,
        cache_key=language,
    )


def get_best_movies_for_codes(
    ui_language: str = "en-US",
    original_language: str = "en",
    page: int = 1,
    limit: int = 20,
    cache_key: str | None = None,
) -> list[dict[str, Any]]:
    key = cache_key or f"{ui_language}|{original_language}"
    cached_results = _get_cached_language_movies(key, page)
    if cached_results is not None and len(cached_results) >= min(limit, 8):
        return cached_results[:limit]

    today = date.today().isoformat()
    strict_data = _request(
        "/discover/movie",
        {
            "language": ui_language,
            "with_original_language": original_language,
            "sort_by": "popularity.desc",
            "vote_count.gte": 10,
            "include_adult": False,
            "primary_release_date.lte": today,
            "page": page,
        },
    )
    strict_results = [_movie_card(item) for item in strict_data.get("results", [])]
    if len(strict_results) >= 18:
        _set_cached_language_movies(key, page, strict_results)
        return strict_results[:limit]

    broad_data = _request(
        "/discover/movie",
        {
            "language": ui_language,
            "sort_by": "popularity.desc",
            "vote_count.gte": 5,
            "include_adult": False,
            "primary_release_date.lte": today,
            "page": page,
        },
    )
    broad_results = [_movie_card(item) for item in broad_data.get("results", [])]
    trending_results = get_trending_movies(language=ui_language, page=page)
    results = _merge_unique_movies(strict_results, broad_results, trending_results)
    _set_cached_language_movies(key, page, results)
    return results[:limit]


def get_best_movies_by_languages(
    languages: list[str],
    page: int = 1,
    limit: int = 10,
) -> dict[str, list[dict[str, Any]]]:
    names = [value.strip() for value in languages if value and value.strip()]
    if not names:
        return {}

    def load_language(name: str) -> tuple[str, list[dict[str, Any]]]:
        return name, get_best_movies_by_language(language=name, page=page)[:limit]

    max_workers = min(len(names), 4)
    with ThreadPoolExecutor(max_workers=max_workers) as executor:
        loaded = executor.map(load_language, names)
        return {name: results for name, results in loaded}


def get_movies_by_genre(language: str = "en-US", genre_id: int = 0, page: int = 1) -> list[dict[str, Any]]:
    return _get_movies_by_genre(language=language, genre_id=genre_id, page=page, strict_original_language=True)


def _get_movies_by_genre(
    language: str = "en-US",
    genre_id: int = 0,
    page: int = 1,
    strict_original_language: bool = True,
) -> list[dict[str, Any]]:
    cached_results = _get_cached_genre_movies(language, genre_id, page)
    if strict_original_language and cached_results is not None and len(cached_results) >= 8:
        return cached_results

    today = date.today().isoformat()
    original_language = language.split("-")[0].lower()
    params = {
        "language": language,
        "with_genres": genre_id,
        "sort_by": "popularity.desc",
        "vote_count.gte": 5 if strict_original_language else 1,
        "include_adult": False,
        "primary_release_date.lte": today,
        "page": page,
    }
    if strict_original_language:
        params["with_original_language"] = original_language

    data = _request(
        "/discover/movie",
        params,
    )
    results = [_movie_card(item) for item in data.get("results", [])]
    if strict_original_language:
        _set_cached_genre_movies(language, genre_id, page, results)
    return results


def get_movies_by_genre_pages(
    language: str = "en-US",
    genre_id: int = 0,
    pages: int = 3,
    limit: int = 60,
) -> list[dict[str, Any]]:
    page_numbers = list(range(1, max(1, pages) + 1))

    with ThreadPoolExecutor(max_workers=min(len(page_numbers), 4)) as executor:
        results_by_page = list(
            executor.map(lambda page: get_movies_by_genre(language=language, genre_id=genre_id, page=page), page_numbers)
        )

    merged = _merge_unique_movies(*results_by_page)
    if len(merged) >= limit:
        return merged[:limit]

    with ThreadPoolExecutor(max_workers=min(len(page_numbers), 4)) as executor:
        fallback_results_by_page = list(
            executor.map(
                lambda page: _get_movies_by_genre(
                    language=language,
                    genre_id=genre_id,
                    page=page,
                    strict_original_language=False,
                ),
                page_numbers,
            )
        )

    return _merge_unique_movies(merged, *fallback_results_by_page)[:limit]


def get_new_release_movies(language: str = "en-US", region: str = "US", page: int = 1) -> list[dict[str, Any]]:
    data = _request("/movie/now_playing", {"language": language, "region": region, "page": page})
    results = [_movie_card(item) for item in data.get("results", [])]
    return results


def get_today_collection_movies(language: str = "en-US", region: str = "US", page: int = 1) -> list[dict[str, Any]]:
    today = date.today().isoformat()
    data = _request(
        "/discover/movie",
        {
            "language": language,
            "region": region,
            "include_adult": False,
            "sort_by": "popularity.desc",
            "vote_count.gte": 30,
            "primary_release_date.gte": today,
            "primary_release_date.lte": today,
            "page": page,
        },
    )
    results = [_movie_card(item) for item in data.get("results", [])]
    return results or get_new_release_movies(language=language, region=region, page=page)


def search_movies(query: str, language: str = "en-US", page: int = 1) -> list[dict[str, Any]]:
    if not query:
        return []
    data = _request("/search/movie", {"query": query, "language": language, "page": page, "include_adult": False})
    results = [_movie_card(item) for item in data.get("results", [])]
    return results


def get_movie_details(movie_id: int, language: str = "en-US") -> dict[str, Any]:
    movie = _request(f"/movie/{movie_id}", {"language": language})
    if not movie.get("id"):
        return {
            "id": movie_id,
            "title": None,
            "overview": None,
            "poster_path": None,
            "backdrop_path": None,
            "release_date": None,
            "rating": None,
            "original_language": None,
            "runtime": None,
            "genres": [],
        }
    return {
        "id": movie.get("id"),
        "title": movie.get("title"),
        "overview": movie.get("overview"),
        "poster_path": movie.get("poster_path"),
        "backdrop_path": movie.get("backdrop_path"),
        "release_date": movie.get("release_date"),
        "rating": movie.get("vote_average"),
        "original_language": movie.get("original_language"),
        "runtime": movie.get("runtime"),
        "genres": [genre.get("name") for genre in movie.get("genres", [])],
    }


def get_movie_cards_by_ids(movie_ids: list[int], language: str = "en-US", limit: int = 10) -> list[dict[str, Any]]:
    ids = [movie_id for movie_id in movie_ids if movie_id][:limit]
    if not ids:
        return []

    with ThreadPoolExecutor(max_workers=min(len(ids), 4)) as executor:
        details_list = list(executor.map(lambda movie_id: get_movie_details(movie_id, language=language), ids))

    return [
        {
            "id": details.get("id"),
            "title": details.get("title"),
            "overview": details.get("overview"),
            "poster_path": details.get("poster_path"),
            "backdrop_path": details.get("backdrop_path"),
            "release_date": details.get("release_date"),
            "rating": details.get("rating"),
            "original_language": details.get("original_language"),
            "genre_ids": [],
        }
        for details in details_list
        if details.get("id") and details.get("title")
    ]


def get_movie_videos(movie_id: int, language: str = "en-US") -> list[dict[str, Any]]:
    data = _request(f"/movie/{movie_id}/videos", {"language": language})
    videos = data.get("results", [])
    return [
        {
            "id": item.get("id"),
            "key": item.get("key"),
            "site": item.get("site"),
            "type": item.get("type"),
            "name": item.get("name"),
        }
        for item in videos
        if item.get("key")
    ]


def get_recommended_by_region(language: str, region: str, page: int = 1) -> list[dict[str, Any]]:
    data = _request(
        "/discover/movie",
        {
            "language": language,
            "region": region,
            "sort_by": "popularity.desc",
            "vote_count.gte": 50,
            "page": page,
        },
    )
    results = [_movie_card(item) for item in data.get("results", [])]
    return results
