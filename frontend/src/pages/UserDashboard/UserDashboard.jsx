import { useState, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import Sidebar from '../../components/Sidebar/Sidebar';
import MovieSlider from '../../components/MovieSlider/MovieSlider';
import ChatSupport from '../../components/ChatSupport/ChatSupport';
import Footer from '../../components/Footer/Footer';
import LoadingState from '../../components/LoadingState/LoadingState';
import './UserDashboard.css';
import {
  addWatchlist,
  getMovieDetails,
  getMoviesByGenre,
  getMovieVideos,
  getMyProfile,
  getTrendingByLanguage,
  getTrendingMovies,
  getUpcomingMovies,
  getWatchlist,
  searchMovies,
  sendSupportMessage
} from '../../services/api';

const PROFILE_CACHE_KEY = 'ott_profile_cache_v1';
const DASHBOARD_CACHE_PREFIX = 'ott_dashboard_movies_v2';

const GENRE_MAP = [
  { key: 'drama', title: 'Drama Movies', id: 18 },
  { key: 'action', title: 'Action Movies', id: 28 },
  { key: 'comedy', title: 'Comedy Movies', id: 35 },
  { key: 'thriller', title: 'Thriller Movies', id: 53 },
  { key: 'romantic', title: 'Romantic Movies', id: 10749 },
  { key: 'horror', title: 'Horror Movies', id: 27 }
];

const readCachedValue = (key) => {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
};

const writeCachedValue = (key, value) => {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage failures and continue with network data.
  }
};

const getDashboardCacheKey = (language, region) =>
  `${DASHBOARD_CACHE_PREFIX}:${(language || 'english').toLowerCase()}:${(region || 'usa').toLowerCase()}`;

const mergeUniqueMovies = (...movieLists) => {
  const seen = new Set();
  const merged = [];

  movieLists.flat().forEach((movie) => {
    if (!movie?.id || seen.has(movie.id)) return;
    seen.add(movie.id);
    merged.push(movie);
  });

  return merged;
};

const mergeMovieDetails = (baseMovie, liveDetails) => {
  if (!liveDetails) return baseMovie;

  const merged = { ...baseMovie };
  Object.entries(liveDetails).forEach(([key, value]) => {
    const hasValue = Array.isArray(value) ? value.length > 0 : value !== null && value !== undefined && value !== '';
    if (hasValue) {
      merged[key] = value;
    }
  });

  return merged;
};

