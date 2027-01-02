
import { useEffect, useMemo, useState } from 'react';
import { CycleBackdrop } from './CycleBackdrop';
import { motion } from 'motion/react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  Bell, BellRing, CalendarDays, Check, CircleHelp,
  Clock3, Droplets, Heart, Info, Pencil, Plus, ShieldCheck,
} from 'lucide-react';
import { GlassCard } from '@/components/glass/GlassCard';
import { GlassButton } from '@/components/glass/GlassButton';
import { LiquidProgress } from '@/components/glass/LiquidProgress';
import { LunaMascot } from '@/components/mascot/LunaMascot';
import { useAuth } from '@/features/authentication/hooks/useAuth';
import type { AppNotification, MenstrualCycle, MenstrualProfile } from '@/types/common';
import {
  calculateAverageCycleLength, calculateAveragePeriodDuration,
  calculateCyclePrediction, daysBetweenCycleDates, getCurrentCyclePhase,
  parseCycleDate, phaseInfo, format as formatDate,
} from '@/lib/calculations/cycleCalc';
import { CycleQuestionnaire } from './CycleQuestionnaire';
import { LogPeriodSheet, type LogData } from './LogPeriodSheet';
import { SymptomGuide } from './SymptomGuide';
import {
  createPeriodNotification, loadPeriodTracker, markPeriodNotificationRead,
  saveActualCycle, saveMenstrualProfile, savePrediction, schedulePeriodReminders,
  type PeriodTrackerSnapshot,
} from '../services/periodTracking';
import { disablePeriodPush, enablePeriodPush, isPeriodPushConfigured } from '../services/pushNotifications';

const DEFAULT_SNAPSHOT: PeriodTrackerSnapshot = {
  profile: null,
  cycles: [],
  logs: [],
  notifications: [],
  reminders: [],
};

function getTimingInsight(cycles: MenstrualCycle[], profile: MenstrualProfile | null) {
  if (cycles.length < 2) return null;

  const ordered = [...cycles].sort((a, b) =>
    a.start_date.localeCompare(b.start_date),
  );

  const actual = ordered[ordered.length - 1];
  const beforeActual = ordered.slice(0, -1);

  const expected = calculateCyclePrediction(
    beforeActual,
    profile?.usual_cycle_length,
    profile?.usual_period_length ?? 5,
    profile?.cycle_regularity ?? 'unknown',
  );

  if (!expected) return null;

  const difference = daysBetweenCycleDates(
    expected.predicted_start,
    actual.start_date,
  );

  if (Math.abs(difference) <= 1) return null;

  return {
    difference,
    expected: expected.predicted_start,
    actual: actual.start_date,
  };
}

function daysUntil(date: string, today: string): number {
  return daysBetweenCycleDates(today, date);
}

