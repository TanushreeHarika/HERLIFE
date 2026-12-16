import { useMemo, useState } from 'react';
import { format } from 'date-fns';
import { CalendarDays, ChevronLeft, ChevronRight, CircleHelp, Pencil, Plus } from 'lucide-react';
import { GlassButton } from '@/components/glass/GlassButton';
import { GlassCard } from '@/components/glass/GlassCard';
import { buildCalendarMonth, cycleDateKey, parseCycleDate, subMonths, addMonths, daysBetweenCycleDates, format as formatDate, type CalendarDay } from '@/lib/calculations/cycleCalc';
import type { CyclePrediction, MenstrualCycle, MenstrualProfile, PeriodLog } from '@/types/common';

interface Props {
  profile: MenstrualProfile | null;
  cycles: MenstrualCycle[];
  logs: PeriodLog[];
  prediction: CyclePrediction | null;
  onRecordPeriod: (date: string) => void;
  onEditPeriod: (cycle: MenstrualCycle) => void;
  onSetUpCycle: () => void;
}

function CalendarDateButton({ day, selected, onClick }: { day: CalendarDay; selected: boolean; onClick: () => void }) {
  const classes = [
    'relative mx-auto flex h-12 w-12 items-center justify-center rounded-full font-body text-sm transition sm:h-14 sm:w-14',
    !day.isCurrentMonth ? 'text-[#C6AAB9]' : 'text-[#54233D] hover:bg-[#FFF1F6]',
    day.isPeriod ? 'calendar-cell-period font-bold' : '',
    !day.isPeriod && day.isPredictedPeriod ? 'calendar-cell-predicted' : '',
    !day.isPeriod && !day.isPredictedPeriod && day.isOvulation ? 'calendar-cell-ovulation' : '',
    !day.isPeriod && !day.isPredictedPeriod && !day.isOvulation && day.isFertile ? 'calendar-cell-fertile' : '',
    day.isToday ? 'calendar-cell-today' : '',
    selected ? 'ring-2 ring-[#54233D] ring-offset-2 ring-offset-white' : '',
  ].filter(Boolean).join(' ');

  return (
    <button type="button" onClick={onClick} aria-pressed={selected}
      aria-label={`${formatDate(day.date, 'EEEE, MMMM d')}${day.isPeriod ? ', confirmed period' : ''}${day.isPredictedPeriod ? ', estimated period' : ''}${day.isFertile ? ', estimated fertile window' : ''}${day.isOvulation ? ', estimated ovulation' : ''}${day.isToday ? ', today' : ''}`}
      className={classes}>
      <span>{formatDate(day.date, 'd')}</span>
      {day.hasSymptoms && <span className="absolute bottom-1.5 h-1 w-1 rounded-full bg-[#A71959]" aria-hidden="true" />}
    </button>
  );
}

function actualPeriodDays(cycles: MenstrualCycle[]) {
  const days = new Set<string>();
  cycles.forEach(cycle => {
    const start = parseCycleDate(cycle.start_date);
    const end = parseCycleDate(cycle.end_date ?? cycle.start_date);
    for (const cursor = new Date(start); cursor <= end; cursor.setDate(cursor.getDate() + 1)) days.add(cycleDateKey(cursor));
  });
  return days;
}

function cycleForDate(cycles: MenstrualCycle[], date: string) {
  return cycles.find(cycle => date >= cycle.start_date && date <= (cycle.end_date ?? cycle.start_date));
}

