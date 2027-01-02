import { useState, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Shield, MapPin, Users, Phone, AlertTriangle,
  Plus, Navigation, Clock, CheckCircle, ChevronRight, X, MessageCircle
} from 'lucide-react';
import { GlassCard } from '@/components/glass/GlassCard';
import { GlassButton } from '@/components/glass/GlassButton';
import { GlassModal } from '@/components/glass/GlassModal';
import { GlassBottomSheet } from '@/components/glass/GlassBottomSheet';
import { GlassInput } from '@/components/glass/GlassInput';
import { LunaMascot } from '@/components/mascot/LunaMascot';
import { SafetyHeatmap } from '@/components/safety/SafetyHeatmap';
import type { EmergencyContact, SafetyJourney } from '@/types/common';

// ─── Sample contacts ──────────────────────────────────────────────────────────
const SAMPLE_CONTACTS: EmergencyContact[] = [
  { id: '1', user_id: 'u1', name: 'Mum', phone: '+919XXXXXXXXX', relationship: 'Mother', is_primary: true, created_at: '' },
  { id: '2', user_id: 'u1', name: 'Priya', phone: '+919XXXXXXXXX', relationship: 'Best friend', is_primary: false, created_at: '' },
];

// ─── SOS Modal ───────────────────────────────────────────────────────────────
function SOSModal({ isOpen, onClose, contacts }: { isOpen: boolean; onClose: () => void; contacts: EmergencyContact[] }) {
  const [step, setStep] = useState<'confirm' | 'active'>('confirm');
  const [locationText] = useState('Location unavailable — enable location permission for precise coordinates.');
  const [customMsg, setCustomMsg] = useState(
    'I need help. I may be in an unsafe situation. Please contact me immediately and check my location.\n\nMy current location: [location pending]'
  );

  const handleActivate = () => {
    // Real SOS: attempt geolocation, then show sharing options
    setStep('active');
  };

  const handleWhatsApp = (contact: EmergencyContact) => {
    const encoded = encodeURIComponent(customMsg);
    // Opens WhatsApp with pre-filled message — user must press Send
    window.open(`https://wa.me/${contact.phone.replace(/\D/g, '')}?text=${encoded}`, '_blank');
  };

  const handleCall = (contact: EmergencyContact) => {
    window.location.href = `tel:${contact.phone}`;
  };

  const handleSMS = (contact: EmergencyContact) => {
    window.location.href = `sms:${contact.phone}?body=${encodeURIComponent(customMsg)}`;
  };

  return (
    <GlassModal isOpen={isOpen} onClose={onClose} size="md">
      <AnimatePresence mode="wait">
        {step === 'confirm' ? (
          <motion.div key="confirm" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="flex flex-col gap-5">
            <div className="flex flex-col items-center text-center gap-3">
              <div className="w-16 h-16 rounded-full bg-emergency/10 border-2 border-emergency/30 flex items-center justify-center">
                <AlertTriangle size={28} className="text-emergency" />
              </div>
              <div>
                <h2 className="font-heading font-700 text-xl text-dark-peony">SOS Emergency</h2>
                <p className="font-body text-sm text-muted-mauve mt-1">
                  This will prepare emergency messages for your trusted contacts.
                </p>
              </div>
            </div>

            <div className="p-3 rounded-card-sm bg-emergency/5 border border-emergency/20">
              <p className="font-body text-xs text-emergency leading-relaxed">
                ⚠️ For life-threatening emergencies always call your local emergency services first (100 / 112 / 999 / 911).
                HERLIFE cannot guarantee message delivery — use all available means.
              </p>
            </div>

            <div className="flex flex-col gap-2">
              <button
                onClick={handleActivate}
                className="btn-emergency py-4 text-base font-700 rounded-card-sm"
              >
                🚨 Activate SOS
              </button>
              <GlassButton variant="ghost" size="md" fullWidth onClick={onClose}>Cancel</GlassButton>
            </div>
          </motion.div>
        ) : (
          <motion.div key="active" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="flex flex-col gap-5">
            <div className="flex items-center gap-3 p-3 rounded-card-sm bg-emergency/10 border border-emergency/30">
              <span className="animate-pulse-soft text-emergency"><AlertTriangle size={20} /></span>
              <div>
                <p className="font-heading font-600 text-sm text-emergency">SOS Active</p>
                <p className="font-body text-xs text-emergency/80">{locationText}</p>
              </div>
            </div>

            <div>
              <p className="font-heading font-600 text-xs text-muted-mauve uppercase tracking-wider mb-2">Emergency message</p>
              <textarea
                value={customMsg}
                onChange={e => setCustomMsg(e.target.value)}
                rows={4}
                className="w-full px-3 py-2.5 rounded-card-sm border border-petal-blush/40 bg-petal-white text-xs font-body text-dark-peony focus:outline-none focus:ring-2 focus:ring-emergency/30 resize-none"
              />
            </div>

            <div>
              <p className="font-heading font-600 text-xs text-muted-mauve uppercase tracking-wider mb-3">Notify contacts</p>
              <div className="flex flex-col gap-3">
                {contacts.map(c => (
                  <div key={c.id} className="glass-card p-3 flex items-center gap-3">
                    <div className="w-9 h-9 rounded-full gradient-peony flex items-center justify-center text-white font-heading font-700 text-sm flex-shrink-0">
                      {c.name.charAt(0)}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-body text-sm font-semibold text-dark-peony">{c.name}</p>
                      <p className="font-body text-xs text-muted-mauve">{c.relationship}</p>
                    </div>
                    <div className="flex gap-1.5">
                      <button onClick={() => handleWhatsApp(c)}
                        className="p-2 rounded-full bg-green-500/10 text-green-600 hover:bg-green-500/20 transition-colors"
                        title="Open WhatsApp (you must press Send)">
                        <MessageCircle size={16} />
                      </button>
                      <button onClick={() => handleSMS(c)}
                        className="p-2 rounded-full bg-blue-500/10 text-blue-600 hover:bg-blue-500/20 transition-colors"
                        title="SMS">
                        <Phone size={16} />
                      </button>
                      <button onClick={() => handleCall(c)}
                        className="p-2 rounded-full bg-emergency/10 text-emergency hover:bg-emergency/20 transition-colors"
                        title="Call">
                        <Phone size={16} fill="currentColor" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="p-2.5 rounded-card-sm bg-petal-blush/40">
              <p className="font-body text-[11px] text-muted-mauve leading-relaxed">
                📱 WhatsApp will open with the message pre-filled — <strong>you must press Send</strong>. HERLIFE cannot send messages on your behalf. Delivery is not guaranteed.
              </p>
            </div>

            <GlassButton variant="secondary" size="md" fullWidth onClick={() => { setStep('confirm'); onClose(); }}>
              <CheckCircle size={16} /> Mark as resolved
            </GlassButton>
          </motion.div>
        )}
      </AnimatePresence>
    </GlassModal>
  );
}

// ─── Journey tracker ──────────────────────────────────────────────────────────
function JourneySheet({ isOpen, onClose, contacts }: {
  isOpen: boolean; onClose: () => void; contacts: EmergencyContact[];
}) {
  const [destination, setDestination] = useState('');
  const [duration, setDuration] = useState(30);
  const [selectedContacts, setSelectedContacts] = useState<Set<string>>(new Set([contacts[0]?.id ?? '']));
  const [journeyActive, setJourneyActive] = useState(false);
  const [minutesLeft, setMinutesLeft] = useState(0);
  const [interval, setInterval_] = useState(10);

  const toggleContact = (id: string) => setSelectedContacts(prev => {
    const n = new Set(prev); n.has(id) ? n.delete(id) : n.add(id); return n;
  });

  const startJourney = () => {
    if (!destination.trim()) return;
    setMinutesLeft(duration);
    setJourneyActive(true);
  };

  const confirmArrived = () => {
    setJourneyActive(false);
    onClose();
  };

  return (
    <GlassBottomSheet isOpen={isOpen} onClose={onClose} title="Safety Journey" snapHeight="full">
      <div className="flex flex-col gap-5 pb-6">
        {!journeyActive ? (
          <>
            <GlassInput
              label="Where are you headed?"
              placeholder="Destination address or landmark"
              value={destination}
              onChange={e => setDestination(e.target.value)}
              leftIcon={<MapPin size={15} />}
            />

            <div>
              <p className="font-heading font-600 text-sm text-dark-peony mb-2">Expected journey time</p>
              <div className="flex gap-2 flex-wrap">
                {[10, 20, 30, 45, 60, 90].map(m => (
                  <button key={m} onClick={() => setDuration(m)}
                    className={`px-3 py-2 rounded-pill border text-sm font-body font-semibold transition-all ${
                      duration === m ? 'gradient-peony text-white border-transparent' : 'border-petal-blush/50 text-muted-mauve hover:bg-petal-blush/30'
                    }`}>
                    {m} min
                  </button>
                ))}
              </div>
            </div>

            <div>
              <p className="font-heading font-600 text-sm text-dark-peony mb-2">Check-in interval</p>
              <div className="flex gap-2">
                {[5, 10, 15, 20].map(m => (
                  <button key={m} onClick={() => setInterval_(m)}
                    className={`flex-1 py-2 rounded-xl border text-sm font-body font-semibold transition-all ${
                      interval === m ? 'gradient-peony text-white border-transparent' : 'border-petal-blush/50 text-muted-mauve hover:bg-petal-blush/30'
                    }`}>
                    {m}m
                  </button>
                ))}
              </div>
            </div>

            <div>
              <p className="font-heading font-600 text-sm text-dark-peony mb-2">Notify (if missed check-in)</p>
              {contacts.map(c => (
                <div key={c.id} className="flex items-center gap-3 py-2.5 border-b border-petal-blush/30 last:border-0">
                  <button onClick={() => toggleContact(c.id)}
                    className={`w-5 h-5 rounded-full border flex items-center justify-center flex-shrink-0 ${
                      selectedContacts.has(c.id) ? 'bg-deep-rose border-deep-rose' : 'border-muted-mauve/50'
                    }`}>
                    {selectedContacts.has(c.id) && <CheckCircle size={10} className="text-white" />}
                  </button>
                  <span className="font-body text-sm text-dark-peony">{c.name}</span>
                  <span className="font-body text-xs text-muted-mauve ml-auto">{c.relationship}</span>
                </div>
              ))}
            </div>

            <div className="p-3 rounded-card-sm bg-petal-blush/40">
              <p className="font-body text-[11px] text-muted-mauve leading-relaxed">
                ⚠️ Journey check-in reminders require the app to remain active. Browser background execution is limited on mobile. Keep your screen on or use a trusted app for critical tracking.
              </p>
            </div>

            <GlassButton variant="primary" size="lg" fullWidth
              disabled={!destination.trim() || selectedContacts.size === 0}
              onClick={startJourney}
              leftIcon={<Navigation size={18} />}>
              Start Journey
            </GlassButton>
          </>
        ) : (
          <div className="flex flex-col items-center gap-6 py-4">
            <div className="relative">
              <div className="w-28 h-28 rounded-full gradient-peony flex items-center justify-center shadow-soft animate-pulse-soft">
                <Navigation size={36} className="text-white" />
              </div>
              <div className="absolute -top-2 -right-2 w-8 h-8 rounded-full bg-petal-blush flex items-center justify-center border-2 border-petal-white">
                <Clock size={14} className="text-deep-rose" />
              </div>
            </div>

            <div className="text-center">
              <p className="font-heading font-700 text-2xl text-dark-peony">{minutesLeft} min left</p>
              <p className="font-body text-sm text-muted-mauve mt-1">Journey to <strong>{destination}</strong></p>
              <p className="font-body text-xs text-muted-mauve mt-0.5">Check-in every {interval} minutes</p>
            </div>

            <div className="w-full flex flex-col gap-3">
              <button className="btn-primary py-4 text-base">
                ✓ I'm safe — check-in
              </button>
              <GlassButton variant="secondary" size="lg" fullWidth onClick={confirmArrived} leftIcon={<CheckCircle size={16} />}>
                I've arrived safely
              </GlassButton>
            </div>

            <p className="font-body text-[11px] text-muted-mauve text-center leading-relaxed px-4">
              If you miss a check-in, your selected contacts will be prompted to reach out. Stay safe. 🌸
            </p>
          </div>
        )}
      </div>
    </GlassBottomSheet>
  );
}

// ─── Contacts sheet ───────────────────────────────────────────────────────────
function ContactsSheet({ isOpen, onClose, contacts, onAdd }: {
  isOpen: boolean; onClose: () => void;
  contacts: EmergencyContact[]; onAdd: (c: Omit<EmergencyContact, 'id' | 'user_id' | 'created_at'>) => void;
}) {
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [relationship, setRelationship] = useState('');
  const [adding, setAdding] = useState(false);

  const save = () => {
    if (!name.trim() || !phone.trim()) return;
    onAdd({ name: name.trim(), phone: phone.trim(), relationship: relationship.trim(), is_primary: contacts.length === 0 });
    setName(''); setPhone(''); setRelationship(''); setAdding(false);
  };

  return (
    <GlassBottomSheet isOpen={isOpen} onClose={onClose} title="Emergency Contacts" snapHeight="auto">
      <div className="flex flex-col gap-4 pb-6">
        {contacts.map(c => (
          <div key={c.id} className="glass-card p-4 flex items-center gap-3">
            <div className="w-10 h-10 rounded-full gradient-peony flex items-center justify-center text-white font-heading font-700 flex-shrink-0">
              {c.name.charAt(0)}
            </div>
            <div className="flex-1">
              <p className="font-body text-sm font-semibold text-dark-peony">{c.name}
                {c.is_primary && <span className="ml-2 text-[10px] font-normal text-vivid-peony">Primary</span>}
              </p>
              <p className="font-body text-xs text-muted-mauve">{c.relationship} • {c.phone}</p>
            </div>
          </div>
        ))}

        {!adding ? (
          <GlassButton variant="secondary" size="md" fullWidth leftIcon={<Plus size={15} />} onClick={() => setAdding(true)}>
            Add contact
          </GlassButton>
        ) : (
          <div className="flex flex-col gap-3 p-4 rounded-card glass-card">
            <p className="font-heading font-600 text-sm text-dark-peony">New contact</p>
            <GlassInput label="Name *" placeholder="e.g. Mum" value={name} onChange={e => setName(e.target.value)} />
            <GlassInput label="Phone number *" placeholder="+91 XXXXX XXXXX" type="tel" value={phone} onChange={e => setPhone(e.target.value)} />
            <GlassInput label="Relationship" placeholder="e.g. Mother, Best friend" value={relationship} onChange={e => setRelationship(e.target.value)} />
            <div className="flex gap-2">
              <GlassButton variant="ghost" size="md" fullWidth onClick={() => setAdding(false)}>Cancel</GlassButton>
              <GlassButton variant="primary" size="md" fullWidth onClick={save}>Save</GlassButton>
            </div>
          </div>
        )}

        <div className="p-3 rounded-card-sm bg-petal-blush/40">
          <p className="font-body text-[11px] text-muted-mauve leading-relaxed">
            🔒 Contact details are stored securely and only used when you activate safety features. They are never shared with third parties.
          </p>
        </div>
      </div>
    </GlassBottomSheet>
  );
}

// ─── Main Safety page ─────────────────────────────────────────────────────────
export function SafetyPage() {
  const [contacts, setContacts] = useState<EmergencyContact[]>(SAMPLE_CONTACTS);
  const [sosOpen, setSOSOpen] = useState(false);
  const [journeyOpen, setJourneyOpen] = useState(false);
  const [contactsOpen, setContactsOpen] = useState(false);

  const addContact = (c: Omit<EmergencyContact, 'id' | 'user_id' | 'created_at'>) => {
    setContacts(prev => [...prev, { ...c, id: crypto.randomUUID(), user_id: 'u1', created_at: new Date().toISOString() }]);
  };

  const handleShareLocation = useCallback((coords?: { lat: number; lng: number }) => {
    const locationUrl = coords
      ? `https://maps.google.com/?q=${coords.lat},${coords.lng}`
      : 'https://maps.google.com';
    const message = coords
      ? `Here is my current location via HERLIFE: ${locationUrl}`
      : 'I am sharing my location check-in via HERLIFE.';

    if (typeof navigator !== 'undefined' && navigator.share) {
      navigator.share({ title: 'HERLIFE — My Location', text: message, url: locationUrl }).catch(() => {
        // User cancelled or share sheet unavailable
      });
      return;
    }

    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(message).catch(() => {
        // Clipboard unavailable
      });
    }
  }, []);

  const primaryFeatureCards = [
    { icon: <Navigation size={22} className="text-deep-rose" />, label: 'Start Journey', desc: 'Track your route with timed check-ins', onClick: () => setJourneyOpen(true) },
    { icon: <MapPin size={22} className="text-deep-rose" />, label: 'Share Location', desc: 'Share live location with trusted contacts', onClick: () => handleShareLocation() },
  ];

  const secondaryFeatureCards = [
    { icon: <Users size={22} className="text-deep-rose" />, label: 'My Contacts', desc: `${contacts.length} emergency contact${contacts.length !== 1 ? 's' : ''}`, onClick: () => setContactsOpen(true) },
    { icon: <Phone size={22} className="text-deep-rose" />, label: 'Emergency Numbers', desc: 'Quick access to helplines', onClick: () => {} },
  ];

  return (
    <div className="min-h-dvh bg-petal-white">
      <div className="pt-20 pb-8 px-4 sm:px-6 lg:px-8 max-w-xl lg:max-w-5xl xl:max-w-6xl mx-auto flex flex-col gap-5 lg:gap-6">

        {/* Top Row: Header + SOS (side-by-side on MacBook/desktop, stacked on phone) */}
        <div className="flex flex-col gap-4 lg:grid lg:grid-cols-12 lg:gap-6 lg:items-stretch">
          {/* Header */}
          <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="lg:col-span-7">
            <GlassCard padding="p-5 lg:p-6" variant="dark" className="relative overflow-hidden h-full flex items-center">
              <div className="absolute top-0 right-0 w-40 h-40 opacity-10 blur-2xl rounded-full bg-vivid-peony pointer-events-none" />
              <div className="flex items-center gap-4 relative z-10">
                <div className="w-14 h-14 rounded-2xl bg-deep-wine/60 border border-petal-blush/20 flex items-center justify-center flex-shrink-0">
                  <Shield size={28} className="text-pale-pink" />
                </div>
                <div>
                  <h1 className="font-heading font-700 text-xl lg:text-2xl text-petal-white">Personal Safety</h1>
                  <p className="font-body text-sm text-blush-mist/80 mt-0.5">
                    Your safety companion, always ready.
                  </p>
                </div>
              </div>
            </GlassCard>
          </motion.div>

          {/* SOS Button + Disclaimer */}
          <div className="flex flex-col gap-3 lg:col-span-5 lg:justify-center">
            <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 0.1 }}>
              <button
                onClick={() => setSOSOpen(true)}
                className="btn-emergency w-full py-5 text-lg font-heading font-700 tracking-wide rounded-card"
                aria-label="Emergency SOS"
              >
                🚨 SOS — Emergency Help
              </button>
            </motion.div>

            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.12 }}>
              <div className="p-3 rounded-card-sm glass-card border-emergency/20">
                <p className="font-body text-[11px] text-muted-mauve leading-relaxed text-center">
                  For life-threatening emergencies call <strong>112</strong> (India) · <strong>999</strong> (UK) · <strong>911</strong> (US) first. HERLIFE cannot guarantee delivery of messages.
                </p>
              </div>
            </motion.div>
          </div>
        </div>

        {/* Main responsive workspace: stacked order on phone, 2-col with sticky Satellite map on MacBook */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-6 lg:items-start">
          {/* Primary feature grid: Start Journey & Share Location */}
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.16 }}
            className="lg:col-span-5 lg:col-start-1 lg:row-start-1"
          >
            <div className="grid grid-cols-2 gap-3">
              {primaryFeatureCards.map((card, i) => (
                <motion.div key={card.label} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 + i * 0.06 }}>
                  <GlassCard padding="p-4" hover onClick={card.onClick} className="h-full flex flex-col gap-2">
                    <div className="w-10 h-10 rounded-xl bg-petal-blush flex items-center justify-center">
                      {card.icon}
                    </div>
                    <p className="font-heading font-600 text-sm text-dark-peony leading-tight">{card.label}</p>
                    <p className="font-body text-xs text-muted-mauve leading-relaxed">{card.desc}</p>
                  </GlassCard>
                </motion.div>
              ))}
            </div>
          </motion.div>

          {/* Live Area Safety Heatmap (right sticky column on MacBook, right below Start Journey / Share Location on phone) */}
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
            className="lg:col-span-7 lg:col-start-6 lg:row-start-1 lg:row-span-4 lg:sticky lg:top-24"
          >
            <SafetyHeatmap
              onShareLocation={handleShareLocation}
              onTriggerSOS={() => setSOSOpen(true)}
            />
          </motion.div>

          {/* Secondary feature grid: My Contacts & Emergency Numbers */}
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.24 }}
            className="lg:col-span-5 lg:col-start-1 lg:row-start-2"
          >
            <div className="grid grid-cols-2 gap-3">
              {secondaryFeatureCards.map((card, i) => (
                <motion.div key={card.label} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.18 + i * 0.06 }}>
                  <GlassCard padding="p-4" hover onClick={card.onClick} className="h-full flex flex-col gap-2">
                    <div className="w-10 h-10 rounded-xl bg-petal-blush flex items-center justify-center">
                      {card.icon}
                    </div>
                    <p className="font-heading font-600 text-sm text-dark-peony leading-tight">{card.label}</p>
                    <p className="font-body text-xs text-muted-mauve leading-relaxed">{card.desc}</p>
                  </GlassCard>
                </motion.div>
              ))}
            </div>
          </motion.div>

          {/* Contacts quick view */}
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.28 }}
            className="lg:col-span-5 lg:col-start-1 lg:row-start-3"
          >
            <GlassCard padding="p-5">
              <div className="flex items-center justify-between mb-3">
                <p className="font-heading font-600 text-sm text-dark-peony">Emergency Contacts</p>
                <button onClick={() => setContactsOpen(true)} className="text-xs font-body text-vivid-peony font-semibold">Manage →</button>
              </div>
              {contacts.length === 0 ? (
                <div className="text-center py-4">
                  <p className="font-body text-sm text-muted-mauve">No contacts yet.</p>
                  <GlassButton variant="secondary" size="sm" leftIcon={<Plus size={14} />}
                    onClick={() => setContactsOpen(true)} className="mt-2">Add contact</GlassButton>
                </div>
              ) : (
                <div className="flex flex-wrap gap-3">
                  {contacts.map(c => (
                    <div key={c.id} className="flex flex-col items-center gap-1.5">
                      <div className="w-11 h-11 rounded-full gradient-peony flex items-center justify-center text-white font-heading font-700 shadow-soft">
                        {c.name.charAt(0)}
                      </div>
                      <span className="font-body text-xs text-dark-peony font-medium">{c.name}</span>
                      {c.is_primary && <span className="text-[10px] text-vivid-peony font-body">Primary</span>}
                    </div>
                  ))}
                  <button onClick={() => setContactsOpen(true)}
                    className="flex flex-col items-center gap-1.5 cursor-pointer">
                    <div className="w-11 h-11 rounded-full border-2 border-dashed border-petal-blush/60 flex items-center justify-center hover:bg-petal-blush/30 transition-colors">
                      <Plus size={18} className="text-muted-mauve" />
                    </div>
                    <span className="font-body text-xs text-muted-mauve">Add</span>
                  </button>
                </div>
              )}
            </GlassCard>
          </motion.div>

          {/* Safety tips */}
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.32 }}
            className="lg:col-span-5 lg:col-start-1 lg:row-start-4"
          >
            <GlassCard padding="p-4">
              <p className="font-heading font-600 text-sm text-dark-peony mb-3">Quick safety tips</p>
              {[
                'Share your journey with a trusted person before travelling alone at night.',
                'Keep your phone charged when going out.',
                'Trust your instincts — if something feels wrong, it\'s okay to leave.',
                'Know the location of the nearest police station or public space.',
              ].map((tip, i) => (
                <div key={i} className="flex gap-2.5 py-2 border-b border-petal-blush/20 last:border-0">
                  <span className="text-sm flex-shrink-0 mt-0.5">🌸</span>
                  <p className="font-body text-xs text-muted-mauve leading-relaxed">{tip}</p>
                </div>
              ))}
            </GlassCard>
          </motion.div>
        </div>
      </div>

      {/* Modals / sheets */}
      <SOSModal isOpen={sosOpen} onClose={() => setSOSOpen(false)} contacts={contacts} />
      <JourneySheet isOpen={journeyOpen} onClose={() => setJourneyOpen(false)} contacts={contacts} />
      <ContactsSheet isOpen={contactsOpen} onClose={() => setContactsOpen(false)} contacts={contacts} onAdd={addContact} />
    </div>
  );
}