export function PeriodTrackerPage() {
  const { user, isGuest } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const today = formatDate(new Date(), 'yyyy-MM-dd');

  const [data, setData] = useState<PeriodTrackerSnapshot>(DEFAULT_SNAPSHOT);
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [saving, setSaving] = useState(false);
  const [editingProfile, setEditingProfile] = useState(false);
  const [logSheetOpen, setLogSheetOpen] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const [logStartDate, setLogStartDate] = useState(today);
  const [editingCycle, setEditingCycle] = useState<MenstrualCycle | undefined>();
  const [periodPushReady, setPeriodPushReady] = useState(false);

  useEffect(() => {
    let active = true;

    setLoading(true);
    setLoadFailed(false);
    setLoadError('');

    loadPeriodTracker(user, isGuest)
      .then(snapshot => {
        if (active) {
          setData(snapshot);
          setLoadFailed(false);
        }
      })
      .catch(error => {
        if (active) {
          setLoadError(
            error instanceof Error
              ? error.message
              : 'We couldn’t load your cycle data.',
          );
          setLoadFailed(true);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [user?.id, isGuest, user]);

  const profile = data.profile;
  const cycles = data.cycles;

  const averageCycle =
    calculateAverageCycleLength(cycles) ??
    profile?.usual_cycle_length ??
    null;

  const averagePeriod = calculateAveragePeriodDuration(
    cycles,
    profile?.usual_period_length ?? 5,
  );

  const prediction = useMemo(
    () =>
      calculateCyclePrediction(
        cycles,
        profile?.usual_cycle_length,
        profile?.usual_period_length ?? 5,
        profile?.cycle_regularity ?? 'unknown',
      ),
    [cycles, profile],
  );

  const lastCycle = cycles[cycles.length - 1];

  const cycleDay = lastCycle
    ? Math.max(1, daysBetweenCycleDates(lastCycle.start_date, today) + 1)
    : null;

  const phase = cycleDay
    ? getCurrentCyclePhase(cycleDay, averageCycle ?? 28)
    : null;

  const phaseData = phase ? phaseInfo[phase] : null;

  const cycleProgress =
    cycleDay && averageCycle
      ? Math.min(100, (cycleDay / averageCycle) * 100)
      : 0;

  const nextPeriodDays = prediction
    ? daysUntil(prediction.predicted_start, today)
    : null;

  const timingInsight = getTimingInsight(cycles, profile);

  const unreadCount = data.notifications.filter(
    notification => !notification.is_read,
  ).length;

  const scheduledReminders = data.reminders.filter(
    reminder =>
      reminder.status === 'pending' &&
      reminder.channel === 'in_app',
  );

  useEffect(() => {
    if (!profile || !prediction) return;

    savePrediction(user, isGuest, prediction).catch(error =>
      setLoadError(
        error instanceof Error
          ? error.message
          : 'Couldn’t save the latest estimate.',
      ),
    );

    schedulePeriodReminders(user, isGuest, profile, prediction)
      .then(() => loadPeriodTracker(user, isGuest))
      .then(snapshot => setData(snapshot))
      .catch(error =>
        setLoadError(
          error instanceof Error
            ? error.message
            : 'Couldn’t update reminder schedule.',
        ),
      );
  }, [
    user?.id,
    isGuest,
    profile?.user_id,
    profile?.period_reminders_enabled,
    profile?.reminder_time,
    profile?.push_enabled,
    prediction?.predicted_start,
  ]);

  useEffect(() => {
    if (!profile?.period_reminders_enabled || !prediction) return;

    const offset = daysBetweenCycleDates(
      today,
      prediction.predicted_start,
    );

    const copy: Record<number, { title: string; body: string }> = {
      3: {
        title: 'Your period is expected in 3 days',
        body: 'A gentle reminder to take care of yourself and prepare anything you may need.',
      },
      1: {
        title: 'Your period may start tomorrow',
        body: 'Your cycle estimate is coming up. Be kind to yourself and stay prepared.',
      },
      0: {
        title: 'Your expected period date is today',
        body: 'This is an estimate. Log what happens to keep your cycle history up to date.',
      },
    };

    const reminder = copy[offset];

    if (!reminder) return;

    createPeriodNotification(user, isGuest, {
      ...reminder,
      data: {
        reminder_key: `period:${prediction.predicted_start}:${-offset}`,
        estimated: true,
      },
    })
      .then(async () => {
        const snapshot = await loadPeriodTracker(user, isGuest);
        setData(snapshot);
      })
      .catch(error =>
        setLoadError(
          error instanceof Error
            ? error.message
            : 'Couldn’t create the in-app reminder.',
        ),
      );
  }, [
    user?.id,
    isGuest,
    profile?.user_id,
    profile?.period_reminders_enabled,
    prediction?.predicted_start,
    today,
  ]);

  useEffect(() => {
    if (!user || isGuest || !profile?.push_enabled || !('serviceWorker' in navigator)) {
      return;
    }

    navigator.serviceWorker.ready
      .then(async registration => {
        setPeriodPushReady(
          Boolean(await registration.pushManager.getSubscription()),
        );
      })
      .catch(() => setPeriodPushReady(false));
  }, [user?.id, isGuest, profile?.push_enabled]);

  const refreshData = async () => {
    const snapshot = await loadPeriodTracker(user, isGuest);
    setData(snapshot);
    return snapshot;
  };

  const retryLoad = async () => {
    setLoading(true);
    setLoadError('');

    try {
      await refreshData();
      setLoadFailed(false);
    } catch (error) {
      setLoadError(
        error instanceof Error
          ? error.message
          : 'We couldn’t load your cycle data.',
      );
      setLoadFailed(true);
    } finally {
      setLoading(false);
    }
  };

  const handleQuestionnaireSave = async (
    values: Omit<MenstrualProfile, 'user_id' | 'updated_at'>,
    lastPeriod: { startDate: string; endDate?: string },
  ) => {
    setSaving(true);
    setLoadError('');

    const previousPrediction = prediction;

    try {
      const savedProfile = await saveMenstrualProfile(
        user,
        isGuest,
        values,
      );

      const existing = lastCycle;

      const savedCycle = await saveActualCycle(
        user,
        isGuest,
        savedProfile,
        cycles,
        {
          id: existing?.id,
          startDate: lastPeriod.startDate,
          endDate: lastPeriod.endDate,
          symptoms: [],
        },
      );

      const updatedCycles = [
        ...cycles.filter(cycle => cycle.id !== savedCycle.id),
        savedCycle,
      ].sort((a, b) => a.start_date.localeCompare(b.start_date));

      const updatedPrediction = calculateCyclePrediction(
        updatedCycles,
        savedProfile.usual_cycle_length,
        savedProfile.usual_period_length,
        savedProfile.cycle_regularity,
      );

      await savePrediction(user, isGuest, updatedPrediction);

      await schedulePeriodReminders(
        user,
        isGuest,
        savedProfile,
        updatedPrediction,
      );

      if (
        profile &&
        previousPrediction?.predicted_start !==
          updatedPrediction?.predicted_start &&
        updatedPrediction
      ) {
        await createPeriodNotification(user, isGuest, {
          title: 'Your cycle estimate was updated',
          body: `Based on your updated cycle details, your next period is estimated around ${formatDate(
            parseCycleDate(updatedPrediction.predicted_start),
            'MMMM d',
          )}.`,
          data: {
            reminder_key: `prediction-updated:${updatedPrediction.predicted_start}`,
            estimated: true,
          },
        });
      }

      await refreshData();
      setEditingProfile(false);
    } catch (error) {
      setLoadError(
        error instanceof Error
          ? error.message
          : 'Your cycle could not be saved. Please try again.',
      );
      throw error;
    } finally {
      setSaving(false);
    }
  };

  const openLogSheet = (
    cycle?: MenstrualCycle,
    date = today,
  ) => {
    if (!profile) {
      navigate(location.pathname, {
        replace: true,
        state: { dashboardAction: 'log', startDate: date, cycleId: cycle?.id },
      });
      return;
    }
    setEditingCycle(cycle);
    setLogStartDate(cycle?.start_date ?? date);
    setLogSheetOpen(true);
  };

  useEffect(() => {
    const actionState = location.state as {
      dashboardAction?: string;
      startDate?: string;
      cycleId?: string;
    } | null;

    const action = actionState?.dashboardAction;

    if (!action || loading || loadFailed) return;

    if (action === 'setup') setEditingProfile(true);

    if (action === 'log') {
      // Keep the request through first-time setup or a failed load and retry.
      if (!profile) {
        setEditingProfile(true);
        return;
      }

      const startDate = actionState?.startDate ?? today;
      const cycle =
        cycles.find(item => item.id === actionState?.cycleId) ??
        cycles.find(item => item.start_date === startDate);

      openLogSheet(cycle, startDate);
    }

    if (action === 'symptoms') {
      navigate('/app/health/period/self-care', {
        replace: true,
        state: { from: location.pathname },
      });
    }

    if (action === 'calendar') {
      navigate('/app/health/period/calendar', {
        replace: true,
        state: { from: location.pathname },
      });
    }

    if (action === 'symptoms' || action === 'calendar') return;

    navigate(location.pathname, {
      replace: true,
      state: null,
    });
  }, [
    location.pathname,
    location.state,
    loading,
    loadFailed,
    profile,
    cycles,
    navigate,
    today,
  ]);

  const handleSavePeriod = async (entry: LogData) => {
    setSaving(true);
    setLoadError('');

    const previousPrediction = prediction;

    try {
      const saved = await saveActualCycle(
        user,
        isGuest,
        profile!,
        cycles,
        {
          id: editingCycle?.id,
          startDate: entry.startDate,
          endDate: entry.endDate,
          flow: entry.flow,
          pain: entry.pain,
          symptoms: entry.symptoms,
          energy: entry.energy,
          notes: entry.notes,
        },
      );

      const updatedCycles = [
        ...cycles.filter(cycle => cycle.id !== saved.id),
        saved,
      ].sort((a, b) => a.start_date.localeCompare(b.start_date));

      const updatedPrediction = calculateCyclePrediction(
        updatedCycles,
        profile?.usual_cycle_length,
        profile?.usual_period_length ?? 5,
        profile?.cycle_regularity ?? 'unknown',
      );

      await savePrediction(user, isGuest, updatedPrediction);

      await schedulePeriodReminders(
        user,
        isGuest,
        profile!,
        updatedPrediction,
      );

      if (
        !editingCycle &&
        previousPrediction &&
        entry.startDate !== previousPrediction.predicted_start
      ) {
        const difference = daysBetweenCycleDates(
          previousPrediction.predicted_start,
          entry.startDate,
        );

        if (Math.abs(difference) > 1) {
          const timing = difference < 0 ? 'earlier' : 'later';

          await createPeriodNotification(user, isGuest, {
            title: `Your period arrived ${timing} than predicted`,
            body: `Your period started ${Math.abs(difference)} day${
              Math.abs(difference) === 1 ? '' : 's'
            } ${timing}. Cycle estimates can vary naturally.`,
            data: {
              reminder_key: `cycle-timing:${saved.id}`,
              days_from_estimate: difference,
            },
          });
        }
      }

      await refreshData();
      setLogStartDate(entry.startDate);
      setEditingCycle(undefined);
    } catch (error) {
      setLoadError(
        error instanceof Error
          ? error.message
          : 'Your period could not be saved. Please try again.',
      );
      throw error;
    } finally {
      setSaving(false);
    }
  };

  const updateProfile = async (
    changes: Partial<MenstrualProfile>,
  ) => {
    if (!profile) return;

    setSaving(true);
    setLoadError('');

    try {
      const { user_id: _userId, updated_at: _updatedAt, ...values } = profile;

      const updated = await saveMenstrualProfile(
        user,
        isGuest,
        { ...values, ...changes },
      );

      setData(current => ({
        ...current,
        profile: updated,
      }));

      if (
        changes.period_reminders_enabled !== undefined ||
        changes.reminder_time !== undefined ||
        changes.push_enabled !== undefined
      ) {
        await schedulePeriodReminders(
          user,
          isGuest,
          updated,
          prediction,
        );

        await refreshData();
      }
    } catch (error) {
      setLoadError(
        error instanceof Error
          ? error.message
          : 'Your reminder settings could not be saved.',
      );
      throw error;
    } finally {
      setSaving(false);
    }
  };

  const handleSetPeriodReminder = async () => {
    if (!profile || !prediction) {
      throw new Error(
        'There isn’t an upcoming estimate to remind you about yet.',
      );
    }

    await updateProfile({
      period_reminders_enabled: true,
    });
  };

  const handlePushToggle = async () => {
    if (!profile) return;

    if (!user || isGuest) {
      setLoadError(
        'Browser push reminders need a signed-in account so HERLIFE can securely schedule them. Your cycle can still be tracked on this device.',
      );
      return;
    }

    setSaving(true);
    setLoadError('');

    try {
      if (periodPushReady) {
        await disablePeriodPush(user);
        setPeriodPushReady(false);
        await updateProfile({ push_enabled: false });
      } else {
        await enablePeriodPush(user);
        setPeriodPushReady(true);
        await updateProfile({ push_enabled: true });
      }
    } catch (error) {
      setLoadError(
        error instanceof Error
          ? error.message
          : 'Push notifications could not be updated.',
      );
    } finally {
      setSaving(false);
    }
  };

  const handleReadNotification = async (
    notification: AppNotification,
  ) => {
    try {
      await markPeriodNotificationRead(
        user,
        isGuest,
        notification.id,
      );

      setData(current => ({
        ...current,
        notifications: current.notifications.map(item =>
          item.id === notification.id
            ? { ...item, is_read: true }
            : item,
        ),
      }));
    } catch (error) {
      setLoadError(
        error instanceof Error
          ? error.message
          : 'Couldn’t update the notification.',
      );
    }
  };

  if (loading) {
    return (
      <div className="cycle-theme relative isolate min-h-dvh px-4 pt-28">
        <CycleBackdrop />
        <div className="glass-card mx-auto flex w-fit items-center justify-center gap-3 p-4">
          <LunaMascot expression="think" size={72} />
          <p className="font-body text-sm text-muted-mauve">
            Luna is gathering your cycle details…
          </p>
        </div>
      </div>
    );
  }

  if (loadFailed && !profile) {
    return (
      <div className="cycle-theme relative isolate min-h-dvh px-4 pt-28">
        <CycleBackdrop />
        <div className="mx-auto max-w-lg">
          <GlassCard padding="p-5">
            <div className="flex items-start gap-3">
              <CircleHelp
                className="mt-0.5 shrink-0 text-vivid-peony"
                size={20}
              />
              <div>
                <h2 className="font-heading text-base font-bold text-dark-peony">
                  Cycle data couldn’t load
                </h2>
                <p className="mt-2 font-body text-xs leading-relaxed text-muted-mauve">
                  {loadError} If you just connected Supabase, apply the
                  HERLIFE migration before loading authenticated cycle data.
                </p>
                <GlassButton
                  variant="primary"
                  size="sm"
                  className="mt-4"
                  onClick={retryLoad}
                >
                  Try again
                </GlassButton>
              </div>
            </div>
          </GlassCard>
        </div>
      </div>
    );
  }

  if (editingProfile) {
    return (
      <CycleQuestionnaire
        profile={profile}
        latestCycle={lastCycle}
        onSave={handleQuestionnaireSave}
        onCancel={() => {
          setEditingProfile(false);
          if (location.state?.dashboardAction) navigate(location.pathname, { replace: true, state: null });
        }}
      />
    );
  }

  const editingLog = editingCycle
    ? data.logs.find(
        log =>
          log.cycle_id === editingCycle.id ||
          log.log_date === editingCycle.start_date,
      )
    : undefined;

  const currentNotifications = data.notifications.slice(0, 6);

  return (
    <div className="cycle-theme cycle-dashboard relative isolate min-h-dvh">
      <CycleBackdrop />
      <div className="cycle-grid">
        <div className="cycle-wide flex flex-wrap items-center justify-between gap-3">
          <h1 className="font-heading text-2xl font-bold tracking-tight text-dark-peony sm:text-3xl">
            Period tracker
          </h1>
          <GlassButton
            variant="primary"
            size="md"
            onClick={() => openLogSheet()}
            leftIcon={<Plus size={18} />}
            isLoading={saving}
          >
            Log a period
          </GlassButton>
        </div>
        <motion.div
          className="cycle-summary"
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
        >
          <GlassCard padding="p-5" className="relative overflow-hidden">
            <div className="pointer-events-none absolute -right-8 -top-8 h-40 w-40 rounded-full gradient-blush opacity-20 blur-2xl" />

            <div className="cycle-summary-content relative z-10 flex items-start gap-3 sm:gap-4">
              <LunaMascot
                expression={phase === 'menstruation' ? 'encourage' : 'idle'}
                size={76}
              />

              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="text-lg">
                      {phaseData?.emoji ?? '🌸'}
                    </span>
                    <h2 className="font-heading text-lg font-bold text-dark-peony">
                      {phaseData
                        ? `${phaseData.label} phase`
                        : 'Your cycle, your rhythm'}
                    </h2>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <GlassButton
                      variant="secondary"
                      size="sm"
                      onClick={() =>
                        navigate('/app/health/period/calendar', {
                          state: { from: location.pathname },
                        })
                      }
                      leftIcon={<CalendarDays size={15} />}
                    >
                      View calendar
                    </GlassButton>

                    <button
                      type="button"
                      onClick={() => setEditingProfile(true)}
                      className="inline-flex min-h-10 items-center gap-1.5 rounded-full px-3 py-2 font-body text-sm font-semibold text-deep-rose hover:bg-petal-blush/50"
                    >
                      <Pencil size={15} />
                      {profile ? 'Update answers' : 'Set up my cycle'}
                    </button>
                  </div>
                </div>

                <p className="mb-4 mt-1 font-body text-sm leading-relaxed text-muted-mauve">
                  {phaseData?.description ??
                    'Add a few cycle dates to see a gentle estimate.'}
                </p>

                <div className="cycle-metrics mb-4 grid gap-2">
                  {[
                    {
                      label: 'Cycle day',
                      value: cycleDay ? `Day ${cycleDay}` : '—',
                    },
                    {
                      label: 'Next estimate',
                      value:
                        nextPeriodDays === null
                          ? '—'
                          : nextPeriodDays > 0
                            ? `${nextPeriodDays} days`
                            : nextPeriodDays === 0
                              ? 'Today'
                              : `${Math.abs(nextPeriodDays)}d late`,
                    },
                    {
                      label: 'Usual cycle',
                      value: averageCycle
                        ? `${averageCycle} days`
                        : 'Learning',
                    },
                  ].map(stat => (
                    <div
                      key={stat.label}
                      className="rounded-2xl bg-petal-blush/45 p-3 text-center"
                    >
                      <span className="block font-heading text-lg font-bold text-dark-peony">
                        {stat.value}
                      </span>
                      <span className="font-body text-xs text-muted-mauve">
                        {stat.label}
                      </span>
                    </div>
                  ))}
                </div>

                <LiquidProgress
                  value={cycleProgress}
                  label="Cycle progress"
                  showPercent
                  height={6}
                />
              </div>
            </div>

            {prediction ? (
              <div className="relative z-10 mt-4 flex items-start gap-2 rounded-xl bg-white/60 p-3">
                <Info
                  size={14}
                  className="mt-0.5 shrink-0 text-muted-mauve"
                />
                <p className="font-body text-sm leading-relaxed text-muted-mauve">
                  Next period is estimated for{' '}
                  <strong className="text-dark-peony">
                    {formatDate(
                      parseCycleDate(prediction.predicted_start),
                      'MMMM d',
                    )}
                  </strong>{' '}
                  from{' '}
                  {cycles.length > 1
                    ? 'your recent cycle history'
                    : 'your usual cycle length'}{' '}
                  ({Math.round(prediction.confidence * 100)}% estimate
                  confidence). This is not a confirmed date or medical advice.
                </p>
              </div>
            ) : (
              <div className="relative z-10 mt-4 rounded-xl bg-white/60 p-3 font-body text-xs leading-relaxed text-muted-mauve">
                Your cycle is marked as irregular or not yet known. HERLIFE
                will use your actual cycle history once enough dates are
                available instead of assuming a 28-day cycle.
              </div>
            )}
          </GlassCard>
        </motion.div>

        <div className="cycle-side">
          <div className="grid grid-cols-2 gap-3">
            <GlassCard padding="p-4" className="text-center">
              <CalendarDays
                size={18}
                className="mx-auto mb-2 text-vivid-peony"
              />
              <p className="font-heading text-base font-bold text-dark-peony">
              {profile || cycles.length ? `${averagePeriod} days` : '—'}
              </p>
              <p className="font-body text-[10px] text-muted-mauve">
                Usual period length
              </p>
            </GlassCard>

            <GlassCard padding="p-4" className="text-center">
              <Droplets
                size={18}
                className="mx-auto mb-2 text-vivid-peony"
              />
              <p className="font-heading text-base font-bold text-dark-peony">
                {cycles.length}
              </p>
              <p className="font-body text-[10px] text-muted-mauve">
                Actual cycles logged
              </p>
            </GlassCard>
          </div>
          <GlassCard
            padding="p-5 sm:p-6"
            className="cycle-care"
          >
            <div className="flex flex-col gap-4">
              <div className="flex items-center gap-4">
                <LunaMascot expression="encourage" size={68} />
                <div>
                  <div className="mb-1 flex items-center gap-2">
                    <Heart size={18} className="text-vivid-peony" />
                    <h3 className="font-heading text-lg font-bold text-dark-peony">
                      A little care, one step at a time
                    </h3>
                  </div>
                  <p className="font-body text-sm leading-relaxed text-muted-mauve">
                    Explore gentle, illustrated ideas for cramps, back pain,
                    low energy, bloating, and mood changes.
                  </p>
                </div>
              </div>

              <div className="flex flex-col gap-3 sm:flex-row">
                <GlassButton
                  variant="secondary"
                  size="md"
                  fullWidth
                  onClick={() =>
                    navigate('/app/health/period/self-care', {
                      state: { from: location.pathname },
                    })
                  }
                  leftIcon={<Heart size={16} />}
                >
                  Open self-care guide
                </GlassButton>

                <GlassButton
                  variant="primary"
                  size="md"
                  fullWidth
                  onClick={() =>
                    navigate('/app/health/period/care', {
                      state: { from: location.pathname },
                    })
                  }
                  leftIcon={<ShieldCheck size={16} />}
                >
                  Period Care &amp; Precautions
                </GlassButton>
              </div>
            </div>
          </GlassCard>
        </div>
        {loadError ? (
          <p role="alert" className="cycle-wide rounded-xl border border-red-200 bg-red-50 px-4 py-3 font-body text-xs text-red-800">
            {loadError}
          </p>
        ) : null}
        {timingInsight ? (
          <motion.div
            className="cycle-wide"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
          >
            <GlassCard padding="p-4">
              <div className="flex items-start gap-3">
                <LunaMascot expression="calm" size={48} />
                <div className="min-w-0 flex-1">
                  <h3 className="font-heading text-sm font-bold text-dark-peony">
                    Your period arrived{' '}
                    {timingInsight.difference < 0 ? 'earlier' : 'later'} than
                    predicted
                  </h3>

                  <p className="mt-1 font-body text-xs leading-relaxed text-muted-mauve">
                    Your period started {Math.abs(timingInsight.difference)}{' '}
                    day{Math.abs(timingInsight.difference) === 1 ? '' : 's'}{' '}
                    {timingInsight.difference < 0 ? 'before' : 'after'} the
                    estimate. Cycle timing can shift for many reasons.
                  </p>

                  <p className="mt-2 font-body text-[11px] font-semibold text-dark-peony">
                    Possible factors
                  </p>

                  <p className="font-body text-[11px] leading-relaxed text-muted-mauve">
                    Stress, hormonal fluctuations, changes in exercise,
                    illness, or changes in weight and lifestyle
                    {timingInsight.difference > 0
                      ? ', and pregnancy where applicable'
                      : ''}{' '}
                    can be associated with cycle changes. These are
                    possibilities, not a diagnosis.
                  </p>

                  <p className="mt-2 font-body text-[10px] leading-relaxed text-muted-mauve">
                    Consider speaking with a healthcare professional about
                    persistent irregularity or symptoms that concern you.
                  </p>
                </div>
              </div>
            </GlassCard>
          </motion.div>
        ) : null}


        <GlassCard padding="p-5">
          <div className="mb-3 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Bell size={17} className="text-vivid-peony" />
              <h3 className="font-heading text-sm font-bold text-dark-peony">
                Cycle reminders
              </h3>

              {unreadCount > 0 ? (
                <span className="rounded-full bg-deep-rose px-2 py-0.5 font-body text-[10px] font-bold text-white">
                  {unreadCount}
                </span>
              ) : null}
            </div>

            <span className="font-body text-[10px] text-muted-mauve">
              {scheduledReminders.length} scheduled
            </span>
          </div>

          <label className="flex min-h-14 items-center justify-between gap-3 rounded-2xl bg-petal-blush/35 p-4">
            <span>
              <span className="block font-body text-xs font-semibold text-dark-peony">
                In-app reminders
              </span>
              <span className="font-body text-[10px] text-muted-mauve">
                3 days before, 1 day before, and estimated start
              </span>
            </span>

            <input
              aria-label="Enable in-app period reminders"
              type="checkbox"
              checked={profile?.period_reminders_enabled ?? false}
              disabled={!profile || saving}
              onChange={event => {
                void updateProfile({
                  period_reminders_enabled: event.target.checked,
                }).catch(() => undefined);
              }}
              className="h-5 w-5 accent-deep-rose"
            />
          </label>

          {!profile ? (
            <p className="mt-3 font-body text-sm text-muted-mauve">Set up your cycle to enable reminders.</p>
          ) : user && !isGuest ? (
            <div className="mt-3 rounded-xl border border-petal-blush/50 p-3">
              <div className="mb-2 flex items-start gap-2">
                <BellRing
                  size={15}
                  className="mt-0.5 shrink-0 text-vivid-peony"
                />
                <p className="font-body text-[11px] leading-relaxed text-muted-mauve">
                  Browser push can reach you when HERLIFE is closed. Tapping
                  Enable will ask your browser for permission and save this
                  device for scheduled reminders.
                </p>
              </div>

              {profile.push_enabled && !isPeriodPushConfigured() ? (
                <p className="mb-2 font-body text-[10px] text-amber-800">
                  This build is missing its VAPID public key or push support
                  is unavailable in this browser.
                </p>
              ) : null}

              <GlassButton
                variant={periodPushReady ? 'secondary' : 'primary'}
                size="sm"
                isLoading={saving}
                disabled={
                  !periodPushReady && !isPeriodPushConfigured()
                }
                onClick={handlePushToggle}
              >
                {periodPushReady
                  ? 'Turn off browser push'
                  : 'Enable browser push'}
              </GlassButton>

              {typeof Notification !== 'undefined' &&
              Notification.permission === 'denied' ? (
                <p className="mt-2 font-body text-[10px] text-muted-mauve">
                  Notifications are blocked by your browser. Allow them in
                  site settings to enable push.
                </p>
              ) : null}
            </div>
          ) : (
            <p className="mt-3 rounded-xl bg-white/60 p-3 font-body text-[11px] leading-relaxed text-muted-mauve">
              Browser push needs a signed-in Supabase account and deployed
              push settings. Guest reminders stay on this device while
              HERLIFE is open.
            </p>
          )}

          <div className="mt-4 space-y-2">
            {currentNotifications.length ? (
              currentNotifications.map(notification => (
                <div
                  key={notification.id}
                  className={`rounded-xl p-3 ${
                    notification.is_read
                      ? 'bg-white/45'
                      : 'bg-petal-blush/40'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="font-body text-xs font-bold text-dark-peony">
                        {notification.title}
                      </p>

                      <p className="mt-1 font-body text-[11px] leading-relaxed text-muted-mauve">
                        {notification.body}
                      </p>

                      <p className="mt-1 font-body text-[9px] text-muted-mauve/80">
                        {formatDate(
                          new Date(notification.created_at),
                          'MMM d, h:mm a',
                        )}
                      </p>
                    </div>

                    {!notification.is_read ? (
                      <button
                        aria-label="Mark notification as read"
                        onClick={() =>
                          handleReadNotification(notification)
                        }
                        className="shrink-0 rounded-full p-1.5 text-deep-rose hover:bg-white/70"
                      >
                        <Check size={15} />
                      </button>
                    ) : null}
                  </div>
                </div>
              ))
            ) : (
              <p className="rounded-xl bg-white/50 p-3 font-body text-[11px] text-muted-mauve">
                Your cycle reminders will appear here.
              </p>
            )}
          </div>
        </GlassCard>

        <GlassCard padding="p-5">
          <div className="mb-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Clock3 size={18} className="text-vivid-peony" />
              <h3 className="font-heading text-base font-bold text-dark-peony">
                Recent actual cycles
              </h3>
            </div>

            <button
              type="button"
              onClick={() => setGuideOpen(true)}
              className="rounded-full p-2 text-muted-mauve hover:bg-petal-blush/50"
              aria-label="Open period health information"
            >
              <CircleHelp size={19} />
            </button>
          </div>

          {cycles.length ? (
            <div className="space-y-2">
              {[...cycles].reverse().slice(0, 5).map(cycle => (
                <div
                  key={cycle.id}
                  className="flex items-center justify-between gap-2 rounded-xl bg-petal-blush/30 px-4 py-3"
                >
                  <div>
                    <p className="font-body text-xs font-semibold text-dark-peony">
                      Started{' '}
                      {formatDate(
                        parseCycleDate(cycle.start_date),
                        'MMMM d, yyyy',
                      )}
                    </p>

                    <p className="font-body text-[10px] text-muted-mauve">
                      {cycle.end_date
                        ? `Ended ${formatDate(
                            parseCycleDate(cycle.end_date),
                            'MMM d',
                          )} · ${
                            daysBetweenCycleDates(
                              cycle.start_date,
                              cycle.end_date,
                            ) + 1
                          } days`
                        : 'End date not recorded'}
                      {cycle.cycle_length
                        ? ` · ${cycle.cycle_length}-day cycle`
                        : ''}
                    </p>
                  </div>

                  <button
                    type="button"
                    aria-label={`Edit period started ${formatDate(
                      parseCycleDate(cycle.start_date),
                      'MMMM d, yyyy',
                    )}`}
                    onClick={() => openLogSheet(cycle)}
                    className="min-h-10 min-w-10 rounded-full p-2 text-muted-mauve hover:bg-white/80"
                  >
                    <Pencil size={17} />
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <p className="font-body text-xs text-muted-mauve">
              Add actual dates to build your private cycle history.
            </p>
          )}
        </GlassCard>

        <div className="cycle-wide grid gap-3 sm:grid-cols-2">
          <GlassButton
            variant="primary"
            size="lg"
            onClick={() => openLogSheet()}
            leftIcon={<Plus size={18} />}
            isLoading={saving}
          >
            Log a period
          </GlassButton>
          <GlassButton
            variant="secondary"
            size="lg"
            onClick={() =>
              navigate('/app/health/period/calendar', {
                state: { from: location.pathname },
              })
            }
            leftIcon={<CalendarDays size={18} />}
          >
            View calendar
          </GlassButton>
        </div>

        {isGuest ? (
          <p className="cycle-wide rounded-xl bg-white/90 p-3 text-center font-body text-xs leading-relaxed text-muted-mauve">
            Guest cycle data is saved locally on this device. Sign in to sync
            across devices and enable scheduled push reminders.
          </p>
        ) : null}

        <GlassCard padding="p-3" className="cycle-wide">
          <p className="text-center font-body text-[10px] leading-relaxed text-muted-mauve">
            Cycle tracking is for personal information only. Estimates are
            not a diagnosis or a contraceptive method. Talk to a healthcare
            professional if you have concerns.
          </p>
        </GlassCard>
      </div>

      <LogPeriodSheet
        isOpen={logSheetOpen}
        onClose={() => setLogSheetOpen(false)}
        onSave={handleSavePeriod}
        onSetReminder={handleSetPeriodReminder}
        initialDate={editingCycle?.start_date ?? logStartDate}
        initialEndDate={editingCycle?.end_date}
        initialLog={editingLog}
        estimatedStartDate={prediction?.predicted_start}
        remindersEnabled={profile?.period_reminders_enabled ?? false}
        reminderDescription={
          isGuest
            ? 'This reminder is stored on this device and appears in HERLIFE when you open the Period Tracker around the estimate. It cannot notify you while the app is closed.'
            : 'This reminder will appear in your HERLIFE notifications around the estimate. Browser push can be enabled separately.'
        }
        isEditing={Boolean(editingCycle)}
        title={
          editingCycle
            ? 'Update actual period dates'
            : 'Record an actual period'
        }
      />

      <SymptomGuide
        isOpen={guideOpen}
        onClose={() => setGuideOpen(false)}
      />
    </div>
  );
}
