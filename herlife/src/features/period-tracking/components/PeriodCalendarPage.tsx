
import { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, CalendarDays } from 'lucide-react';
import { useLocation, useNavigate } from 'react-router-dom';
import { GlassCard } from '@/components/glass/GlassCard';
import { LunaMascot } from '@/components/mascot/LunaMascot';
import { useAuth } from '@/features/authentication/hooks/useAuth';
import { CycleCalendar } from '@/features/period-tracking/components/CycleCalendar';
import {
  loadPeriodTracker,
  type PeriodTrackerSnapshot,
} from '@/features/period-tracking/services/periodTracking';
import { calculateCyclePrediction } from '@/lib/calculations/cycleCalc';
import type { MenstrualCycle } from '@/types/common';

const EMPTY: PeriodTrackerSnapshot = {
  profile: null,
  cycles: [],
  logs: [],
  notifications: [],
  reminders: [],
};

export function PeriodCalendarPage() {
  const { user, isGuest } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [data, setData] = useState(EMPTY);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;

    setLoading(true);
    setError('');

    loadPeriodTracker(user, isGuest)
      .then(snapshot => {
        if (active) setData(snapshot);
      })
      .catch(loadError => {
        if (active) {
          setError(
            loadError instanceof Error
              ? loadError.message
              : 'Your cycle calendar could not be loaded.',
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [user?.id, isGuest, user]);

  const prediction = useMemo(
    () =>
      calculateCyclePrediction(
        data.cycles,
        data.profile?.usual_cycle_length,
        data.profile?.usual_period_length ?? 5,
        data.profile?.cycle_regularity ?? 'unknown',
      ),
    [data.cycles, data.profile],
  );

  const handleBack = () => {
    const from = (location.state as { from?: string } | null)?.from;
    navigate(from ?? '/app/health/period');
  };

  const handleRecord = (date: string) => {
    navigate('/app/health/period', {
      state: { dashboardAction: 'log', startDate: date },
    });
  };

  const handleEdit = (cycle: MenstrualCycle) => {
    navigate('/app/health/period', {
      state: {
        dashboardAction: 'log',
        startDate: cycle.start_date,
        cycleId: cycle.id,
      },
    });
  };

  return (
    <div className="dashboard-page min-h-dvh">
      <div className="mx-auto flex max-w-5xl flex-col gap-5 px-4 pb-24 pt-20 sm:px-6 sm:pb-10 lg:px-8">
        <button
          type="button"
          onClick={handleBack}
          className="inline-flex w-fit items-center gap-2 rounded-full border border-white/80 bg-white/75 px-4 py-2.5 font-body text-sm font-semibold text-[#875571] shadow-sm transition hover:bg-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#E83E8C]"
        >
          <ArrowLeft size={17} />
          Back
        </button>

        <div className="flex items-center gap-4 rounded-[24px] border border-white/80 bg-white/70 p-4 shadow-[0_8px_28px_rgba(107,43,77,0.07)] sm:p-5">
          <LunaMascot expression="calm" size={78} />
          <div>
            <p className="flex items-center gap-2 font-body text-xs font-bold uppercase tracking-[0.14em] text-[#B07998]">
              <CalendarDays size={14} />
              Your cycle, clearly
            </p>
            <h1 className="mt-1 font-heading text-2xl font-extrabold text-[#54233D] sm:text-[28px]">
              Cycle calendar
            </h1>
            <p className="mt-1 font-body text-sm text-[#8F6A81]">
              Confirmed dates and estimates are marked separately.
            </p>
          </div>
        </div>

        {error ? (
          <GlassCard padding="p-4" className="border-red-200 bg-red-50">
            <p role="alert" className="font-body text-sm text-red-800">
              {error}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-2 rounded-full px-3 py-1.5 font-body text-xs font-bold text-red-900 hover:bg-white/60"
            >
              Try again
            </button>
          </GlassCard>
        ) : null}

        {loading ? (
          <GlassCard
            padding="p-8"
            className="flex items-center justify-center gap-3"
          >
            <LunaMascot expression="think" size={58} />
            <p className="font-body text-sm text-[#8F6A81]">
              Loading your cycle history…
            </p>
          </GlassCard>
        ) : (
          <CycleCalendar
            profile={data.profile}
            cycles={data.cycles}
            logs={data.logs}
            prediction={prediction}
            onRecordPeriod={handleRecord}
            onEditPeriod={handleEdit}
            onSetUpCycle={() => navigate('/app/health/period', { state: { dashboardAction: 'setup' } })}
          />
        )}

        <p className="rounded-2xl border border-white/80 bg-white/70 px-4 py-3 font-body text-xs leading-relaxed text-[#8F6A81]">
          Predictions are estimates based on your saved cycle history and can
          vary. They are not medical advice or a contraceptive method.
        </p>
      </div>
    </div>
  );
}
