import { useEffect, useState } from 'react';
import { format } from 'date-fns';
import { GlassBottomSheet } from '@/components/glass/GlassBottomSheet';
import { GlassButton } from '@/components/glass/GlassButton';
import { GlassCard } from '@/components/glass/GlassCard';
import { LunaMascot } from '@/components/mascot/LunaMascot';
import { daysBetweenCycleDates, parseCycleDate } from '@/lib/calculations/cycleCalc';
import type { FlowIntensity, PeriodLog } from '@/types/common';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  onSave?: (data: LogData) => Promise<void> | void;
  onSetReminder?: () => Promise<void> | void;
  initialDate?: string;
  initialEndDate?: string;
  initialLog?: PeriodLog;
  estimatedStartDate?: string;
  remindersEnabled?: boolean;
  reminderDescription?: string;
  isEditing?: boolean;
  title?: string;
}

export interface LogData {
  startDate: string;
  endDate?: string;
  flow?: FlowIntensity;
  pain?: number;
  symptoms: string[];
  energy?: number;
  sleepHours?: number;
  notes?: string;
}

const flowOptions: { value: FlowIntensity; label: string; emoji: string; color: string }[] = [
  { value: 'spotting', label: 'Spotting', emoji: '•', color: 'from-blush-mist to-pale-pink' },
  { value: 'light', label: 'Light', emoji: '◦', color: 'from-soft-pink-rose to-peony-coral' },
  { value: 'medium', label: 'Medium', emoji: '●', color: 'from-vivid-peony to-peony-red' },
  { value: 'heavy', label: 'Heavy', emoji: '⬤', color: 'from-deep-rose to-dark-peony' },
];

const symptomOptions = [
  { id: 'cramps', label: 'Cramps', emoji: '😣' },
  { id: 'headache', label: 'Headache', emoji: '🤕' },
  { id: 'bloating', label: 'Bloating', emoji: '😤' },
  { id: 'back-pain', label: 'Back Pain', emoji: '😬' },
  { id: 'fatigue', label: 'Fatigue', emoji: '😪' },
  { id: 'acne', label: 'Acne', emoji: '😞' },
  { id: 'breast-tender', label: 'Breast Tenderness', emoji: '💔' },
  { id: 'nausea', label: 'Nausea', emoji: '🤢' },
  { id: 'mood-changes', label: 'Mood Changes', emoji: '🎭' },
];

