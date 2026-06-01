import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import Navbar from '../../components/Navbar/Navbar';
import HeroSection from '../../components/HeroSection/HeroSection';
import MovieSlider from '../../components/MovieSlider/MovieSlider';
import MovieDetailModal from '../../components/MovieDetailModal/MovieDetailModal';
import Footer from '../../components/Footer/Footer';
import LoadingState from '../../components/LoadingState/LoadingState';
import './Home.css';
import {
  DEFAULT_LANGUAGES,
  getAvailableLanguages,
  getTodayMovieCollection,
  getTrendingByLanguage,
  getTrendingMovies,
  getUpcomingMovies
} from '../../services/api';

const HOME_CACHE_KEY = 'ott_home_movies_v2';

const readHomeCache = () => {
  try {
    const raw = localStorage.getItem(HOME_CACHE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
};

const writeHomeCache = (value) => {
  try {
    localStorage.setItem(HOME_CACHE_KEY, JSON.stringify(value));
  } catch {
    // Ignore storage failures and continue with live state.
  }
};

const Home = () => {
  const location = useLocation();
  const cachedHome = readHomeCache();
  const [movies, setMovies] = useState(() => cachedHome?.movies || {});
  const [availableLanguages, setAvailableLanguages] = useState(() => cachedHome?.availableLanguages || DEFAULT_LANGUAGES);
  const [trendingMovies, setTrendingMovies] = useState(() => cachedHome?.trendingMovies || []);
  const [upcomingMovies, setUpcomingMovies] = useState(() => cachedHome?.upcomingMovies || []);
  const [todayCollectionMovies, setTodayCollectionMovies] = useState(() => cachedHome?.todayCollectionMovies || []);
  const [todayDate, setTodayDate] = useState(() => cachedHome?.todayDate || '');
  const [loading, setLoading] = useState(true);
  const [languageLoading, setLanguageLoading] = useState(true);
  const [pageIntroVisible, setPageIntroVisible] = useState(true);
  const [error, setError] = useState('');
  const [selectedMovie, setSelectedMovie] = useState(null);

  const currentView = (() => {
    if (location.pathname === '/upcoming') return 'upcoming';
    if (location.pathname === '/trending') return 'trending';
    const view = new URLSearchParams(location.search).get('view');
    if (view === 'upcoming') return 'upcoming';
    if (view === 'trending') return 'trending';
    return 'home';
  })();

  const handleMovieClick = (movie) => {
    setSelectedMovie(movie);
  };

  const closeModal = () => {
    setSelectedMovie(null);
  };

  useEffect(() => {
    let cancelled = false;

    const loadMovies = async () => {
      try {
        setLoading(true);
        setLanguageLoading(true);
        setPageIntroVisible(true);
        setError('');
        const nextCache = {
          movies: cachedHome?.movies || {},
          availableLanguages: cachedHome?.availableLanguages || DEFAULT_LANGUAGES,
          trendingMovies: cachedHome?.trendingMovies || [],
          upcomingMovies: cachedHome?.upcomingMovies || [],
          todayCollectionMovies: cachedHome?.todayCollectionMovies || [],
          todayDate: cachedHome?.todayDate || ''
        };
        const syncCache = (updates) => {
          Object.assign(nextCache, updates);
          writeHomeCache(nextCache);
        };
        const languages = await getAvailableLanguages().catch(() => cachedHome?.availableLanguages || DEFAULT_LANGUAGES);
        if (cancelled) return;

        setAvailableLanguages(languages);
        syncCache({ availableLanguages: languages });

        const requests = [
          getTrendingByLanguage(languages),
          getTrendingMovies('English'),
          getUpcomingMovies('English', 'USA'),
          getTodayMovieCollection('English', 'USA')
        ];

        requests[0]
          .then((byLanguage) => {
            if (cancelled) return;
            setMovies(byLanguage || {});
            setLanguageLoading(false);
            syncCache({ movies: byLanguage || {} });
          })
          .catch(() => {
            if (!cancelled) {
              setMovies((prev) => prev || {});
              setLanguageLoading(false);
            }
          });

        requests[1]
          .then((trending) => {
            if (cancelled) return;
            setTrendingMovies(trending || []);
            syncCache({ trendingMovies: trending || [] });
          })
          .catch(() => {
            if (!cancelled) setTrendingMovies((prev) => prev || []);
          });

        requests[2]
          .then((upcoming) => {
            if (cancelled) return;
            setUpcomingMovies(upcoming || []);
            syncCache({ upcomingMovies: upcoming || [] });
          })
          .catch(() => {
            if (!cancelled) setUpcomingMovies((prev) => prev || []);
          });

        requests[3]
          .then((todayCollection) => {
            if (cancelled) return;
            setTodayCollectionMovies(todayCollection?.results || []);
            setTodayDate(todayCollection?.today_date || '');
            syncCache({
              todayCollectionMovies: todayCollection?.results || [],
              todayDate: todayCollection?.today_date || ''
            });
          })
          .catch(() => {
            if (cancelled) return;
            setTodayCollectionMovies((prev) => prev || []);
            setTodayDate((prev) => prev || '');
          });

        const results = await Promise.allSettled(requests);

        if (results.every((result) => result.status === 'rejected')) {
          setError('Failed to load movies. Please try again later.');
        }
      } catch (err) {
        if (!cancelled) {
          console.error('Error loading movies:', err);
          setError('Failed to load movies. Please try again later.');
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    loadMovies();

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (loading || languageLoading) return undefined;

    const timerId = window.setTimeout(() => {
      setPageIntroVisible(false);
    }, 700);

    return () => window.clearTimeout(timerId);
  }, [loading, languageLoading]);

  const showHomeCollections = currentView === 'home';

  return (
    <div className="home">
      {pageIntroVisible && <LoadingState message="Preparing the latest movies..." fullScreen />}
      <Navbar />
      <HeroSection />
      <div className="home-content">
        {loading && !pageIntroVisible && <LoadingState message="Loading movies..." />}
        {error && <p className="loading">{error}</p>}

        <MovieSlider title={`Today Collection (${todayDate || 'Live'})`} movies={todayCollectionMovies} onMovieClick={handleMovieClick} />

        {showHomeCollections && (
          <>
            <MovieSlider title="Trending Movies" movies={trendingMovies} onMovieClick={handleMovieClick} />
            <MovieSlider title="Upcoming Movies" movies={upcomingMovies} onMovieClick={handleMovieClick} />
          </>
        )}

        {currentView === 'trending' && (
          <MovieSlider title="Trending Movies" movies={trendingMovies} onMovieClick={handleMovieClick} />
        )}

        {currentView === 'upcoming' && (
          <MovieSlider title="Upcoming Movies" movies={upcomingMovies} onMovieClick={handleMovieClick} />
        )}

        <section className="home-language-section">
          <div className="home-language-header">
            <h2 className="home-section-title">Trending By Language</h2>
            <p>Popular picks are ready as soon as the page opens, then refreshed quietly in the background.</p>
          </div>
          {availableLanguages.map((lang) => (
            <MovieSlider
              key={lang}
              title={`${lang} Movies`}
              movies={movies[lang] || []}
              onMovieClick={handleMovieClick}
              isLoading={languageLoading}
            />
          ))}
        </section>
      </div>
      {selectedMovie && <MovieDetailModal movie={selectedMovie} onClose={closeModal} />}
      <Footer />
    </div>
  );
};

export default Home;
