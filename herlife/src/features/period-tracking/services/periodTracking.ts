
import type { User } from '@supabase/supabase-js';
import { getAuthenticatedProfileId } from '@/features/authentication/services/profileService';
import {
  guestDB,
  type GuestPeriodReminder,
} from '@/services/storage/guestStore';
import { supabase } from '@/services/supabase/client';
import type {
  AppNotification,
  CyclePrediction,
  MenstrualCycle,
  MenstrualProfile,
  PeriodLog,
} from '@/types/common';
import {
  addCycleDays,
  cycleDateKey,
  daysBetweenCycleDates,
  parseCycleDate,
} from '@/lib/calculations/cycleCalc';

export const GUEST_PERIOD_USER_ID = 'guest-local';

export interface PeriodTrackerSnapshot {
  profile: MenstrualProfile | null;
  cycles: MenstrualCycle[];
  logs: PeriodLog[];
  notifications: AppNotification[];
  reminders: GuestPeriodReminder[];
}

function throwIfError(error: { message: string } | null) {
  if (error) throw new Error(error.message);
}

export async function getProfileId(user: User): Promise<string> {
  return getAuthenticatedProfileId(user);
}

function validateCycleDate(value: string, label: string): void {
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(value) ||
    cycleDateKey(parseCycleDate(value)) !== value
  ) {
    throw new Error(`Enter a valid ${label} date.`);
  }

  if (value > cycleDateKey(new Date())) {
    throw new Error(`${label} date cannot be in the future.`);
  }
}

function announceNotificationChange() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event('herlife-notifications-changed'));
  }
}

function mapPeriodLog(row: any): PeriodLog {
  return {
    id: row.id,
    user_id: row.user_id,
    log_date: row.start_date,
    flow_intensity: row.flow_level ?? undefined,
    pain_intensity: row.pain_level ?? undefined,
    symptoms: row.symptoms ?? [],
    energy_level: row.energy_level ?? undefined,
    notes: row.notes ?? undefined,
    created_at: row.created_at,
  };
}

function deriveCycles(
  rows: any[],
  regularity: MenstrualProfile['cycle_regularity'] = 'unknown',
): MenstrualCycle[] {
  const sorted = [...rows].sort((a, b) =>
    a.start_date.localeCompare(b.start_date),
  );

  return sorted.map((row, index) => {
    const next = sorted[index + 1];

    const cycleLength = next
      ? daysBetweenCycleDates(row.start_date, next.start_date)
      : undefined;

    const calculatedDuration = row.end_date
      ? daysBetweenCycleDates(row.start_date, row.end_date) + 1
      : undefined;

    const periodDuration = row.period_length ?? calculatedDuration;

    return {
      id: row.id,
      user_id: row.user_id,
      start_date: row.start_date,
      end_date: row.end_date ?? undefined,
      cycle_length:
        cycleLength && cycleLength >= 10 && cycleLength <= 90
          ? cycleLength
          : undefined,
      period_duration: periodDuration,
      regularity,
      created_at: row.created_at,
    };
  });
}

function mapNotification(row: any): AppNotification {
  return {
    id: row.id,
    user_id: row.user_id,
    category: row.category ?? 'general',
    title: row.title,
    body: row.message,
    data: row.data ?? undefined,
    is_read: row.is_read ?? false,
    created_at: row.created_at,
  } as AppNotification;
}

export async function loadPeriodTracker(
  user: User | null,
  isGuest: boolean,
): Promise<PeriodTrackerSnapshot> {
  if (!user || isGuest) {
    const [
      profile,
      cycles,
      logs,
      notifications,
      reminders,
    ] = await Promise.all([
      guestDB.menstrual_profiles.get(GUEST_PERIOD_USER_ID),

      guestDB.menstrual_cycles
        .where('user_id')
        .equals(GUEST_PERIOD_USER_ID)
        .toArray(),

      guestDB.period_logs
        .where('user_id')
        .equals(GUEST_PERIOD_USER_ID)
        .toArray(),

      guestDB.notifications
        .where('category')
        .equals('period')
        .toArray(),

      guestDB.reminders
        .where('user_id')
        .equals(GUEST_PERIOD_USER_ID)
        .filter(reminder => reminder.status === 'pending')
        .toArray(),
    ]);

    return {
      profile: profile ?? null,

      cycles: cycles.sort((a, b) =>
        a.start_date.localeCompare(b.start_date),
      ),

      logs: logs.sort((a, b) =>
        a.log_date.localeCompare(b.log_date),
      ),

      notifications: notifications.sort((a, b) =>
        b.created_at.localeCompare(a.created_at),
      ),

      reminders: reminders.sort((a, b) =>
        a.scheduled_for.localeCompare(b.scheduled_for),
      ),
    };
  }

  const userId = await getProfileId(user);

  const [
    profileResult,
    logsResult,
    notificationsResult,
    remindersResult,
  ] = await Promise.all([
    supabase
      .from('menstrual_profiles')
      .select('*')
      .eq('user_id', userId)
      .maybeSingle(),

    supabase
      .from('period_logs')
      .select('*')
      .eq('user_id', userId)
      .order('start_date', { ascending: true }),

    supabase
      .from('notifications')
      .select('*')
      .eq('user_id', userId)
      .eq('category', 'period')
      .order('created_at', { ascending: false })
      .limit(40),

    supabase
      .from('reminders')
      .select('*')
      .eq('user_id', userId)
      .eq('status', 'pending')
      .order('scheduled_for', { ascending: true }),
  ]);

  throwIfError(profileResult.error);
  throwIfError(logsResult.error);
  throwIfError(notificationsResult.error);
  throwIfError(remindersResult.error);

  const profile = profileResult.data as MenstrualProfile | null;
  const rows = logsResult.data ?? [];

  return {
    profile,

    cycles: deriveCycles(
      rows,
      profile?.cycle_regularity ?? 'unknown',
    ),

    logs: rows.map(mapPeriodLog),

    notifications: (notificationsResult.data ?? []).map(
      mapNotification,
    ),

    reminders: (remindersResult.data ?? []) as GuestPeriodReminder[],
  };
}

