
import { createClient } from 'npm:@supabase/supabase-js@2';
import webpush from 'npm:web-push@3.6.7';

type ReminderJob = {
  id: string;
  user_id: string;
  payload: {
    reminder_date?: string;
    reminder_type?: string;
    url?: string;
  };
  claim_token: string;
};

type PushSubscriptionRow = {
  id: string;
  endpoint: string;
  subscription: {
    keys?: {
      p256dh?: string;
      auth?: string;
    };
  };
};

const supabaseUrl = Deno.env.get('SUPABASE_URL');
const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
const cronSecret = Deno.env.get('PERIOD_REMINDER_CRON_SECRET');

const vapidPublicKey = Deno.env.get('VAPID_PUBLIC_KEY');
const vapidPrivateKey = Deno.env.get('VAPID_PRIVATE_KEY');
const vapidSubject = Deno.env.get('VAPID_SUBJECT');

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

function response(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      ...corsHeaders,
      'Content-Type': 'application/json',
    },
  });
}

function getReminderContent(type: string) {
  switch (type) {
    case '3_days_before':
      return {
        title: 'Your period may start in 3 days',
        message: 'Your predicted period is approaching. Take a moment to prepare and care for yourself.',
      };

    case '1_day_before':
      return {
        title: 'Your period may start tomorrow',
        message: 'Your predicted period may start tomorrow. Keep your essentials ready.',
      };

    case 'period_day':
      return {
        title: 'Your predicted period may start today',
        message: 'Your predicted period may start today. Listen to your body and take care of yourself.',
      };

    default:
      return {
        title: 'Period reminder',
        message: 'You have an upcoming period reminder from HERLIFE.',
      };
  }
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  if (req.method !== 'POST') {
    return response({ error: 'Method not allowed' }, 405);
  }

  if (!supabaseUrl || !serviceRoleKey || !cronSecret) {
    return response({
      error: 'Missing Supabase or cron environment configuration',
    }, 500);
  }

  const authorization = req.headers.get('Authorization');

  if (authorization !== `Bearer ${cronSecret}`) {
    return response({ error: 'Unauthorized' }, 401);
  }

  if (!vapidPublicKey || !vapidPrivateKey || !vapidSubject) {
    return response({ error: 'Missing VAPID configuration' }, 500);
  }

  const supabase = createClient(supabaseUrl, serviceRoleKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });

  webpush.setVapidDetails(
    vapidSubject,
    vapidPublicKey,
    vapidPrivateKey,
  );

  const { data: jobs, error: claimError } = await supabase.rpc(
    'claim_due_period_reminders',
  );

  if (claimError) {
    console.error('Reminder claim failed:', claimError);
    return response({ error: 'Could not claim reminders' }, 500);
  }

  const results = {
    processed: 0,
    delivered: 0,
    failed: 0,
    skipped: 0,
  };

  for (const job of (jobs ?? []) as ReminderJob[]) {
    results.processed += 1;

    let pushSucceeded = false;

    try {
      const { data: profile, error: profileError } = await supabase
        .from('menstrual_profiles')
        .select('push_enabled, period_reminders_enabled')
        .eq('user_id', job.user_id)
        .maybeSingle();

      if (profileError) {
        throw profileError;
      }

      if (
        !profile ||
        !profile.period_reminders_enabled ||
        !profile.push_enabled
      ) {
        console.log('Push disabled or profile missing:', job.id);

        const { error: completionError } = await supabase.rpc(
          'complete_period_reminder',
          {
            p_id: job.id,
            p_claim_token: job.claim_token,
            p_success: false,
          },
        );

        if (completionError) {
          throw completionError;
        }

        results.skipped += 1;
        continue;
      }

      const reminderType = job.payload?.reminder_type ?? 'period_day';
      const reminderDate = job.payload?.reminder_date;
      const content = getReminderContent(reminderType);

      // Create the in-app notification if it does not already exist.
      const { data: existingNotification, error: existingError } =
        await supabase
          .from('notifications')
          .select('id')
          .eq('data->>reminder_key', `period-reminder:${job.id}`)
          .maybeSingle();

      if (existingError) {
        throw existingError;
      }

      if (!existingNotification) {
        const { error: notificationError } = await supabase
          .from('notifications')
          .insert({
            user_id: job.user_id,
            title: content.title,
            body: content.message,
            is_read: false,
            category: 'period',
            data: {
              reminder_key: `period-reminder:${job.id}`,
              reminder_type: reminderType,
              reminder_date: reminderDate,
              url: job.payload?.url ?? '/app/health/period',
            },
          });

        if (notificationError) {
          throw notificationError;
        }
      }

      const { data: subscriptions, error: subscriptionError } =
        await supabase
          .from('push_subscriptions')
          .select('id, endpoint, subscription')
          .eq('user_id', job.user_id);

      if (subscriptionError) {
        throw subscriptionError;
      }

      if (!subscriptions || subscriptions.length === 0) {
        throw new Error('No push subscriptions found for this user');
      }

      let deliveredToAtLeastOne = false;

      for (const row of subscriptions as PushSubscriptionRow[]) {
        const keys = row.subscription?.keys;

        if (!keys?.p256dh || !keys?.auth) {
          console.error('Invalid push subscription:', row.id);
          continue;
        }

        try {
          await webpush.sendNotification(
            {
              endpoint: row.endpoint,
              keys: {
                p256dh: keys.p256dh,
                auth: keys.auth,
              },
            },
            JSON.stringify({
              title: content.title,
              body: content.message,
              url: '/app/health/period',
              tag: `period-reminder-${job.id}`,
            }),
          );

          deliveredToAtLeastOne = true;
        } catch (pushError: unknown) {
          const error = pushError as { statusCode?: number };

          console.error('Push delivery failed:', row.id, pushError);

          if (error.statusCode === 404 || error.statusCode === 410) {
            const { error: deleteError } = await supabase
              .from('push_subscriptions')
              .delete()
              .eq('id', row.id);

            if (deleteError) {
              console.error('Could not remove expired subscription:', deleteError);
            }
          }
        }
      }

      if (!deliveredToAtLeastOne) {
        throw new Error('Push delivery failed for all subscriptions');
      }

      pushSucceeded = true;
      results.delivered += 1;
    } catch (error) {
      console.error('Reminder processing failed:', job.id, error);
      results.failed += 1;
    }

    const { error: completionError } = await supabase.rpc(
      'complete_period_reminder',
      {
        p_id: job.id,
        p_claim_token: job.claim_token,
        p_success: pushSucceeded,
      },
    );

    if (completionError) {
      console.error('Could not complete reminder:', job.id, completionError);
    }
  }

  return response(results);
});
