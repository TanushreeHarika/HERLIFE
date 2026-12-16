// Core shared types for HERLIFE

export type ModuleName =
  | 'period-tracking'
  | 'pregnancy'
  | 'postpartum'
  | 'menopause'
  | 'personal-safety'
  | 'wellness'
  | 'notes';

export type LunaExpression =
  | 'idle'
  | 'wave'
  | 'bounce'
  | 'celebrate'
  | 'think'
  | 'encourage'
  | 'calm'
  | 'concerned';

export type Theme = 'light' | 'dark';

export interface UserProfile {
  id: string;
  auth_id?: string;
  preferred_name: string;
  date_of_birth?: string;
  age?: number;
  pronouns?: string;
  country?: string;
  timezone?: string;
  avatar_url?: string;
  is_guest: boolean;
  created_at: string;
  updated_at: string;
}

export interface UserModule {
  id: string;
  user_id: string;
  module_name: ModuleName;
  is_enabled: boolean;
  settings?: Record<string, unknown>;
  updated_at: string;
}

export interface UserSettings {
  id: string;
  user_id: string;
  theme: Theme;
  notification_prefs?: NotificationPreferences;
  reduced_motion: boolean;
  updated_at: string;
}

export interface NotificationPreferences {
  period_reminders: boolean;
  wellness_reminders: boolean;
  notes_reminders: boolean;
  safety_checkins: boolean;
  quiet_hours_start?: string; // "22:00"
  quiet_hours_end?: string;   // "08:00"
  reminder_time?: string;     // "09:00"
}

// Period tracking
export type FlowIntensity = 'spotting' | 'light' | 'medium' | 'heavy';

export interface PeriodSymptom {
  id: string;
  label: string;
  icon: string;
  category: 'physical' | 'emotional' | 'digestive';
}

export interface PeriodLog {
  id: string;
  user_id: string;
  cycle_id?: string;
  log_date: string;
  flow_intensity?: FlowIntensity;
  pain_intensity?: number; // 0-10
  symptoms?: string[];
  energy_level?: number; // 1-5
  sleep_hours?: number;
  notes?: string;
  created_at: string;
}

export interface MenstrualCycle {
  id: string;
  user_id: string;
  start_date: string;
  end_date?: string;
  cycle_length?: number;
  period_duration?: number;
  regularity?: 'regular' | 'irregular' | 'unknown';
  created_at: string;
}

export type CycleRegularity = 'regular' | 'irregular' | 'unknown';

export interface MenstrualProfile {
  user_id: string;
  usual_cycle_length?: number | null;
  usual_period_length: number;
  cycle_regularity: CycleRegularity;
  pain_experience?: 'yes' | 'no' | 'sometimes';
  pain_severity?: number | null;
  pain_locations: string[];
  pain_other?: string;
  symptoms: string[];
  symptoms_other?: string;
  period_reminders_enabled: boolean;
  push_enabled: boolean;
  reminder_time: string;
  updated_at: string;
}

export interface CyclePrediction {
  id: string;
  user_id: string;
  predicted_start: string;
  predicted_end: string;
  predicted_fertile_start?: string;
  predicted_fertile_end?: string;
  predicted_ovulation?: string;
  confidence: number; // 0-1
  calculated_at: string;
}

// Wellness
export type Mood = 'great' | 'good' | 'okay' | 'low' | 'rough';

export interface MoodLog {
  id: string;
  user_id: string;
  log_date: string;
  mood: Mood;
  energy?: number; // 1-5
  stress?: number; // 1-5
  sleep_quality?: number; // 1-5
  notes?: string;
  created_at: string;
}

// Notes
export interface Note {
  id: string;
  user_id: string;
  category_id?: string;
  title: string;
  content: string;
  is_pinned: boolean;
  is_archived: boolean;
  has_checklist: boolean;
  checklist_items?: ChecklistItem[];
  reminder_at?: string;
  created_at: string;
  updated_at: string;
}

export interface ChecklistItem {
  id: string;
  text: string;
  completed: boolean;
}

export interface NoteCategory {
  id: string;
  user_id: string;
  name: string;
  color: string;
  icon: string;
}

// Safety
export interface EmergencyContact {
  id: string;
  user_id: string;
  name: string;
  phone: string;
  relationship?: string;
  is_primary: boolean;
  created_at: string;
}

export interface SafetyJourney {
  id: string;
  user_id: string;
  destination: string;
  route_info?: Record<string, unknown>;
  started_at: string;
  expected_arrival: string;
  arrived_at?: string;
  status: 'active' | 'completed' | 'missed' | 'sos';
}

export interface SOSEvent {
  id: string;
  user_id: string;
  location?: { lat: number; lng: number };
  location_text?: string;
  contacts_notified?: string[];
  status: 'created' | 'sent' | 'resolved';
  created_at: string;
}

// Notifications
export type NotificationCategory =
  | 'period'
  | 'pregnancy'
  | 'postpartum'
  | 'menopause'
  | 'wellness'
  | 'notes'
  | 'safety'
  | 'emergency'
  | 'general';

export interface AppNotification {
  id: string;
  user_id: string;
  category: NotificationCategory;
  title: string;
  body: string;
  is_read: boolean;
  data?: Record<string, unknown>;
  created_at: string;
}
