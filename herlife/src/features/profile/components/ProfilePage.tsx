import { useState } from 'react';
import { motion } from 'motion/react';
import {
  User, Settings, Bell, Shield, Download, Trash2,
  Moon, Sun, ChevronRight, LogOut, Puzzle, Heart
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { GlassCard } from '@/components/glass/GlassCard';
import { GlassButton } from '@/components/glass/GlassButton';
import { GlassModal } from '@/components/glass/GlassModal';
import { GlassInput } from '@/components/glass/GlassInput';
import { LunaMascot } from '@/components/mascot/LunaMascot';
import { useAuth } from '@/features/authentication/hooks/useAuth';

type Tab = 'profile' | 'modules' | 'notifications' | 'privacy';

const MODULE_OPTIONS = [
  { id: 'period-tracking', label: 'Period Tracking', emoji: '🌙' },
  { id: 'pregnancy',       label: 'Pregnancy',       emoji: '🤰' },
  { id: 'postpartum',      label: 'Postpartum',       emoji: '👶' },
  { id: 'menopause',       label: 'Menopause',        emoji: '🌸' },
  { id: 'personal-safety', label: 'Personal Safety',  emoji: '🛡️' },
  { id: 'wellness',        label: 'Wellness & Mood',  emoji: '✨' },
  { id: 'notes',           label: 'Notes',            emoji: '📝' },
];

function Toggle({ value, onChange }: { value: boolean; onChange: (v: boolean) => void }) {
  return (
    <button onClick={() => onChange(!value)}
      className={`relative w-10 h-6 rounded-full transition-colors flex-shrink-0 ${value ? 'bg-deep-rose' : 'bg-petal-blush/60'}`}>
      <span className={`absolute top-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform ${value ? 'translate-x-4' : 'translate-x-0.5'}`} />
    </button>
  );
}

export function ProfilePage() {
  const { user, isGuest, signOut } = useAuth();
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState<Tab>('profile');
  const [theme, setTheme] = useState<'light' | 'dark'>('light');
  const [signOutOpen, setSignOutOpen] = useState(false);
  const [signOutError, setSignOutError] = useState<string | null>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [name, setName] = useState(localStorage.getItem('herlife_name') || user?.user_metadata?.full_name || '');
  const [enabledModules, setEnabledModules] = useState<Set<string>>(
    new Set(JSON.parse(localStorage.getItem('herlife_modules') || '[]'))
  );
  const [notifPrefs, setNotifPrefs] = useState({
    period_reminders: true,
    wellness_reminders: true,
    notes_reminders: false,
    safety_checkins: true,
    quiet_hours: false,
  });

  const toggleModule = (id: string) => {
    setEnabledModules(prev => {
      const n = new Set(prev); n.has(id) ? n.delete(id) : n.add(id);
      localStorage.setItem('herlife_modules', JSON.stringify(Array.from(n)));
      return n;
    });
  };

  const handleSignOut = async () => {
    setSignOutError(null);
    try {
      await signOut();
      navigate('/', { replace: true });
    } catch (error) {
      console.error('[HERLIFE] Could not sign out:', error);
      setSignOutError(error instanceof Error ? error.message : String(error));
    }
  };

  const avatarLetter = name.charAt(0).toUpperCase() || '?';

  const tabs: { id: Tab; label: string; icon: React.ReactNode }[] = [
    { id: 'profile',       label: 'Profile',       icon: <User size={15} /> },
    { id: 'modules',       label: 'Modules',       icon: <Puzzle size={15} /> },
    { id: 'notifications', label: 'Alerts',        icon: <Bell size={15} /> },
    { id: 'privacy',       label: 'Privacy',       icon: <Shield size={15} /> },
  ];

  return (
    <div className="min-h-dvh bg-petal-white">
      <div className="pt-20 pb-6 px-4 max-w-xl mx-auto flex flex-col gap-5">

        {/* Profile hero */}
        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}>
          <GlassCard padding="p-5" className="relative overflow-hidden">
            <div className="absolute top-0 right-0 w-40 h-40 opacity-15 blur-2xl gradient-blush rounded-full pointer-events-none" />
            <div className="flex items-center gap-4 relative z-10">
              <div className="relative">
                <div className="w-16 h-16 rounded-full gradient-peony flex items-center justify-center text-white font-heading font-700 text-2xl shadow-soft">
                  {avatarLetter}
                </div>
                {isGuest && (
                  <span className="absolute -bottom-1 -right-1 text-xs bg-petal-blush border border-pale-pink/50 px-1.5 py-0.5 rounded-pill font-body text-muted-mauve">
                    Guest
                  </span>
                )}
              </div>
              <div className="flex-1 min-w-0">
                <h2 className="font-heading font-700 text-lg text-dark-peony truncate">{name || 'Your name'}</h2>
                <p className="font-body text-xs text-muted-mauve truncate">{user?.email || 'Guest account'}</p>
                {isGuest && (
                  <GlassButton variant="primary" size="sm" onClick={() => navigate('/')} className="mt-2">
                    Sign in to save data
                  </GlassButton>
                )}
              </div>
              <LunaMascot expression="wave" size={64} />
            </div>
          </GlassCard>
        </motion.div>

        {/* Tab bar */}
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.08 }}
          className="flex gap-1.5 glass-card p-1.5 rounded-card">
          {tabs.map(t => (
            <button key={t.id} onClick={() => setActiveTab(t.id)}
              className={`flex-1 flex items-center justify-center gap-1.5 py-2 px-2 rounded-xl text-xs font-body font-semibold transition-all ${
                activeTab === t.id ? 'gradient-peony text-white shadow-soft' : 'text-muted-mauve hover:bg-petal-blush/40'
              }`}>
              {t.icon}
              <span className="hidden sm:inline">{t.label}</span>
            </button>
          ))}
        </motion.div>

        {/* ── PROFILE TAB ── */}
        {activeTab === 'profile' && (
          <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="flex flex-col gap-4">
            <GlassCard padding="p-5">
              <p className="font-heading font-600 text-sm text-dark-peony mb-4">Personal Information</p>
              <div className="flex flex-col gap-3">
                <GlassInput label="Preferred name" value={name} onChange={e => setName(e.target.value)}
                  onBlur={() => localStorage.setItem('herlife_name', name)} />
                <GlassInput label="Date of birth" type="date" />
                <GlassInput label="Country" placeholder="e.g. India" />
              </div>
            </GlassCard>

            <GlassCard padding="p-5">
              <p className="font-heading font-600 text-sm text-dark-peony mb-4">Appearance</p>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  {theme === 'light' ? <Sun size={18} className="text-vivid-peony" /> : <Moon size={18} className="text-vivid-peony" />}
                  <div>
                    <p className="font-body text-sm text-dark-peony font-medium">{theme === 'light' ? 'Light' : 'Dark wine'} theme</p>
                    <p className="font-body text-xs text-muted-mauve">Tap to switch</p>
                  </div>
                </div>
                <Toggle value={theme === 'dark'} onChange={v => { setTheme(v ? 'dark' : 'light'); document.documentElement.setAttribute('data-theme', v ? 'dark' : 'light'); }} />
              </div>
            </GlassCard>

            <GlassCard padding="p-5">
              <p className="font-heading font-600 text-sm text-dark-peony mb-3">Account</p>
              <div className="flex flex-col divide-y divide-petal-blush/30">
                {[
                  { icon: <Download size={16} className="text-muted-mauve" />, label: 'Export my data', sub: 'Download a copy of all your data', action: () => {} },
                  { icon: <LogOut size={16} className="text-muted-mauve" />, label: 'Sign out', sub: null, action: () => setSignOutOpen(true) },
                  { icon: <Trash2 size={16} className="text-emergency" />, label: 'Delete account', sub: 'Permanently remove all data', action: () => setDeleteOpen(true), danger: true },
                ].map((item, i) => (
                  <button key={i} onClick={item.action}
                    className={`flex items-center gap-3 py-3.5 text-left w-full group transition-colors ${item.danger ? 'hover:bg-emergency/5' : 'hover:bg-petal-blush/20'}`}>
                    <span className={item.danger ? '' : 'text-muted-mauve'}>{item.icon}</span>
                    <div className="flex-1">
                      <p className={`font-body text-sm font-medium ${item.danger ? 'text-emergency' : 'text-dark-peony'}`}>{item.label}</p>
                      {item.sub && <p className="font-body text-xs text-muted-mauve">{item.sub}</p>}
                    </div>
                    <ChevronRight size={16} className="text-muted-mauve/50 group-hover:text-muted-mauve transition-colors" />
                  </button>
                ))}
              </div>
            </GlassCard>
          </motion.div>
        )}

        {/* ── MODULES TAB ── */}
        {activeTab === 'modules' && (
          <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="flex flex-col gap-4">
            <GlassCard padding="p-5">
              <p className="font-heading font-600 text-sm text-dark-peony mb-1">Your modules</p>
              <p className="font-body text-xs text-muted-mauve mb-4">Enable or disable modules anytime. Disabled modules keep your data.</p>
              <div className="flex flex-col divide-y divide-petal-blush/30">
                {MODULE_OPTIONS.map(m => (
                  <div key={m.id} className="flex items-center gap-3 py-3.5">
                    <span className="text-xl w-7 text-center flex-shrink-0">{m.emoji}</span>
                    <span className="flex-1 font-body text-sm text-dark-peony font-medium">{m.label}</span>
                    <Toggle value={enabledModules.has(m.id)} onChange={() => toggleModule(m.id)} />
                  </div>
                ))}
              </div>
            </GlassCard>
          </motion.div>
        )}

        {/* ── NOTIFICATIONS TAB ── */}
        {activeTab === 'notifications' && (
          <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="flex flex-col gap-4">
            <GlassCard padding="p-5">
              <p className="font-heading font-600 text-sm text-dark-peony mb-4">Notification preferences</p>
              <div className="flex flex-col divide-y divide-petal-blush/30">
                {[
                  { key: 'period_reminders', label: 'Period reminders', sub: '2 days before predicted date' },
                  { key: 'wellness_reminders', label: 'Wellness check-ins', sub: 'Daily mood reminder' },
                  { key: 'notes_reminders', label: 'Note reminders', sub: 'When a note reminder is due' },
                  { key: 'safety_checkins', label: 'Safety check-ins', sub: 'During active journeys' },
                  { key: 'quiet_hours', label: 'Quiet hours (10pm–8am)', sub: 'Suppress non-urgent notifications' },
                ].map(item => (
                  <div key={item.key} className="flex items-center gap-3 py-3.5">
                    <div className="flex-1">
                      <p className="font-body text-sm text-dark-peony font-medium">{item.label}</p>
                      <p className="font-body text-xs text-muted-mauve">{item.sub}</p>
                    </div>
                    <Toggle
                      value={notifPrefs[item.key as keyof typeof notifPrefs]}
                      onChange={v => setNotifPrefs(p => ({ ...p, [item.key]: v }))}
                    />
                  </div>
                ))}
              </div>
            </GlassCard>
            <GlassCard padding="p-3" className="border-petal-blush/30">
              <p className="font-body text-[11px] text-muted-mauve leading-relaxed">
                🔔 Lock-screen previews for sensitive health notifications are hidden by default. Emergency safety alerts always show when the app is active.
              </p>
            </GlassCard>
          </motion.div>
        )}

        {/* ── PRIVACY TAB ── */}
        {activeTab === 'privacy' && (
          <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="flex flex-col gap-4">
            <GlassCard padding="p-5">
              <p className="font-heading font-600 text-sm text-dark-peony mb-3">Your privacy at HERLIFE</p>
              {[
                { emoji: '🔒', title: 'End-to-end secured', body: 'All data is transmitted over HTTPS and stored with Supabase Row Level Security. Only you can access your records.' },
                { emoji: '📵', title: 'No health data in ads', body: 'Your reproductive health, journal entries, and location are never used for advertising or shared with third parties.' },
                { emoji: '🗑️', title: 'Right to deletion', body: 'You can delete your account and all associated data at any time from the Profile tab.' },
                { emoji: '📦', title: 'Data export', body: 'You can download a full copy of your data in JSON format at any time.' },
                { emoji: '📍', title: 'Location', body: 'Location is only collected with your explicit permission and only during active Safety features. Minimum data is retained.' },
                { emoji: '🏥', title: 'Not a medical device', body: 'HERLIFE is an informational and tracking companion. It is not a substitute for professional medical advice or emergency services.' },
              ].map(item => (
                <div key={item.title} className="flex gap-3 py-3 border-b border-petal-blush/20 last:border-0">
                  <span className="text-xl flex-shrink-0 mt-0.5">{item.emoji}</span>
                  <div>
                    <p className="font-heading font-600 text-sm text-dark-peony">{item.title}</p>
                    <p className="font-body text-xs text-muted-mauve leading-relaxed mt-0.5">{item.body}</p>
                  </div>
                </div>
              ))}
            </GlassCard>
          </motion.div>
        )}
      </div>

      {/* Sign out confirm */}
      <GlassModal isOpen={signOutOpen} onClose={() => { setSignOutOpen(false); setSignOutError(null); }} title="Sign out?">
        <div className="flex flex-col gap-4">
          <p className="font-body text-sm text-muted-mauve">Your data is saved securely. You can sign back in anytime.</p>
          {signOutError && (
            <p role="alert" className="text-center text-sm text-emergency bg-emergency/10 rounded-card-sm px-4 py-3 font-body">
              {signOutError}
            </p>
          )}
          <div className="flex gap-3">
            <GlassButton variant="ghost" fullWidth onClick={() => { setSignOutOpen(false); setSignOutError(null); }}>Cancel</GlassButton>
            <GlassButton variant="primary" fullWidth onClick={handleSignOut}>Sign out</GlassButton>
          </div>
        </div>
      </GlassModal>

      {/* Delete account confirm */}
      <GlassModal isOpen={deleteOpen} onClose={() => setDeleteOpen(false)} title="Delete account">
        <div className="flex flex-col gap-4">
          <div className="p-3 rounded-card-sm bg-emergency/10 border border-emergency/30">
            <p className="font-body text-sm text-emergency leading-relaxed">
              ⚠️ This will permanently delete your account and all associated data — health logs, notes, journal entries, and emergency contacts. This cannot be undone.
            </p>
          </div>
          <div className="flex gap-3">
            <GlassButton variant="ghost" fullWidth onClick={() => setDeleteOpen(false)}>Cancel</GlassButton>
            <button className="btn-emergency flex-1 py-3 text-sm rounded-pill">Delete permanently</button>
          </div>
        </div>
      </GlassModal>
    </div>
  );
}
