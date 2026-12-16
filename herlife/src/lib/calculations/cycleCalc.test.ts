import { describe, expect, it } from 'vitest';
import type { MenstrualCycle } from '@/types/common';
import {
  addCycleDays,
  buildCalendarMonth,
  calculateAverageCycleLength,
  calculateCyclePrediction,
  daysBetweenCycleDates,
  parseCycleDate,
} from './cycleCalc';

function cycle(id: string, startDate: string): MenstrualCycle {
  return {
    id,
    user_id: 'test-user',
    start_date: startDate,
    end_date: addCycleDays(startDate, 4),
    period_duration: 5,
    regularity: 'regular',
    created_at: `${startDate}T00:00:00.000Z`,
  };
}

describe('menstrual cycle date calculations', () => {
  it('adds calendar days across month boundaries without timezone drift', () => {
    expect(addCycleDays('2026-01-31', 28)).toBe('2026-02-28');
    expect(addCycleDays('2024-02-27', 2)).toBe('2024-02-29');
    expect(daysBetweenCycleDates('2026-03-08', '2026-03-09')).toBe(1);
    expect(parseCycleDate('2026-12-02').getDate()).toBe(2);
  });

  it('uses recent actual intervals instead of assuming a 28-day cycle', () => {
    const cycles = [cycle('a', '2026-01-01'), cycle('b', '2026-01-29'), cycle('c', '2026-02-28')];
    expect(calculateAverageCycleLength(cycles)).toBe(29);
    expect(calculateCyclePrediction(cycles, 28)?.predicted_start).toBe('2026-03-29');
  });

  it('uses the reported cycle length when there is not yet enough history', () => {
    expect(calculateCyclePrediction([cycle('a', '2026-01-31')], 30, 5)?.predicted_start).toBe('2026-03-02');
  });

  it('does not invent a prediction for an irregular cycle with no usable history', () => {
    expect(calculateCyclePrediction([cycle('a', '2026-01-01')], null, 5, 'irregular')).toBeNull();
    const cycles = [cycle('a', '2026-01-01'), cycle('b', '2026-01-30'), cycle('c', '2026-02-28')];
    expect(calculateCyclePrediction(cycles, null, 5, 'irregular')?.predicted_start).toBe('2026-03-29');
  });

  it('keeps confirmed and estimated calendar days separate', () => {
    const prediction = {
      id: 'estimate',
      user_id: 'test-user',
      predicted_start: '2026-01-20',
      predicted_end: '2026-01-24',
      predicted_fertile_start: '2026-01-06',
      predicted_fertile_end: '2026-01-12',
      predicted_ovulation: '2026-01-11',
      confidence: 0.6,
      calculated_at: '2026-01-01T00:00:00.000Z',
    };
    const calendar = buildCalendarMonth(new Date(2026, 0, 1), new Set(['2026-01-02']), prediction, new Set());
    expect(calendar.find(day => day.date.getDate() === 2 && day.isCurrentMonth)?.isPeriod).toBe(true);
    expect(calendar.find(day => day.date.getDate() === 20 && day.isCurrentMonth)?.isPredictedPeriod).toBe(true);
    expect(calendar.find(day => day.date.getDate() === 11 && day.isCurrentMonth)?.isOvulation).toBe(true);
    expect(calendar.find(day => day.date.getDate() === 8 && day.isCurrentMonth)?.isFertile).toBe(true);
  });
});
