import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '@/services/supabase/client';
import { LoadingScreen } from '@/components/ui/LoadingScreen';
import { getOrCreateAuthenticatedProfile } from '../services/profileService';
import { authErrorMessage } from '../services/authErrors';

export function AuthCallback() {
  const navigate = useNavigate();
  const [error, setError] = useState<string | null>(null);
  const exchangeRef = useRef<{ code: string; promise: Promise<void> } | null>(null);

  useEffect(() => {
    let isMounted = true;

    const completeAuthentication = async () => {
      console.info('[HERLIFE OAuth] callback started');
      const urlError =
        new URLSearchParams(window.location.search).get('error_description') ??
        new URLSearchParams(window.location.hash.slice(1)).get('error_description');

      if (urlError) {
        console.error('[HERLIFE OAuth] callback error');
        if (isMounted) setError(authErrorMessage({ message: urlError }));
        return;
      }

      // With the PKCE flow, Supabase returns a one-time `code` to this route.
      // Exchange it before reading the session. Implicit-flow hash sessions are
      // handled by the client because detectSessionInUrl is enabled.
      const code = new URLSearchParams(window.location.search).get('code');
      if (code) {
        const exchange = exchangeRef.current?.code === code
          ? exchangeRef.current.promise
          : supabase.auth.exchangeCodeForSession(code).then(({ error: exchangeError }) => {
              if (exchangeError) throw exchangeError;
              console.info('[HERLIFE OAuth] code exchange succeeded');
            });
        exchangeRef.current = { code, promise: exchange };

        try {
          await exchange;
        } catch (exchangeError) {
          console.error('[HERLIFE OAuth] code exchange failed');
          if (isMounted) setError(authErrorMessage(exchangeError));
          return;
        }
      }

      const { data, error } = await supabase.auth.getSession();
      if (error) {
        console.error('[HERLIFE OAuth] session not found');
        if (isMounted) setError(authErrorMessage(error));
        return;
      }

      if (data.session) {
        console.info('[HERLIFE OAuth] session found');
        // Do not route into the app until the application profile exists. The
        // resolver returns profiles.id, never the Supabase Auth UUID.
        try {
          await getOrCreateAuthenticatedProfile(data.session.user);
          console.info('[HERLIFE OAuth] profile bootstrap succeeded');
        } catch (profileError) {
          console.error('[HERLIFE OAuth] profile bootstrap failed');
          throw profileError;
        }
        const onboarded = localStorage.getItem('herlife_onboarded') === 'true';
        const destination = onboarded ? '/app' : '/onboarding';
        console.info('[HERLIFE OAuth] navigating to', destination);
        if (isMounted) navigate(destination, { replace: true });
      } else {
        console.info('[HERLIFE OAuth] session not found');
        throw new Error('Google sign-in completed without establishing a session.');
      }
    };

    completeAuthentication().catch((err) => {
      console.error('[HERLIFE OAuth] callback failed');
      if (isMounted) setError(authErrorMessage(err));
    });

    return () => {
      isMounted = false;
    };
  }, [navigate]);

  if (error) {
    return (
      <div className="min-h-dvh flex items-center justify-center px-6">
        <div className="max-w-sm text-center">
          <p className="text-emergency font-body mb-4">{error}</p>
          <button
            type="button"
            className="font-semibold underline"
            onClick={() => navigate('/', { replace: true })}
          >
            Return to welcome
          </button>
        </div>
      </div>
    );
  }

  return <LoadingScreen />;
}
