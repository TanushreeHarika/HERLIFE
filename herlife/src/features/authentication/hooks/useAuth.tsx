import { useState, useEffect, useRef, createContext, useContext, ReactNode } from 'react';
import { Session, User } from '@supabase/supabase-js';
import { supabase } from '@/services/supabase/client';
import { guestStore } from '@/services/storage/guestStore';
import { authService } from '../services/supabaseAuth';
import { getOrCreateAuthenticatedProfile } from '../services/profileService';
import { normalizeAuthError } from '../services/authErrors';

const GUEST_STORAGE_KEY = 'herlife_guest';

function getStoredGuestMode() {
  try {
    return localStorage.getItem(GUEST_STORAGE_KEY) === 'true';
  } catch (error) {
    console.warn('[HERLIFE] Could not read guest mode from local storage:', error);
    return false;
  }
}

function persistGuestMode(enabled: boolean) {
  try {
    if (enabled) {
      localStorage.setItem(GUEST_STORAGE_KEY, 'true');
    } else {
      localStorage.removeItem(GUEST_STORAGE_KEY);
    }
  } catch (error) {
    console.warn('[HERLIFE] Could not persist guest mode to local storage:', error);
  }
}

interface AuthContextValue {
  user: User | null;
  session: Session | null;
  isGuest: boolean;
  isLoading: boolean;
  authError: Error | null;
  signOut: () => Promise<void>;
  setGuest: () => void;
  retryProfileBootstrap: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [isGuest, setIsGuest] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [authError, setAuthError] = useState<Error | null>(null);
  const [retryKey, setRetryKey] = useState(0);
  const operationRef = useRef(0);

  useEffect(() => {
    let isMounted = true;
    let authEventReceived = false;
    let queuedBootstrap = Promise.resolve();
    setIsGuest(getStoredGuestMode());

    const applySession = (s: Session | null) => {
      const thisOperation = ++operationRef.current;
      setAuthError(null);
      setIsLoading(true);

      // Supabase can deliver an auth event while another bootstrap is still
      // running. Queue the work and discard anything superseded by a newer
      // auth state (including SIGNED_OUT).
      queuedBootstrap = queuedBootstrap.then(async () => {
        if (!isMounted || thisOperation !== operationRef.current) return;

        try {
          if (s) await getOrCreateAuthenticatedProfile(s.user);
          if (!isMounted || thisOperation !== operationRef.current) return;

          setSession(s);
          setUser(s?.user ?? null);
          if (s) {
            persistGuestMode(false);
            setIsGuest(false);
          }
          setAuthError(null);
        } catch (error) {
          if (!isMounted || thisOperation !== operationRef.current) return;
          // Do not expose the Auth user until its application profile exists.
          setSession(null);
          setUser(null);
          setAuthError(normalizeAuthError(error));
        } finally {
          if (isMounted && thisOperation === operationRef.current) setIsLoading(false);
        }
      });
    };

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, s) => {
      authEventReceived = true;
      applySession(s);
    });

    supabase.auth.getSession()
      .then(async ({ data, error }) => {
        if (error) throw error;
        if (isMounted && !authEventReceived) applySession(data.session);
      })
      .catch((error: unknown) => {
        if (isMounted && !authEventReceived) {
          setAuthError(normalizeAuthError(error));
          setIsLoading(false);
        }
      });

    return () => {
      isMounted = false;
      subscription.unsubscribe();
    };
  }, [retryKey]);

  const retryProfileBootstrap = () => {
    setRetryKey(key => key + 1);
  };

  const signOut = async () => {
    // Invalidate queued bootstrap work immediately, before the network call.
    operationRef.current += 1;
    if (session) await authService.signOut();
    persistGuestMode(false);
    setSession(null);
    setUser(null);
    setIsGuest(false);
    setAuthError(null);
    setIsLoading(false);
  };

  const setGuest = () => {
    operationRef.current += 1;
    setAuthError(null);
    setSession(null);
    setUser(null);
    persistGuestMode(true);
    setIsGuest(true);
    setIsLoading(false);
  };

  return (
    <AuthContext.Provider value={{ user, session, isGuest, isLoading, authError, signOut, setGuest, retryProfileBootstrap }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}

// Re-export guestStore for convenience
export { guestStore };
