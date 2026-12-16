import {
  addDays as dateFnsAddDays,
  addMonths,
  differenceInCalendarDays,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  isAfter,
  isBefore,
  isSameDay,
  isToday,
  parseISO,
  startOfMonth,
  startOfWeek,
  subMonths,
} from 'date-fns';
import type { CyclePrediction, CycleRegularity, MenstrualCycle } from '@/types/common';

/** Parse a database date as local calendar midnight instead of UTC midnight. */
export function parseCycleDate(value: string): Date {
  const [year, month, day] = value.slice(0, 10).split('-').map(Number);
  return new Date(year, month - 1, day);
}

export function cycleDateKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

export function addCycleDays(value: string, amount: number): string {
  const date = parseCycleDate(value);
  date.setDate(date.getDate() + amount);
  return cycleDateKey(date);
}

export function daysBetweenCycleDates(start: string, end: string): number {
  const dayNumber = (value: string) => {
    const [year, month, day] = value.slice(0, 10).split('-').map(Number);
    return Date.UTC(year, month - 1, day) / 86_400_000;
  };
  return dayNumber(end) - dayNumber(start);
}

function sortedCycles(cycles: MenstrualCycle[]): MenstrualCycle[] {
  return [...cycles].sort((a, b) => a.start_date.localeCompare(b.start_date));
}

export function calculateAverageCycleLength(cycles: MenstrualCycle[], recentIntervals = 6): number | null {
  const ordered = sortedCycles(cycles);
  const intervals: number[] = [];
  for (let index = 1; index < ordered.length; index += 1) {
    const interval = daysBetweenCycleDates(ordered[index - 1].start_date, ordered[index].start_date);
    if (interval >= 10 && interval <= 90) intervals.push(interval);
  }
  const recent = intervals.slice(-recentIntervals);
  return recent.length ? Math.round(recent.reduce((sum, value) => sum + value, 0) / recent.length) : null;
}

export function calculateAveragePeriodDuration(cycles: MenstrualCycle[], fallback = 5): number {
  const durations = sortedCycles(cycles)
    .map(cycle => cycle.end_date
      ? daysBetweenCycleDates(cycle.start_date, cycle.end_date) + 1
      : cycle.period_duration)
    .filter((duration): duration is number => typeof duration === 'number' && duration >= 1 && duration <= 20);
  if (!durations.length) return fallback;
  return Math.round(durations.reduce((sum, value) => sum + value, 0) / durations.length);
}

export function calculateCyclePrediction(
  cycles: MenstrualCycle[],
  usualCycleLength?: number | null,
  usualPeriodLength = 5,
  regularity: CycleRegularity = 'unknown',
): CyclePrediction | null {
  if (!cycles.length) return null;
  const ordered = sortedCycles(cycles);
  const latest = ordered[ordered.length - 1];
  const intervals = calculateAverageCycleLength(ordered);
  const cycleLength = intervals ?? usualCycleLength ?? null;
  if (!cycleLength || cycleLength < 10 || cycleLength > 90) return null;

  const predictedStart = addCycleDays(latest.start_date, cycleLength);
  const periodLength = calculateAveragePeriodDuration(ordered, usualPeriodLength);
  const ovulation = addCycleDays(predictedStart, -14);
  const confidenceBase = intervals === null ? 0.4 : ordered.length >= 4 ? 0.78 : 0.62;

  return {
    id: 'current-estimate',
    user_id: latest.user_id,
    predicted_start: predictedStart,
    predicted_end: addCycleDays(predictedStart, periodLength - 1),
    predicted_fertile_start: addCycleDays(ovulation, -5),
    predicted_fertile_end: addCycleDays(ovulation, 1),
    predicted_ovulation: ovulation,
    confidence: regularity === 'irregular' ? confidenceBase * 0.75 : confidenceBase,
    calculated_at: new Date().toISOString(),
  };
}

/** Backward-compatible helper for existing callers that already computed averages. */
export function predictNextCycle(
  cycles: MenstrualCycle[],
  avgCycleLength?: number,
  avgPeriodDuration?: number,
): CyclePrediction | null {
  return calculateCyclePrediction(cycles, avgCycleLength, avgPeriodDuration ?? 5);
}

export type CyclePhase = 'menstruation' | 'follicular' | 'ovulation' | 'luteal';

export function getCurrentCyclePhase(cycleDay: number, cycleLength = 28): CyclePhase {
  if (cycleDay <= 5) return 'menstruation';
  if (cycleDay <= Math.round(cycleLength * 0.43)) return 'follicular';
  if (cycleDay <= Math.round(cycleLength * 0.57)) return 'ovulation';
  return 'luteal';
}

export const phaseInfo: Record<CyclePhase, { label: string; emoji: string; description: string; color: string }> = {
  menstruation: { label: 'Menstruation', emoji: '🌙', description: 'Your period is here. Rest, stay warm, and be gentle with yourself.', color: '#D84080' },
  follicular: { label: 'Follicular', emoji: '🌱', description: 'Energy rising. Make space for whatever feels good to you.', color: '#B23C59' },
  ovulation: { label: 'Ovulation', emoji: '✨', description: 'Your cycle is around its middle phase. Everyone experiences it differently.', color: '#F070A8' },
  luteal: { label: 'Luteal', emoji: '🌸', description: 'Winding down. Some people notice PMS symptoms. Self-care is key.', color: '#B175A5' },
};

export interface CalendarDay {
  date: Date;
  isPeriod: boolean;
  isPredictedPeriod: boolean;
  isFertile: boolean;
  isOvulation: boolean;
  isToday: boolean;
  hasSymptoms: boolean;
  isCurrentMonth: boolean;
}

export function buildCalendarMonth(
  viewDate: Date,
  periodDays: Set<string>,
  prediction: CyclePrediction | null,
  symptomDays: Set<string>,
): CalendarDay[] {
  const start = startOfWeek(startOfMonth(viewDate), { weekStartsOn: 1 });
  const end = endOfWeek(endOfMonth(viewDate), { weekStartsOn: 1 });
  const days = eachDayOfInterval({ start, end });
  const predStart = prediction ? parseCycleDate(prediction.predicted_start) : null;
  const predEnd = prediction ? parseCycleDate(prediction.predicted_end) : null;
  const fertileStart = prediction?.predicted_fertile_start ? parseCycleDate(prediction.predicted_fertile_start) : null;
  const fertileEnd = prediction?.predicted_fertile_end ? parseCycleDate(prediction.predicted_fertile_end) : null;
  const ovulation = prediction?.predicted_ovulation ? parseCycleDate(prediction.predicted_ovulation) : null;

  return days.map(date => {
    const key = cycleDateKey(date);
    const isPredictedPeriod = !periodDays.has(key) && !!predStart && !!predEnd
      && (isSameDay(date, predStart) || (isAfter(date, predStart) && isBefore(date, predEnd)) || isSameDay(date, predEnd));
    const isFertile = !!fertileStart && !!fertileEnd
      && (isSameDay(date, fertileStart) || (isAfter(date, fertileStart) && isBefore(date, fertileEnd)) || isSameDay(date, fertileEnd));

    return {
      date,
      isPeriod: periodDays.has(key),
      isPredictedPeriod,
      isFertile,
      isOvulation: !!ovulation && isSameDay(date, ovulation),
      isToday: isToday(date),
      hasSymptoms: symptomDays.has(key),
      isCurrentMonth: date.getMonth() === viewDate.getMonth(),
    };
  });
}

export { addMonths, subMonths, dateFnsAddDays, differenceInCalendarDays, format, parseISO };
