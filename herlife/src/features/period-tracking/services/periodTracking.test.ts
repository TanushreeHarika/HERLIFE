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

import {
  loadPeriodTracker,
  saveActualCycle,
  saveMenstrualProfile,
} from './periodTracking';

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

function makePeriodQuery(data: unknown) {
  const query: any = {
    select: vi.fn(() => query),
    eq: vi.fn(() => query),
    order: vi.fn(() => query),
    limit: vi.fn(() => query),
    update: vi.fn(() => query),
    upsert: vi.fn(() => query),
    single: vi.fn().mockResolvedValue({ data, error: null }),
    then: (resolve: (value: unknown) => unknown) =>
      Promise.resolve({ data, error: null }).then(resolve),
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

describe('period_logs database mapping', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    profileServiceMock.getAuthenticatedProfileId.mockResolvedValue(profileId);
  });

  it('reads log_date and maps database intensity columns to PeriodLog', async () => {
    const profileQuery = makeQuery(null);
    const logQuery = makePeriodQuery([{
      id: 'period-1',
      user_id: profileId,
      log_date: '2026-01-12',
      flow_intensity: 'medium',
      pain_intensity: 3,
      symptoms: ['cramps'],
      energy_level: 4,
      notes: 'note',
      created_at: '2026-01-12T00:00:00.000Z',
    }]);
    supabaseMock.from.mockImplementation((table: string) =>
      table === 'menstrual_profiles' ? profileQuery : logQuery);

    const snapshot = await loadPeriodTracker({ id: authId } as any, false);

    expect(logQuery.order).toHaveBeenCalledWith('log_date', { ascending: true });
    expect(snapshot.logs[0]).toMatchObject({
      log_date: '2026-01-12',
      flow_intensity: 'medium',
      pain_intensity: 3,
    });
    expect(snapshot.cycles[0].start_date).toBe('2026-01-12');
  });

  it('upserts only production period_logs columns with log_date conflict', async () => {
    const query = makePeriodQuery({
      id: 'period-1',
      user_id: profileId,
      log_date: '2026-01-12',
      flow_intensity: 'light',
      pain_intensity: 2,
      symptoms: [],
      created_at: '2026-01-12T00:00:00.000Z',
    });
    supabaseMock.from.mockReturnValue(query);

    const profile = { cycle_regularity: 'unknown' } as any;
    await saveActualCycle({ id: authId } as any, false, profile, [], {
      startDate: '2026-01-12',
      flow: 'light',
      pain: 2,
      symptoms: [],
    });

    expect(query.upsert).toHaveBeenCalledWith(expect.objectContaining({
      user_id: profileId,
      log_date: '2026-01-12',
      flow_intensity: 'light',
      pain_intensity: 2,
    }), { onConflict: 'user_id,log_date' });
    const payload = query.upsert.mock.calls[0][0];
    expect(payload).not.toHaveProperty('start_date');
    expect(payload).not.toHaveProperty('end_date');
    expect(payload).not.toHaveProperty('period_length');
    expect(payload).not.toHaveProperty('flow_level');
    expect(payload).not.toHaveProperty('pain_level');
  });

  it('loads period reminders from notification_schedules and maps its payload', async () => {
    const profileQuery = makeQuery(null);
    const logQuery = makePeriodQuery([]);
    const notificationQuery = makePeriodQuery([]);
    const scheduleQuery = makePeriodQuery([{
      id: 'schedule-1',
      user_id: profileId,
      scheduled_for: '2026-02-10T09:00:00.000Z',
      sent: false,
      payload: {
        reminder_date: '2026-02-10',
        reminder_type: '1_day_before',
      },
    }]);

    supabaseMock.from.mockImplementation((table: string) => ({
      menstrual_profiles: profileQuery,
      period_logs: logQuery,
      notifications: notificationQuery,
      notification_schedules: scheduleQuery,
    } as Record<string, unknown>)[table]);

    const snapshot = await loadPeriodTracker({ id: authId } as any, false);

    expect(supabaseMock.from).toHaveBeenCalledWith('notification_schedules');
    expect(scheduleQuery.eq).toHaveBeenCalledWith('user_id', profileId);
    expect(scheduleQuery.eq).toHaveBeenCalledWith('category', 'period');
    expect(snapshot.reminders[0]).toMatchObject({
      id: 'schedule-1',
      user_id: profileId,
      reminder_date: '2026-02-10',
      reminder_type: '1_day_before',
      scheduled_for: '2026-02-10T09:00:00.000Z',
      status: 'pending',
    });
  });
});
