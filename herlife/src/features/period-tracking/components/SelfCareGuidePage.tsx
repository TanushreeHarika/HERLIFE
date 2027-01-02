import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowLeft, Check, ChevronLeft, ChevronRight } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { GlassCard } from '@/components/glass/GlassCard';
import { useAuth } from '@/features/authentication/hooks/useAuth';
import { loadPeriodTracker } from '@/features/period-tracking/services/periodTracking';
import { cycleDateKey } from '@/lib/calculations/cycleCalc';
import { useReducedMotion } from '@/hooks/useReducedMotion';

type ProvidedImage = 'cramps' | 'stretch' | 'rest';

const categories = [
  {
    id: 'cramps', title: 'Cramps', subtitle: 'Warmth & rest',
    steps: [
      { heading: 'HEAT', instruction: 'Place a comfortably warm compress.', image: 'cramps' },
      { heading: 'STRETCH', instruction: 'Stretch gently, only if it feels comfortable.', image: 'stretch' },
      { heading: 'REST', instruction: 'Rest in a position that feels comfortable.', image: 'rest' },
    ],
  },
  {
    id: 'back', title: 'Back pain', subtitle: 'Ease your back',
    steps: [
      { heading: 'STRETCH', instruction: 'Try a gentle back stretch without forcing it.', image: 'stretch' },
      { heading: 'WARMTH', instruction: 'Use gentle warmth on your back.', image: null },
      { heading: 'RELAX', instruction: 'Rest with your back supported.', image: 'rest' },
    ],
  },
  {
    id: 'energy', title: 'Low energy', subtitle: 'Go gently',
    steps: [
      { heading: 'REST', instruction: 'Take a comfortable break.', image: 'rest' },
      { heading: 'HYDRATE', instruction: 'Sip a glass of water.', image: null },
      { heading: 'NOURISH', instruction: 'Choose a balanced meal.', image: null },
    ],
  },
  {
    id: 'bloating', title: 'Bloating', subtitle: 'Small comforts',
    steps: [
      { heading: 'WALK', instruction: 'Take a gentle walk, if comfortable.', image: null },
      { heading: 'WATER', instruction: 'Sip water through the day.', image: null },
      { heading: 'BALANCE', instruction: 'Choose a meal that feels balanced.', image: null },
    ],
  },
  {
    id: 'mood', title: 'Mood changes', subtitle: 'A kind pause',
    steps: [
      { heading: 'BREATHE', instruction: 'Try a few slow, easy breaths.', image: null },
      { heading: 'RELAX', instruction: 'Give yourself a quiet moment.', image: 'rest' },
      { heading: 'JOURNAL', instruction: 'Write down what is on your mind.', image: null },
    ],
  },
] as const satisfies ReadonlyArray<{
  id: string;
  title: string;
  subtitle: string;
  steps: ReadonlyArray<{ heading: string; instruction: string; image: ProvidedImage | null }>;
}>;

type CategoryId = typeof categories[number]['id'];

function readDoneSteps(key: string) {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(key) || '[]');
    return new Set(Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : []);
  } catch {
    return new Set<string>();
  }
}

function getSuggestedCategory(symptoms: string[], locations: string[]): CategoryId | null {
  const values = symptoms.map(item => item.toLowerCase());
  const painLocations = locations.map(item => item.toLowerCase());
  if (painLocations.some(value => value.includes('back')) || values.some(value => value.includes('back pain'))) return 'back';
  if (values.some(value => value.includes('cramp'))) return 'cramps';
  if (values.some(value => value.includes('fatigue') || value.includes('tired'))) return 'energy';
  if (values.some(value => value.includes('bloat'))) return 'bloating';
  if (values.some(value => value.includes('mood'))) return 'mood';
  return null;
}

