import { beforeEach, describe, expect, it, vi } from 'vitest';

const profileId = 'application-profile-id';
const authId = 'auth-uuid-must-not-be-used';
const { profileServiceMock, supabaseMock } = vi.hoisted(() => ({
  profileServiceMock: { getAuthenticatedProfileId: vi.fn() },
  supabaseMock: { from: vi.fn() },
}));

vi.mock('@/features/authentication/services/profileService', () => profileServiceMock);
vi.mock('@/services/supabase/client', () => ({ supabase: supabaseMock }));
vi.mock('@/services/storage/guestStore', () => ({ guestDB: {} }));

import { saveMenstrualProfile } from './periodTracking';

const values = {
  usual_cycle_length: 28,
  usual_period_length: 5,
  cycle_regularity: 'unknown' as const,
  pain_locations: [],
  symptoms: [],
  period_reminders_enabled: true,
  push_enabled: false,
  reminder_time: '09:00',
};

function makeQuery(data: unknown) {
  const query: any = {
    select: vi.fn(() => query),
    eq: vi.fn(() => query),
    maybeSingle: vi.fn().mockResolvedValue({ data, error: null }),
    insert: vi.fn().mockResolvedValue({ error: null }),
    update: vi.fn(() => query),
  };
  return query;
}

describe('saveMenstrualProfile', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    profileServiceMock.getAuthenticatedProfileId.mockResolvedValue(profileId);
  });

  it('inserts with profiles.id and never the Auth UUID', async () => {
    const query = makeQuery(null);
    supabaseMock.from.mockReturnValue(query);

    await saveMenstrualProfile({ id: authId } as any, false, values);

    expect(query.insert).toHaveBeenCalledWith(expect.objectContaining({ user_id: profileId }));
    expect(query.insert).not.toHaveBeenCalledWith(expect.objectContaining({ user_id: authId }));
  });

  it('updates an existing profile using profiles.id', async () => {
    const query = makeQuery({ user_id: profileId });
    supabaseMock.from.mockReturnValue(query);

    await saveMenstrualProfile({ id: authId } as any, false, values);

    expect(query.update).toHaveBeenCalledWith(expect.objectContaining({ user_id: profileId }));
    expect(query.eq).toHaveBeenCalledWith('user_id', profileId);
  });

  it('does not write when profile resolution fails', async () => {
    profileServiceMock.getAuthenticatedProfileId.mockRejectedValue(new Error('profile unavailable'));

    await expect(saveMenstrualProfile({ id: authId } as any, false, values)).rejects.toThrow(
      'profile unavailable',
    );
    expect(supabaseMock.from).not.toHaveBeenCalled();
  });
});
