
import { useMemo, useState, type ReactNode } from 'react';
import { CycleBackdrop } from './CycleBackdrop';
import { AnimatePresence, motion } from 'motion/react';
import { Check, ChevronLeft, ChevronRight, Sparkles } from 'lucide-react';
import { GlassButton } from '@/components/glass/GlassButton';
import { GlassCard } from '@/components/glass/GlassCard';
import { LunaMascot } from '@/components/mascot/LunaMascot';
import { cycleDateKey } from '@/lib/calculations/cycleCalc';
import type { MenstrualCycle, MenstrualProfile } from '@/types/common';

type ProfileValues = Omit<MenstrualProfile, 'user_id' | 'updated_at'>;

interface Props {
  profile: MenstrualProfile | null;
  latestCycle?: MenstrualCycle;
  onSave: (
    values: ProfileValues,
    lastPeriod: { startDate: string; endDate?: string },
  ) => Promise<void>;
  onCancel?: () => void;
}

const periodOptions = [
  { label: '1–2 days', value: 2 },
  { label: '3–4 days', value: 4 },
  { label: '5 days', value: 5 },
  { label: '6–7 days', value: 7 },
  { label: 'More than 7', value: 8 },
];

const painLocations = ['Lower abdomen', 'Lower back', 'Legs', 'Head', 'Other'];

const symptomOptions = [
  'Cramps',
  'Headache',
  'Bloating',
  'Fatigue',
  'Mood swings',
  'Nausea',
  'Breast tenderness',
  'Other',
];

function initialProfile(profile: MenstrualProfile | null): ProfileValues {
  return {
    usual_cycle_length: profile?.usual_cycle_length ?? 30,
    usual_period_length: profile?.usual_period_length ?? 5,
    cycle_regularity: profile?.cycle_regularity ?? 'unknown',
    pain_experience: profile?.pain_experience,
    pain_severity: profile?.pain_severity ?? null,
    pain_locations: profile?.pain_locations ?? [],
    pain_other: profile?.pain_other ?? '',
    symptoms: profile?.symptoms ?? [],
    symptoms_other: profile?.symptoms_other ?? '',
    period_reminders_enabled: profile?.period_reminders_enabled ?? true,
    push_enabled: profile?.push_enabled ?? false,
    reminder_time: profile?.reminder_time?.slice(0, 5) ?? '09:00',
  };
}

function OptionButton({
  selected,
  children,
  onClick,
}: {
  selected: boolean;
  children: ReactNode;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      className={`w-full rounded-2xl border px-4 py-3 text-left font-body text-sm transition-all ${
        selected
          ? 'border-vivid-peony bg-petal-blush/70 text-dark-peony shadow-soft'
          : 'border-petal-blush/50 bg-white/50 text-dark-peony hover:bg-petal-blush/35'
      }`}
    >
      <span className="flex items-center justify-between gap-2">
        {children}
        {selected ? <Check size={16} className="text-deep-rose" /> : null}
      </span>
    </button>
  );
}

