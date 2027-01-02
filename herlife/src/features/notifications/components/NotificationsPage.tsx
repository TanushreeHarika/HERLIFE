import { useEffect, useMemo, useState } from 'react';
import { motion } from 'motion/react';
import { Bell, CheckCheck, CircleAlert } from 'lucide-react';
import { format, isToday, isYesterday, parseISO } from 'date-fns';
import { GlassButton } from '@/components/glass/GlassButton';
import { useAuth } from '@/features/authentication/hooks/useAuth';
import { loadAppNotifications, markPeriodNotificationRead } from '@/features/period-tracking/services/periodTracking';
import type { AppNotification, NotificationCategory } from '@/types/common';

const CATEGORY_META: Record<NotificationCategory, { emoji: string; label: string }> = {
  period: { emoji: '🌙', label: 'Period' },
  pregnancy: { emoji: '🤰', label: 'Pregnancy' },
  postpartum: { emoji: '🍼', label: 'Postpartum' },
  menopause: { emoji: '🌸', label: 'Menopause' },
  wellness: { emoji: '✨', label: 'Wellness' },
  notes: { emoji: '📝', label: 'Notes' },
  safety: { emoji: '🛡️', label: 'Safety' },
  emergency: { emoji: '🚨', label: 'Emergency' },
  general: { emoji: '💌', label: 'General' },
};

function dateLabel(iso: string): string {
  const date = parseISO(iso);
  if (isToday(date)) return 'Today';
  if (isYesterday(date)) return 'Yesterday';
  return format(date, 'MMMM d');
}

function groupByDate(notifications: AppNotification[]): Map<string, AppNotification[]> {
  const groups = new Map<string, AppNotification[]>();
  for (const notification of notifications) {
    const label = dateLabel(notification.created_at);
    const group = groups.get(label) ?? [];
    group.push(notification);
    groups.set(label, group);
  }
  return groups;
}

export function NotificationsPage() {
  const { user, isGuest } = useAuth();
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [activeFilter, setActiveFilter] = useState<NotificationCategory | 'all'>('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    loadAppNotifications(user, isGuest)
      .then(items => { if (active) setNotifications(items); })
      .catch(loadError => { if (active) setError(loadError instanceof Error ? loadError.message : 'Notifications could not be loaded.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [user?.id, isGuest, user]);

  const unreadCount = notifications.filter(notification => !notification.is_read).length;
  const filtered = useMemo(() => notifications
    .filter(notification => activeFilter === 'all' || notification.category === activeFilter)
    .sort((a, b) => b.created_at.localeCompare(a.created_at)), [notifications, activeFilter]);
  const grouped = useMemo(() => groupByDate(filtered), [filtered]);
  const categories: (NotificationCategory | 'all')[] = ['all', 'period', 'wellness', 'notes', 'safety', 'general'];

  const markRead = async (notification: AppNotification) => {
    if (notification.is_read) return;
    try {
      await markPeriodNotificationRead(user, isGuest, notification.id);
      setNotifications(current => current.map(item => item.id === notification.id ? { ...item, is_read: true } : item));
      setError('');
    } catch (markError) {
      setError(markError instanceof Error ? markError.message : 'This notification could not be updated.');
    }
  };

  const markAllRead = async () => {
    const unread = notifications.filter(notification => !notification.is_read);
    try {
      await Promise.all(unread.map(notification => markPeriodNotificationRead(user, isGuest, notification.id)));
      setNotifications(current => current.map(notification => ({ ...notification, is_read: true })));
      setError('');
    } catch (markError) {
      setError(markError instanceof Error ? markError.message : 'Notifications could not be updated.');
    }
  };

  return (
    <div className="min-h-dvh bg-petal-white">
      <div className="mx-auto flex max-w-[430px] flex-col gap-5 px-4 pb-8 pt-5">
        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="flex items-center justify-between gap-3">
          <div>
            <h1 className="font-heading text-xl font-bold text-dark-peony">Notifications</h1>
            <p className="font-body text-xs text-muted-mauve">{unreadCount ? `${unreadCount} unread` : 'Your HERLIFE updates'}</p>
          </div>
          {unreadCount > 0 ? <GlassButton variant="ghost" size="sm" leftIcon={<CheckCheck size={15} />} onClick={markAllRead}>Mark all read</GlassButton> : null}
        </motion.div>

        {error ? <p role="alert" className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 font-body text-xs text-red-800"><CircleAlert size={15} className="mt-0.5 shrink-0" />{error}</p> : null}

        <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
          {categories.map(category => {
            const meta = category === 'all' ? null : CATEGORY_META[category];
            return <button key={category} onClick={() => setActiveFilter(category)} aria-pressed={activeFilter === category}
              className={`flex-shrink-0 rounded-pill border px-3 py-1.5 font-body text-xs font-semibold transition-all ${activeFilter === category ? 'gradient-peony border-transparent text-white' : 'border-petal-blush/60 text-muted-mauve hover:bg-petal-blush/30'}`}>
              {meta ? `${meta.emoji} ${meta.label}` : '✦ All'}
            </button>;
          })}
        </div>

        {loading ? <p className="py-16 text-center font-body text-sm text-muted-mauve">Gathering your updates…</p> : filtered.length === 0 ? (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex flex-col items-center gap-3 py-20">
            <Bell size={40} className="text-petal-blush" />
            <p className="font-heading text-base font-semibold text-dark-peony">All caught up!</p>
            <p className="font-body text-sm text-muted-mauve">Your saved notifications will appear here.</p>
          </motion.div>
        ) : <div className="flex flex-col gap-5">
          {Array.from(grouped.entries()).map(([label, items]) => <section key={label}>
            <h2 className="mb-2 px-1 font-body text-xs font-semibold uppercase tracking-wider text-muted-mauve">{label}</h2>
            <div className="flex flex-col gap-2">
              {items.map((notification, index) => {
                const meta = CATEGORY_META[notification.category];
                return <motion.button type="button" key={notification.id} initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: index * 0.03 }} onClick={() => markRead(notification)}
                  aria-label={`${notification.is_read ? '' : 'Mark read: '}${notification.title}`}
                  className={`glass-card w-full p-4 text-left transition-all hover:shadow-soft ${notification.is_read ? 'opacity-80' : 'border-pale-pink/60'}`}>
                  <div className="flex items-start gap-3">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-petal-blush/40 text-lg">{meta.emoji}</span>
                    <span className="min-w-0 flex-1">
                      <span className="mb-1 flex items-center gap-2">
                        <span className="flex-1 font-heading text-sm font-semibold leading-tight text-dark-peony">{notification.title}</span>
                        {!notification.is_read ? <span className="h-2 w-2 shrink-0 rounded-full bg-vivid-peony" /> : null}
                      </span>
                      <span className="block font-body text-xs leading-relaxed text-muted-mauve">{notification.body}</span>
                      <span className="mt-1.5 block font-body text-[10px] text-muted-mauve/70">{format(parseISO(notification.created_at), 'h:mm a')} · {meta.label}</span>
                    </span>
                  </div>
                </motion.button>;
              })}
            </div>
          </section>)}
        </div>}
      </div>
    </div>
  );
}
