import { useNavigate } from 'react-router-dom';
import './HeroSection.css';

const HeroSection = () => {
  const navigate = useNavigate();

  return (
    <div className="hero-section">
      <div className="hero-overlay">
        <h1>Unlimited Movies, TV Shows & More</h1>
        <p>Watch anywhere. Cancel anytime.</p>
        <button type="button" className="hero-btn" onClick={() => navigate('/login')}>
          Get Started
        </button>
      </div>
    </div>
  );
};

export default HeroSection;