const UserDashboard = () => {
  const location = useLocation();
  const [profile, setProfile] = useState(() => readCachedValue(PROFILE_CACHE_KEY));
  const [preferredTrendingMovies, setPreferredTrendingMovies] = useState([]);
  const [preferredUpcomingMovies, setPreferredUpcomingMovies] = useState([]);
  const [genreMovies, setGenreMovies] = useState({});
  const [watchlist, setWatchlist] = useState([]);
  const [sidebarOpen, setSidebarOpen] = useState(() => window.innerWidth > 768);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [searchLoading, setSearchLoading] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const [selectedMovie, setSelectedMovie] = useState(null);
  const [selectedMovieDetails, setSelectedMovieDetails] = useState(null);
  const [trailerKey, setTrailerKey] = useState('');
  const [showPlayer, setShowPlayer] = useState(false);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);
  const [movieLoading, setMovieLoading] = useState(true);
  const [pageIntroVisible, setPageIntroVisible] = useState(true);
  const [movieError, setMovieError] = useState('');
  const navigate = useNavigate();
  const currentView = new URLSearchParams(location.search).get('view') || 'dashboard';

  useEffect(() => {
    const loadData = async () => {
      try {
        const [profileData, watchlistData] = await Promise.all([
          getMyProfile(),
          getWatchlist()
        ]);
        setProfile(profileData);
        setWatchlist(watchlistData);
        writeCachedValue(PROFILE_CACHE_KEY, profileData);
      } catch {
        navigate('/login');
      }
    };

    loadData();
  }, [navigate, currentView]);

  useEffect(() => {
    if (!profile) return;
    let cancelled = false;

    const loadMovies = async () => {
      const language = (profile?.language || 'English').trim();
      const region = (profile?.region || 'USA').trim();
      const cacheKey = getDashboardCacheKey(language, region);
      const cachedMovies = readCachedValue(cacheKey);

      setMovieLoading(true);
      setPageIntroVisible(true);

      if (cachedMovies) {
        setPreferredTrendingMovies(cachedMovies.preferredTrendingMovies || []);
        setPreferredUpcomingMovies(cachedMovies.preferredUpcomingMovies || []);
        setGenreMovies(cachedMovies.genreMovies || {});
      }

      try {
        setMovieError('');
        const trendingRequests = [1, 2, 3, 4, 5].map((page) => getTrendingMovies(language, page));
        const upcomingRequests = [1, 2, 3, 4, 5].map((page) => getUpcomingMovies(language, region, page));
        const genreRequests = GENRE_MAP.map((genre) => getMoviesByGenre(language, genre.id, 4, 60));

        const [trendingResults, upcomingResults, byLanguageResult, genreResults] = await Promise.all([
          Promise.allSettled(trendingRequests),
          Promise.allSettled(upcomingRequests),
          Promise.allSettled([getTrendingByLanguage([language])]),
          Promise.allSettled(genreRequests)
        ]);

        if (cancelled) return;

        const extract = (result) => (result.status === 'fulfilled' ? result.value : []);
        const byLanguage = byLanguageResult[0]?.status === 'fulfilled' ? byLanguageResult[0].value : {};

        const fallbackPreferredTrending = mergeUniqueMovies(...trendingResults.map(extract));
        const fallbackPreferredUpcoming = mergeUniqueMovies(...upcomingResults.map(extract));
        const preferredKey = Object.keys(byLanguage || {}).find((key) => key.trim().toLowerCase() === language.toLowerCase());
        const preferredFromLanguageMap = preferredKey ? byLanguage?.[preferredKey] : [];
        const trendingMovies = mergeUniqueMovies(preferredFromLanguageMap, fallbackPreferredTrending);
        setPreferredTrendingMovies(trendingMovies);
        setPreferredUpcomingMovies(fallbackPreferredUpcoming);

        const byGenre = {};
        GENRE_MAP.forEach((genre, index) => {
          const directGenreMovies = extract(genreResults[index]);
          byGenre[genre.key] = directGenreMovies.length > 0
            ? directGenreMovies
            : mergeUniqueMovies(trendingMovies, fallbackPreferredUpcoming)
                .filter((movie) => (movie.genre_ids || []).includes(genre.id))
                .slice(0, 40);
        });
        setGenreMovies(byGenre);
        writeCachedValue(cacheKey, {
          preferredTrendingMovies: trendingMovies,
          preferredUpcomingMovies: fallbackPreferredUpcoming,
          genreMovies: byGenre
        });

        if (
          trendingResults.some((r) => r.status === 'rejected')
          || upcomingResults.some((r) => r.status === 'rejected')
          || byLanguageResult.some((r) => r.status === 'rejected')
          || genreResults.some((r) => r.status === 'rejected')
        ) {
          setMovieError('Some movies failed to load. Please try again.');
        }
      } catch (err) {
        if (!cancelled) {
          setMovieError(err?.message || 'Failed to load movies.');
          setPreferredTrendingMovies([]);
          setPreferredUpcomingMovies([]);
          setGenreMovies({});
        }
      } finally {
        if (!cancelled) setMovieLoading(false);
      }
    };

    loadMovies();

    return () => {
      cancelled = true;
    };
  }, [profile?.language, profile?.region]);

  useEffect(() => {
    if (movieLoading || !profile) return undefined;

    const timerId = window.setTimeout(() => {
      setPageIntroVisible(false);
    }, 650);

    return () => window.clearTimeout(timerId);
  }, [movieLoading, profile]);

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem(PROFILE_CACHE_KEY);
    navigate('/');
  };

  const preferredLang = profile?.language || 'English';
  const isSearchMode = searchQuery.trim().length > 0;
  const isWatchlistView = currentView === 'watchlist';
  const isSupportView = currentView === 'support';
  const isUpcomingView = currentView === 'upcoming';
  const isTrendingView = currentView === 'trending';
  const currentPreferredMovies = isUpcomingView ? preferredUpcomingMovies : preferredTrendingMovies;

  const handleSearch = async (event) => {
    event.preventDefault();
    if (!searchQuery.trim()) {
      setSearchResults([]);
      setHasSearched(false);
      return;
    }

    try {
      setSearchLoading(true);
      setHasSearched(true);
      const query = searchQuery.trim().toLowerCase();
      const results = await searchMovies(searchQuery.trim(), preferredLang, 1);
      const sortedResults = [...(results || [])].sort((a, b) => {
        const aTitle = (a?.title || '').toLowerCase();
        const bTitle = (b?.title || '').toLowerCase();
        const aStarts = aTitle.startsWith(query) ? 1 : 0;
        const bStarts = bTitle.startsWith(query) ? 1 : 0;
        if (aStarts !== bStarts) return bStarts - aStarts;
        const aIncludes = aTitle.includes(query) ? 1 : 0;
        const bIncludes = bTitle.includes(query) ? 1 : 0;
        if (aIncludes !== bIncludes) return bIncludes - aIncludes;
        return aTitle.localeCompare(bTitle);
      });
      setSearchResults(sortedResults);
    } finally {
      setSearchLoading(false);
    }
  };

  const handleMovieOpen = async (movie) => {
    if (!movie?.id) return;
    setSelectedMovie(movie);
    setSelectedMovieDetails(null);
    setTrailerKey('');
    setShowPlayer(false);
    setDetailsLoading(true);
    try {
      const [detailsResult, videosResult] = await Promise.allSettled([
        getMovieDetails(movie.id, preferredLang),
        getMovieVideos(movie.id, preferredLang)
      ]);
      const liveDetails = detailsResult.status === 'fulfilled' ? detailsResult.value : null;
      const videos = videosResult.status === 'fulfilled' ? videosResult.value : [];
      setSelectedMovieDetails(mergeMovieDetails(movie, liveDetails));
      const youtubeVideos = (videos || []).filter((video) => video.site === 'YouTube');
      const pickedTrailer = youtubeVideos.find((video) => video.type === 'Trailer')
        || youtubeVideos.find((video) => video.type === 'Teaser')
        || youtubeVideos[0];
      setTrailerKey(pickedTrailer?.key || '');
    } catch {
      setSelectedMovieDetails(null);
      setTrailerKey('');
    } finally {
      setDetailsLoading(false);
    }
  };

  const handleAddWatchlist = async () => {
    if (!selectedMovie || actionLoading) return;
    try {
      setActionLoading(true);
      await addWatchlist(selectedMovie);
      const updatedWatchlist = await getWatchlist();
      setWatchlist(updatedWatchlist);
      alert('Added to watchlist');
    } catch {
      alert('Failed to add watchlist');
    } finally {
      setActionLoading(false);
    }
  };

  const handleRequestDubbing = async () => {
    const movieForRequest = selectedMovieDetails || selectedMovie;
    if (!movieForRequest || actionLoading) return;
    try {
      setActionLoading(true);
      await sendSupportMessage(
        `Dubbing request: "${movieForRequest.title || movieForRequest.name || 'Untitled'}" in ${preferredLang} language.`,
        'dub_request',
        movieForRequest.title || movieForRequest.name || 'Untitled',
        preferredLang,
        movieForRequest.id
      );
      alert('Dubbing request sent successfully');
    } catch {
      alert('Failed to send dubbing request');
    } finally {
      setActionLoading(false);
    }
  };

  const closeMovieModal = () => {
    setSelectedMovie(null);
    setSelectedMovieDetails(null);
    setTrailerKey('');
    setShowPlayer(false);
  };

  const details = selectedMovieDetails || selectedMovie;
  const detailsTitle = details?.title || details?.name || 'Untitled';
  const poster = details?.poster_path
    ? `https://image.tmdb.org/t/p/w300${details.poster_path}`
    : 'https://placehold.co/300x450?text=No+Poster';
  const detailsLanguage = details?.original_language?.toUpperCase() || 'N/A';
  const dubbedLanguages = Array.isArray(details?.dubbed_languages) && details.dubbed_languages.length > 0
    ? details.dubbed_languages.join(', ')
    : 'Not available';

  return (
    <div className="user-dashboard">
      {pageIntroVisible && <LoadingState message="Preparing your preferred movies..." fullScreen />}
      <button 
        className={`user-nav-toggle ${sidebarOpen ? 'hidden' : ''}`} 
        onClick={() => setSidebarOpen((prev) => !prev)}
      >
        <span className="menu-icon" aria-hidden="true">
          <span />
          <span />
          <span />
        </span>
        Menu
      </button>
      <Sidebar
        onLogout={handleLogout}
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
      />
      <main className={`dashboard-main ${sidebarOpen ? 'sidebar-visible' : ''}`}>
        <div className="dashboard-topbar">
          <h1>Welcome, {profile?.name}!</h1>
          <form className="dashboard-search" onSubmit={handleSearch}>
            <input
              type="text"
              placeholder={`Search ${preferredLang} movies...`}
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                if (!e.target.value.trim()) {
                  setHasSearched(false);
                  setSearchResults([]);
                }
              }}
            />
            <button type="submit" disabled={searchLoading}>
              {searchLoading ? 'Searching...' : 'Search'}
            </button>
          </form>
        </div>

        {movieLoading && !pageIntroVisible && !isWatchlistView && !isSupportView && !isSearchMode && (
          <LoadingState message="Loading latest movies..." />
        )}
        {movieError && !isWatchlistView && !isSupportView && !isSearchMode && (
          <p className="dashboard-error">{movieError}</p>
        )}

        {isWatchlistView ? (
          <section className="watchlist-section">
            <h2>My Watchlist</h2>
            <div className="watchlist-grid">
              {watchlist.length === 0 && <p className="empty-watchlist">No movies in watchlist yet.</p>}
              {watchlist.map((item) => {
                const watchlistPoster = item.poster_path
                  ? `https://image.tmdb.org/t/p/w200${item.poster_path}`
                  : 'https://placehold.co/200x300?text=No+Poster';
                return (
                  <div key={item.id} className="watchlist-item">
                    <img src={watchlistPoster} alt={item.movie_title || 'Watchlist movie'} />
                    <p>{item.movie_title || 'Untitled'}</p>
                  </div>
                );
              })}
            </div>
          </section>
        ) : isSupportView ? (
          <ChatSupport />
        ) : isSearchMode ? (
          <>
            {hasSearched && searchResults.length === 0 && <p className="empty-watchlist">No movies found for this search.</p>}
            <MovieSlider
              title={`Search Results (${preferredLang})`}
              movies={searchResults}
              onMovieClick={handleMovieOpen}
            />
          </>
        ) : isTrendingView || isUpcomingView ? (
          <>
            <h2 className="dashboard-section-title">Preferred Language: {preferredLang}</h2>
            <MovieSlider
              title={`${preferredLang} ${isUpcomingView ? 'Upcoming' : 'Trending'} Movies`}
              movies={currentPreferredMovies}
              onMovieClick={handleMovieOpen}
              isLoading={movieLoading}
            />
          </>
        ) : (
          <>
            <h2 className="dashboard-section-title">Preferred Language: {preferredLang}</h2>
            <MovieSlider
              title={`${preferredLang} Movies`}
              movies={preferredTrendingMovies}
              onMovieClick={handleMovieOpen}
              isLoading={movieLoading}
            />
            {GENRE_MAP.map((genre) => (
              <MovieSlider
                key={genre.key}
                title={`${preferredLang} ${genre.title}`}
                movies={genreMovies[genre.key] || []}
                onMovieClick={handleMovieOpen}
                isLoading={movieLoading}
              />
            ))}
          </>
        )}

        <Footer />
      </main>

      {selectedMovie && (
        <div className="movie-modal-backdrop" onClick={closeMovieModal}>
          <div
            className="movie-modal-bg"
            style={{ backgroundImage: `url(${details?.backdrop_path ? `https://image.tmdb.org/t/p/w780${details.backdrop_path}` : poster})` }}
          />
          <div className={`movie-modal ${showPlayer ? 'player-mode' : ''}`} onClick={(e) => e.stopPropagation()}>
            <button type="button" className="movie-modal-close" onClick={closeMovieModal}>X</button>
            {detailsLoading ? (
              <LoadingState message="Loading latest movie details..." />
            ) : (
              <>
                {!showPlayer ? (
                  <>
                    <img src={poster} alt={detailsTitle} />
                    <div className="movie-modal-content">
                      <h2>{detailsTitle}</h2>
                      <p><strong>Rating:</strong> {Number(details?.rating || 0).toFixed(2)}</p>
                      <p><strong>Language:</strong> {detailsLanguage}</p>
                      <p><strong>Dubbed Languages:</strong> {dubbedLanguages}</p>
                      <p><strong>Release:</strong> {details?.release_date || 'Unknown'}</p>
                      <p><strong>Runtime:</strong> {details?.runtime ? `${details.runtime} min` : 'N/A'}</p>
                      <p><strong>Genres:</strong> {Array.isArray(details?.genres) ? details.genres.join(', ') : 'N/A'}</p>
                      <p className="movie-modal-overview">{details?.overview || 'No description available.'}</p>
                      <div className="movie-modal-actions">
                        <button
                          type="button"
                          onClick={() => setShowPlayer(true)}
                        >
                          Watch Now
                        </button>
                        <button type="button" onClick={handleRequestDubbing} disabled={actionLoading}>
                          {actionLoading ? 'Please wait...' : `Request Dubbing (${preferredLang})`}
                        </button>
                        <button type="button" onClick={handleAddWatchlist} disabled={actionLoading}>
                          {actionLoading ? 'Please wait...' : 'Add Watchlist'}
                        </button>
                      </div>
                    </div>
                  </>
                ) : (
                  <div className="movie-player-wrap">
                    {trailerKey ? (
                      <iframe
                        title={`${detailsTitle} trailer`}
                        src={`https://www.youtube.com/embed/${trailerKey}?autoplay=1&rel=0`}
                        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                        allowFullScreen
                      />
                    ) : (
                      <p>Trailer not available for this movie.</p>
                    )}
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default UserDashboard;
