
import type { User } from '@supabase/supabase-js';
import { supabase } from '@/services/supabase/client';
import { getAuthenticatedProfileId } from '@/features/authentication/services/profileService';

const vapidPublicKey = import.meta.env.VITE_VAPID_PUBLIC_KEY;

function decodeApplicationServerKey(value: string): ArrayBuffer {
  const padding = '='.repeat((4 - (value.length % 4)) % 4);
  const base64 = `${value}${padding}`
    .replace(/-/g, '+')
    .replace(/_/g, '/');

  const raw = window.atob(base64);
  const bytes = Uint8Array.from(raw, character =>
    character.charCodeAt(0),
  );

  return bytes.buffer as ArrayBuffer;
}

export function isPeriodPushConfigured(): boolean {
  return (
    typeof window !== 'undefined' &&
    Boolean(
      vapidPublicKey &&
      'serviceWorker' in navigator &&
      'PushManager' in window &&
      'Notification' in window,
    )
  );
}

export async function enablePeriodPush(user: User): Promise<void> {
  if (!vapidPublicKey) {
    throw new Error(
      'Browser push is not configured yet. Add VITE_VAPID_PUBLIC_KEY and rebuild the app.',
    );
  }

  if (
    !('serviceWorker' in navigator) ||
    !('PushManager' in window) ||
    !('Notification' in window)
  ) {
    throw new Error(
      'This browser does not support web push notifications.',
    );
  }

  const permission = await Notification.requestPermission();

  if (permission !== 'granted') {
    throw new Error(
      'Notification permission was not granted. You can change it in your browser settings.',
    );
  }

  const registration = await navigator.serviceWorker.ready;

  let subscription =
    await registration.pushManager.getSubscription();

  if (!subscription) {
    subscription = await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey:
        decodeApplicationServerKey(vapidPublicKey),
    });
  }

  const json = subscription.toJSON();

  if (
    !json.endpoint ||
    !json.keys?.p256dh ||
    !json.keys?.auth
  ) {
    throw new Error(
      'The browser returned an incomplete push subscription.',
    );
  }

  const profileId = await getAuthenticatedProfileId(user);
  const { error } = await supabase
    .from('push_subscriptions')
    .upsert(
      {
        user_id: profileId,
        endpoint: json.endpoint,
        p256dh: json.keys.p256dh,
        auth: json.keys.auth,
      },
      {
        onConflict: 'user_id,endpoint',
      },
    );

  if (error) {
    throw new Error(error.message);
  }
}

export async function disablePeriodPush(user: User): Promise<void> {
  if (!('serviceWorker' in navigator)) return;

  const registration = await navigator.serviceWorker.ready;

  const subscription =
    await registration.pushManager.getSubscription();

  if (!subscription) return;

  const profileId = await getAuthenticatedProfileId(user);
  const { error } = await supabase
    .from('push_subscriptions')
    .delete()
    .eq('user_id', profileId)
    .eq('endpoint', subscription.endpoint);

  if (error) {
    throw new Error(error.message);
  }

  await subscription.unsubscribe();
}
