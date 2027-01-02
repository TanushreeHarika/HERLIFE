import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { format, startOfWeek } from 'date-fns';
import { useNavigate } from 'react-router-dom';
import {
  Activity, ArrowRight, CalendarDays, Check, ChevronRight, CircleHelp, CloudSun,
  Droplets, Footprints, Flower2, Heart, Leaf, Moon, Plus, RefreshCw,
  Sparkles, Smile, Sun, Wind,
} from 'lucide-react';
import { GlassButton } from '@/components/glass/GlassButton';
import { GlassCard } from '@/components/glass/GlassCard';
import { GlassBottomSheet } from '@/components/glass/GlassBottomSheet';
import { LunaMascot } from '@/components/mascot/LunaMascot';
import { useAuth } from '@/features/authentication/hooks/useAuth';
import { loadDashboardSnapshot, saveDashboardMood, type DashboardSnapshot } from '@/features/dashboard/services/dashboardData';
import { calculateAverageCycleLength, calculateCyclePrediction, cycleDateKey, daysBetweenCycleDates, getCurrentCyclePhase, parseCycleDate, phaseInfo } from '@/lib/calculations/cycleCalc';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import type { Mood, MoodLog } from '@/types/common';

const moods: { value: Mood; label: string; emoji: string; color: string; expression: 'celebrate' | 'calm' | 'encourage' | 'concerned' }[] = [
  { value: 'great', label: 'Happy', emoji: '😊', color: '#E83E8C', expression: 'celebrate' },
  { value: 'good', label: 'Calm', emoji: '😌', color: '#B23C59', expression: 'calm' },
  { value: 'okay', label: 'Tired', emoji: '😴', color: '#9670A2', expression: 'calm' },
  { value: 'rough', label: 'Stressed', emoji: '😣', color: '#9B536F', expression: 'concerned' },
  { value: 'low', label: 'Low energy', emoji: '🌧️', color: '#8B6184', expression: 'encourage' },
];

const quickActions = [
  { id: 'log', title: 'Log period', detail: 'Add a confirmed date', icon: Plus, iconClass: 'bg-[#FCE1EC] text-[#C43175]' },
  { id: 'symptoms', title: 'Track symptoms', detail: 'See what you can log', icon: Activity, iconClass: 'bg-[#F2E7F5] text-[#8C5794]' },
  { id: 'mood', title: 'Mood check-in', detail: 'A small moment for you', icon: Smile, iconClass: 'bg-[#FFF0D8] text-[#B77A31]' },
  { id: 'calendar', title: 'View calendar', detail: 'Explore your cycle dates', icon: CalendarDays, iconClass: 'bg-[#E4F2EF] text-[#478D7D]' },
] as const;

const careCatalog = [
  { id: 'water', title: 'Sip a glass of water', detail: 'A gentle reset, one sip at a time.', icon: Droplets, match: ['headache', 'bloat', 'low energy'] },
  { id: 'stretch', title: 'Try a soft stretch', detail: 'A few easy movements can feel good.', icon: Wind, match: ['cramp', 'pain', 'backache', 'stiff'] },
  { id: 'rest', title: 'Make room for rest', detail: 'A quiet pause counts as care.', icon: Moon, match: ['tired', 'fatigue', 'low energy', 'sleep'] },
  { id: 'walk', title: 'Take a short walk', detail: 'A little fresh air, at your pace.', icon: Footprints, match: ['stress', 'anxiety', 'low mood'] },
  { id: 'breathe', title: 'Take a slow breathing break', detail: 'Unclench your shoulders and exhale.', icon: CloudSun, match: ['stress', 'anxiety', 'mood'] },
  { id: 'warmth', title: 'Find a little warmth', detail: 'Get cozy with a warm blanket or drink.', icon: Sun, match: ['cramp', 'pain', 'cold'] },
];

function readModules(): string[] {
  try {
    const value: unknown = JSON.parse(localStorage.getItem('herlife_modules') || '[]');
    return Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : [];
  } catch {
    return [];
  }
}

function loadCompletedCare(key: string): Set<string> {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(key) || '[]');
    return new Set(Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : []);
  } catch {
    return new Set();
  }
}

