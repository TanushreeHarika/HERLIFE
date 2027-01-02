import { beforeEach, describe, expect, it, vi } from 'vitest';

const { supabaseMock } = vi.hoisted(() => ({
  supabaseMock: { auth: { getUser: vi.fn() }, from: vi.fn() },
}));
vi.mock('@/services/supabase/client', () => ({ supabase: supabaseMock }));

import { getOrCreateAuthenticatedProfile } from './profileService';

describe('profileService', () => {
  beforeEach(() => vi.clearAllMocks());

  it('returns profiles.id, not the Supabase Auth UUID', async () => {
    const user = { id: 'auth-uuid' } as any;
    const maybeSingle = vi.fn().mockResolvedValue({
      data: { id: 'application-profile-id', auth_id: user.id },
      error: null,
    });
    supabaseMock.from.mockReturnValue({
      select: () => ({ eq: () => ({ maybeSingle }) }),
    });

    await expect(getOrCreateAuthenticatedProfile(user)).resolves.toEqual({
      id: 'application-profile-id',
      auth_id: 'auth-uuid',
    });
  });

  it('fails safely when there is no authenticated user', async () => {
    supabaseMock.auth.getUser.mockResolvedValue({ data: { user: null }, error: null });

    await expect(getOrCreateAuthenticatedProfile()).rejects.toThrow(
      'No authenticated Supabase user is available',
    );
  });
});
