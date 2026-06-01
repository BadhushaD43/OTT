import './LoadingState.css';

const LoadingState = ({ message = 'Loading...', fullScreen = false }) => {
  return (
    <div className={`loading-state ${fullScreen ? 'fullscreen' : ''}`} role="status" aria-live="polite">
      <div className="loading-spinner" aria-hidden="true">
        <span />
        <span />
        <span />
      </div>
      <p>{message}</p>
    </div>
  );
};

export default LoadingState;