export async function saveMenstrualProfile(
  user: User | null,
  isGuest: boolean,
  values: Omit<MenstrualProfile, 'user_id' | 'updated_at'>,
): Promise<MenstrualProfile> {
  const userId = user && !isGuest
    ? await getProfileId(user)
    : GUEST_PERIOD_USER_ID;

  const profile: MenstrualProfile = {
    ...values,
    user_id: userId,
    updated_at: new Date().toISOString(),
  };

  if (!user || isGuest) {
    await guestDB.menstrual_profiles.put(profile);
    return profile;
  }

  // Resolve the application profile before deciding which RLS operation to
  // perform. `profiles.id` is the FK in menstrual_profiles; the Supabase Auth
  // UUID must never be sent as user_id.
  const existing = await supabase
    .from('menstrual_profiles')
    .select('user_id')
    .eq('user_id', userId)
    .maybeSingle();

  throwIfError(existing.error);

  if (existing.data) {
    const { error } = await supabase
      .from('menstrual_profiles')
      .update(profile)
      .eq('user_id', userId);

    throwIfError(error);
  } else {
    const { error } = await supabase
      .from('menstrual_profiles')
      .insert(profile);

    throwIfError(error);
  }

  return profile;
}

export interface SaveCycleInput {
  id?: string;
  startDate: string;
  endDate?: string;
  flow?: PeriodLog['flow_intensity'];
  pain?: number;
  symptoms: string[];
  energy?: number;
  notes?: string;
}

