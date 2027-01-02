import { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { format } from 'date-fns';
import { Sparkles, Sun, Moon, Wind, Heart, PenLine } from 'lucide-react';
import { GlassCard } from '@/components/glass/GlassCard';
import { GlassButton } from '@/components/glass/GlassButton';
import { GlassBottomSheet } from '@/components/glass/GlassBottomSheet';
import { LunaMascot } from '@/components/mascot/LunaMascot';
import type { Mood, MoodLog } from '@/types/common';

// ─── Mood options ────────────────────────────────────────────────────────────
const moods: { value: Mood; emoji: string; label: string; color: string }[] = [
  { value: 'great', emoji: '🤩', label: 'Great', color: '#D84080' },
  { value: 'good',  emoji: '😊', label: 'Good',  color: '#B23C59' },
  { value: 'okay',  emoji: '😐', label: 'Okay',  color: '#B175A5' },
  { value: 'low',   emoji: '😕', label: 'Low',   color: '#8E2B44' },
  { value: 'rough', emoji: '😔', label: 'Rough', color: '#4B0F1E' },
];

const selfCareOptions = [
  { id: 'walk', label: 'Walk', emoji: '🚶' },
  { id: 'meditation', label: 'Meditate', emoji: '🧘' },
  { id: 'reading', label: 'Reading', emoji: '📖' },
  { id: 'music', label: 'Music', emoji: '🎵' },
  { id: 'bath', label: 'Self-care bath', emoji: '🛁' },
  { id: 'journaling', label: 'Journaling', emoji: '📔' },
  { id: 'cooking', label: 'Cooking', emoji: '🍲' },
  { id: 'nature', label: 'Nature time', emoji: '🌿' },
  { id: 'rest', label: 'Rest', emoji: '☁️' },
];

// ─── Sample history ───────────────────────────────────────────────────────────
const SAMPLE_LOGS: MoodLog[] = [
  { id: '1', user_id: 'u1', log_date: '2026-11-29', mood: 'good',  energy: 4, stress: 2, sleep_quality: 4, created_at: '' },
  { id: '2', user_id: 'u1', log_date: '2026-11-28', mood: 'okay',  energy: 3, stress: 3, sleep_quality: 3, created_at: '' },
  { id: '3', user_id: 'u1', log_date: '2026-11-27', mood: 'great', energy: 5, stress: 1, sleep_quality: 5, created_at: '' },
  { id: '4', user_id: 'u1', log_date: '2026-11-26', mood: 'low',   energy: 2, stress: 4, sleep_quality: 2, created_at: '' },
  { id: '5', user_id: 'u1', log_date: '2026-11-25', mood: 'good',  energy: 4, stress: 2, sleep_quality: 4, created_at: '' },
  { id: '6', user_id: 'u1', log_date: '2026-11-24', mood: 'okay',  energy: 3, stress: 3, sleep_quality: 3, created_at: '' },
  { id: '7', user_id: 'u1', log_date: '2026-11-23', mood: 'good',  energy: 4, stress: 2, sleep_quality: 4, created_at: '' },
];

function ScaleButton({ value, selected, onSelect, low, high }: {
  value: number; selected: boolean; onSelect: () => void; low: string; high: string;
}) {
  return (
    <button
      onClick={onSelect}
      className={`flex-1 py-2.5 rounded-xl border text-sm font-semibold transition-all ${
        selected
          ? 'gradient-peony text-white border-transparent shadow-soft'
          : 'border-petal-blush/50 text-muted-mauve hover:bg-petal-blush/30'
      }`}
    >
      {value}
    </button>
  );
}

export function WellnessPage() {
  const [checkInOpen, setCheckInOpen] = useState(false);
  const [journalOpen, setJournalOpen] = useState(false);
  const [selectedMood, setSelectedMood] = useState<Mood | null>(null);
  const [energy, setEnergy] = useState(3);
  const [stress, setStress] = useState(3);
  const [sleepQuality, setSleepQuality] = useState(3);
  const [gratitude, setGratitude] = useState('');
  const [freeWrite, setFreeWrite] = useState('');
  const [selfCare, setSelfCare] = useState<Set<string>>(new Set());
  const [isSaving, setIsSaving] = useState(false);
  const [justLogged, setJustLogged] = useState(false);

  const logs = SAMPLE_LOGS;
  const todayLogged = logs.some(l => l.log_date === format(new Date(), 'yyyy-MM-dd'));
  const streak = 7; // days

  const toggleSelfCare = (id: string) => setSelfCare(p => {
    const n = new Set(p); n.has(id) ? n.delete(id) : n.add(id); return n;
  });

  const handleSaveCheckIn = async () => {
    setIsSaving(true);
    await new Promise(r => setTimeout(r, 700));
    setIsSaving(false);
    setJustLogged(true);
    setCheckInOpen(false);
    setTimeout(() => setJustLogged(false), 3000);
  };

  // Weekly mood emoji bar
  const last7 = [...logs].slice(0, 7).reverse();

  return (
    <div className="min-h-dvh bg-petal-white">
      <div className="pt-20 pb-6 px-4 max-w-xl mx-auto flex flex-col gap-5">

        {/* Header card */}
        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}>
          <GlassCard padding="p-5" className="relative overflow-hidden">
            <div className="absolute top-0 right-0 w-40 h-40 opacity-20 blur-2xl rounded-full gradient-blush pointer-events-none" />
            <div className="flex items-center gap-4 relative z-10">
              <LunaMascot
                expression={justLogged ? 'celebrate' : todayLogged ? 'bounce' : 'encourage'}
                size={88}
                showSparkles={justLogged}
              />
              <div className="flex-1">
                <h1 className="font-heading font-700 text-xl text-dark-peony">Wellness & Mood</h1>
                <p className="font-body text-sm text-muted-mauve mt-0.5">
                  {todayLogged
                    ? "You've logged today 🌸 Keep it up!"
                    : "How are you feeling today?"}
                </p>
                {streak > 0 && (
                  <div className="mt-2 inline-flex items-center gap-1.5 px-3 py-1 rounded-pill bg-petal-blush/60 border border-pale-pink/40">
                    <span className="text-sm">🔥</span>
                    <span className="font-body text-xs font-semibold text-deep-rose">{streak}-day streak</span>
                  </div>
                )}
              </div>
            </div>
          </GlassCard>
        </motion.div>

        {/* Quick mood check-in */}
        {!todayLogged && (
          <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.08 }}>
            <GlassCard padding="p-5">
              <p className="font-heading font-600 text-sm text-dark-peony mb-3">Quick mood check-in</p>
              <div className="flex gap-2 justify-around">
                {moods.map(m => (
                  <button
                    key={m.value}
                    onClick={() => { setSelectedMood(m.value); setCheckInOpen(true); }}
                    className="flex flex-col items-center gap-1.5 p-2 rounded-2xl transition-all hover:bg-petal-blush/50"
                  >
                    <span className="text-3xl">{m.emoji}</span>
                    <span className="font-body text-[10px] text-muted-mauve">{m.label}</span>
                  </button>
                ))}
              </div>
            </GlassCard>
          </motion.div>
        )}

        {/* Weekly overview */}
        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.12 }}>
          <GlassCard padding="p-5">
            <p className="font-heading font-600 text-sm text-dark-peony mb-3">Last 7 days</p>
            <div className="flex justify-around items-end">
              {last7.map((log, i) => {
                const mood = moods.find(m => m.value === log.mood);
                return (
                  <div key={log.id} className="flex flex-col items-center gap-1.5">
                    <span className="text-xl">{mood?.emoji ?? '—'}</span>
                    <div
                      className="w-5 rounded-full"
                      style={{
                        height: `${(log.energy ?? 3) * 8}px`,
                        background: `linear-gradient(to top, ${mood?.color ?? '#FCD4E6'}, rgba(252,212,230,0.4))`,
                      }}
                    />
                    <span className="font-body text-[10px] text-muted-mauve">
                      {format(new Date(log.log_date), 'EEE')}
                    </span>
                  </div>
                );
              })}
            </div>
          </GlassCard>
        </motion.div>

        {/* Stats grid */}
        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.16 }}>
          <div className="grid grid-cols-3 gap-3">
            {[
              { icon: <Sun size={16} className="text-vivid-peony" />, label: 'Avg Energy', value: '3.8/5' },
              { icon: <Wind size={16} className="text-muted-mauve" />, label: 'Avg Stress', value: '2.4/5' },
              { icon: <Moon size={16} className="text-deep-rose" />, label: 'Avg Sleep', value: '3.6/5' },
            ].map(stat => (
              <GlassCard key={stat.label} padding="p-3" className="flex flex-col items-center text-center gap-1.5">
                <div className="w-7 h-7 rounded-full bg-petal-blush/60 flex items-center justify-center">
                  {stat.icon}
                </div>
                <span className="font-heading font-700 text-base text-dark-peony leading-none">{stat.value}</span>
                <span className="font-body text-[10px] text-muted-mauve">{stat.label}</span>
              </GlassCard>
            ))}
          </div>
        </motion.div>

        {/* Self-care today */}
        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }}>
          <GlassCard padding="p-5">
            <div className="flex items-center justify-between mb-3">
              <p className="font-heading font-600 text-sm text-dark-peony">Self-care today</p>
              <Heart size={15} className="text-vivid-peony" />
            </div>
            <div className="grid grid-cols-3 gap-2">
              {selfCareOptions.map(o => (
                <button
                  key={o.id}
                  onClick={() => toggleSelfCare(o.id)}
                  className={`flex flex-col items-center gap-1 p-2.5 rounded-xl border text-center transition-all ${
                    selfCare.has(o.id)
                      ? 'bg-petal-blush border-peony-red/50 shadow-soft'
                      : 'border-petal-blush/40 hover:bg-petal-blush/30'
                  }`}
                >
                  <span className="text-xl">{o.emoji}</span>
                  <span className="font-body text-[10px] text-dark-peony leading-tight">{o.label}</span>
                </button>
              ))}
            </div>
          </GlassCard>
        </motion.div>

        {/* Journal button */}
        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.24 }}>
          <GlassButton variant="secondary" size="lg" fullWidth leftIcon={<PenLine size={18} />}
            onClick={() => setJournalOpen(true)}>
            Open Wellness Journal
          </GlassButton>
        </motion.div>

        {/* Disclaimer */}
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.3 }}>
          <GlassCard padding="p-3" className="border-petal-blush/30">
            <p className="font-body text-[11px] text-muted-mauve text-center leading-relaxed">
              💙 HERLIFE does not diagnose mental health conditions. If you are struggling, please reach out to a qualified healthcare professional or crisis support service.
            </p>
          </GlassCard>
        </motion.div>
      </div>

      {/* ── Check-in sheet ── */}
      <GlassBottomSheet isOpen={checkInOpen} onClose={() => setCheckInOpen(false)} title="Daily Check-in" snapHeight="full">
        <div className="flex flex-col gap-5 pb-6">
          {/* Mood */}
          <div>
            <p className="font-heading font-600 text-sm text-dark-peony mb-2">How are you feeling?</p>
            <div className="flex gap-2 justify-around">
              {moods.map(m => (
                <button
                  key={m.value}
                  onClick={() => setSelectedMood(m.value)}
                  className={`flex flex-col items-center gap-1.5 p-3 rounded-2xl border transition-all ${
                    selectedMood === m.value
                      ? 'bg-petal-blush border-peony-red/60 shadow-soft scale-105'
                      : 'border-petal-blush/40 hover:bg-petal-blush/30'
                  }`}
                >
                  <span className="text-2xl">{m.emoji}</span>
                  <span className="text-[11px] font-body font-medium text-dark-peony">{m.label}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Energy, Stress, Sleep */}
          {[
            { label: 'Energy', value: energy, setter: setEnergy, low: 'Drained', high: 'Energised' },
            { label: 'Stress', value: stress, setter: setStress, low: 'Calm', high: 'Very stressed' },
            { label: 'Sleep quality last night', value: sleepQuality, setter: setSleepQuality, low: 'Poor', high: 'Excellent' },
          ].map(({ label, value, setter, low, high }) => (
            <div key={label}>
              <div className="flex justify-between items-center mb-2">
                <p className="font-heading font-600 text-sm text-dark-peony">{label}</p>
                <span className="font-body text-xs text-muted-mauve">{low} → {high}</span>
              </div>
              <div className="flex gap-1.5">
                {[1, 2, 3, 4, 5].map(v => (
                  <ScaleButton key={v} value={v} selected={value === v} onSelect={() => setter(v)} low={low} high={high} />
                ))}
              </div>
            </div>
          ))}

          {/* Gratitude */}
          <div>
            <p className="font-heading font-600 text-sm text-dark-peony mb-2">What are you grateful for today? ✨</p>
            <textarea
              value={gratitude}
              onChange={e => setGratitude(e.target.value)}
              placeholder="Something small counts — a warm cup of tea, a kind message…"
              rows={2}
              className="glass-input w-full px-4 py-3 text-sm font-body text-dark-peony placeholder-muted-mauve/60 focus:outline-none focus:ring-2 focus:ring-peony-red/40 resize-none"
            />
          </div>

          <GlassButton variant="primary" size="lg" fullWidth isLoading={isSaving} onClick={handleSaveCheckIn}
            disabled={!selectedMood}>
            {selectedMood ? 'Save Check-in ✓' : 'Select a mood to continue'}
          </GlassButton>
        </div>
      </GlassBottomSheet>

      {/* ── Journal sheet ── */}
      <GlassBottomSheet isOpen={journalOpen} onClose={() => setJournalOpen(false)} title="Wellness Journal" snapHeight="full">
        <div className="flex flex-col gap-5 pb-6">
          <p className="font-body text-xs text-muted-mauve leading-relaxed">
            Your journal is private. Write freely — there are no right or wrong words here.
          </p>
          <div>
            <p className="font-heading font-600 text-sm text-dark-peony mb-2">Free writing</p>
            <textarea
              value={freeWrite}
              onChange={e => setFreeWrite(e.target.value)}
              placeholder="What's on your mind today?"
              rows={8}
              className="glass-input w-full px-4 py-3 text-sm font-body text-dark-peony placeholder-muted-mauve/60 focus:outline-none focus:ring-2 focus:ring-peony-red/40 resize-none leading-relaxed"
            />
          </div>
          <GlassButton variant="primary" size="lg" fullWidth onClick={() => setJournalOpen(false)}>
            Save & Close
          </GlassButton>
        </div>
      </GlassBottomSheet>
    </div>
  );
}
