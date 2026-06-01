"""Backward-compatible model exports.

This module exists to support legacy imports like `from app.models.model import User`.
Prefer importing from `app.models` (package `__init__.py`) in new code.
"""

from .movie_language import MovieDubbedLanguage
from .platform_language import PlatformLanguage
from .support import SupportMessage
from .user import User
from .watchlist import Watchlist
