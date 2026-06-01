const API_BASE = import.meta.env.VITE_API_BASE || 'http://127.0.0.1:8000/api';

const request = async (url, options = {}) => {
  const token = localStorage.getItem('token');
  const headers = { 'Content-Type': 'application/json', ...options.headers };
  if (token) headers.Authorization = `Bearer ${token}`;
  
  const response = await fetch(`${API_BASE}${url}`, { ...options, headers });
  if (!response.ok) {
    let message = response.statusText;
    try {
      const errorData = await response.json();
      message = errorData?.detail || message;
    } catch {
      // Keep fallback status text if parsing fails
    }
    throw new Error(message || 'Request failed');
  }
  return response.json();
};

export const login = (email, password) => request('/auth/login', {
  method: 'POST',
  body: JSON.stringify({ email, password })
});

export const signup = (data) => request('/auth/signup', {
  method: 'POST',
  body: JSON.stringify(data)
});

export const DEFAULT_LANGUAGES = ['English', 'Spanish', 'French', 'German', 'Japanese', 'Chinese', 'Tamil'];

export const getAvailableLanguages = () =>
  request('/movies/languages').then((res) => res.results || DEFAULT_LANGUAGES);

export const getTrendingByLanguage = (languages = DEFAULT_LANGUAGES) => {
  const values = Array.isArray(languages) ? languages.filter(Boolean) : DEFAULT_LANGUAGES;
  return request(`/movies/trending-by-language?languages=${encodeURIComponent(values.join(','))}`);
};

export const getTrendingMovies = (language = 'English', page = 1) =>
  request(`/movies/trending?language=${encodeURIComponent(language)}&page=${page}`).then((res) => res.results || []);

export const getUpcomingMovies = (language = 'English', region = 'USA', page = 1) =>
  request(`/movies/upcoming?language=${encodeURIComponent(language)}&region=${encodeURIComponent(region)}&page=${page}`)
    .then((res) => res.results || []);

export const getMoviesByGenre = (language = 'English', genreId, pages = 4, limit = 60) =>
  request(
    `/movies/by-genre?language=${encodeURIComponent(language)}&genre_id=${encodeURIComponent(genreId)}&pages=${pages}&limit=${limit}`
  ).then((res) => res.results || []);

export const getNewReleaseMovies = (language = 'English', region = 'USA', page = 1) =>
  request(`/movies/new-releases?language=${encodeURIComponent(language)}&region=${encodeURIComponent(region)}&page=${page}`)
    .then((res) => res.results || []);

export const getTodayMovieCollection = (language = 'English', region = 'USA', page = 1) =>
  request(`/movies/today-collection?language=${encodeURIComponent(language)}&region=${encodeURIComponent(region)}&page=${page}`);

export const getMyProfile = () => request('/users/me');

export const updateProfile = (data) => request('/users/me', {
  method: 'PUT',
  body: JSON.stringify(data)
});

export const updatePassword = (currentPassword, newPassword) => request('/users/me/password', {
  method: 'PUT',
  body: JSON.stringify({ current_password: currentPassword, new_password: newPassword })
});

export const getWatchlist = () => request('/watchlist');

export const addWatchlist = (movie) => request('/watchlist', {
  method: 'POST',
  body: JSON.stringify({
    movie_id: movie.id,
    movie_title: movie.title || movie.name || 'Untitled',
    poster_path: movie.poster_path || null,
    release_date: movie.release_date || null
  })
});

export const deleteWatchlist = (id) => request(`/watchlist/${id}`, { method: 'DELETE' });

export const sendSupportMessage = (message, category = 'support', movieName = null, preferredLanguage = null, movieId = null) => request('/support', {
  method: 'POST',
  body: JSON.stringify({
    message,
    category,
    movie_name: movieName,
    preferred_language: preferredLanguage,
    movie_id: movieId
  })
});

export const getSupportMessages = () => request('/support');

export const getAdminStats = () => request('/admin/stats');

export const getAdminSupportMessages = () => request('/admin/support');

export const getAdminLanguages = () => request('/admin/languages');

export const addAdminLanguage = (data) => request('/admin/languages', {
  method: 'POST',
  body: JSON.stringify(data)
});

export const searchMovies = (query, language = 'English', page = 1) =>
  request(`/movies/search?query=${encodeURIComponent(query)}&language=${encodeURIComponent(language)}&page=${page}`)
    .then((res) => res.results || []);

export const getMovieDetails = (movieId, language = 'English') =>
  request(`/movies/${movieId}?language=${encodeURIComponent(language)}`);

export const getMovieVideos = (movieId, language = 'English') =>
  request(`/movies/${movieId}/videos?language=${encodeURIComponent(language)}`)
    .then((res) => res.results || []);

export const LANGUAGES = DEFAULT_LANGUAGES;
