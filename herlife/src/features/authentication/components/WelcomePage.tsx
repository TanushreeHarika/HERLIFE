
import { useState } from 'react';
import { motion } from 'motion/react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  HeartPulse,
  LockKeyhole,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { LunaMascot } from '@/components/mascot/LunaMascot';
import { authService } from '../services/supabaseAuth';
import { useAuth } from '../hooks/useAuth';
import { authErrorMessage } from '../services/authErrors';

export function WelcomePage() {
  const navigate = useNavigate();
  const { setGuest } = useAuth();
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const handleGoogleSignIn = async () => {
    setError(null);
    setIsSigningIn(true);

    try {
      await authService.signInWithGoogle();
    } catch (err) {
      console.error('[HERLIFE Google Login Error]:', err);
      setError(authErrorMessage(err));
      setIsSigningIn(false);
    }
  };

  const handleEmailSignIn = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setIsSigningIn(true);
    try {
      await authService.signInWithEmail(email, password);
      console.info('[HERLIFE Email Auth] sign-in succeeded');
    } catch (err) {
      console.error('[HERLIFE Email Auth] sign-in failed');
      setError(authErrorMessage(err));
      setIsSigningIn(false);
    }
  };

  const handleGuestMode = () => {
    setGuest();
    navigate('/onboarding');
  };

  return (
    <main className="welcome-page">
      <section className="welcome-brand-panel" aria-labelledby="herlife-brand-title">
        <div className="welcome-brand-glow" aria-hidden="true" />

        <motion.header
          className="welcome-brand-header"
          initial={{ opacity: 0, y: -16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
        >
          <div className="welcome-logo-mark">
            <LunaMascot size={48} expression="idle" />
          </div>
          <div>
            <p id="herlife-brand-title" className="welcome-brand-name">HERLIFE</p>
            <p className="welcome-tagline">Everything that matters to her, in one little space.</p>
          </div>
        </motion.header>

        <div className="welcome-brand-content">
          <motion.div
            className="welcome-mascot"
            initial={{ opacity: 0, scale: 0.72 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 0.12, duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
          >
            <LunaMascot expression="wave" size={250} showSparkles />
          </motion.div>

          <motion.div
            className="welcome-feature-card"
            initial={{ opacity: 0, y: 22 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.28, duration: 0.55 }}
          >
            <p className="welcome-feature-heading">
              A private, safe space for your health, wellbeing, and everyday life.
            </p>
            <div className="welcome-feature-badges">
              <span><ShieldCheck size={15} /> Encrypted &amp; Private</span>
              <span><HeartPulse size={15} /> Cycle &amp; Wellness</span>
              <span><Sparkles size={15} /> Personal Insights</span>
            </div>
          </motion.div>
        </div>

        <p className="welcome-copyright">© 2026 HERLIFE • All rights reserved.</p>
      </section>

      <section className="welcome-auth-panel" aria-labelledby="welcome-title">
        <motion.div
          className="welcome-auth-card"
          initial={{ opacity: 0, y: 26, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ delay: 0.18, duration: 0.65, ease: [0.16, 1, 0.3, 1] }}
        >
          <div className="welcome-badge">
            <span aria-hidden="true">✨</span> WELCOME TO HERLIFE
          </div>

          <h1 id="welcome-title">Welcome back to your space <span aria-hidden="true">🌸</span></h1>
          <p className="welcome-auth-description">
            Sign in to keep your health, safety, and wellbeing data safe, synced, and private across devices.
          </p>

          {error && (
            <div className="welcome-error" role="alert">
              {error}
            </div>
          )}

          <button
            type="button"
            className="welcome-google-button"
            onClick={handleGoogleSignIn}
            disabled={isSigningIn}
          >
            {isSigningIn ? (
              <span className="welcome-button-spinner" aria-label="Signing in" />
            ) : (
              <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true">
                <path fill="#4285F4" d="M21.6 12.23c0-.71-.06-1.39-.18-2.05H12v3.88h5.38a4.6 4.6 0 0 1-2 3.02v2.52h3.24c1.89-1.74 2.98-4.31 2.98-7.37Z" />
                <path fill="#34A853" d="M12 22c2.7 0 4.96-.9 6.62-2.42l-3.24-2.52c-.9.6-2.05.96-3.38.96-2.61 0-4.82-1.76-5.61-4.13H3.05v2.6A10 10 0 0 0 12 22Z" />
                <path fill="#FBBC05" d="M6.39 13.89A6.04 6.04 0 0 1 6.07 12c0-.66.11-1.3.32-1.89v-2.6H3.05A10 10 0 0 0 2 12c0 1.61.39 3.14 1.05 4.49l3.34-2.6Z" />
                <path fill="#EA4335" d="M12 5.98c1.47 0 2.79.51 3.82 1.5l2.86-2.86A9.62 9.62 0 0 0 12 2a10 10 0 0 0-8.95 5.51l3.34 2.6C7.18 7.74 9.39 5.98 12 5.98Z" />
              </svg>
            )}
            <span>{isSigningIn ? 'Connecting…' : 'Continue with Google'}</span>
          </button>

          <div className="welcome-divider"><span>or</span></div>

          <form onSubmit={handleEmailSignIn} aria-label="Email sign in" className="space-y-3">
            <input type="email" value={email} onChange={event => setEmail(event.target.value)} placeholder="Email address" autoComplete="email" required />
            <input type="password" value={password} onChange={event => setPassword(event.target.value)} placeholder="Password" autoComplete="current-password" required />
            <button type="submit" className="welcome-guest-button" disabled={isSigningIn}>
              <span>{isSigningIn ? 'Signing in…' : 'Sign in with email'}</span>
              <ArrowRight size={18} aria-hidden="true" />
            </button>
          </form>

          <button type="button" className="welcome-guest-button" onClick={handleGuestMode}>
            <span>Explore as Guest</span>
            <ArrowRight size={18} aria-hidden="true" />
          </button>

          <div className="welcome-privacy-card">
            <LockKeyhole size={19} aria-hidden="true" />
            <p>
              Guest data is stored locally on this device only and may be lost if browser data is cleared.
              Sign in to keep your data safe across devices.
            </p>
          </div>

          <p className="welcome-legal">
            Your health data is private and never shared without your permission.
            By continuing, you agree to our{' '}
            <a href="/terms">Terms of Service</a> and{' '}
            <a href="/privacy">Privacy Policy</a>.
          </p>
        </motion.div>
      </section>
    </main>
  );
}
