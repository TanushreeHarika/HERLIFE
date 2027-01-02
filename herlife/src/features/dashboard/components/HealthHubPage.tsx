import { motion } from 'motion/react';
import { useNavigate } from 'react-router-dom';
import { GlassCard } from '@/components/glass/GlassCard';
import { LunaMascot } from '@/components/mascot/LunaMascot';

const moduleCards = [
  { id: 'period-tracking', label: 'Period Tracker', emoji: '🌙', description: 'Calendar, symptoms & predictions', to: '/app/health/period', color: 'from-vivid-peony to-deep-rose' },
  { id: 'pregnancy', label: 'Pregnancy', emoji: '🤰', description: 'Week-by-week guidance', to: '/app/health/pregnancy', color: 'from-soft-pink-rose to-peony-coral' },
  { id: 'postpartum', label: 'Postpartum', emoji: '👶', description: 'Recovery & wellbeing', to: '/app/health/postpartum', color: 'from-blush-mist to-pale-pink' },
  { id: 'menopause', label: 'Menopause', emoji: '🌸', description: 'Symptom tracking', to: '/app/health/menopause', color: 'from-muted-mauve to-berry-wine' },
  { id: 'wellness', label: 'Wellness & Mood', emoji: '✨', description: 'Journal & mood tracking', to: '/app/health/wellness', color: 'from-peony-coral to-soft-pink-rose' },
];

export function HealthHubPage() {
  const navigate = useNavigate();
  const modules: string[] = JSON.parse(localStorage.getItem('herlife_modules') || '[]');

  const available = moduleCards.filter(m => modules.includes(m.id) || modules.includes('wellness'));

  return (
    <div className="min-h-dvh bg-petal-white relative">
      <div className="pt-20 pb-6 px-4 max-w-xl mx-auto">

        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-6 flex items-center gap-4"
        >
          <LunaMascot expression="encourage" size={72} />
          <div>
            <h1 className="font-heading font-700 text-xl text-dark-peony">Your Health Hub</h1>
            <p className="font-body text-sm text-muted-mauve">Select a module to continue</p>
          </div>
        </motion.div>

        <div className="grid grid-cols-1 gap-4">
          {moduleCards.map((card, i) => {
            const enabled = modules.includes(card.id) || (card.id === 'wellness' && modules.includes('wellness'));
            return (
              <motion.div
                key={card.id}
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.07 }}
              >
                <GlassCard
                  padding="p-5"
                  hover={enabled}
                  onClick={enabled ? () => navigate(card.to) : undefined}
                  className={`flex items-center gap-4 cursor-pointer ${!enabled ? 'opacity-50 cursor-default' : ''}`}
                >
                  <div className={`w-14 h-14 rounded-2xl flex items-center justify-center text-3xl flex-shrink-0 ${enabled ? `bg-gradient-to-br ${card.color} shadow-soft` : 'bg-petal-blush/60'}`}>
                    {card.emoji}
                  </div>
                  <div className="flex-1">
                    <p className="font-heading font-600 text-base text-dark-peony">{card.label}</p>
                    <p className="font-body text-xs text-muted-mauve mt-0.5">{card.description}</p>
                    {!enabled && (
                      <p className="font-body text-[10px] text-muted-mauve/60 mt-1">Not enabled — go to Profile → Modules</p>
                    )}
                  </div>
                  {enabled && <span className="text-muted-mauve text-lg">→</span>}
                </GlassCard>
              </motion.div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
