
import Dexie, { Table } from 'dexie';
import type {
  AppNotification,
  CyclePrediction,
  MenstrualProfile,
  Note,
  MoodLog,
  PeriodLog,
  MenstrualCycle,
  UserProfile,
  UserModule,
} from '@/types/common';

export interface GuestPeriodReminder {
  id: string;
  user_id: string;
  reminder_date: string;
  reminder_type: '3_days_before' | '1_day_before' | 'period_day';
  channel: 'in_app' | 'push';
  status: 'pending' | 'sent' | 'cancelled' | 'failed';
  scheduled_for: string;
}

class HerlifeGuestDB extends Dexie {
  profiles!: Table<UserProfile, string>;
  user_modules!: Table<UserModule, string>;
  period_logs!: Table<PeriodLog, string>;
  menstrual_cycles!: Table<MenstrualCycle, string>;
  menstrual_profiles!: Table<MenstrualProfile, string>;
  cycle_predictions!: Table<CyclePrediction, string>;
  notifications!: Table<AppNotification, string>;
  reminders!: Table<GuestPeriodReminder, string>;
  mood_logs!: Table<MoodLog, string>;
  notes!: Table<Note, string>;

  constructor() {
    super('herlife_guest');

    this.version(1).stores({
      profiles: '&id',
      user_modules: '&id, module_name',
      period_logs: '&id, log_date',
      menstrual_cycles: '&id, start_date',
      mood_logs: '&id, log_date',
      notes: '&id, is_pinned, is_archived, updated_at',
    });

    this.version(2).stores({
      profiles: '&id',
      user_modules: '&id, module_name',
      period_logs: '&id, log_date',
      menstrual_cycles: '&id, start_date',
      menstrual_profiles: '&user_id',
      notifications: '&id, category, is_read, created_at',
      mood_logs: '&id, log_date',
      notes: '&id, is_pinned, is_archived, updated_at',
    });

    this.version(3).stores({
      profiles: '&id',
      user_modules: '&id, module_name',
      period_logs: '&id, log_date, user_id',
      menstrual_cycles: '&id, start_date, user_id',
      menstrual_profiles: '&user_id',
      cycle_predictions: '&id, user_id, predicted_start',
      notifications: '&id, category, is_read, created_at',
      mood_logs: '&id, log_date',
      notes: '&id, is_pinned, is_archived, updated_at',
    });

    this.version(4).stores({
      profiles: '&id',
      user_modules: '&id, module_name',
      period_logs: '&id, log_date, user_id',
      menstrual_cycles: '&id, start_date, user_id',
      menstrual_profiles: '&user_id',
      cycle_predictions: '&id, user_id, predicted_start',
      notifications: '&id, category, is_read, created_at',
      reminders: '&id, user_id, reminder_date, reminder_type, channel, status, scheduled_for',
      mood_logs: '&id, log_date',
      notes: '&id, is_pinned, is_archived, updated_at',
    });
  }
}

export const guestDB = new HerlifeGuestDB();

// Convenience helper: export all guest data for migration
export const guestStore = {
  async exportAll() {
    const [
      profiles,
      user_modules,
      period_logs,
      menstrual_cycles,
      menstrual_profiles,
      cycle_predictions,
      notifications,
      reminders,
      mood_logs,
      notes,
    ] = await Promise.all([
      guestDB.profiles.toArray(),
      guestDB.user_modules.toArray(),
      guestDB.period_logs.toArray(),
      guestDB.menstrual_cycles.toArray(),
      guestDB.menstrual_profiles.toArray(),
      guestDB.cycle_predictions.toArray(),
      guestDB.notifications.toArray(),
      guestDB.reminders.toArray(),
      guestDB.mood_logs.toArray(),
      guestDB.notes.toArray(),
    ]);

    return {
      profiles,
      user_modules,
      period_logs,
      menstrual_cycles,
      menstrual_profiles,
      cycle_predictions,
      notifications,
      reminders,
      mood_logs,
      notes,
    };
  },

  async clearAll() {
    await Promise.all([
      guestDB.profiles.clear(),
      guestDB.user_modules.clear(),
      guestDB.period_logs.clear(),
      guestDB.menstrual_cycles.clear(),
      guestDB.menstrual_profiles.clear(),
      guestDB.cycle_predictions.clear(),
      guestDB.notifications.clear(),
      guestDB.reminders.clear(),
      guestDB.mood_logs.clear(),
      guestDB.notes.clear(),
    ]);
  },
};
