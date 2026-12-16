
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
  const progress = (stepIndex / (STEPS.length - 1)) * 100;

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

  return (
    <div className="min-h-dvh bg-petal-white flex flex-col px-5 py-8 max-w-lg mx-auto relative overflow-hidden">
      <div
        className="absolute top-0 right-0 w-64 h-64 rounded-full opacity-20 blur-3xl pointer-events-none"
        style={{
          background: 'radial-gradient(circle, #FCD4E6, #D84080)',
        }}
      />

      <div className="flex flex-col items-center mb-8 relative z-10">
        <LunaMascot expression={lunaMap[step]} size={110} />

        <div className="mt-4 w-full max-w-xs">
          <LiquidProgress value={progress} showPercent />
        </div>
      </div>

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
          className="flex-1 relative z-10"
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
    </div>
  );
}