export function CycleCalendar({ profile, cycles, logs, prediction, onRecordPeriod, onEditPeriod, onSetUpCycle }: Props) {
  const [viewDate, setViewDate] = useState(new Date());
  const [selectedDate, setSelectedDate] = useState(new Date());
  const selectedKey = cycleDateKey(selectedDate);
  const periodDays = useMemo(() => actualPeriodDays(cycles), [cycles]);
  const symptomDays = useMemo(() => new Set(logs.filter(log => log.symptoms?.length).map(log => log.log_date)), [logs]);
  const calendarDays = useMemo(() => buildCalendarMonth(viewDate, periodDays, prediction, symptomDays), [viewDate, periodDays, prediction, symptomDays]);
  const actualCycle = cycleForDate(cycles, selectedKey);
  const selectedIsActual = periodDays.has(selectedKey);
  const selectedIsPredicted = Boolean(prediction && selectedKey >= prediction.predicted_start && selectedKey <= prediction.predicted_end && !selectedIsActual);
  const selectedIsFertile = Boolean(prediction?.predicted_fertile_start && prediction.predicted_fertile_end
    && selectedKey >= prediction.predicted_fertile_start && selectedKey <= prediction.predicted_fertile_end);
  const selectedIsOvulation = Boolean(prediction?.predicted_ovulation === selectedKey);
  const selectedHasSymptoms = symptomDays.has(selectedKey);
  const orderedHistory = [...cycles].sort((a, b) => b.start_date.localeCompare(a.start_date));

  return (
    <div className="flex flex-col gap-5 sm:gap-6">
      {!profile && cycles.length === 0 && (
        <GlassCard padding="p-5 sm:p-6" className="border-[#F2D8E4] bg-white/85">
          <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
            <div><h2 className="font-heading text-lg font-bold text-[#54233D]">Your calendar is ready when you are</h2><p className="mt-1 font-body text-sm text-[#9B748D]">Set up your cycle to see personal estimates here. Actual dates are always shown separately.</p></div>
            <GlassButton variant="primary" size="md" onClick={onSetUpCycle}>Set up my cycle</GlassButton>
          </div>
        </GlassCard>
      )}

      <GlassCard id="cycle-calendar" padding="p-4 sm:p-6" className="dashboard-surface">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#FCE1EC] text-[#C43175]"><CalendarDays size={22} /></span>
            <div><h2 className="font-heading text-lg font-bold text-[#54233D]">Cycle calendar</h2><p className="font-body text-xs text-[#9B748D]">Tap any date to see what’s recorded</p></div>
          </div>
          <div className="flex items-center gap-2 rounded-full bg-[#FFF6F9] p-1">
            <button type="button" aria-label="Previous month" onClick={() => setViewDate(date => subMonths(date, 1))} className="rounded-full p-2.5 text-[#95627D] transition hover:bg-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#E83E8C]"><ChevronLeft size={20} /></button>
            <p className="min-w-[128px] text-center font-heading text-sm font-bold text-[#54233D]">{format(viewDate, 'MMMM yyyy')}</p>
            <button type="button" aria-label="Next month" onClick={() => setViewDate(date => addMonths(date, 1))} className="rounded-full p-2.5 text-[#95627D] transition hover:bg-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#E83E8C]"><ChevronRight size={20} /></button>
          </div>
        </div>

        <div className="mb-1 grid grid-cols-7 border-b border-[#F2E5EB] pb-2" aria-hidden="true">
          {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(day => <span key={day} className="py-1 text-center font-body text-xs font-semibold text-[#A77B93]">{day}</span>)}
        </div>
        <div className="grid grid-cols-7 gap-y-1 sm:gap-y-2">
          {calendarDays.map(day => <CalendarDateButton key={cycleDateKey(day.date)} day={day} selected={cycleDateKey(day.date) === selectedKey}
            onClick={() => { setSelectedDate(day.date); if (!day.isCurrentMonth) setViewDate(day.date); }} />)}
        </div>

        <div className="mt-5 flex flex-wrap gap-x-4 gap-y-2 border-t border-[#F1E2E9] pt-4">
          {[
            { label: 'Actual period', className: 'bg-[#D84080]' },
            { label: 'Predicted period', className: 'border border-dashed border-[#D84080] bg-[#F9D5E3]' },
            { label: 'Fertile estimate', className: 'bg-[#4FB6A5]' },
            { label: 'Ovulation estimate', className: 'bg-[#F0C94A]' },
          ].map(item => <span key={item.label} className="inline-flex items-center gap-2 font-body text-xs text-[#815B74]"><i className={`h-3.5 w-3.5 rounded-full ${item.className}`} />{item.label}</span>)}
          <span className="inline-flex items-center gap-2 font-body text-xs text-[#815B74]"><i className="h-3.5 w-3.5 rounded-full border-2 border-[#54233D] bg-white" />Today</span>
        </div>
      </GlassCard>

      <GlassCard padding="p-4 sm:p-5" className="dashboard-surface">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <p className="font-heading text-base font-bold text-[#54233D]">{formatDate(selectedDate, 'EEEE, MMMM d, yyyy')}{selectedKey === formatDate(new Date(), 'yyyy-MM-dd') ? ' · Today' : ''}</p>
            <p className="mt-1 font-body text-sm leading-relaxed text-[#8F6A81]">
              {selectedIsActual ? 'Confirmed period date.' : selectedIsPredicted ? 'Estimated period date. This is a forecast.' : selectedIsOvulation ? 'Estimated ovulation date.' : selectedIsFertile ? 'Estimated fertile window.' : selectedHasSymptoms ? 'Symptoms were logged for this date.' : 'No cycle details recorded for this date.'}
              {actualCycle?.end_date ? ` Period recorded through ${formatDate(parseCycleDate(actualCycle.end_date), 'MMM d')}.` : ''}
            </p>
          </div>
          {actualCycle ? (
            <GlassButton variant="secondary" size="md" onClick={() => onEditPeriod(actualCycle)} leftIcon={<Pencil size={16} />}>Edit actual dates</GlassButton>
          ) : (
            <GlassButton variant="primary" size="md" onClick={() => onRecordPeriod(selectedKey)} leftIcon={<Plus size={17} />}>Log period</GlassButton>
          )}
        </div>
        {prediction && <p className="mt-3 rounded-xl bg-[#FFF6F9] px-3 py-2.5 font-body text-xs leading-relaxed text-[#8F6A81]">Next period estimate: <strong className="text-[#54233D]">{formatDate(parseCycleDate(prediction.predicted_start), 'MMMM d')}</strong>. Forecasts may vary and are not confirmed dates.</p>}
      </GlassCard>

      <GlassCard padding="p-4 sm:p-5" className="dashboard-surface">
        <div className="mb-4 flex items-center gap-2"><CircleHelp size={19} className="text-[#D84080]" /><h2 className="font-heading text-lg font-bold text-[#54233D]">Previous cycle history</h2></div>
        {orderedHistory.length ? <div className="grid gap-3 sm:grid-cols-2">
          {orderedHistory.slice(0, 6).map((cycle, index) => <div key={cycle.id} className="flex items-center justify-between gap-3 rounded-2xl bg-[#FFF7FA] p-3.5">
            <div><p className="font-heading text-sm font-semibold text-[#54233D]">{index === 0 ? 'Most recent' : 'Previous period'}</p><p className="mt-1 font-body text-xs text-[#8F6A81]">{formatDate(parseCycleDate(cycle.start_date), 'MMM d, yyyy')}{cycle.end_date ? ` – ${formatDate(parseCycleDate(cycle.end_date), 'MMM d')}` : ' · end date not recorded'}</p></div>
            <span className="rounded-full bg-white px-2.5 py-1 font-body text-[10px] font-semibold text-[#9B748D]">{cycle.cycle_length ? `${cycle.cycle_length} days` : 'Actual'}</span>
          </div>)}
        </div> : <p className="font-body text-sm text-[#9B748D]">Your confirmed period dates will appear here.</p>}
      </GlassCard>
    </div>
  );
}