export async function saveActualCycle(
  user: User | null,
  isGuest: boolean,
  profile: MenstrualProfile,
  currentCycles: MenstrualCycle[],
  input: SaveCycleInput,
): Promise<MenstrualCycle> {
  validateCycleDate(input.startDate, 'start');

  if (input.endDate) {
    validateCycleDate(input.endDate, 'end');

    if (input.endDate < input.startDate) {
      throw new Error(
        'The end date must be on or after the start date.',
      );
    }
  }

  const existingCycle = input.id
    ? currentCycles.find(item => item.id === input.id)
    : undefined;

  if (input.id && !existingCycle) {
    throw new Error(
      'This period entry is no longer in your cycle history. Refresh and try again.',
    );
  }

  const sameStartCycle = currentCycles.find(
    item => item.start_date === input.startDate,
  );

  if (
    sameStartCycle &&
    input.id &&
    sameStartCycle.id !== input.id
  ) {
    throw new Error(
      'A period is already recorded for that start date. Edit the existing entry instead.',
    );
  }

  const userId = user && !isGuest
    ? await getProfileId(user)
    : GUEST_PERIOD_USER_ID;

  const now = new Date().toISOString();

  const cycleId =
    existingCycle?.id ??
    sameStartCycle?.id ??
    crypto.randomUUID();

  const endDate = input.endDate || undefined;

  const duration = endDate
    ? daysBetweenCycleDates(input.startDate, endDate) + 1
    : undefined;

  const cycle: MenstrualCycle = {
    id: cycleId,
    user_id: userId,
    start_date: input.startDate,
    end_date: endDate,
    period_duration: duration,
    regularity: profile.cycle_regularity,
    created_at: existingCycle?.created_at ?? now,
  };

  const otherCycles = currentCycles.filter(
    item => item.id !== cycleId,
  );

  const ordered = [...otherCycles, cycle].sort((a, b) =>
    a.start_date.localeCompare(b.start_date),
  );

  for (let index = 0; index < ordered.length; index += 1) {
    const next = ordered[index + 1];

    const length = next
      ? daysBetweenCycleDates(
          ordered[index].start_date,
          next.start_date,
        )
      : undefined;

    if (length && length >= 10 && length <= 90) {
      ordered[index].cycle_length = length;
    } else {
      delete ordered[index].cycle_length;
    }
  }

  if (!user || isGuest) {
    if (
      existingCycle &&
      existingCycle.start_date !== input.startDate
    ) {
      await guestDB.period_logs
        .where('log_date')
        .equals(existingCycle.start_date)
        .and(log => log.user_id === userId)
        .delete();
    }

    await guestDB.menstrual_cycles.bulkPut(ordered);

    const log: PeriodLog = {
      id: `period-${input.startDate}`,
      user_id: userId,
      cycle_id: cycleId,
      log_date: input.startDate,
      flow_intensity: input.flow,
      pain_intensity: input.pain,
      symptoms: input.symptoms,
      energy_level: input.energy,
      notes: input.notes,
      created_at: existingCycle?.created_at ?? now,
    };

    await guestDB.period_logs.put(log);

    return cycle;
  }

  const payload = {
    user_id: userId,
    start_date: input.startDate,
    end_date: endDate ?? null,
    period_length: duration ?? null,
    flow_level: input.flow ?? null,
    pain_level: input.pain ?? null,
    symptoms: input.symptoms,
    energy_level: input.energy ?? null,
    notes: input.notes ?? null,
  };

  let savedRow: any;

  if (existingCycle) {
    const { data, error } = await supabase
      .from('period_logs')
      .update(payload)
      .eq('id', existingCycle.id)
      .eq('user_id', userId)
      .select('*')
      .single();

    throwIfError(error);

    savedRow = data;
  } else {
    const { data, error } = await supabase
      .from('period_logs')
      .upsert(payload, {
        onConflict: 'user_id,start_date',
      })
      .select('*')
      .single();

    throwIfError(error);

    savedRow = data;
  }

  return (
    deriveCycles(
      [
        ...currentCycles
          .filter(item => item.id !== cycleId)
          .map(item => ({
            id: item.id,
            user_id: item.user_id,
            start_date: item.start_date,
            end_date: item.end_date ?? null,
            period_length: item.period_duration ?? null,
            created_at: item.created_at,
          })),
        savedRow,
      ],
      profile.cycle_regularity,
    ).find(item => item.id === savedRow.id) ?? cycle
  );
}

export async function savePrediction(
  user: User | null,
  isGuest: boolean,
  prediction: CyclePrediction | null,
) {
  if (!prediction) return;

  if (!user || isGuest) {
    await guestDB.cycle_predictions.put({
      ...prediction,
      id: 'current-estimate',
      user_id: GUEST_PERIOD_USER_ID,
    });
  }

  // Signed-in predictions are calculated from period_logs.
  // No cycle_predictions table exists in the current database.
}

export async function createPeriodNotification(
  user: User | null,
  isGuest: boolean,
  notification: Pick<AppNotification, 'title' | 'body' | 'data'>,
): Promise<void> {
  const reminderKey = String(
    notification.data?.reminder_key ?? '',
  );

  if (!reminderKey) return;

  const userId = user && !isGuest
    ? await getProfileId(user)
    : GUEST_PERIOD_USER_ID;

  if (!user || isGuest) {
    const existing = await guestDB.notifications
      .where('category')
      .equals('period')
      .toArray();

    if (
      existing.some(
        item => item.data?.reminder_key === reminderKey,
      )
    ) {
      return;
    }

    await guestDB.notifications.add({
      id: crypto.randomUUID(),
      user_id: userId,
      category: 'period',
      title: notification.title,
      body: notification.body,
      data: notification.data,
      is_read: false,
      created_at: new Date().toISOString(),
    });

    announceNotificationChange();

    return;
  }

  const { data, error } = await supabase
    .from('notifications')
    .select('id')
    .eq('user_id', userId)
    .eq('category', 'period')
    .contains('data', { reminder_key: reminderKey })
    .limit(1);

  throwIfError(error);

  if (data?.length) return;

  const { error: insertError } = await supabase
    .from('notifications')
    .insert({
      user_id: userId,
      category: 'period',
      title: notification.title,
      message: notification.body,
      data: notification.data,
      is_read: false,
    });

  throwIfError(insertError);

  announceNotificationChange();
}

export async function markPeriodNotificationRead(
  user: User | null,
  isGuest: boolean,
  notificationId: string,
) {
  if (!user || isGuest) {
    await guestDB.notifications.update(notificationId, {
      is_read: true,
    });

    announceNotificationChange();

    return;
  }

  const { error } = await supabase
    .from('notifications')
    .update({ is_read: true })
    .eq('id', notificationId)
    .eq('user_id', await getProfileId(user));

  throwIfError(error);

  announceNotificationChange();
}