export function SelfCareGuidePage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const reducedMotion = useReducedMotion();
  const todayKey = cycleDateKey(new Date());
  const storageKey = `herlife-selfcare:${user?.id ?? 'guest'}:${todayKey}`;
  const [activeId, setActiveId] = useState<CategoryId>('cramps');
  const [stepIndex, setStepIndex] = useState(0);
  const [doneSteps, setDoneSteps] = useState<Set<string>>(() => readDoneSteps(storageKey));
  const [suggestedId, setSuggestedId] = useState<CategoryId | null>(null);
  const [imageUnavailable, setImageUnavailable] = useState(false);
  const [message, setMessage] = useState('Choose one small step that feels kind to you.');
  const activeCategory = categories.find(item => item.id === activeId) ?? categories[0];
  const activeStep = activeCategory.steps[stepIndex];
  const stepKey = `${activeId}:${stepIndex}`;
  const isStepDone = doneSteps.has(stepKey);
  const completedCount = doneSteps.size;

  useEffect(() => setDoneSteps(readDoneSteps(storageKey)), [storageKey]);
  useEffect(() => setImageUnavailable(false), [activeStep.image]);
  useEffect(() => {
    let active = true;
    loadPeriodTracker(user, !user)
      .then(snapshot => {
        if (!active) return;
        setSuggestedId(getSuggestedCategory(snapshot.profile?.symptoms ?? [], snapshot.profile?.pain_locations ?? []));
      })
      .catch(() => { if (active) setSuggestedId(null); });
    return () => { active = false; };
  }, [user?.id]);
  const selectCategory = (id: CategoryId) => {
    setActiveId(id);
    setStepIndex(0);
    setMessage('Choose one small step that feels kind to you.');
  };

  const toggleDone = () => {
    setDoneSteps(current => {
      const next = new Set(current);
      if (next.has(stepKey)) {
        next.delete(stepKey);
        setMessage('You can take this step whenever it feels right.');
      } else {
        next.add(stepKey);
        setMessage('You are taking care of yourself.');
      }
      localStorage.setItem(storageKey, JSON.stringify([...next]));
      return next;
    });
  };

  const motionProps = (delay = 0) => reducedMotion
    ? { initial: false as const, animate: { opacity: 1, y: 0 }, transition: { duration: 0 } }
    : { initial: { opacity: 0, y: 12 }, animate: { opacity: 1, y: 0 }, transition: { duration: 0.35, delay, ease: [0.16, 1, 0.3, 1] as const } };

  const moveNext = () => {
    if (stepIndex < activeCategory.steps.length - 1) {
      setStepIndex(index => index + 1);
      return;
    }
    setStepIndex(0);
    setMessage('You moved through this guide with care. Well done.');
  };

  return (
    <div className="dashboard-page min-h-dvh">
      <main className="mx-auto flex max-w-6xl flex-col gap-5 px-4 pb-28 pt-20 sm:px-6 sm:pb-10 lg:px-8">
        <button type="button" onClick={() => navigate('/app/health/period')} className="inline-flex w-fit items-center gap-2 rounded-full border border-white/80 bg-white/75 px-4 py-2.5 font-body text-sm font-semibold text-[#875571] shadow-sm transition hover:bg-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#E83E8C]"><ArrowLeft size={17} /> Back to Period Tracker</button>

        <motion.section {...motionProps()} className="dashboard-hero relative overflow-hidden rounded-[28px] border border-white/80 p-5 shadow-[0_16px_54px_rgba(151,49,95,0.12)] sm:p-7">
          <div className="relative flex items-center gap-4 sm:gap-6">
            <div className="min-w-0 flex-1"><p className="font-body text-xs font-bold uppercase tracking-[0.14em] text-[#B07998]">A pause for you</p><h1 className="mt-1 font-heading text-2xl font-extrabold text-[#54233D] sm:text-[28px]">Your visual self-care guide</h1><p className="mt-1 font-body text-sm text-[#8F6A81]">Small, gentle steps. Skip anything that does not feel right.</p></div>
            <div className="hidden rounded-2xl bg-white/70 px-3 py-2 text-center sm:block"><span className="block font-heading text-lg font-bold text-[#54233D]">{completedCount}</span><span className="font-body text-[10px] text-[#9B748D]">steps done today</span></div>
          </div>
        </motion.section>

        <section aria-labelledby="care-categories-heading">
          <div className="mb-3 flex items-end justify-between gap-3"><div><p className="font-body text-[10px] font-bold uppercase tracking-[0.16em] text-[#B07998]">Choose what feels closest</p><h2 id="care-categories-heading" className="mt-1 font-heading text-lg font-bold text-[#54233D]">Care for your day</h2></div><span className="hidden font-body text-xs text-[#9B748D] sm:block">You can switch at any time</span></div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
            {categories.map(category => {
              const selected = category.id === activeId;
              return <button key={category.id} type="button" onClick={() => selectCategory(category.id)} aria-pressed={selected}
                className={`relative flex min-h-[78px] flex-col justify-center gap-1 rounded-2xl border p-3 text-left transition hover:-translate-y-0.5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#E83E8C] sm:min-h-[94px] sm:justify-between ${selected ? 'border-[#E89DBB] bg-white shadow-[0_8px_24px_rgba(151,49,95,0.12)]' : 'border-white/90 bg-white/65 hover:bg-white'}`}>
                <span className="min-w-0"><span className="block font-heading text-xs font-bold text-[#54233D] sm:text-sm">{category.title}</span><span className="mt-0.5 block font-body text-[10px] text-[#9B748D]">{category.subtitle}</span></span>
                {suggestedId === category.id && <span className="absolute right-2 top-2 rounded-full bg-[#EEF8F5] px-2 py-0.5 font-body text-[8px] font-bold text-[#438977]">For you</span>}
                {selected && <span className="absolute bottom-2 right-2 h-2 w-2 rounded-full bg-[#E83E8C]" aria-hidden="true" />}
              </button>;
            })}
          </div>
        </section>

        <GlassCard padding="p-4 sm:p-6" className="dashboard-surface overflow-hidden">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div><p className="font-body text-[10px] font-bold uppercase tracking-[0.14em] text-[#B07998]">{activeCategory.title}</p><h2 className="mt-1 font-heading text-xl font-bold text-[#54233D]">One step at a time</h2></div>
            <span className="rounded-full bg-[#FFF1F6] px-3 py-1.5 font-body text-xs font-bold text-[#A71959]">Step {stepIndex + 1} of {activeCategory.steps.length}</span>
          </div>
          <div className="mb-5 h-2 overflow-hidden rounded-full bg-[#F7E4EC]" role="progressbar" aria-label={`${activeCategory.title} guide progress`} aria-valuemin={1} aria-valuemax={activeCategory.steps.length} aria-valuenow={stepIndex + 1}>
            <motion.div className="h-full rounded-full bg-gradient-to-r from-[#E83E8C] to-[#F7A2C5]" animate={{ width: `${((stepIndex + 1) / activeCategory.steps.length) * 100}%` }} transition={{ duration: reducedMotion ? 0 : 0.35 }} />
          </div>

          <AnimatePresence mode="wait">
            <motion.section key={`${activeCategory.id}-${stepIndex}`} {...motionProps()} className="mx-auto w-full max-w-3xl text-center" aria-label={`${activeCategory.title}: ${activeStep.heading}`}>
              <p className="mb-3 font-heading text-2xl font-extrabold tracking-[0.12em] text-[#54233D] sm:text-3xl">{activeStep.heading}</p>
              {activeStep.image && !imageUnavailable && <img src={`/images/self-care/${activeStep.image}.png`} alt={`${activeStep.heading.toLowerCase()}: ${activeStep.instruction}`} onError={() => setImageUnavailable(true)} className="mx-auto block h-auto max-h-[min(58vh,560px)] w-full max-w-[620px] rounded-2xl object-contain" />}
              {activeStep.image && imageUnavailable && <p role="status" className="mx-auto flex aspect-[4/3] w-full max-w-[620px] items-center justify-center rounded-2xl bg-white/60 px-4 font-body text-sm text-[#8F6A81]">Waiting for the supplied {activeStep.image} image file.</p>}
              <p className="mx-auto mt-4 max-w-lg font-body text-base font-semibold text-[#75415E] sm:text-lg">{activeStep.instruction}</p>
            </motion.section>
          </AnimatePresence>

          <div className="mt-6 flex flex-wrap items-center justify-center gap-2" aria-label={`${activeCategory.title} step ${stepIndex + 1} of ${activeCategory.steps.length}`}>
            {activeCategory.steps.map((_, index) => <span key={index} className={`h-2.5 rounded-full transition-all ${index === stepIndex ? 'w-8 bg-[#E83E8C]' : doneSteps.has(`${activeId}:${index}`) ? 'w-2.5 bg-[#65A897]' : 'w-2.5 bg-[#F2D9E4]'}`} aria-hidden="true" />)}
          </div>

          <div className="mt-5 grid grid-cols-[1fr_auto_1fr] items-center gap-2 border-t border-[#F1E2E9] pt-4">
            <button type="button" onClick={() => setStepIndex(index => Math.max(0, index - 1))} disabled={stepIndex === 0} className="inline-flex min-h-11 items-center justify-self-start gap-1.5 rounded-full px-3 font-body text-sm font-semibold text-[#8F6A81] transition hover:bg-[#FFF5F8] disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#E83E8C]"><ChevronLeft size={18} /> Previous</button>
            <button type="button" onClick={toggleDone} aria-pressed={isStepDone} className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-full border px-4 font-body text-sm font-bold transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#E83E8C] ${isStepDone ? 'border-[#C9E2D9] bg-[#EEF8F4] text-[#437E70]' : 'border-[#F0C6D7] bg-white text-[#A71959] hover:bg-[#FFF5F8]'}`}>
              {isStepDone ? <><Check size={16} /> Complete</> : <>Mark complete <Check size={15} /></>}
            </button>
            <button type="button" onClick={moveNext} className="inline-flex min-h-11 items-center justify-self-end gap-2 rounded-full bg-gradient-to-r from-[#A71959] to-[#E83E8C] px-4 font-body text-sm font-bold text-white shadow-[0_6px_18px_rgba(167,25,89,0.20)] transition hover:brightness-105 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#A71959]">
              {stepIndex === activeCategory.steps.length - 1 ? 'Finish' : 'Next'} <ChevronRight size={17} />
            </button>
          </div>
        </GlassCard>

        <div aria-live="polite" role="status" className="flex items-center gap-3 rounded-2xl border border-[#F3DBE6] bg-white/75 px-4 py-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#FFF0F6] text-[#C9467F]" aria-hidden="true"><Check size={18} /></span>
          <p className="font-body text-sm font-semibold text-[#75415E]">{message}</p>
        </div>

        <aside role="note" className="rounded-2xl border border-[#F0D9D5] bg-[#FFF8F5] px-4 py-3.5 font-body text-xs leading-relaxed text-[#79504D]">
          These are gentle comfort ideas, not treatment or a diagnosis. Contact a healthcare professional about severe or unusual pain or unusually heavy bleeding. Seek urgent help for severe or worsening pain with fainting, or heavy bleeding with pelvic pain.
        </aside>
      </main>
    </div>
  );
}
