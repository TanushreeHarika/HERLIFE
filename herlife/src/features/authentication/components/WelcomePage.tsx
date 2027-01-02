import { useState } from 'react';
import { motion } from 'motion/react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, LockKeyhole, ShieldCheck } from 'lucide-react';
import { LunaMascot } from '@/components/mascot/LunaMascot';
import { authService } from '../services/supabaseAuth';
import { useAuth } from '../hooks/useAuth';

export function WelcomePage() {
  const navigate = useNavigate();
  const { setGuest } = useAuth();
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleGoogleSignIn = async () => {
    setError(null);
    setIsSigningIn(true);
    try {
      await authService.signInWithGoogle();
    } catch (err) {
      console.error('[HERLIFE Google Login Error]:', err);
      setError(err instanceof Error ? err.message : String(err));
      setIsSigningIn(false);
    }
  };

  const handleGuestMode = () => {
    setGuest();
    navigate('/onboarding');
  };

  return (
    <main className="welcome-page">
      <section className="welcome-auth-panel" aria-labelledby="welcome-title">
        <motion.div
          className="welcome-auth-card"
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3 }}
        >
          <header className="welcome-brand-header">
            <div className="welcome-logo-mark"><LunaMascot size={42} expression="idle" /></div>
            <div>
              <p className="welcome-brand-name">HERLIFE</p>
              <p className="welcome-tagline">Your private space for everyday care.</p>
            </div>
          </header>

          <div className="welcome-copy">
            <p className="welcome-badge">HEALTH, WELLNESS &amp; YOU</p>
            <h1 id="welcome-title">Care that fits your life.</h1>
            <p className="welcome-auth-description">Keep your health, wellbeing, and daily notes together in one calm place.</p>
          </div>

          {error && <div className="welcome-error" role="alert">{error}</div>}

          <div className="welcome-actions">
            <button type="button" className="welcome-google-button" onClick={handleGoogleSignIn} disabled={isSigningIn}>
              {isSigningIn ? <span className="welcome-button-spinner" aria-label="Signing in" /> : (
                <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
                  <path fill="#4285F4" d="M21.6 12.23c0-.71-.06-1.39-.18-2.05H12v3.88h5.38a4.6 4.6 0 0 1-2 3.02v2.52h3.24c1.89-1.74 2.98-4.31 2.98-7.37Z" />
                  <path fill="#34A853" d="M12 22c2.7 0 4.96-.9 6.62-2.42l-3.24-2.52c-.9.6-2.05.96-3.38.96-2.61 0-4.82-1.76-5.61-4.13H3.05v2.6A10 10 0 0 0 12 22Z" />
                  <path fill="#FBBC05" d="M6.39 13.89A6.04 6.04 0 0 1 6.07 12c0-.66.11-1.3.32-1.89v-2.6H3.05A10 10 0 0 0 2 12c0 1.61.39 3.14 1.05 4.49l3.34-2.6Z" />
                  <path fill="#EA4335" d="M12 5.98c1.47 0 2.79.51 3.82 1.5l2.86-2.86A9.62 9.62 0 0 0 12 2a10 10 0 0 0-8.95 5.51l3.34 2.6C7.18 7.74 9.39 5.98 12 5.98Z" />
                </svg>
              )}
              <span>{isSigningIn ? 'Connecting…' : 'Continue with Google'}</span>
            </button>
            <button type="button" className="welcome-guest-button" onClick={handleGuestMode}>
              <span>Explore as Guest</span><ArrowRight size={18} aria-hidden="true" />
            </button>
          </div>

          <div className="welcome-privacy-card">
            <span className="welcome-privacy-icon"><ShieldCheck size={17} aria-hidden="true" /></span>
            <p>Guest data stays on this device. <LockKeyhole size={13} aria-hidden="true" /> Sign in to sync.</p>
          </div>
          <p className="welcome-legal">By continuing, you agree to our <a href="/terms">Terms</a> and <a href="/privacy">Privacy Policy</a>.</p>
        </motion.div>
      </section>
    </main>
  );
}
