import type { User } from '@supabase/supabase-js';
import { supabase } from '@/services/supabase/client';
import type { UserProfile } from '@/types/common';

export type AuthenticatedProfile = Pick<UserProfile, 'id' | 'auth_id'>;

const profileSelect = 'id, auth_id';
const bootstrapPromises = new Map<string, Promise<AuthenticatedProfile>>();

/** Resolves the application profile ID; it never returns the Auth UUID. */
export async function getOrCreateAuthenticatedProfile(
  authenticatedUser?: User,
): Promise<AuthenticatedProfile> {
  const { data: authData, error: authError } = authenticatedUser
    ? { data: { user: authenticatedUser }, error: null }
    : await supabase.auth.getUser();
  if (authError) throw authError;
  if (!authData.user) throw new Error('No authenticated Supabase user is available.');

  const authId = authData.user.id;
  const inFlight = bootstrapPromises.get(authId);
  if (inFlight) return inFlight;

  const bootstrap = resolveOrCreateProfile(authId);
  bootstrapPromises.set(authId, bootstrap);
  try {
    return await bootstrap;
  } finally {
    bootstrapPromises.delete(authId);
  }
}

async function resolveOrCreateProfile(authId: string): Promise<AuthenticatedProfile> {
  const existing = await supabase
    .from('profiles')
    .select(profileSelect)
    .eq('auth_id', authId)
    .maybeSingle();
  if (existing.error) throw existing.error;
  if (existing.data) return existing.data as AuthenticatedProfile;

  const created = await supabase
    .from('profiles')
    .insert({ auth_id: authId, preferred_name: '', timezone: 'UTC', is_guest: false })
    .select(profileSelect)
    .single();
  if (!created.error && created.data) return created.data as AuthenticatedProfile;

  // A concurrent tab may have created the unique auth_id row. Re-read only on
  // that conflict; all other database errors remain visible to the caller.
  if (created.error?.code === '23505') {
    const concurrent = await supabase
      .from('profiles')
      .select(profileSelect)
      .eq('auth_id', authId)
      .maybeSingle();
    if (concurrent.error) throw concurrent.error;
    if (concurrent.data) return concurrent.data as AuthenticatedProfile;
  }
  throw created.error ?? new Error('Could not create the authenticated profile.');
}

export async function getAuthenticatedProfileId(user?: User): Promise<string> {
  return (await getOrCreateAuthenticatedProfile(user)).id;
}