export async function loadAppNotifications(
  user: User | null,
  isGuest: boolean,
): Promise<AppNotification[]> {
  if (!user || isGuest) {
    return (await guestDB.notifications.toArray()).sort(
      (a, b) => b.created_at.localeCompare(a.created_at),
    );
  }

  const { data, error } = await supabase
    .from('notifications')
    .select('*')
    .eq('user_id', await getProfileId(user))
    .order('created_at', { ascending: false })
    .limit(100);

  throwIfError(error);

  return (data ?? []).map(mapNotification);
}

export async function getUnreadNotificationCount(
  user: User | null,
  isGuest: boolean,
): Promise<number> {
  if (!user || isGuest) {
    return guestDB.notifications
      .filter(item => !item.is_read)
      .count();
  }

  const { count, error } = await supabase
    .from('notifications')
    .select('id', { count: 'exact', head: true })
    .eq('user_id', await getProfileId(user))
    .eq('is_read', false);

  throwIfError(error);

  return count ?? 0;
}

function localReminderDate(date: string, time: string): Date {
  const [year, month, day] = date.split('-').map(Number);
  const [hour, minute] = time.slice(0, 5).split(':').map(Number);

  return new Date(
    year,
    month - 1,
    day,
    hour,
    minute,
    0,
    0,
  );
}

export async function schedulePeriodReminders(
  user: User | null,
  isGuest: boolean,
  profile: MenstrualProfile,
  prediction: CyclePrediction | null,
): Promise<void> {
  const userId = user && !isGuest
    ? await getProfileId(user)
    : GUEST_PERIOD_USER_ID;

  const reminderTypes: GuestPeriodReminder['reminder_type'][] = [
    '3_days_before',
    '1_day_before',
    'period_day',
  ];

  // GUEST MODE
  if (!user || isGuest) {
    const existing = await guestDB.reminders
      .where('user_id')
      .equals(userId)
      .filter(reminder => reminder.status === 'pending')
      .toArray();

    await guestDB.reminders.bulkDelete(
      existing.map(reminder => reminder.id),
    );

    if (!profile.period_reminders_enabled || !prediction) {
      return;
    }

    const definitions = [
      { offset: -3, type: '3_days_before' as const },
      { offset: -1, type: '1_day_before' as const },
      { offset: 0, type: 'period_day' as const },
    ];

    const now = new Date();

    const rows: GuestPeriodReminder[] = definitions.flatMap(
      reminder => {
        const date = addCycleDays(
          prediction.predicted_start,
          reminder.offset,
        );

        const scheduledAt = localReminderDate(
          date,
          profile.reminder_time || '09:00',
        );

        if (scheduledAt.getTime() <= now.getTime()) {
          return [];
        }

        return [{
          id: `${userId}-${date}-${reminder.type}-in_app`,
          user_id: userId,
          reminder_date: date,
          reminder_type: reminder.type,
          channel: 'in_app',
          status: 'pending',
          scheduled_for: scheduledAt.toISOString(),
        }];
      },
    );

    if (rows.length > 0) {
      await guestDB.reminders.bulkPut(rows);
    }

    return;
  }

  // SIGNED-IN MODE
  const { error: deleteError } = await supabase
    .from('reminders')
    .delete()
    .eq('user_id', userId)
    .eq('status', 'pending')
    .in('reminder_type', reminderTypes);

  throwIfError(deleteError);

  if (!profile.period_reminders_enabled || !prediction) {
    return;
  }

  const definitions = [
    { offset: -3, type: '3_days_before' },
    { offset: -1, type: '1_day_before' },
    { offset: 0, type: 'period_day' },
  ];

  const now = new Date();

  const channels = profile.push_enabled
    ? ['in_app', 'push']
    : ['in_app'];

  const rows = definitions.flatMap(reminder => {
    const date = addCycleDays(
      prediction.predicted_start,
      reminder.offset,
    );

    const scheduledAt = localReminderDate(
      date,
      profile.reminder_time || '09:00',
    );

    if (scheduledAt.getTime() <= now.getTime()) {
      return [];
    }

    return channels.map(channel => ({
      user_id: userId,
      reminder_date: date,
      reminder_type: reminder.type,
      channel,
      status: 'pending',
      scheduled_for: scheduledAt.toISOString(),
    }));
  });

  if (rows.length === 0) return;

  const { error } = await supabase
    .from('reminders')
    .upsert(rows, {
      onConflict:
        'user_id,reminder_date,reminder_type,channel',
    });

  throwIfError(error);
}
