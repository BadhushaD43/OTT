import './MovieDetailModal.css';

const MovieDetailModal = ({ movie, onClose }) => {
  if (!movie) return null;

  const title = movie?.title || movie?.name || 'Untitled';
  const posterPath = movie?.poster_path
    ? `https://image.tmdb.org/t/p/w500${movie.poster_path}`
    : 'https://placehold.co/300x450?text=No+Poster';
  const rating = Number(movie?.rating ?? movie?.vote_average ?? 0).toFixed(1);
  const releaseYear = movie?.release_date ? new Date(movie.release_date).getFullYear() : 'Unknown';

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content" onClick={(e) => e.stopPropagation()}>
        <button className="modal-close" onClick={onClose}>X</button>
        <div className="modal-body">
          <img src={posterPath} alt={title} />
          <div className="modal-info">
            <h2>{title}</h2>
            <p><strong>Rating:</strong> {rating}</p>
            <p><strong>Year:</strong> {releaseYear}</p>
            <p><strong>Language:</strong> {movie?.original_language?.toUpperCase() || 'N/A'}</p>
            <p className="modal-overview">{movie?.overview || 'No description available.'}</p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default MovieDetailModal;
