import type { User } from '@supabase/supabase-js';
import { guestDB } from '@/services/storage/guestStore';
import { supabase } from '@/services/supabase/client';
import type { MenstrualCycle, MenstrualProfile, Mood, MoodLog } from '@/types/common';
import { getProfileId, loadPeriodTracker } from '@/features/period-tracking/services/periodTracking';

export interface DashboardSnapshot {
  profile: MenstrualProfile | null;
  cycles: MenstrualCycle[];
  moods: MoodLog[];
  errors: string[];
}

export async function loadDashboardSnapshot(
  user: User | null,
  isGuest: boolean,
  options: { periodEnabled: boolean; wellnessEnabled: boolean },
): Promise<DashboardSnapshot> {
  let profile: MenstrualProfile | null = null;
  let cycles: MenstrualCycle[] = [];
  let moods: MoodLog[] = [];
  const errors: string[] = [];

  const requests: Promise<void>[] = [];
  if (options.periodEnabled) {
    requests.push(loadPeriodTracker(user, isGuest).then(snapshot => {
      profile = snapshot.profile;
      cycles = snapshot.cycles;
    }).catch(() => { errors.push('cycle'); }));
  }
  if (options.wellnessEnabled) {
    requests.push((async () => {
      if (!user || isGuest) {
        moods = (await guestDB.mood_logs.toArray()).sort((a, b) => b.log_date.localeCompare(a.log_date));
        return;
      }
      const userId = await getProfileId(user);
      const { data, error } = await supabase.from('mood_logs').select('*').eq('user_id', userId)
        .order('log_date', { ascending: false }).limit(90);
      if (error) throw error;
      moods = (data ?? []) as MoodLog[];
    })().catch(() => { errors.push('mood'); }));
  }
  await Promise.all(requests);
  return { profile, cycles, moods, errors };
}

export async function saveDashboardMood(
  user: User | null,
  isGuest: boolean,
  mood: Mood,
  logDate: string,
): Promise<MoodLog> {
  const userId = user && !isGuest ? await getProfileId(user) : 'guest-local';
  const entry: MoodLog = {
    id: `mood-${logDate}`,
    user_id: userId,
    log_date: logDate,
    mood,
    created_at: new Date().toISOString(),
  };

  if (!user || isGuest) {
    await guestDB.mood_logs.put(entry);
    return entry;
  }

  const { error } = await supabase.from('mood_logs').upsert({
    user_id: userId,
    log_date: logDate,
    mood,
  }, { onConflict: 'user_id,log_date' });
  if (error) throw error;
  return entry;
}
