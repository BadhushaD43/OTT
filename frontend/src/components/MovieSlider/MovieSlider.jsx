import { useEffect, useRef, useState } from 'react';
import MovieCard from '../MovieCard/MovieCard';
import LoadingState from '../LoadingState/LoadingState';
import './MovieSlider.css';

const MovieSlider = ({ title, movies = [], onMovieClick, isLoading = false }) => {
  const sliderRef = useRef(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(movies.length > 0);
  const [isAutoPaused, setIsAutoPaused] = useState(false);

  useEffect(() => {
    const slider = sliderRef.current;
    if (!slider) return undefined;

    const updateScrollState = () => {
      const maxScrollLeft = Math.max(slider.scrollWidth - slider.clientWidth, 0);
      setCanScrollLeft(slider.scrollLeft > 8);
      setCanScrollRight(slider.scrollLeft < maxScrollLeft - 8);
    };

    updateScrollState();
    slider.addEventListener('scroll', updateScrollState);
    window.addEventListener('resize', updateScrollState);

    return () => {
      slider.removeEventListener('scroll', updateScrollState);
      window.removeEventListener('resize', updateScrollState);
    };
  }, [movies]);

  useEffect(() => {
    const slider = sliderRef.current;
    if (!slider || movies.length < 2 || isAutoPaused || isLoading) return undefined;

    const intervalId = window.setInterval(() => {
      const firstCard = slider.firstElementChild;
      if (!firstCard) return;

      const styles = window.getComputedStyle(slider);
      const gap = Number.parseFloat(styles.columnGap || styles.gap || '0') || 0;
      const step = firstCard.getBoundingClientRect().width + gap;
      const maxScrollLeft = Math.max(slider.scrollWidth - slider.clientWidth, 0);
      const nextPosition = slider.scrollLeft + step;

      slider.scrollTo({
        left: nextPosition >= maxScrollLeft - 8 ? 0 : nextPosition,
        behavior: 'smooth'
      });
    }, 4200);

    return () => window.clearInterval(intervalId);
  }, [isAutoPaused, isLoading, movies]);

  const scroll = (direction) => {
    const slider = sliderRef.current;
    if (!slider) return;

    const scrollAmount = Math.max(slider.clientWidth - 180, 220);
    slider.scrollBy({
      left: direction === 'left' ? -scrollAmount : scrollAmount,
      behavior: 'smooth'
    });
  };

  return (
    <section className="movie-slider">
      <div className="slider-header">
        <h2>{title}</h2>
        <div className="slider-controls">
          <button
            type="button"
            className="slider-btn"
            onClick={() => scroll('left')}
            disabled={!canScrollLeft}
            aria-label={`Scroll ${title} left`}
          >
            <span>{'<'}</span>
          </button>
          <button
            type="button"
            className="slider-btn"
            onClick={() => scroll('right')}
            disabled={!canScrollRight}
            aria-label={`Scroll ${title} right`}
          >
            <span>{'>'}</span>
          </button>
        </div>
      </div>
      <div
        className="slider-shell"
        onMouseEnter={() => setIsAutoPaused(true)}
        onMouseLeave={() => setIsAutoPaused(false)}
        onFocus={() => setIsAutoPaused(true)}
        onBlur={() => setIsAutoPaused(false)}
      >
        <div className="slider-content" ref={sliderRef}>
          {isLoading ? (
            <div className="slider-loading">
              <LoadingState message={`Loading ${title.toLowerCase()}...`} />
            </div>
          ) : movies.length > 0 ? (
            movies.map((movie, index) => (
              <MovieCard key={`${movie.id}-${index}`} movie={movie} onViewDetails={onMovieClick} />
            ))
          ) : (
            <div className="slider-empty">Movies will appear here soon.</div>
          )}
        </div>
      </div>
    </section>
  );
};

export default MovieSlider;
