
import { motion } from 'motion/react';
import {
  ArrowLeft,
  Droplets,
  Heart,
  Utensils,
  Moon,
  Activity,
  Flame,
  ShieldCheck,
  AlertTriangle,
  Sparkles,
  GlassWater,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { GlassCard } from '@/components/glass/GlassCard';
import { useReducedMotion } from '@/hooks/useReducedMotion';

const careSections = [
  {
    id: 'hygiene',
    title: 'Menstrual Hygiene',
    subtitle: 'Stay fresh, clean and comfortable',
    icon: ShieldCheck,
    color: 'bg-[#FFF0F6]',
    emoji: '🩷',
    tips: [
      'Wash your hands before and after changing menstrual products.',
      'Change sanitary pads every few hours or sooner when saturated.',
      'Change tampons according to product instructions and never leave one in for more than 8 hours.',
      'Wash the external genital area gently with water. Avoid scented products and internal washing.',
      'Wear clean, breathable underwear and change it when needed.',
    ],
  },
  {
    id: 'food',
    title: 'Food & Nutrition',
    subtitle: 'Give your body nourishing meals',
    icon: Utensils,
    color: 'bg-[#FFF5E9]',
    emoji: '🥗',
    tips: [
      'Include iron-rich foods such as leafy greens, beans and lentils.',
      'Add vitamin C foods such as oranges, guava and tomatoes to support iron absorption.',
      'Choose balanced meals with vegetables, protein and whole grains.',
      'Include nuts, seeds and fruits as nourishing snacks.',
      'Eat regularly and choose foods that make you feel comfortable.',
    ],
  },
  {
    id: 'hydration',
    title: 'Hydration',
    subtitle: 'Keep yourself hydrated',
    icon: GlassWater,
    color: 'bg-[#EEF7FF]',
    emoji: '💧',
    tips: [
      'Drink water regularly throughout the day.',
      'Keep a water bottle nearby as a gentle reminder.',
      'Try soups, fruit and other water-rich foods.',
      'Notice how caffeine affects your sleep or discomfort and adjust if needed.',
    ],
  },
  {
    id: 'pain',
    title: 'Cramps & Pain Relief',
    subtitle: 'Gentle comfort for period discomfort',
    icon: Flame,
    color: 'bg-[#FFF0ED]',
    emoji: '🌸',
    tips: [
      'Place a comfortably warm heating pad or hot-water bottle on your lower abdomen.',
      'Try a warm bath or shower to relax your body.',
      'Gentle walking, yoga or stretching may help if comfortable.',
      'Rest in a position that feels soothing.',
      'If you need pain medicine, follow the label and check with a pharmacist or healthcare professional if you are unsure whether it is suitable for you.',
    ],
  },
  {
    id: 'rest',
    title: 'Rest & Sleep',
    subtitle: 'Listen to what your body needs',
    icon: Moon,
    color: 'bg-[#F4F0FF]',
    emoji: '🌙',
    tips: [
      'Try to maintain a comfortable and regular sleep schedule.',
      'Take short breaks when you feel tired.',
      'Use pillows to support your back or abdomen while resting.',
      'Give yourself permission to slow down when you need to.',
    ],
  },
  {
    id: 'exercise',
    title: 'Movement & Exercise',
    subtitle: 'Move gently and comfortably',
    icon: Activity,
    color: 'bg-[#EFF9F1]',
    emoji: '🧘‍♀️',
    tips: [
      'Try gentle walking if you feel comfortable.',
      'Light stretching may help ease muscle tension.',
      'Choose relaxing activities such as yoga or breathing exercises.',
      'Avoid pushing yourself when you feel unwell.',
      'Stop exercising if you experience dizziness, severe pain or unusual discomfort.',
    ],
  },
];

const warningSigns = [
  'You are soaking through a pad or tampon every hour for more than two hours.',
  'Your period pain is severe, worsening or interfering with everyday activities.',
  'You feel faint, very weak or unusually breathless.',
  'You have a fever or unusual, unpleasant-smelling discharge.',
  'Your bleeding or cycle pattern changes significantly or concerns you.',
];

function CareIllustration({
  emoji,
  color,
}: {
  emoji: string;
  color: string;
}) {
  return (
    <div
      className={`relative flex h-32 w-full items-center justify-center overflow-hidden rounded-2xl ${color}`}
      aria-hidden="true"
    >
      <span className="absolute -left-5 -top-8 h-24 w-24 rounded-full bg-white/40" />
      <span className="absolute -bottom-9 -right-4 h-28 w-28 rounded-full bg-white/50" />
      <span className="relative z-10 text-6xl drop-shadow-sm">
        {emoji}
      </span>
      <Sparkles
        size={18}
        className="absolute right-5 top-5 text-[#D88BAA]"
      />
      <span className="absolute bottom-3 left-5 h-2 w-2 rounded-full bg-white/80" />
    </div>
  );
}

export function PeriodCarePage() {
  const navigate = useNavigate();
  const reducedMotion = useReducedMotion();

  const motionProps = (delay = 0) =>
    reducedMotion
      ? {
          initial: false as const,
          animate: { opacity: 1, y: 0 },
          transition: { duration: 0 },
        }
      : {
          initial: { opacity: 0, y: 14 },
          animate: { opacity: 1, y: 0 },
          transition: {
            duration: 0.4,
            delay,
            ease: [0.16, 1, 0.3, 1] as const,
          },
        };

  return (
    <div className="dashboard-page min-h-dvh">
      <main className="mx-auto flex max-w-6xl flex-col gap-6 px-4 pb-28 pt-20 sm:px-6 sm:pb-10 lg:px-8">
        <button
          type="button"
          onClick={() => navigate('/app/health/period')}
          className="inline-flex w-fit items-center gap-2 rounded-full border border-white/80 bg-white/75 px-4 py-2.5 font-body text-sm font-semibold text-[#875571] shadow-sm transition hover:bg-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#E83E8C]"
        >
          <ArrowLeft size={17} />
          Back to Period Tracker
        </button>

        <motion.section
          {...motionProps()}
          className="dashboard-hero relative overflow-hidden rounded-[28px] border border-white/80 p-5 shadow-[0_16px_54px_rgba(151,49,95,0.12)] sm:p-8"
        >
          <div className="relative z-10 flex items-center gap-4 sm:gap-6">
            <div className="min-w-0 flex-1">
              <p className="font-body text-xs font-bold uppercase tracking-[0.14em] text-[#B07998]">
                Your body deserves care
              </p>

              <h1 className="mt-2 font-heading text-2xl font-extrabold text-[#54233D] sm:text-3xl">
                Period Care & Precautions
              </h1>

              <p className="mt-3 max-w-2xl font-body text-sm leading-relaxed text-[#8F6A81] sm:text-base">
                Your period is a natural part of life. Explore simple
                hygiene habits, nourishing food, comfort tips and
                precautions to help you care for yourself.
              </p>
            </div>

            <div className="hidden h-24 w-24 shrink-0 items-center justify-center rounded-full bg-white/70 text-6xl sm:flex">
              🌷
            </div>
          </div>
        </motion.section>

        <section>
          <div className="mb-4">
            <p className="font-body text-[10px] font-bold uppercase tracking-[0.16em] text-[#B07998]">
              Little habits, better comfort
            </p>
            <h2 className="mt-1 font-heading text-xl font-bold text-[#54233D]">
              Take care of yourself
            </h2>
            <p className="mt-1 font-body text-sm text-[#8F6A81]">
              Explore these six areas of period care.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {careSections.map((section, index) => {
              const Icon = section.icon;

              return (
                <motion.div
                  key={section.id}
                  {...motionProps(index * 0.06)}
                >
                  <GlassCard
                    padding="p-4"
                    className="h-full overflow-hidden border border-white/80"
                  >
                    <CareIllustration
                      emoji={section.emoji}
                      color={section.color}
                    />

                    <div className="mt-4 flex items-center gap-2">
                      <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#FFF0F6] text-[#C9467F]">
                        <Icon size={18} />
                      </span>

                      <div className="min-w-0">
                        <h3 className="font-heading text-base font-bold text-[#54233D]">
                          {section.title}
                        </h3>
                        <p className="font-body text-[10px] text-[#9B748D]">
                          {section.subtitle}
                        </p>
                      </div>
                    </div>

                    <ul className="mt-4 space-y-3">
                      {section.tips.map((tip, tipIndex) => (
                        <li
                          key={tipIndex}
                          className="flex items-start gap-2.5"
                        >
                          <span className="mt-1 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#FFF0F6] text-[#C9467F]">
                            <Heart size={11} />
                          </span>

                          <p className="font-body text-xs leading-relaxed text-[#79556D]">
                            {tip}
                          </p>
                        </li>
                      ))}
                    </ul>
                  </GlassCard>
                </motion.div>
              );
            })}
          </div>
        </section>

        <motion.section {...motionProps(0.15)}>
          <GlassCard
            padding="p-5 sm:p-6"
            className="border border-[#F3DCE6] bg-gradient-to-br from-white/90 to-[#FFF0F6]/70"
          >
            <div className="flex items-center gap-3">
              <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#FFF0F6] text-[#C9467F]">
                <Droplets size={22} />
              </span>

              <div>
                <p className="font-body text-[10px] font-bold uppercase tracking-[0.14em] text-[#B07998]">
                  Remember
                </p>
                <h2 className="font-heading text-lg font-bold text-[#54233D]">
                  Period hygiene precautions
                </h2>
              </div>
            </div>

            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <div className="rounded-2xl bg-white/75 p-4">
                <h3 className="font-heading text-sm font-bold text-[#54233D]">
                  Do
                </h3>
                <ul className="mt-2 space-y-2 font-body text-xs leading-relaxed text-[#79556D]">
                  <li>✓ Change menstrual products regularly.</li>
                  <li>✓ Wash your hands before and after changing products.</li>
                  <li>✓ Store unused products in a clean, dry place.</li>
                  <li>✓ Dispose of used products responsibly.</li>
                </ul>
              </div>

              <div className="rounded-2xl bg-white/75 p-4">
                <h3 className="font-heading text-sm font-bold text-[#54233D]">
                  Avoid
                </h3>
                <ul className="mt-2 space-y-2 font-body text-xs leading-relaxed text-[#79556D]">
                  <li>✕ Avoid scented products that irritate your skin.</li>
                  <li>✕ Do not wash inside the vagina.</li>
                  <li>✕ Do not leave tampons in longer than 8 hours.</li>
                  <li>✕ Do not ignore persistent irritation or discomfort.</li>
                </ul>
              </div>
            </div>
          </GlassCard>
        </motion.section>

        <motion.section {...motionProps(0.2)}>
          <GlassCard
            padding="p-5 sm:p-6"
            className="border border-[#F0D9D5] bg-[#FFF8F5]"
          >
            <div className="flex items-start gap-3">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-white text-[#C56A59]">
                <AlertTriangle size={22} />
              </span>

              <div>
                <p className="font-body text-[10px] font-bold uppercase tracking-[0.14em] text-[#B8796D]">
                  Important health information
                </p>
                <h2 className="mt-1 font-heading text-lg font-bold text-[#75413D]">
                  When should you seek medical help?
                </h2>
                <p className="mt-2 font-body text-xs leading-relaxed text-[#79504D]">
                  Some period symptoms need medical attention. Contact a
                  healthcare professional if you notice:
                </p>
              </div>
            </div>

            <ul className="mt-4 space-y-3">
              {warningSigns.map((warning, index) => (
                <li
                  key={index}
                  className="flex items-start gap-3 rounded-xl bg-white/75 p-3"
                >
                  <AlertTriangle
                    size={16}
                    className="mt-0.5 shrink-0 text-[#C56A59]"
                  />
                  <p className="font-body text-xs leading-relaxed text-[#79504D]">
                    {warning}
                  </p>
                </li>
              ))}
            </ul>

            <div className="mt-4 rounded-xl border border-[#F0D9D5] bg-white/80 p-3">
              <p className="font-body text-xs font-semibold leading-relaxed text-[#75413D]">
                If you have severe or worsening pain, fainting, or heavy
                bleeding with significant weakness, seek urgent medical
                care.
              </p>
            </div>
          </GlassCard>
        </motion.section>

        <motion.section {...motionProps(0.25)}>
          <GlassCard
            padding="p-5 sm:p-6"
            className="border border-[#E8DDF5] bg-gradient-to-br from-white/90 to-[#F4F0FF]/70"
          >
            <div className="flex items-center gap-3">
              <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white text-[#9670B5]">
                <Heart size={22} />
              </span>

              <div>
                <p className="font-body text-[10px] font-bold uppercase tracking-[0.14em] text-[#9670B5]">
                  A gentle reminder
                </p>
                <h2 className="font-heading text-lg font-bold text-[#54233D]">
                  Be kind to yourself
                </h2>
              </div>
            </div>

            <p className="mt-3 font-body text-sm leading-relaxed text-[#79556D]">
              Every person's period experience is different. You do not
              have to follow every tip. Choose what feels comfortable,
              listen to your body and give yourself the care you deserve.
            </p>

            <div className="mt-4 flex flex-wrap gap-2">
              <span className="rounded-full bg-white px-3 py-2 font-body text-xs font-semibold text-[#875571]">
                💗 Rest when needed
              </span>
              <span className="rounded-full bg-white px-3 py-2 font-body text-xs font-semibold text-[#875571]">
                🌸 Eat well
              </span>
              <span className="rounded-full bg-white px-3 py-2 font-body text-xs font-semibold text-[#875571]">
                💧 Stay hydrated
              </span>
            </div>
          </GlassCard>
        </motion.section>

        <div className="flex justify-center">
          <button
            type="button"
            onClick={() => navigate('/app/health/period/self-care')}
            className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#A71959] to-[#E83E8C] px-6 py-3 font-body text-sm font-bold text-white shadow-[0_6px_18px_rgba(167,25,89,0.20)] transition hover:brightness-105 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#A71959]"
          >
            <Heart size={17} />
            Explore Self-Care Guide
          </button>
        </div>

        <div className="rounded-2xl border border-[#F3DBE6] bg-white/75 px-4 py-3">
          <p className="text-center font-body text-[10px] leading-relaxed text-[#9B748D]">
            This guide provides general menstrual health information and
            is not a substitute for professional medical advice.
          </p>
        </div>
      </main>
    </div>
  );
}
