import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Bell, CalendarDays, Check, ChevronLeft, ChevronRight } from 'lucide-react';
import { format } from 'date-fns';
import { useAuth } from '@/features/authentication/hooks/useAuth';
import { getUnreadNotificationCount, loadAppNotifications, loadPeriodTracker, markPeriodNotificationRead } from '@/features/period-tracking/services/periodTracking';
import { calculateCyclePrediction, daysBetweenCycleDates, parseCycleDate } from '@/lib/calculations/cycleCalc';
import type { AppNotification } from '@/types/common';

const pageTitles: Record<string, string> = {
  '/app': '',
  '/app/health': 'Health',
  '/app/health/period': 'Period Tracker',
  '/app/health/wellness': 'Wellness',
  '/app/safety': 'Safety',
  '/app/notes': 'Notes',
  '/app/profile': 'Profile',
  '/app/notifications': 'Notifications',
};

function timeAgo(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const minutes = Math.max(0, Math.floor((Date.now() - date.getTime()) / 60_000));
  if (minutes < 1) return 'Just now';
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  return format(date, 'MMM d');
}

export function AppHeader() {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, isGuest } = useAuth();
  const [unreadCount, setUnreadCount] = useState(0);
  const [isOpen, setIsOpen] = useState(false);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [estimate, setEstimate] = useState<{ date: string; days: number } | null>(null);
  const [panelLoading, setPanelLoading] = useState(false);
  const [panelError, setPanelError] = useState('');
  const [markingId, setMarkingId] = useState<string | null>(null);
  const popoverRef = useRef<HTMLDivElement>(null);
  const title = pageTitles[location.pathname] || '';
  const isHome = location.pathname === '/app';
  const isNested = location.pathname.split('/').length > 3;

  useEffect(() => {
    let active = true;
    const updateCount = () => {
      getUnreadNotificationCount(user, isGuest)
        .then(count => { if (active) setUnreadCount(count); })
        .catch(() => { if (active) setUnreadCount(0); });
    };
    updateCount();
    window.addEventListener('herlife-notifications-changed', updateCount);
    return () => {
      active = false;
      window.removeEventListener('herlife-notifications-changed', updateCount);
    };
  }, [user?.id, isGuest, location.pathname]);

  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    setPanelLoading(true);
    setPanelError('');
    Promise.allSettled([loadAppNotifications(user, isGuest), loadPeriodTracker(user, isGuest)])
      .then(([notificationResult, cycleResult]) => {
        if (!active) return;
        if (notificationResult.status === 'fulfilled') setNotifications(notificationResult.value);
        else setPanelError('Notifications could not be loaded. Check your connection and retry.');
        if (cycleResult.status === 'fulfilled') {
          const { profile, cycles } = cycleResult.value;
          const prediction = calculateCyclePrediction(cycles, profile?.usual_cycle_length, profile?.usual_period_length ?? 5, profile?.cycle_regularity ?? 'unknown');
          setEstimate(prediction ? { date: prediction.predicted_start, days: daysBetweenCycleDates(format(new Date(), 'yyyy-MM-dd'), prediction.predicted_start) } : null);
        } else setEstimate(null);
      })
      .finally(() => { if (active) setPanelLoading(false); });
    return () => { active = false; };
  }, [isOpen, user?.id, isGuest]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (event: KeyboardEvent) => { if (event.key === 'Escape') setIsOpen(false); };
    const onPointerDown = (event: PointerEvent) => {
      if (event.target instanceof Node && !popoverRef.current?.contains(event.target)) setIsOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('pointerdown', onPointerDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('pointerdown', onPointerDown);
    };
  }, [isOpen]);

  const handleMarkRead = async (notification: AppNotification) => {
    setMarkingId(notification.id);
    try {
      await markPeriodNotificationRead(user, isGuest, notification.id);
      setNotifications(current => current.map(item => item.id === notification.id ? { ...item, is_read: true } : item));
    } catch {
      setPanelError('This notification could not be updated. Please try again.');
    } finally {
      setMarkingId(null);
    }
  };

  return (
    <header className="fixed top-0 left-0 right-0 z-30 safe-top lg:left-64">
      <div className="glass-nav border-b border-petal-blush/30 border-t-0 rounded-none px-4 py-3 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          {isNested && (
            <button
              type="button"
              onClick={() => navigate(-1)}
              className="p-2 rounded-full hover:bg-petal-blush/60 text-muted-mauve transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#E83E8C]"
              aria-label="Go back"
            >
              <ChevronLeft size={20} />
            </button>
          )}
          {isHome ? (
            <span className="font-heading font-800 text-xl text-gradient-peony">HERLIFE</span>
          ) : (
            <h1 className="font-heading font-700 text-lg text-dark-peony">{title}</h1>
          )}
        </div>

        <div className="relative" ref={popoverRef}>
          <button
            type="button"
            onClick={() => setIsOpen(value => !value)}
            className="relative rounded-full p-2 text-muted-mauve transition-colors hover:bg-petal-blush/60 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E83E8C]"
            aria-label={unreadCount ? `Notifications, ${unreadCount} unread` : 'Notifications'}
            aria-expanded={isOpen}
            aria-controls="notification-popover"
          >
            <Bell size={22} strokeWidth={1.8} />
            {unreadCount > 0 ? <span className="absolute -right-1 -top-1 flex min-h-4 min-w-4 items-center justify-center rounded-full border border-petal-white bg-vivid-peony px-1 font-body text-[9px] font-bold text-white">
              {unreadCount > 9 ? '9+' : unreadCount}
            </span> : null}
          </button>

          {isOpen && (
            <section id="notification-popover" role="region" aria-label="Notifications and upcoming reminders" className="absolute right-0 top-full mt-2 flex max-h-[72dvh] w-[min(91vw,24rem)] flex-col overflow-hidden rounded-[22px] border border-[#F1D7E2] bg-white/95 shadow-[0_18px_55px_rgba(77,23,53,0.20)] backdrop-blur-xl">
              <div className="flex items-center justify-between border-b border-[#F4E3EA] px-4 py-3.5">
                <div><h2 className="font-heading text-sm font-bold text-[#54233D]">Your notifications</h2><p className="mt-0.5 font-body text-[10px] text-[#A77B93]">A gentle nudge when you need one</p></div>
                <span className="rounded-full bg-[#FFF0F6] px-2.5 py-1 font-body text-[10px] font-bold text-[#A71959]">{unreadCount} unread</span>
              </div>

              {estimate && (
                <button type="button" onClick={() => { setIsOpen(false); navigate('/app/health/period'); }} className="flex items-center gap-3 border-b border-[#F4E3EA] bg-[#FFF7FA] px-4 py-3 text-left transition hover:bg-[#FFF0F6] focus-visible:outline focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-[#E83E8C]">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white text-[#C33E79]"><CalendarDays size={17} /></span>
                  <span className="min-w-0 flex-1"><span className="block font-heading text-xs font-bold text-[#54233D]">Upcoming cycle estimate</span><span className="mt-0.5 block font-body text-[10px] text-[#9B748D]">{estimate.days < 0 ? `Estimate from ${format(parseCycleDate(estimate.date), 'MMM d')} has passed` : estimate.days === 0 ? `Period may start today · ${format(parseCycleDate(estimate.date), 'MMM d')}` : `About ${estimate.days} days · ${format(parseCycleDate(estimate.date), 'MMM d')}`}</span><span className="mt-1 block font-body text-[9px] font-semibold text-[#B17895]">Estimate only</span></span>
                  <ChevronRight size={16} className="shrink-0 text-[#B989A1]" />
                </button>
              )}

              {panelError && <p role="status" className="mx-4 mt-3 rounded-xl bg-[#FFF6F8] px-3 py-2 font-body text-[11px] text-[#8A4969]">{panelError}</p>}
              <div className="min-h-20 flex-1 overflow-y-auto px-3 py-2">
                {panelLoading ? (
                  <div className="space-y-2 py-2" aria-label="Loading notifications"><div className="h-16 animate-pulse rounded-xl bg-[#FFF2F7]" /><div className="h-16 animate-pulse rounded-xl bg-[#FFF2F7]" /></div>
                ) : notifications.length ? (
                  <ul className="space-y-1">
                    {notifications.slice(0, 6).map(notification => (
                      <li key={notification.id} className={`flex items-start gap-2 rounded-xl px-2.5 py-2.5 ${notification.is_read ? 'bg-white' : 'bg-[#FFF7FA]'}`}>
                        <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${notification.is_read ? 'bg-[#E8D9E1]' : 'bg-[#E83E8C]'}`} aria-hidden="true" />
                        <div className="min-w-0 flex-1">
                          <p className="font-heading text-xs font-bold text-[#54233D]">{notification.title}</p>
                          <p className="mt-1 line-clamp-2 font-body text-[11px] leading-relaxed text-[#8E6A81]">{notification.body}</p>
                          <p className="mt-1.5 font-body text-[9px] text-[#B08AA0]">{timeAgo(notification.created_at)}</p>
                        </div>
                        {!notification.is_read && <button type="button" disabled={markingId === notification.id} onClick={() => void handleMarkRead(notification)} className="rounded-full p-1.5 text-[#9B5178] transition hover:bg-white disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#E83E8C]" aria-label={`Mark ${notification.title} as read`}><Check size={15} /></button>}
                      </li>
                    ))}
                  </ul>
                ) : !panelError ? (
                  <div className="px-3 py-6 text-center"><span className="mx-auto flex h-10 w-10 items-center justify-center rounded-full bg-[#FFF2F7] text-[#C33E79]"><Bell size={18} /></span><p className="mt-2 font-heading text-xs font-bold text-[#54233D]">You’re all caught up</p><p className="mt-1 font-body text-[10px] text-[#A77B93]">New updates will find their way here.</p></div>
                ) : null}
              </div>
              <div className="border-t border-[#F4E3EA] p-3">
                <Link to="/app/notifications" onClick={() => setIsOpen(false)} className="flex items-center justify-center gap-1.5 rounded-xl bg-[#FFF1F6] px-3 py-2.5 font-body text-xs font-bold text-[#A71959] transition hover:bg-[#FBE1EC] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#E83E8C]">View all notifications <ChevronRight size={14} /></Link>
              </div>
            </section>
          )}
        </div>
      </div>
    </header>
  );
}
