# HERLIFE period reminders: deployment setup

The app stores reminder preferences and schedule rows in Supabase. A Supabase Edge Function claims due rows, adds them to the in-app notification history, and sends Web Push only to users who opted in. PostgreSQL Cron invokes the function once a minute. It does not use browser timers.

## 1. Configure the web app

Create `.env.local` in the `herlife` app folder with the real project values:

```env
VITE_SUPABASE_URL=https://<project-ref>.supabase.co
VITE_SUPABASE_ANON_KEY=<public-anon-key>
VITE_VAPID_PUBLIC_KEY=<vapid-public-key>
```

The anon key is safe for browser use when the database RLS policies are enabled. Never put the Supabase service-role key in a `VITE_` variable.

Generate an application-server key pair with `npx web-push generate-vapid-keys`. Use the public key above and keep the private key only in Supabase Edge Function secrets.

## 2. Apply the database migration

Link the Supabase CLI to the intended project, then run:

```sh
supabase db push
```

Migration `006_menstrual_tracking_and_push.sql` adds the questionnaire profile, estimate ovulation date, scheduled-reminder claim state, and a least-privilege RPC for the Edge Function. It reuses the existing `menstrual_cycles`, `period_logs`, `cycle_predictions`, `notifications`, `notification_schedules`, and `push_subscriptions` tables.

The migration installs a one-minute Cron job. It stays idle until both Vault values below exist.

## 3. Set up the scheduled function

Create one long random shared secret. Save it as an Edge Function secret:

```sh
supabase secrets set --project-ref <project-ref> \
  PERIOD_REMINDER_CRON_SECRET=<random-shared-secret> \
  VAPID_PUBLIC_KEY=<vapid-public-key> \
  VAPID_PRIVATE_KEY=<vapid-private-key> \
  VAPID_SUBJECT=mailto:<maintainer-email>
```

Deploy the worker. It disables Supabase JWT verification because the Cron request uses the separate shared secret checked by the function:

```sh
supabase functions deploy send-period-reminders --project-ref <project-ref> --no-verify-jwt
```

In the Supabase SQL editor, store the project URL and the *same* Cron secret in Vault. Replace placeholders before running:

```sql
select vault.create_secret('https://<project-ref>.supabase.co', 'herlife_project_url');
select vault.create_secret('<random-shared-secret>', 'herlife_period_cron_secret');
```

Then rebuild/redeploy the web app so its VAPID public key is present. The browser asks for notification permission only after the user reads the explanation and taps **Enable browser push**. Web Push requires a secure origin (HTTPS; localhost is allowed for local development).

## 4. Verify delivery

Use an authenticated account with the `006` migration applied. Enable in-app reminders and browser push in the Period Tracker. Check `notification_schedules` for three future rows (3 days before, 1 day before, and the estimated start date). When a row is due, check the Edge Function logs, `notifications`, and the schedule's `sent` / `sent_at` fields. The function removes expired (404/410) browser subscriptions.

Until the VAPID keys, shared secret, migration, and Edge Function are deployed, the app labels browser push as unavailable and does not claim a push was delivered. Guest mode stores cycle data and in-app history in local IndexedDB; it cannot schedule delivery while the browser is closed.
