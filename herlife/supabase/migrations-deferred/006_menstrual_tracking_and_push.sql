-- Extend the existing period tracking schema. Actual cycles remain in
-- menstrual_cycles; forecasts remain in cycle_predictions.

CREATE TABLE menstrual_profiles (
  user_id UUID PRIMARY KEY REFERENCES profiles(id) ON DELETE CASCADE,
  usual_cycle_length SMALLINT CHECK (usual_cycle_length BETWEEN 10 AND 90),
  usual_period_length SMALLINT NOT NULL DEFAULT 5 CHECK (usual_period_length BETWEEN 1 AND 20),
  cycle_regularity TEXT NOT NULL DEFAULT 'unknown' CHECK (cycle_regularity IN ('regular', 'irregular', 'unknown')),
  pain_experience TEXT CHECK (pain_experience IN ('yes', 'no', 'sometimes')),
  pain_severity SMALLINT CHECK (pain_severity BETWEEN 1 AND 10),
  pain_locations TEXT[] NOT NULL DEFAULT '{}',
  pain_other TEXT,
  symptoms TEXT[] NOT NULL DEFAULT '{}',
  symptoms_other TEXT,
  period_reminders_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  push_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  reminder_time TIME NOT NULL DEFAULT '09:00',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE menstrual_profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "menstrual_profiles_self" ON menstrual_profiles
  FOR ALL USING (user_id IN (SELECT id FROM profiles WHERE auth_id = auth.uid()));

ALTER TABLE cycle_predictions
  ADD COLUMN IF NOT EXISTS predicted_ovulation DATE;

ALTER TABLE notification_schedules
  ADD COLUMN IF NOT EXISTS claimed_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS claim_token UUID;

CREATE UNIQUE INDEX IF NOT EXISTS idx_period_schedule_dedupe
  ON notification_schedules(user_id, category, scheduled_for)
  WHERE category = 'period';
CREATE UNIQUE INDEX IF NOT EXISTS idx_period_notifications_dedupe
  ON notifications(user_id, (data ->> 'reminder_key'))
  WHERE category = 'period' AND data ? 'reminder_key';
CREATE INDEX IF NOT EXISTS idx_period_schedules_due
  ON notification_schedules(scheduled_for)
  WHERE category = 'period' AND sent = FALSE;

CREATE OR REPLACE FUNCTION public.claim_due_period_reminders()
RETURNS TABLE (id UUID, user_id UUID, payload JSONB, claim_token UUID)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $function$
BEGIN
  RETURN QUERY
  WITH due AS (
    SELECT schedule.id
    FROM public.notification_schedules AS schedule
    WHERE schedule.category = 'period'
      AND schedule.sent = FALSE
      AND schedule.scheduled_for <= NOW()
      AND (schedule.claimed_at IS NULL OR schedule.claimed_at < NOW() - INTERVAL '5 minutes')
    ORDER BY schedule.scheduled_for
    FOR UPDATE SKIP LOCKED
    LIMIT 100
  )
  UPDATE public.notification_schedules AS schedule
  SET claimed_at = NOW(), claim_token = gen_random_uuid()
  FROM due
  WHERE schedule.id = due.id
  RETURNING schedule.id, schedule.user_id, schedule.payload, schedule.claim_token;
END;
$function$;

CREATE OR REPLACE FUNCTION public.complete_period_reminder(p_id UUID, p_claim_token UUID, p_success BOOLEAN)
RETURNS VOID
LANGUAGE SQL
SECURITY DEFINER
SET search_path = public
AS $function$
  UPDATE public.notification_schedules
  SET sent = p_success,
      sent_at = CASE WHEN p_success THEN NOW() ELSE NULL END,
      claimed_at = NULL,
      claim_token = NULL
  WHERE id = p_id AND claim_token = p_claim_token;
$function$;

REVOKE ALL ON FUNCTION public.claim_due_period_reminders() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.complete_period_reminder(UUID, UUID, BOOLEAN) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_due_period_reminders() TO service_role;
GRANT EXECUTE ON FUNCTION public.complete_period_reminder(UUID, UUID, BOOLEAN) TO service_role;

-- Dispatch runs in Supabase's scheduler. The URL and shared secret are read
-- from Vault at execution time and must be added as documented in supabase/period-reminders.md.
CREATE EXTENSION IF NOT EXISTS pg_cron;
CREATE EXTENSION IF NOT EXISTS pg_net;

DO $schedule$
BEGIN
  PERFORM cron.unschedule(jobid)
  FROM cron.job
  WHERE jobname = 'herlife-period-reminders';

  PERFORM cron.schedule(
    'herlife-period-reminders',
    '* * * * *',
    $job$
      SELECT net.http_post(
        url := (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'herlife_project_url' LIMIT 1)
          || '/functions/v1/send-period-reminders',
        headers := jsonb_build_object(
          'Content-Type', 'application/json',
          'Authorization', 'Bearer ' || (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'herlife_period_cron_secret' LIMIT 1)
        ),
        body := jsonb_build_object('scheduled_at', NOW())
      )
      WHERE EXISTS (SELECT 1 FROM vault.decrypted_secrets WHERE name = 'herlife_project_url')
        AND EXISTS (SELECT 1 FROM vault.decrypted_secrets WHERE name = 'herlife_period_cron_secret');
    $job$
  );
END;
$schedule$;
