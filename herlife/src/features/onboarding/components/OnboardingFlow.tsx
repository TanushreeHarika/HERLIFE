
import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'motion/react';

import { PersonalInfoStep } from '../steps/PersonalInfoStep';
import { ModuleSelectionStep } from '../steps/ModuleSelectionStep';
import { ConditionalSetupStep } from '../steps/ConditionalSetupStep';
import { LunaMascot } from '@/components/mascot/LunaMascot';
import { LiquidProgress } from '@/components/glass/LiquidProgress';
import { useAuth } from '@/features/authentication/hooks/useAuth';

import {
  loadPeriodTracker,
  saveActualCycle,
  saveMenstrualProfile,
} from '@/features/period-tracking/services/periodTracking';

type Step = 'personal' | 'modules' | 'conditional' | 'done';

export interface OnboardingData {
  preferred_name: string;
  date_of_birth: string;
  pronouns?: string;
  country?: string;
  timezone: string;
  selected_modules: string[];
  period_last_start?: string;
  period_cycle_length?: number;
  period_duration?: number;
  pregnancy_due_date?: string;
  postpartum_delivery_date?: string;
  menopause_stage?: string;
}

const STEPS: Step[] = ['personal', 'modules', 'conditional', 'done'];

export function OnboardingFlow() {
  const navigate = useNavigate();
  const { user, isGuest } = useAuth();

  const [step, setStep] = useState<Step>('personal');

  const [data, setData] = useState<Partial<OnboardingData>>({
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    selected_modules: [],
  });

  const finishStarted = useRef(false);

  const stepIndex = STEPS.indexOf(step);
  const progress = {
    personal: 12,
    modules: 58,
    conditional: 84,
    done: 100,
  }[step];
  const stepNumber = step === 'conditional' ? 3 : step === 'done' ? 3 : stepIndex + 1;

  const handlePersonalDone = (
    personalData: Partial<OnboardingData>,
  ) => {
    setData(d => ({ ...d, ...personalData }));
    setStep('modules');
  };

  const handleModulesDone = (modules: string[]) => {
    setData(d => ({ ...d, selected_modules: modules }));

    const needsConditional = modules.some(m =>
      [
        'period-tracking',
        'pregnancy',
        'postpartum',
        'menopause',
      ].includes(m),
    );

    setStep(needsConditional ? 'conditional' : 'done');
  };

  const handleConditionalDone = (
    conditionalData: Partial<OnboardingData>,
  ) => {
    setData(d => ({ ...d, ...conditionalData }));
    setStep('done');
  };

  useEffect(() => {
    if (step !== 'done' || finishStarted.current) return;

    finishStarted.current = true;

    const finishOnboarding = async () => {
      try {
        const selectedModules = data.selected_modules || [];

        const hasPeriodTracking =
          selectedModules.includes('period-tracking');

        if (hasPeriodTracking) {
          const profile = await saveMenstrualProfile(
            user,
            isGuest,
            {
              usual_cycle_length:
                data.period_cycle_length ?? null,

              usual_period_length:
                data.period_duration ?? 5,

              cycle_regularity: 'unknown',

              pain_locations: [],
              symptoms: [],

              period_reminders_enabled: true,
              push_enabled: false,
              reminder_time: '09:00',
            },
          );

          if (data.period_last_start) {
            const snapshot = await loadPeriodTracker(
              user,
              isGuest,
            );

            await saveActualCycle(
              user,
              isGuest,
              profile,
              snapshot.cycles,
              {
                startDate: data.period_last_start,
                symptoms: [],
              },
            );
          }
        }

        localStorage.setItem('herlife_onboarded', 'true');

        localStorage.setItem(
          'herlife_modules',
          JSON.stringify(selectedModules),
        );

        navigate('/app', { replace: true });
      } catch (error) {
        console.error('Onboarding save failed:', error);

        finishStarted.current = false;

        window.alert(
          error instanceof Error
            ? `Could not save your onboarding details: ${error.message}`
            : 'Could not save your onboarding details. Please try again.',
        );

        setStep(
          (data.selected_modules || []).includes('period-tracking')
            ? 'conditional'
            : 'modules',
        );
      }
    };

    void finishOnboarding();
  }, [step, data, user, isGuest, navigate]);

  if (step === 'done') {
    return null;
  }

  const lunaMap: Record<
    Step,
    'wave' | 'bounce' | 'encourage' | 'celebrate'
  > = {
    personal: 'wave',
    modules: 'bounce',
    conditional: 'encourage',
    done: 'celebrate',
  };

  const stepContent = (
    <AnimatePresence mode="wait">
      <motion.div
        key={step}
        initial={{ opacity: 0, x: 30 }}
        animate={{ opacity: 1, x: 0 }}
        exit={{ opacity: 0, x: -30 }}
        transition={{
          duration: 0.3,
          ease: [0.16, 1, 0.3, 1],
        }}
        className="relative z-10"
      >
        {step === 'personal' && (
          <PersonalInfoStep
            onNext={handlePersonalDone}
            initialData={data}
          />
        )}

        {step === 'modules' && (
          <ModuleSelectionStep
            onNext={handleModulesDone}
            initialSelected={data.selected_modules || []}
          />
        )}

        {step === 'conditional' && (
          <ConditionalSetupStep
            selectedModules={data.selected_modules || []}
            onNext={handleConditionalDone}
          />
        )}
      </motion.div>
    </AnimatePresence>
  );

  if (step === 'personal') {
    return (
      <main className="relative isolate min-h-dvh overflow-x-clip bg-[#fff9fb] px-4 pb-6 pt-[max(1rem,env(safe-area-inset-top))] sm:px-6 sm:py-8 lg:px-10">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-24 -top-28 h-80 w-80 rounded-full bg-[#f8c5dc]/60 blur-3xl sm:h-[30rem] sm:w-[30rem]"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-32 -left-28 h-72 w-72 rounded-full bg-[#fbe5ef]/80 blur-3xl"
        />
        <div className="relative z-10 mx-auto flex w-full max-w-6xl flex-col">
          <header className="flex items-center justify-between gap-3 pb-5 sm:pb-8">
            <div className="flex min-w-0 items-center gap-2.5">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-deep-rose text-sm font-bold text-white shadow-soft" aria-hidden="true">
                H
              </span>
              <span className="font-heading text-sm font-bold tracking-[0.14em] text-dark-peony sm:text-base">
                HERLIFE
              </span>
            </div>
            <span className="text-right text-[10px] font-semibold uppercase tracking-[0.12em] text-rose-berry sm:text-xs">
              Your wellness, your way
            </span>
          </header>

          <div className="grid items-start gap-5 sm:gap-7 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:items-center lg:gap-12 xl:gap-20">
            <section className="flex flex-col items-center text-center lg:items-start lg:text-left">
              <LunaMascot expression={lunaMap[step]} size={76} />
              <p className="mt-2 text-[11px] font-bold uppercase tracking-[0.14em] text-vivid-peony sm:text-sm sm:tracking-[0.16em]">
                A more personal kind of care
              </p>
              <h1 className="mt-2 max-w-lg font-heading text-[1.65rem] font-bold leading-tight text-dark-peony sm:text-3xl lg:text-4xl">
                Start with what makes you, <span className="text-vivid-peony">you.</span>
              </h1>
              <p className="mt-2 max-w-md text-sm leading-relaxed text-rose-berry sm:mt-3 sm:text-base">
                A few details help us make your HERLIFE experience feel like it belongs to you.
              </p>
              <div className="mt-4 w-full max-w-sm lg:mt-8">
                <LiquidProgress
                  value={progress}
                  label="Your wellness journey"
                  sublabel={`Step ${stepNumber} of 3`}
                  showPercent
                />
              </div>
              <button
                type="button"
                className="mt-4 rounded-full bg-[#a30c27] px-5 py-3 font-body text-sm font-semibold text-white"
                onClick={() => navigate('/app/health/period')}
              >
                Open Period Tracker
              </button>
            </section>

            <section
              aria-label="Your profile details"
              className="w-full min-w-0 rounded-3xl border border-white/80 bg-white/90 p-4 shadow-[0_20px_70px_rgba(120,8,48,0.12)] backdrop-blur-xl sm:rounded-[1.75rem] sm:p-8 lg:p-10"
            >
              {stepContent}
            </section>
          </div>

          <footer className="pt-5 text-center text-xs text-rose-berry sm:pt-8">
            A safe, supportive space to care for you.
          </footer>
        </div>
      </main>
    );
  }

  return (
    <div className="min-h-dvh bg-petal-white flex flex-col px-5 py-8 max-w-lg mx-auto relative overflow-x-clip">
      <div
        className="absolute top-0 right-0 w-64 h-64 rounded-full opacity-20 blur-3xl pointer-events-none"
        style={{
          background: 'radial-gradient(circle, #FCD4E6, #D84080)',
        }}
      />

      <div className="flex flex-col items-center mb-8 relative z-10">
        <LunaMascot expression={lunaMap[step]} size={110} />

        <div className="mt-4 w-full max-w-xs">
          <LiquidProgress
            value={progress}
            label="Your wellness journey"
            sublabel={`Step ${stepNumber} of 3`}
            showPercent
          />
        </div>
      </div>

      {stepContent}
    </div>
  );
}