export function LogPeriodSheet({
  isOpen, onClose, onSave, onSetReminder, initialDate, initialEndDate, initialLog,
  estimatedStartDate, remindersEnabled = false, reminderDescription, isEditing = false, title = 'Log a period',
}: Props) {
  const today = format(new Date(), 'yyyy-MM-dd');
  const [startDate, setStartDate] = useState(initialDate ?? today);
  const [endDate, setEndDate] = useState(initialEndDate ?? '');
  const [flow, setFlow] = useState<FlowIntensity | null>(initialLog?.flow_intensity ?? null);
  const [pain, setPain] = useState(initialLog?.pain_intensity ?? 0);
  const [symptoms, setSymptoms] = useState<Set<string>>(new Set(initialLog?.symptoms ?? []));
  const [energy, setEnergy] = useState(initialLog?.energy_level ?? 3);
  const [notes, setNotes] = useState(initialLog?.notes ?? '');
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState('');
  const [hasStarted, setHasStarted] = useState<boolean | null>(null);
  const [hasEnded, setHasEnded] = useState<boolean | null>(initialEndDate ? true : null);
  const [reminderSaved, setReminderSaved] = useState(false);
  const estimateDaysAway = estimatedStartDate ? daysBetweenCycleDates(today, estimatedStartDate) : null;
  const canSetReminder = estimateDaysAway !== null && estimateDaysAway > 0;

  useEffect(() => {
    if (!isOpen) return;
    setStartDate(initialDate ?? today);
    setEndDate(initialEndDate ?? '');
    setFlow(initialLog?.flow_intensity ?? null);
    setPain(initialLog?.pain_intensity ?? 0);
    setSymptoms(new Set(initialLog?.symptoms ?? []));
    setEnergy(initialLog?.energy_level ?? 3);
    setNotes(initialLog?.notes ?? '');
    setError('');
    setHasStarted(isEditing ? true : null);
    setHasEnded(initialEndDate ? true : null);
    setReminderSaved(false);
  }, [initialDate, initialEndDate, initialLog, isEditing, isOpen, today]);

  const toggleSymptom = (id: string) => {
    setSymptoms(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleSave = async () => {
    if (!startDate) {
      setError('Choose the date your period started.');
      return;
    }
    if (hasEnded === null) {
      setError('Let us know whether your period has ended.');
      return;
    }
    if (startDate > today) {
      setError('Choose a start date that is today or earlier.');
      return;
    }
    if (endDate && (endDate < startDate || endDate > today)) {
      setError('The end date must be on or after the start date and no later than today.');
      return;
    }
    setIsSaving(true);
    setError('');
    const data: LogData = {
      startDate,
      endDate: hasEnded && endDate ? endDate : undefined,
      flow: flow ?? undefined,
      pain,
      symptoms: Array.from(symptoms),
      energy,
      notes,
    };
    try {
      await onSave?.(data);
      onClose();
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Your period could not be saved. Please try again.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleSetReminder = async () => {
    if (!onSetReminder) return;
    setIsSaving(true);
    setError('');
    try {
      await onSetReminder();
      setReminderSaved(true);
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Your reminder could not be saved. Please try again.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <GlassBottomSheet isOpen={isOpen} onClose={onClose} title={title} snapHeight="full">
      <div className="flex flex-col gap-5 pb-6">

        {!isEditing && hasStarted === null ? <>
          <GlassCard padding="p-5" className="border-petal-blush/60 bg-white/75">
            <div className="flex items-center gap-4">
              <LunaMascot expression="wave" size={76} />
              <div><h3 className="font-heading text-lg font-bold text-dark-peony">Have you started your period?</h3><p className="mt-1 font-body text-sm leading-relaxed text-muted-mauve">We’ll only add a confirmed period after you tell us it has started.</p></div>
            </div>
          </GlassCard>
          <div className="grid gap-3 sm:grid-cols-2">
            <GlassButton variant="primary" size="lg" fullWidth onClick={() => setHasStarted(true)}>Yes, my period has started</GlassButton>
            <GlassButton variant="secondary" size="lg" fullWidth onClick={() => setHasStarted(false)}>No, not yet</GlassButton>
          </div>
        </> : null}

        {!isEditing && hasStarted === false ? <>
          <GlassCard padding="p-5" className="border-petal-blush/60 bg-white/75">
            <div className="flex items-start gap-4">
              <LunaMascot expression="calm" size={68} />
              <div>
                <h3 className="font-heading text-lg font-bold text-dark-peony">No period entry will be added</h3>
                {estimatedStartDate && estimateDaysAway !== null
                  ? <p className="mt-2 font-body text-sm leading-relaxed text-muted-mauve">{estimateDaysAway > 0
                    ? <>Your next period is estimated for <strong className="text-dark-peony">{format(parseCycleDate(estimatedStartDate), 'MMMM d, yyyy')}</strong>.</>
                    : estimateDaysAway === 0
                      ? <>Your period is estimated for <strong className="text-dark-peony">today</strong>.</>
                      : <>Your period was estimated for <strong className="text-dark-peony">{format(parseCycleDate(estimatedStartDate), 'MMMM d, yyyy')}</strong>, {Math.abs(estimateDaysAway)} day{Math.abs(estimateDaysAway) === 1 ? '' : 's'} ago.</>} This is only an estimate; it does not change your actual cycle history.</p>
                  : <p className="mt-2 font-body text-sm leading-relaxed text-muted-mauve">There isn’t an upcoming estimate yet. Your cycle history or usual cycle length can help create one.</p>}
                {estimateDaysAway !== null && estimateDaysAway <= 0
                  ? <p className="mt-2 font-body text-xs leading-relaxed text-muted-mauve">The estimate has arrived, so there isn’t a future date to schedule a reminder for. Period estimates can vary.</p>
                  : null}
                {canSetReminder ? <p className="mt-2 font-body text-xs leading-relaxed text-muted-mauve">{remindersEnabled
                  ? 'Your in-app period reminders are already on.'
                  : reminderDescription ?? 'You can turn on an in-app reminder for this estimate.'}</p> : null}
              </div>
            </div>
          </GlassCard>
          {canSetReminder && estimatedStartDate && onSetReminder ? <GlassButton variant={reminderSaved || remindersEnabled ? 'secondary' : 'primary'} size="lg" fullWidth isLoading={isSaving} disabled={reminderSaved || remindersEnabled} onClick={handleSetReminder}>
            {reminderSaved ? 'Reminder saved ✓' : remindersEnabled ? 'Period reminders are on ✓' : 'Remind me about this estimate'}
          </GlassButton> : null}
          <button type="button" onClick={() => setHasStarted(true)} className="rounded-full px-3 py-2 font-body text-sm font-semibold text-deep-rose hover:bg-petal-blush/40">Actually, my period has started</button>
          <GlassButton variant="secondary" size="md" fullWidth onClick={onClose}>Back to my cycle</GlassButton>
        </> : null}

        {(isEditing || hasStarted === true) ? <>
        {!isEditing ? <div className="flex items-center justify-between gap-3 rounded-xl bg-petal-blush/35 px-3 py-2.5">
          <p className="font-body text-sm font-semibold text-dark-peony">Your period has started</p>
          <button type="button" onClick={() => setHasStarted(false)} className="rounded-full px-3 py-1.5 font-body text-xs font-semibold text-deep-rose hover:bg-white/70">Not yet</button>
        </div> : null}

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="font-body text-xs font-semibold text-dark-peony">Period start
            <input type="date" max={today} value={startDate} onChange={event => {
              setStartDate(event.target.value);
              if (endDate && event.target.value && endDate < event.target.value) setEndDate('');
            }} className="glass-input mt-1 w-full px-3 py-2.5 text-sm" />
          </label>
        </div>

        <div className="rounded-2xl bg-petal-blush/30 p-4">
          <p className="mb-3 font-body text-sm font-semibold text-dark-peony">Has your period ended?</p>
          <div className="grid grid-cols-2 gap-2">
            {[{ value: true, label: 'Yes, it has ended' }, { value: false, label: 'No, not yet' }].map(option => <button key={option.label} type="button" aria-pressed={hasEnded === option.value}
              onClick={() => { setHasEnded(option.value); if (!option.value) setEndDate(''); }}
              className={`min-h-11 rounded-xl border px-3 py-2 font-body text-sm font-semibold transition ${hasEnded === option.value ? 'border-vivid-peony bg-white text-dark-peony shadow-soft' : 'border-petal-blush/60 bg-white/50 text-muted-mauve hover:bg-white/80'}`}>
              {option.label}
            </button>)}
          </div>
          {hasEnded === true ? <label className="mt-3 block font-body text-xs font-semibold text-dark-peony">Period end date <span className="font-normal text-muted-mauve">(if you know it)</span>
            <input type="date" min={startDate || undefined} max={today} value={endDate} onChange={event => setEndDate(event.target.value)} className="glass-input mt-1 w-full px-3 py-3 text-sm" />
          </label> : null}
          {hasEnded === false ? <p className="mt-2 font-body text-xs leading-relaxed text-muted-mauve">We’ll save the start date and leave the end date open. You can add it later.</p> : null}
        </div>

        {/* Flow */}
        <div>
          <p className="font-heading font-600 text-sm text-dark-peony mb-2">Flow</p>
          <div className="grid grid-cols-4 gap-2">
            {flowOptions.map(opt => (
              <button
                key={opt.value}
                onClick={() => setFlow(opt.value === flow ? null : opt.value)}
                className={`flex flex-col items-center gap-1.5 p-3 rounded-2xl border transition-all ${
                  flow === opt.value
                    ? `bg-gradient-to-b ${opt.color} text-white border-transparent shadow-soft`
                    : 'border-petal-blush/50 text-muted-mauve hover:bg-petal-blush/30'
                }`}
              >
                <span className="text-lg leading-none">{opt.emoji}</span>
                <span className="text-[11px] font-body font-medium leading-none">{opt.label}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Pain */}
        <div>
          <div className="flex justify-between items-center mb-2">
            <p className="font-heading font-600 text-sm text-dark-peony">Pain Level</p>
            <span className="font-body text-sm font-semibold text-deep-rose">{pain}/10</span>
          </div>
          <input
            type="range"
            min={0}
            max={10}
            value={pain}
            onChange={e => setPain(Number(e.target.value))}
            className="w-full h-2 appearance-none rounded-full cursor-pointer"
            style={{
              background: `linear-gradient(90deg, #780830 0%, #D84080 ${pain * 10}%, rgba(252,212,230,0.6) ${pain * 10}%)`,
            }}
          />
          <div className="flex justify-between mt-1">
            <span className="text-[10px] font-body text-muted-mauve">None</span>
            <span className="text-[10px] font-body text-muted-mauve">Severe</span>
          </div>
          {pain >= 7 && (
            <GlassCard padding="p-3" className="mt-2 border-emergency/30 bg-emergency/5">
              <p className="font-body text-xs text-emergency leading-relaxed">
                ⚠️ Severe pain (7+) that is unusual or debilitating warrants professional assessment. Please consult a healthcare provider.
              </p>
            </GlassCard>
          )}
        </div>

        {/* Symptoms */}
        <div>
          <p className="font-heading font-600 text-sm text-dark-peony mb-2">Symptoms</p>
          <div className="grid grid-cols-3 gap-2">
            {symptomOptions.map(s => (
              <button
                key={s.id}
                onClick={() => toggleSymptom(s.id)}
                className={`flex flex-col items-center gap-1.5 p-3 rounded-2xl border transition-all ${
                  symptoms.has(s.id)
                    ? 'bg-petal-blush border-peony-red/50 text-dark-peony shadow-soft'
                    : 'border-petal-blush/40 text-muted-mauve hover:bg-petal-blush/30'
                }`}
              >
                <span className="text-xl">{s.emoji}</span>
                <span className="text-[11px] font-body font-medium leading-tight text-center">{s.label}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Energy */}
        <div>
          <p className="font-heading font-600 text-sm text-dark-peony mb-2">Energy Level</p>
          <div className="flex gap-2">
            {[1, 2, 3, 4, 5].map(e => (
              <button
                key={e}
                onClick={() => setEnergy(e)}
                className={`flex-1 py-2.5 rounded-xl border text-sm font-semibold transition-all ${
                  energy === e
                    ? 'gradient-peony text-white border-transparent shadow-soft'
                    : 'border-petal-blush/50 text-muted-mauve hover:bg-petal-blush/30'
                }`}
              >
                {['😴', '😪', '😐', '🙂', '⚡'][e - 1]}
              </button>
            ))}
          </div>
        </div>

        {/* Notes */}
        <div>
          <p className="font-heading font-600 text-sm text-dark-peony mb-2">Notes (optional)</p>
          <textarea
            value={notes}
            onChange={e => setNotes(e.target.value)}
            placeholder="Anything else you'd like to note…"
            rows={3}
            className="glass-input w-full px-4 py-3 text-sm font-body text-dark-peony placeholder-muted-mauve/60 focus:outline-none focus:ring-2 focus:ring-peony-red/40 resize-none"
          />
        </div>

        {error ? <p role="alert" className="rounded-xl bg-red-50 px-3 py-2 font-body text-xs text-red-800">{error}</p> : null}
        <GlassButton variant="primary" size="lg" fullWidth isLoading={isSaving} onClick={handleSave}>
          Save confirmed period ✓
        </GlassButton>
        </> : null}
      </div>
    </GlassBottomSheet>
  );
}