function getGreeting(hour: number): string {
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

function getCareSuggestions(symptoms: string[], count = 3) {
  const normalized = symptoms.map(item => item.toLowerCase());
  const scored = careCatalog.map((item, index) => ({
    item,
    score: item.match.filter(token => normalized.some(symptom => symptom.includes(token))).length,
    index,
  }));
  scored.sort((a, b) => b.score - a.score || a.index - b.index);
  return scored.slice(0, count).map(({ item }) => item);
}

function getMoodMessage(mood: MoodLog | undefined) {
  return mood ? moods.find(option => option.value === mood.mood)?.emoji ?? '🌸' : '';
}

function ProgressRing({ value, total, label, detail, reducedMotion }: {
  value: number;
  total: number;
  label: string;
  detail: string;
  reducedMotion: boolean;
}) {
  const radius = 31;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference * (1 - Math.min(value / Math.max(total, 1), 1));

  return (
    <div className="flex items-center gap-4">
      <svg viewBox="0 0 76 76" className="h-[76px] w-[76px] shrink-0 -rotate-90" role="img" aria-label={`${value} of ${total} ${label.toLowerCase()}`}>
        <circle cx="38" cy="38" r={radius} fill="none" stroke="#F9DCE8" strokeWidth="7" />
        <motion.circle
          cx="38" cy="38" r={radius} fill="none" stroke="#E83E8C" strokeWidth="7" strokeLinecap="round"
          strokeDasharray={circumference} initial={reducedMotion ? false : { strokeDashoffset: circumference }}
          animate={{ strokeDashoffset: offset }} transition={{ duration: reducedMotion ? 0 : 0.8, ease: 'easeOut' }}
        />
        <text x="38" y="42" textAnchor="middle" className="fill-[#54233D] text-[16px] font-bold" transform="rotate(90 38 38)">{value}<tspan className="fill-[#A77B93] text-[9px]">/{total}</tspan></text>
      </svg>
      <div className="min-w-0">
        <p className="font-heading text-sm font-bold text-[#54233D]">{label}</p>
        <p className="mt-1 font-body text-xs leading-relaxed text-[#9B748D]">{detail}</p>
      </div>
    </div>
  );
}

function CycleProgressRing({ progress, cycleDay, cycleLength, reducedMotion }: {
  progress: number;
  cycleDay: number | null;
  cycleLength: number | null;
  reducedMotion: boolean;
}) {
  const radius = 61;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference * (1 - progress / 100);

  return (
    <div className="relative mx-auto h-36 w-36 shrink-0">
      <svg viewBox="0 0 144 144" className="absolute inset-0 h-full w-full -rotate-90" aria-hidden="true">
        <circle cx="72" cy="72" r={radius} fill="none" stroke="#F8DFE9" strokeWidth="10" />
        <motion.circle cx="72" cy="72" r={radius} fill="none" stroke="#E83E8C" strokeWidth="10" strokeLinecap="round"
          strokeDasharray={circumference} initial={reducedMotion ? false : { strokeDashoffset: circumference }}
          animate={{ strokeDashoffset: offset }} transition={{ duration: reducedMotion ? 0 : 0.9, ease: 'easeOut' }} />
      </svg>
      <div className="absolute inset-[11px] flex flex-col items-center justify-center rounded-full border border-white bg-white/95 text-center shadow-inner">
        <motion.span key={cycleDay ?? 'empty'} initial={reducedMotion ? false : { opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: reducedMotion ? 0 : 0.24 }} className="font-heading text-[2rem] font-extrabold leading-none text-[#54233D]">
          {cycleDay ?? '—'}
        </motion.span>
        <span className="mt-1 font-body text-[10px] font-bold uppercase tracking-wide text-[#A77B93]">cycle day</span>
        {cycleLength && <span className="mt-1 font-body text-[10px] text-[#B08AA0]">of ~{cycleLength}</span>}
      </div>
    </div>
  );
}

export function DashboardPage() {
  const { user, isGuest } = useAuth();
  const navigate = useNavigate();
  const reducedMotion = useReducedMotion();
  const modules = useMemo(readModules, []);
  const hasPeriod = modules.includes('period-tracking');
  const hasWellness = modules.includes('wellness');
  const name = localStorage.getItem('herlife_name')?.trim()
    || String(user?.user_metadata?.preferred_name ?? user?.user_metadata?.full_name ?? user?.user_metadata?.name ?? '').trim();
  const today = new Date();
  const todayKey = cycleDateKey(today);
  const careStorageKey = `herlife-care:${user?.id ?? 'guest'}:${todayKey}`;

  const [snapshot, setSnapshot] = useState<DashboardSnapshot>({ profile: null, cycles: [], moods: [], errors: [] });
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);
  const [moodPickerOpen, setMoodPickerOpen] = useState(false);
  const [moodSaving, setMoodSaving] = useState(false);
  const [toast, setToast] = useState('');
  const [mascotMessage, setMascotMessage] = useState('Hey! How are you feeling today? 🌸');
  const [mascotExpression, setMascotExpression] = useState<'idle' | 'bounce' | 'wave' | 'celebrate'>('bounce');
  const [completedCare, setCompletedCare] = useState<Set<string>>(() => loadCompletedCare(careStorageKey));

  useEffect(() => {
    let active = true;
    setIsLoading(true);
    setLoadError('');
    loadDashboardSnapshot(user, isGuest, { periodEnabled: hasPeriod, wellnessEnabled: true })
      .then(data => {
        if (!active) return;
        setSnapshot(data);
        setLoadError(data.errors.length ? `Some ${data.errors.includes('cycle') && data.errors.includes('mood') ? 'dashboard data' : data.errors[0] === 'cycle' ? 'cycle details' : 'mood details'} could not be loaded. Your other dashboard information is still available.` : '');
      })
      .catch(() => { if (active) setLoadError('Your dashboard data could not be loaded. Check your connection and try again.'); })
      .finally(() => { if (active) setIsLoading(false); });
    return () => { active = false; };
  }, [user?.id, isGuest, hasPeriod, hasWellness, reloadKey]);

  useEffect(() => {
    if (reducedMotion) {
      setMascotExpression('idle');
      return;
    }
    const timer = window.setTimeout(() => setMascotExpression(current => current === 'bounce' ? 'idle' : current), 750);
    return () => window.clearTimeout(timer);
  }, [reducedMotion]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(''), 3000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    if (mascotExpression !== 'celebrate') return;
    const timer = window.setTimeout(() => {
      setMascotExpression('idle');
      setMascotMessage('You showed up for yourself. That is enough. 🌷');
    }, 1800);
    return () => window.clearTimeout(timer);
  }, [mascotExpression]);

  const todayMood = snapshot.moods.find(item => item.log_date === todayKey);
  const weeklyMoodCount = useMemo(() => {
    const monday = cycleDateKey(startOfWeek(today, { weekStartsOn: 1 }));
    return new Set(snapshot.moods.filter(item => item.log_date >= monday && item.log_date <= todayKey).map(item => item.log_date)).size;
  }, [snapshot.moods, todayKey]);
  const cycleSummary = useMemo(() => {
    const cycleLength = calculateAverageCycleLength(snapshot.cycles) ?? snapshot.profile?.usual_cycle_length ?? null;
    const prediction = calculateCyclePrediction(
      snapshot.cycles,
      snapshot.profile?.usual_cycle_length,
      snapshot.profile?.usual_period_length ?? 5,
      snapshot.profile?.cycle_regularity ?? 'unknown',
    );
    const currentCycle = [...snapshot.cycles].filter(item => item.start_date <= todayKey).sort((a, b) => b.start_date.localeCompare(a.start_date))[0];
    const cycleDay = currentCycle ? daysBetweenCycleDates(currentCycle.start_date, todayKey) + 1 : null;
    const phase = cycleDay && cycleLength ? getCurrentCyclePhase(cycleDay, cycleLength) : null;
    const daysToNextPeriod = prediction ? daysBetweenCycleDates(todayKey, prediction.predicted_start) : null;
    return {
      cycleLength,
      prediction,
      currentCycle,
      cycleDay,
      phase,
      progress: cycleDay && cycleLength ? Math.min(100, Math.max(0, (cycleDay / cycleLength) * 100)) : 0,
      daysToNextPeriod,
    };
  }, [snapshot.cycles, snapshot.profile, todayKey]);

  const careSuggestions = useMemo(() => getCareSuggestions(snapshot.profile?.symptoms ?? []), [snapshot.profile?.symptoms]);
  const showEntrance = (delay = 0) => reducedMotion
    ? { initial: false as const, animate: { opacity: 1, y: 0 }, transition: { duration: 0 } }
    : { initial: { opacity: 0, y: 14 }, animate: { opacity: 1, y: 0 }, transition: { duration: 0.45, delay, ease: [0.16, 1, 0.3, 1] as const } };

  const handleQuickAction = (action: (typeof quickActions)[number]['id'] | 'self-care') => {
    if (action === 'mood') {
      setMoodPickerOpen(true);
      return;
    }
    if (action === 'calendar') {
      navigate('/app/health/period/calendar', { state: { from: '/app' } });
      return;
    }
    if (action === 'self-care') {
      navigate('/app/health/period/self-care', { state: { from: '/app' } });
      return;
    }
    navigate('/app/health/period', { state: { dashboardAction: action } });
  };

  const handleMoodSelect = async (mood: Mood) => {
    setMoodSaving(true);
    try {
      const savedMood = await saveDashboardMood(user, isGuest, mood, todayKey);
      setSnapshot(current => ({ ...current, moods: [savedMood, ...current.moods.filter(item => item.log_date !== todayKey)] }));
      setMoodPickerOpen(false);
      setMascotExpression('celebrate');
      setMascotMessage('Thanks for checking in. You are doing great. 🌷');
      setToast('Mood check-in saved. Thank you for taking a moment for yourself.');
    } catch {
      setToast('Your check-in could not be saved. Please try again.');
    } finally {
      setMoodSaving(false);
    }
  };

  const toggleCare = (id: string) => {
    setCompletedCare(current => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      localStorage.setItem(careStorageKey, JSON.stringify([...next]));
      if (!current.has(id)) {
        setMascotExpression('celebrate');
        setMascotMessage('A little care goes a long way. 🌸');
      }
      return next;
    });
  };

  const defaultMascotMessage = todayMood
    ? 'Thanks for checking in today. Keep moving at your own pace. 🌷'
    : hasPeriod && snapshot.cycles.length === 0
      ? 'Let’s get to know your cycle together. 🌸'
      : 'Hey! How are you feeling today? 🌸';
  const actualPeriodCount = snapshot.cycles.length;
  const cycleConfigured = !!snapshot.profile || actualPeriodCount > 0;
  const modulesEmpty = modules.length === 0;

  return (
    <div className="dashboard-page min-h-dvh overflow-x-hidden">
      <div className="dashboard-orb dashboard-orb-one" aria-hidden="true" />
      <div className="dashboard-orb dashboard-orb-two" aria-hidden="true" />
      <div className="relative z-10 mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 pb-28 pt-[5.5rem] sm:px-6 lg:gap-7 lg:px-8 lg:pb-10 lg:pt-[5.5rem]">
        <motion.section {...showEntrance(0)} aria-labelledby="welcome-title" className="dashboard-hero relative overflow-hidden rounded-[28px] border border-white/80 p-5 shadow-[0_16px_54px_rgba(151,49,95,0.12)] sm:p-7 lg:p-8">
          <div className="absolute -right-12 -top-16 h-52 w-52 rounded-full bg-[#FFDCEB]/55 blur-3xl" aria-hidden="true" />
          <div className="absolute bottom-0 left-1/3 h-24 w-64 rounded-full bg-white/40 blur-3xl" aria-hidden="true" />
          <div className="relative grid items-center gap-6 sm:grid-cols-[1fr_auto] lg:grid-cols-[1fr_280px]">
            <div className="relative z-10 min-w-0">
              <p className="mb-2 inline-flex items-center gap-2 rounded-full border border-[#F7C9DC] bg-white/65 px-3 py-1.5 font-body text-xs font-semibold text-[#9B5178]">
                <Flower2 size={14} aria-hidden="true" /> {format(today, 'EEEE, MMMM d')}
              </p>
              <h1 id="welcome-title" className="font-heading text-[2rem] font-extrabold leading-tight tracking-[-0.04em] text-[#54233D] sm:text-4xl">
                {getGreeting(today.getHours())}{name ? `, ${name}` : ''}<span className="text-[#E83E8C]">.</span>
              </h1>
              <p className="mt-2 max-w-xl font-body text-sm leading-relaxed text-[#845B76] sm:text-base">
                A softer start to your day. Check in with yourself, then take it one step at a time.
              </p>
              <div className="mt-5 flex flex-wrap items-center gap-3">
                <GlassButton variant="primary" size="md" onClick={() => setMoodPickerOpen(true)} leftIcon={<Smile size={17} />}>
                  {todayMood ? `Today: ${getMoodMessage(todayMood)} ${moods.find(item => item.value === todayMood.mood)?.label ?? 'checked in'}` : 'Mood check-in'}
                </GlassButton>
                {hasPeriod && !cycleConfigured && (
                  <button type="button" onClick={() => navigate('/app/health/period', { state: { dashboardAction: 'setup' } })} className="inline-flex items-center gap-1 rounded-full px-3 py-2 font-body text-xs font-bold text-[#A71959] transition hover:bg-white/70 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E83E8C]">
                    Set up my cycle <ArrowRight size={14} />
                  </button>
                )}
              </div>
            </div>

            <button type="button" onClick={() => hasWellness ? setMoodPickerOpen(true) : navigate('/app/health')} onMouseEnter={() => { if (!reducedMotion) { setMascotExpression('wave'); setMascotMessage('Hey! How are you feeling today? 🌸'); } }} onMouseLeave={() => { if (!reducedMotion && mascotExpression === 'wave') { setMascotExpression('idle'); setMascotMessage(defaultMascotMessage); } }} onFocus={() => { if (!reducedMotion) setMascotExpression('wave'); }} onBlur={() => { if (!reducedMotion && mascotExpression === 'wave') setMascotExpression('idle'); }} aria-label="Say hello to Luna and open your mood check-in" className="group relative mx-auto flex min-h-[132px] w-full max-w-[260px] items-center justify-center rounded-3xl border border-white/75 bg-white/45 px-4 py-3 transition hover:bg-white/70 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E83E8C] sm:min-h-[150px] lg:min-h-[180px]">
              <span className="absolute left-1/2 top-2 z-10 max-w-[190px] -translate-x-1/2 rounded-2xl rounded-bl-sm border border-[#F4C6D9] bg-white px-3 py-2 text-center font-body text-[11px] font-semibold leading-snug text-[#74435F] shadow-[0_5px_18px_rgba(151,49,95,0.12)] sm:top-1">
                {mascotMessage}
              </span>
              <LunaMascot expression={reducedMotion ? 'idle' : mascotExpression} size={142} className="mt-8 transition-transform duration-300 group-hover:scale-[1.04]" blink={!reducedMotion} />
            </button>
          </div>
        </motion.section>

        {loadError && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#F0CBD9] bg-white/85 px-4 py-3 text-sm text-[#7F3F62]" role="status">
            <span>{loadError}</span>
            <button type="button" onClick={() => setReloadKey(value => value + 1)} className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 font-semibold text-[#A71959] hover:bg-[#FFF1F6] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#E83E8C]"><RefreshCw size={14} /> Retry</button>
          </div>
        )}

        <motion.section {...showEntrance(0.06)} aria-labelledby="quick-actions-title">
          <div className="mb-3 flex items-end justify-between gap-3 px-1">
            <div>
              <p className="font-body text-[11px] font-bold uppercase tracking-[0.16em] text-[#B07998]">A few taps</p>
              <h2 id="quick-actions-title" className="mt-1 font-heading text-xl font-bold text-[#54233D]">Quick actions</h2>
            </div>
            <button
              type="button"
              onClick={() => navigate('/app/health/period')}
              className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full bg-gradient-to-r from-[#960c24] to-[#d51931] px-3 font-body text-xs font-bold text-white shadow-sm hover:brightness-110 focus-visible:outline focus-visible:outline-offset-2 focus-visible:outline-[#960c24] sm:px-5 sm:text-sm"
            >
              Period Tracker <ArrowRight size={15} aria-hidden="true" />
            </button>
          </div>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {quickActions.map((action, index) => {
              const Icon = action.icon;
              return (
                <motion.button key={action.id} type="button" onClick={() => handleQuickAction(action.id)} whileHover={reducedMotion ? undefined : { y: -3 }} whileTap={reducedMotion ? undefined : { scale: 0.98 }}
                  initial={reducedMotion ? false : { opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: reducedMotion ? 0 : 0.08 + index * 0.045, duration: 0.35 }}
                  className="dashboard-action-card group flex min-h-[126px] flex-col items-start justify-between rounded-[22px] border border-white/90 bg-white/80 p-4 text-left shadow-[0_7px_24px_rgba(151,49,95,0.07)] transition duration-300 hover:border-[#F4C6D9] hover:shadow-[0_12px_28px_rgba(151,49,95,0.13)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E83E8C] sm:min-h-[142px] sm:p-5">
                  <div className="flex w-full items-start justify-between gap-2">
                    <span className={`flex h-10 w-10 items-center justify-center rounded-2xl transition-transform duration-300 group-hover:rotate-[-5deg] group-hover:scale-105 ${action.iconClass}`}><Icon size={20} aria-hidden="true" /></span>
                    <ChevronRight size={16} className="mt-1 text-[#C18BA4] transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                  </div>
                  <span>
                    <span className="block font-heading text-sm font-bold text-[#54233D]">{action.title}</span>
                    <span className="mt-1 block font-body text-[11px] leading-snug text-[#9B748D]">{action.detail}</span>
                  </span>
                </motion.button>
              );
            })}
          </div>
        </motion.section>

        <div className="grid gap-6 lg:grid-cols-[1.45fr_0.95fr] lg:items-start">
          <motion.section {...showEntrance(0.1)} aria-labelledby="cycle-overview-title" className="min-w-0">
            <GlassCard padding="p-5 sm:p-6" className="dashboard-surface relative overflow-hidden">
              <div className="absolute -right-16 -top-16 h-44 w-44 rounded-full bg-[#FBE1EC]/70 blur-3xl" aria-hidden="true" />
              <div className="relative">
                <div className="mb-5 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#FCE1EC] text-[#C43175]"><Flower2 size={20} /></div>
                    <div>
                      <h2 id="cycle-overview-title" className="font-heading text-lg font-bold text-[#54233D]">Cycle overview</h2>
                      <p className="font-body text-xs text-[#9B748D]">Your cycle, in your own rhythm</p>
                    </div>
                  </div>
                  {cycleConfigured && <span className="rounded-full border border-[#D8ECE6] bg-[#EEF8F5] px-2.5 py-1 font-body text-[10px] font-bold text-[#438977]">Personalized</span>}
                </div>

                {!hasPeriod ? (
                  <div className="rounded-2xl bg-[#FFF6F9] px-5 py-7 text-center">
                    <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-white text-[#D14882]"><Heart size={22} /></div>
                    <h3 className="font-heading text-base font-bold text-[#54233D]">Make space for cycle care</h3>
                    <p className="mx-auto mt-1 max-w-sm font-body text-sm leading-relaxed text-[#9B748D]">To show cycle dates and insights here, turn on Period Tracking in Profile → Modules.</p>
                    <GlassButton variant="secondary" size="sm" onClick={() => navigate('/app/health/period')} className="mt-4">Open Period Tracker</GlassButton>
                  </div>
                ) : isLoading ? (
                  <div className="grid animate-pulse gap-4 sm:grid-cols-[auto_1fr] sm:items-center" aria-label="Loading cycle information">
                    <div className="mx-auto h-36 w-36 rounded-full bg-[#F8E5ED]" />
                    <div className="space-y-3"><div className="h-5 w-3/4 rounded bg-[#F8E5ED]" /><div className="h-4 w-full rounded bg-[#F8E5ED]" /><div className="h-4 w-2/3 rounded bg-[#F8E5ED]" /></div>
                  </div>
                ) : !cycleConfigured ? (
                  <div className="rounded-2xl bg-[#FFF6F9] px-5 py-7 text-center">
                    <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-white text-[#D14882]"><Flower2 size={22} /></div>
                    <h3 className="font-heading text-base font-bold text-[#54233D]">Let’s get to know your cycle!</h3>
                    <p className="mx-auto mt-1 max-w-sm font-body text-sm leading-relaxed text-[#9B748D]">Your personal cycle view will appear here once you’ve set up your tracker. Estimates will always be labeled.</p>
                    <GlassButton variant="primary" size="sm" onClick={() => navigate('/app/health/period', { state: { dashboardAction: 'setup' } })} className="mt-4">Set Up My Cycle</GlassButton>
                  </div>
                ) : (
                  <div className="grid gap-5 sm:grid-cols-[auto_1fr] sm:items-center">
                    <CycleProgressRing progress={cycleSummary.progress} cycleDay={cycleSummary.cycleDay} cycleLength={cycleSummary.cycleLength} reducedMotion={reducedMotion} />
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-heading text-base font-bold text-[#54233D]">
                          {cycleSummary.daysToNextPeriod === null ? 'Your cycle is taking shape' : cycleSummary.daysToNextPeriod < 0 ? 'Your estimate has passed' : cycleSummary.daysToNextPeriod === 0 ? 'Your period may arrive today' : `About ${cycleSummary.daysToNextPeriod} days to your period`}
                        </p>
                        {cycleSummary.prediction && <span className="rounded-full bg-[#FFF2F7] px-2 py-1 font-body text-[9px] font-bold text-[#B3487B]">Estimate</span>}
                      </div>
                      <p className="mt-1 font-body text-xs text-[#9B748D]">
                        {cycleSummary.prediction ? `Estimated start ${format(parseCycleDate(cycleSummary.prediction.predicted_start), 'MMM d')}. It’s a guide, not a guarantee.` : 'Log another period to build a personal estimate.'}
                      </p>
                      {cycleSummary.phase && (
                        <div className="mt-4 flex items-center gap-3 rounded-2xl border border-[#F5DFE9] bg-[#FFF8FA] px-3 py-2.5">
                          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-white text-xl" aria-hidden="true">{phaseInfo[cycleSummary.phase].emoji}</span>
                          <div className="min-w-0 flex-1">
                            <p className="font-heading text-xs font-bold text-[#54233D]">{phaseInfo[cycleSummary.phase].label} phase <span className="font-body font-normal text-[#A77B93]">· estimated</span></p>
                            <p className="mt-0.5 font-body text-[10px] leading-relaxed text-[#9B748D]">{phaseInfo[cycleSummary.phase].description}</p>
                          </div>
                        </div>
                      )}
                      <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-[#F3E3EA] pt-3 font-body text-[10px] text-[#A77B93]">
                        <span className="inline-flex items-center gap-1.5"><i className="h-2 w-2 rounded-full bg-[#D84080]" />Confirmed periods: {actualPeriodCount}</span>
                        <span className="inline-flex items-center gap-1.5"><i className="h-2 w-2 rounded-full border border-[#D84080] bg-white" />Forecast: estimate</span>
                      </div>
                    </div>
                  </div>
                )}

                {hasPeriod && cycleConfigured && (
                  <button type="button" onClick={() => handleQuickAction('calendar')} className="mt-5 inline-flex items-center gap-1.5 font-body text-xs font-bold text-[#A71959] hover:text-[#7F1445] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#E83E8C]">
                    Open cycle calendar <ArrowRight size={14} />
                  </button>
                )}
              </div>
            </GlassCard>
          </motion.section>

          <motion.section {...showEntrance(0.14)} aria-labelledby="progress-title" className="min-w-0">
            <GlassCard padding="p-5 sm:p-6" className="dashboard-surface h-full">
              <div className="mb-5 flex items-start justify-between gap-3">
                <div>
                  <p className="font-body text-[10px] font-bold uppercase tracking-[0.16em] text-[#B07998]">Your pace</p>
                  <h2 id="progress-title" className="mt-1 font-heading text-lg font-bold text-[#54233D]">Little by little</h2>
                </div>
                <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#FFF1D9] text-[#BA853B]"><Sparkles size={18} /></div>
              </div>
              <div className="space-y-5">
                <ProgressRing value={weeklyMoodCount} total={7} label="Check-ins this week" detail={`${weeklyMoodCount === 0 ? 'Whenever you feel like it, a check-in is here.' : 'You made time for yourself this week.'} No streaks, no pressure.`} reducedMotion={reducedMotion} />
                <div className="flex items-center gap-4 border-t border-[#F3E3EA] pt-4">
                  <div className="flex h-[76px] w-[76px] shrink-0 flex-col items-center justify-center rounded-full border-[7px] border-[#F9E3EC] bg-white">
                    <span className="font-heading text-xl font-extrabold leading-none text-[#54233D]">{hasPeriod ? actualPeriodCount : '—'}</span>
                    <span className="mt-1 font-body text-[8px] font-bold uppercase tracking-wide text-[#A77B93]">period logs</span>
                  </div>
                  <div>
                    <p className="font-heading text-sm font-bold text-[#54233D]">Cycle history</p>
                    <p className="mt-1 font-body text-xs leading-relaxed text-[#9B748D]">{hasPeriod ? `${actualPeriodCount} confirmed ${actualPeriodCount === 1 ? 'period' : 'periods'} in your tracker.` : 'Choose cycle tracking when it feels right for you.'}</p>
                  </div>
                </div>
              </div>
              <p className="mt-5 rounded-xl bg-[#FFF7FA] px-3 py-2.5 font-body text-[11px] leading-relaxed text-[#9B748D]">Progress is just a gentle reflection. Missing a day never sets you back.</p>
            </GlassCard>
          </motion.section>
        </div>

        <motion.section {...showEntrance(0.18)} aria-labelledby="care-title">
          <div className="mb-3 flex flex-wrap items-end justify-between gap-3 px-1">
            <div>
              <p className="font-body text-[11px] font-bold uppercase tracking-[0.16em] text-[#B07998]">A pause for you</p>
              <h2 id="care-title" className="mt-1 font-heading text-xl font-bold text-[#54233D]">A Little Care for Today</h2>
            </div>
            <button type="button" onClick={() => handleQuickAction('self-care')} className="inline-flex items-center gap-1.5 rounded-full bg-white/75 px-3 py-2 font-body text-xs font-bold text-[#A71959] shadow-sm transition hover:bg-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#E83E8C]"><Heart size={13} className="text-[#D84080]" /> Explore Self-Care <ArrowRight size={13} /></button>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {careSuggestions.map((suggestion, index) => {
              const Icon = suggestion.icon;
              const complete = completedCare.has(suggestion.id);
              return (
                <motion.article key={suggestion.id} {...showEntrance(0.2 + index * 0.04)} className={`dashboard-surface flex min-h-[144px] flex-col justify-between rounded-[22px] p-4 transition ${complete ? 'border-[#CDE5DD] bg-[#F7FCFA]/90' : ''}`}>
                  <div className="flex items-start gap-3">
                    <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl ${complete ? 'bg-[#E5F3EE] text-[#4C8D7D]' : 'bg-[#FFF0F6] text-[#C33E79]'}`}><Icon size={19} aria-hidden="true" /></div>
                    <div className="min-w-0">
                      <h3 className="font-heading text-sm font-bold text-[#54233D]">{suggestion.title}</h3>
                      <p className="mt-1 font-body text-xs leading-relaxed text-[#9B748D]">{suggestion.detail}</p>
                    </div>
                  </div>
                  <button type="button" onClick={() => toggleCare(suggestion.id)} aria-pressed={complete} className={`mt-3 inline-flex w-fit items-center gap-1.5 rounded-full px-3 py-1.5 font-body text-[11px] font-bold transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E83E8C] ${complete ? 'bg-[#E4F2ED] text-[#427E70]' : 'bg-[#FFF1F6] text-[#A71959] hover:bg-[#FBE1EC]'}`}>
                    {complete ? <><Check size={13} /> Done for today</> : <>Done for today <ChevronRight size={13} /></>}
                  </button>
                </motion.article>
              );
            })}
          </div>
          <p className="mt-2 px-1 font-body text-[10px] text-[#A77B93]">Gentle ideas, never a to-do list. Marking one done is saved on this device for today.</p>
        </motion.section>

        {hasPeriod && hasWellness && (
          <motion.section {...showEntrance(0.22)} aria-label="Health modules" className="grid gap-3 sm:grid-cols-2">
            <button type="button" onClick={() => navigate('/app/health/wellness')} className="flex items-center justify-between rounded-2xl border border-white/80 bg-white/70 p-4 text-left transition hover:bg-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#E83E8C]">
              <span className="flex items-center gap-3"><span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#F8EAF4] text-[#905B8D]"><Leaf size={18} /></span><span><span className="block font-heading text-sm font-bold text-[#54233D]">Wellness & mood</span><span className="mt-0.5 block font-body text-xs text-[#9B748D]">Explore your check-ins</span></span></span><ChevronRight size={17} className="text-[#B989A1]" />
            </button>
            <button type="button" onClick={() => navigate('/app/health/period')} className="flex items-center justify-between rounded-2xl border border-white/80 bg-white/70 p-4 text-left transition hover:bg-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#E83E8C]">
              <span className="flex items-center gap-3"><span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#FCE1EC] text-[#C43175]"><Flower2 size={18} /></span><span><span className="block font-heading text-sm font-bold text-[#54233D]">Cycle care</span><span className="mt-0.5 block font-body text-xs text-[#9B748D]">View your tracker</span></span></span><ChevronRight size={17} className="text-[#B989A1]" />
            </button>
          </motion.section>
        )}

        {modulesEmpty && (
          <GlassCard padding="p-5" className="dashboard-surface flex flex-col items-center gap-3 text-center sm:flex-row sm:text-left">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#FCE1EC] text-[#C43175]"><CircleHelp size={20} /></div>
            <div className="flex-1"><h2 className="font-heading text-sm font-bold text-[#54233D]">Build your HERLIFE space</h2><p className="mt-1 font-body text-xs leading-relaxed text-[#9B748D]">Choose the wellness tools that feel useful to you. You can change them any time.</p></div>
            <GlassButton variant="secondary" size="sm" onClick={() => navigate('/onboarding')}>Choose modules</GlassButton>
          </GlassCard>
        )}

        {modules.includes('personal-safety') && (
          <motion.section {...showEntrance(0.24)} aria-label="Safety shortcut" className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#F2D5D8] bg-[#FFF7F7] px-4 py-3">
            <span className="flex items-center gap-2 font-body text-xs text-[#845B76]"><Heart size={15} className="text-[#C74262]" /> Your safety tools are ready when you need them.</span>
            <button type="button" onClick={() => navigate('/app/safety')} className="rounded-full px-3 py-1.5 font-body text-xs font-bold text-[#A32E49] transition hover:bg-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#A32E49]">Open safety tools <ArrowRight size={13} className="ml-1 inline" /></button>
          </motion.section>
        )}
      </div>

      <div aria-live="polite" role="status" className="pointer-events-none fixed bottom-24 left-1/2 z-50 -translate-x-1/2 px-4 lg:bottom-6">
        <AnimatePresence>
          {toast && <motion.p initial={reducedMotion ? false : { opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 6 }} transition={{ duration: reducedMotion ? 0 : 0.2 }} className="rounded-full border border-[#F1CDDC] bg-white px-4 py-2.5 text-center font-body text-xs font-semibold text-[#7D3D61] shadow-[0_8px_28px_rgba(91,21,59,0.16)]">{toast}</motion.p>}
        </AnimatePresence>
      </div>

      <GlassBottomSheet isOpen={moodPickerOpen} onClose={() => setMoodPickerOpen(false)} title="A moment for you" snapHeight="half">
        <div className="pb-5">
          <p className="mb-4 font-body text-sm text-[#845B76]">How are you feeling today? Pick whatever feels closest.</p>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {moods.map(option => {
              const selected = todayMood?.mood === option.value;
              return (
                <button key={option.value} type="button" disabled={moodSaving} onClick={() => void handleMoodSelect(option.value)} aria-pressed={selected}
                  className={`flex min-h-[76px] items-center gap-3 rounded-2xl border px-3 py-3 text-left transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#E83E8C] disabled:opacity-60 ${selected ? 'border-[#E83E8C] bg-[#FFF0F6]' : 'border-[#F3E0E9] bg-white hover:bg-[#FFF8FA]'}`}>
                  <span className="text-2xl" aria-hidden="true">{option.emoji}</span>
                  <span className="font-heading text-sm font-bold text-[#54233D]">{option.label}</span>
                  {moodSaving && <span className="sr-only">Saving check-in</span>}
                </button>
              );
            })}
          </div>
          <p className="mt-4 font-body text-[11px] text-[#A77B93]">Your check-in is private to your HERLIFE account. You can update it later today.</p>
        </div>
      </GlassBottomSheet>
    </div>
  );
}
