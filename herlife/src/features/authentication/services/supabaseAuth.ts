import { supabase } from '@/services/supabase/client';
import { normalizeAuthError } from './authErrors';

export const authService = {
  async signInWithEmail(email: string, password: string) {
    if (!email.trim()) throw new Error('Enter your email address.');
    if (!password) throw new Error('Enter your password.');
    const result = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    if (result.error) throw normalizeAuthError(result.error);
    return result.data;
  },
  async signInWithGoogle() {
    const { data, error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: `${window.location.origin}/auth/callback`,
        queryParams: { access_type: 'offline', prompt: 'select_account' },
      },
    });
    if (error) throw error;
    return data;
  },

  async signOut() {
    const { error } = await supabase.auth.signOut();
    if (error) throw error;
  },

  async getSession() {
    const { data, error } = await supabase.auth.getSession();
    if (error) throw error;
    return data.session;
  },

  async getUser() {
    const { data, error } = await supabase.auth.getUser();
    if (error) throw error;
    return data.user;
  },

  onAuthStateChange(callback: Parameters<typeof supabase.auth.onAuthStateChange>[0]) {
    return supabase.auth.onAuthStateChange(callback);
  },

  async deleteAccount() {
    // Calls a Supabase Edge Function that performs cascade deletion
    const { error } = await supabase.functions.invoke('delete-account');
    if (error) throw error;
    await supabase.auth.signOut();
  },
};