export function CycleQuestionnaire({
  profile,
  latestCycle,
  onSave,
  onCancel,
}: Props) {
  const today = cycleDateKey(new Date());

  const [values, setValues] = useState<ProfileValues>(() =>
    initialProfile(profile),
  );

  const [periodChoice, setPeriodChoice] = useState(
    () =>
      periodOptions.find(
        option => option.value === values.usual_period_length,
      )?.label ?? 'More than 7',
  );

  const [step, setStep] = useState(0);
  const [startDate, setStartDate] = useState(
    latestCycle?.start_date ?? '',
  );
  const [endDate, setEndDate] = useState(
    latestCycle?.end_date ?? '',
  );
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState('');

  const steps = useMemo(
    () => [
      {
        title: 'How long is your usual menstrual cycle?',
        hint: 'Count from the first day of one period to the first day of the next.',
      },
      {
        title: 'How many days does your period usually last?',
        hint: 'An estimate is perfectly okay.',
      },
      {
        title: 'Do you experience period pain?',
        hint: 'There are no wrong answers.',
      },
      {
        title: 'How intense is the pain usually?',
        hint: 'Skip this if you prefer.',
      },
      {
        title: 'Where do you feel pain?',
        hint: 'Choose any that feel familiar.',
      },
      {
        title: 'Which symptoms do you experience?',
        hint: 'You can update this list whenever you like.',
      },
      {
        title: 'When did your last period start?',
        hint: 'A real start date helps build your cycle history.',
      },
    ],
    [],
  );

  const update = <K extends keyof ProfileValues>(
    key: K,
    value: ProfileValues[K],
  ) => {
    setValues(current => ({ ...current, [key]: value }));
  };

  const toggle = (
    key: 'pain_locations' | 'symptoms',
    value: string,
  ) => {
    const selected = new Set(values[key]);

    if (selected.has(value)) selected.delete(value);
    else selected.add(value);

    update(key, Array.from(selected));
  };

  const canContinue =
    step !== 6 || Boolean(startDate);

  const goNext = () => {
    setError('');

    if (step < steps.length - 1) {
      setStep(current => current + 1);
    }
  };

  const save = async () => {
    if (!startDate) return;

    if (endDate && endDate < startDate) {
      setError(
        'Your period end date needs to be on or after its start date.',
      );
      return;
    }

    if (endDate && endDate > today) {
      setError('Choose an end date that is today or earlier.');
      return;
    }

    setIsSaving(true);
    setError('');

    try {
      await onSave(values, {
        startDate,
        endDate: endDate || undefined,
      });
    } catch (saveError) {
      setError(
        saveError instanceof Error
          ? saveError.message
          : 'Your cycle could not be saved. Please try again.',
      );
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="cycle-theme fixed inset-0 z-50 overflow-y-auto px-4 py-6 sm:py-10">
      <CycleBackdrop />
      <div className="mx-auto flex min-h-full max-w-lg items-center">
        <GlassCard padding="p-5 sm:p-7" className="w-full">
          <div className="mb-5 flex items-center justify-between">
            <span className="rounded-full bg-white/70 px-3 py-1.5 font-body text-xs font-semibold text-deep-rose">
              {profile
                ? 'Cycle check-in'
                : 'Let’s get to know your cycle'}
            </span>

            {onCancel ? (
              <button
                onClick={onCancel}
                className="rounded-full px-3 py-1.5 font-body text-xs text-muted-mauve hover:bg-petal-blush/40"
              >
                Close
              </button>
            ) : null}
          </div>

          <div
            className="mb-4 h-2 overflow-hidden rounded-full bg-petal-blush/60"
            aria-label={`Step ${step + 1} of ${steps.length}`}
          >
            <motion.div
              className="h-full rounded-full gradient-peony"
              initial={false}
              animate={{
                width: `${((step + 1) / steps.length) * 100}%`,
              }}
            />
          </div>

          <div className="mb-5 flex items-center gap-3">
            <LunaMascot
              expression={step === 6 ? 'encourage' : 'wave'}
              size={68}
            />

            <div>
              <p className="mb-1 font-body text-xs font-semibold uppercase tracking-wide text-vivid-peony">
                A little about you · {step + 1}/{steps.length}
              </p>

              <h1 className="font-heading text-lg font-bold leading-snug text-dark-peony">
                {steps[step].title}
              </h1>

              <p className="mt-1 font-body text-xs leading-relaxed text-muted-mauve">
                {steps[step].hint}
              </p>
            </div>
          </div>

          <AnimatePresence mode="wait">
            <motion.div
              key={step}
              initial={{ opacity: 0, x: 12 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -12 }}
              transition={{ duration: 0.18 }}
              className="min-h-[250px] space-y-2.5"
            >
              {step === 0 && (
                <div className="space-y-3 pt-4">
                  <label className="block font-body text-xs font-semibold text-dark-peony">
                    Usual cycle length in days

                    <input
                      type="number"
                      min={21}
                      max={45}
                      value={values.usual_cycle_length ?? 30}
                      onChange={event => {
                        const number = Number(event.target.value);

                        update(
                          'usual_cycle_length',
                          number === 0 ? null : number,
                        );
                      }}
                      className="glass-input mt-2 w-full px-4 py-3 text-sm"
                    />
                  </label>

                  <p className="rounded-2xl bg-white/60 p-3 font-body text-xs leading-relaxed text-muted-mauve">
                    Most menstrual cycles are around 21–35 days, but
                    individual cycles can vary. Enter your usual
                    average if you know it.
                  </p>
                </div>
              )}

              {step === 1 && (
                <>
                  {periodOptions.map(option => (
                    <OptionButton
                      key={option.label}
                      selected={periodChoice === option.label}
                      onClick={() => {
                        setPeriodChoice(option.label);

                        update(
                          'usual_period_length',
                          option.label === 'More than 7'
                            ? Math.max(8, values.usual_period_length)
                            : option.value,
                        );
                      }}
                    >
                      {option.label}
                    </OptionButton>
                  ))}

                  {periodChoice === 'More than 7' && (
                    <label className="block pt-2 font-body text-xs font-semibold text-dark-peony">
                      Usual length in days

                      <input
                        type="number"
                        min={8}
                        max={20}
                        value={Math.max(8, values.usual_period_length)}
                        onChange={event =>
                          update(
                            'usual_period_length',
                            Math.min(
                              20,
                              Math.max(8, Number(event.target.value)),
                            ),
                          )
                        }
                        className="glass-input mt-1 w-full px-4 py-3 text-sm"
                      />
                    </label>
                  )}
                </>
              )}

              {step === 2 && (
                <div className="grid gap-3 pt-4 sm:grid-cols-3">
                  {(['yes', 'no', 'sometimes'] as const).map(
                    answer => (
                      <OptionButton
                        key={answer}
                        selected={values.pain_experience === answer}
                        onClick={() =>
                          update('pain_experience', answer)
                        }
                      >
                        {answer === 'yes'
                          ? 'Yes'
                          : answer === 'no'
                            ? 'No'
                            : 'Sometimes'}
                      </OptionButton>
                    ),
                  )}
                </div>
              )}

              {step === 3 && (
                <div className="pt-7">
                  <div className="mb-3 flex items-center justify-between font-body text-sm font-semibold text-dark-peony">
                    <span>Mild</span>
                    <span className="text-2xl text-deep-rose">
                      {values.pain_severity ?? '—'}
                      <span className="text-sm">/10</span>
                    </span>
                    <span>Strong</span>
                  </div>

                  <input
                    aria-label="Usual period pain severity from 1 to 10"
                    type="range"
                    min={1}
                    max={10}
                    value={values.pain_severity ?? 1}
                    onChange={event =>
                      update('pain_severity', Number(event.target.value))
                    }
                    className="w-full accent-vivid-peony"
                  />

                  <button
                    onClick={() => update('pain_severity', null)}
                    className="mt-5 text-sm font-medium text-muted-mauve underline"
                  >
                    Skip this question
                  </button>
                </div>
              )}

              {step === 4 && (
                <>
                  <div className="grid grid-cols-2 gap-2">
                    {painLocations.map(location => (
                      <OptionButton
                        key={location}
                        selected={values.pain_locations.includes(location)}
                        onClick={() =>
                          toggle('pain_locations', location)
                        }
                      >
                        {location}
                      </OptionButton>
                    ))}
                  </div>

                  {values.pain_locations.includes('Other') && (
                    <input
                      aria-label="Other pain location"
                      value={values.pain_other ?? ''}
                      onChange={event =>
                        update('pain_other', event.target.value)
                      }
                      placeholder="Tell us where (optional)"
                      className="glass-input w-full px-4 py-3 text-sm"
                    />
                  )}

                  <button
                    onClick={() => {
                      update('pain_locations', []);
                      update('pain_other', '');
                    }}
                    className="pt-2 text-sm font-medium text-muted-mauve underline"
                  >
                    Skip this question
                  </button>
                </>
              )}

              {step === 5 && (
                <>
                  <div className="grid grid-cols-2 gap-2">
                    {symptomOptions.map(symptom => (
                      <OptionButton
                        key={symptom}
                        selected={values.symptoms.includes(symptom)}
                        onClick={() => toggle('symptoms', symptom)}
                      >
                        {symptom}
                      </OptionButton>
                    ))}
                  </div>

                  {values.symptoms.includes('Other') && (
                    <input
                      aria-label="Other period symptom"
                      value={values.symptoms_other ?? ''}
                      onChange={event =>
                        update('symptoms_other', event.target.value)
                      }
                      placeholder="Tell us what you notice (optional)"
                      className="glass-input w-full px-4 py-3 text-sm"
                    />
                  )}

                  <button
                    onClick={() => {
                      update('symptoms', []);
                      update('symptoms_other', '');
                    }}
                    className="pt-2 text-sm font-medium text-muted-mauve underline"
                  >
                    Skip this question
                  </button>
                </>
              )}

              {step === 6 && (
                <div className="space-y-3 pt-1">
                  <label className="block font-body text-xs font-semibold text-dark-peony">
                    Last period start date

                    <input
                      required
                      type="date"
                      max={today}
                      value={startDate}
                      onChange={event => {
                        setStartDate(event.target.value);

                        if (
                          endDate &&
                          event.target.value &&
                          endDate < event.target.value
                        ) {
                          setEndDate('');
                        }
                      }}
                      className="glass-input mt-1 w-full px-4 py-3 text-sm"
                    />
                  </label>

                  <label className="block font-body text-xs font-semibold text-dark-peony">
                    Last period end date{' '}
                    <span className="font-normal text-muted-mauve">
                      (if known)
                    </span>

                    <input
                      type="date"
                      min={startDate || undefined}
                      max={today}
                      value={endDate}
                      onChange={event => setEndDate(event.target.value)}
                      className="glass-input mt-1 w-full px-4 py-3 text-sm"
                    />
                  </label>

                  {startDate ? (
                    <div className="rounded-2xl bg-white/60 p-3 font-body text-xs leading-relaxed text-muted-mauve">
                      <Sparkles
                        size={14}
                        className="mr-1 inline text-vivid-peony"
                      />
                      Preview: period started{' '}
                      {new Date(`${startDate}T00:00:00`).toLocaleDateString()}
                      {' '}· usual cycle {values.usual_cycle_length} days
                      · usual period {values.usual_period_length} days.
                    </div>
                  ) : null}
                </div>
              )}
            </motion.div>
          </AnimatePresence>

          {error ? (
            <p
              role="alert"
              className="mt-3 rounded-xl bg-red-50 px-3 py-2 font-body text-xs text-red-800"
            >
              {error}
            </p>
          ) : null}

          <div className="mt-5 flex items-center gap-2">
            {step > 0 ? (
              <GlassButton
                variant="secondary"
                onClick={() => {
                  setError('');
                  setStep(current => current - 1);
                }}
                leftIcon={<ChevronLeft size={16} />}
              >
                Back
              </GlassButton>
            ) : null}

            {step < steps.length - 1 ? (
              <GlassButton
                variant="primary"
                fullWidth
                onClick={goNext}
                disabled={
                  !canContinue ||
                  (step === 0 &&
                    (!values.usual_cycle_length ||
                      values.usual_cycle_length < 21 ||
                      values.usual_cycle_length > 45))
                }
                rightIcon={<ChevronRight size={16} />}
              >
                Continue
              </GlassButton>
            ) : (
              <GlassButton
                variant="primary"
                fullWidth
                isLoading={isSaving}
                onClick={save}
                disabled={!startDate}
              >
                Save My Cycle <Check size={16} />
              </GlassButton>
            )}
          </div>

          {step > 0 && step < 6 ? (
            <button
              onClick={goNext}
              className="mt-3 w-full text-center font-body text-xs font-medium text-muted-mauve underline"
            >
              Skip optional question
            </button>
          ) : null}

          <p className="mt-4 text-center font-body text-[10px] leading-relaxed text-muted-mauve">
            Your cycle details are private. Predictions are estimates,
            not medical advice.
          </p>
        </GlassCard>
      </div>
    </div>
  );
}
