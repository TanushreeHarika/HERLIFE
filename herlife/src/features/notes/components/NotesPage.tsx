import { useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Plus, Search, Pin, Archive, Trash2, Check, Tag, Bell } from 'lucide-react';
import { format } from 'date-fns';
import { GlassCard } from '@/components/glass/GlassCard';
import { GlassButton } from '@/components/glass/GlassButton';
import { GlassInput } from '@/components/glass/GlassInput';
import { GlassModal } from '@/components/glass/GlassModal';
import { GlassBottomSheet } from '@/components/glass/GlassBottomSheet';
import type { Note, NoteCategory, ChecklistItem } from '@/types/common';

// ─── Default categories ───────────────────────────────────────────────────────
const DEFAULT_CATEGORIES: NoteCategory[] = [
  { id: 'personal', user_id: 'u1', name: 'Personal',  color: '#D84080', icon: '💜' },
  { id: 'health',   user_id: 'u1', name: 'Health',    color: '#B01050', icon: '🏥' },
  { id: 'work',     user_id: 'u1', name: 'Work',      color: '#780830', icon: '💼' },
  { id: 'college',  user_id: 'u1', name: 'College',   color: '#B175A5', icon: '📚' },
  { id: 'shopping', user_id: 'u1', name: 'Shopping',  color: '#CC5671', icon: '🛍️' },
  { id: 'ideas',    user_id: 'u1', name: 'Ideas',     color: '#E07A94', icon: '💡' },
  { id: 'travel',   user_id: 'u1', name: 'Travel',    color: '#8E2B44', icon: '✈️' },
];

// ─── Sample notes ─────────────────────────────────────────────────────────────
const SAMPLE_NOTES: Note[] = [
  {
    id: '1', user_id: 'u1', category_id: 'health', title: 'Doctor appointment prep',
    content: 'Questions to ask: cycle irregularity, iron levels, vitamin D test',
    is_pinned: true, is_archived: false, has_checklist: false,
    created_at: '2026-11-28T10:00:00Z', updated_at: '2026-11-29T14:00:00Z',
  },
  {
    id: '2', user_id: 'u1', category_id: 'personal', title: 'Weekly gratitude',
    content: 'Grateful for: morning chai, the sunset yesterday, a kind message from Priya ☀️',
    is_pinned: true, is_archived: false, has_checklist: false,
    created_at: '2026-11-27T08:00:00Z', updated_at: '2026-11-27T08:00:00Z',
  },
  {
    id: '3', user_id: 'u1', category_id: 'shopping', title: 'Grocery list',
    content: '', is_pinned: false, is_archived: false, has_checklist: true,
    checklist_items: [
      { id: 'a', text: 'Spinach', completed: true },
      { id: 'b', text: 'Oats', completed: false },
      { id: 'c', text: 'Almonds', completed: false },
      { id: 'd', text: 'Coconut milk', completed: true },
    ],
    created_at: '2026-11-30T07:00:00Z', updated_at: '2026-11-30T09:00:00Z',
  },
  {
    id: '4', user_id: 'u1', category_id: 'ideas', title: 'Blog post ideas',
    content: '1. Self-care routines for busy weeks\n2. Mindful movement at home\n3. Period self-care guide',
    is_pinned: false, is_archived: false, has_checklist: false,
    created_at: '2026-11-25T16:00:00Z', updated_at: '2026-11-25T16:00:00Z',
  },
  {
    id: '5', user_id: 'u1', category_id: 'travel', title: 'Goa trip packing',
    content: '', is_pinned: false, is_archived: false, has_checklist: true,
    checklist_items: [
      { id: 'x', text: 'Sunscreen SPF 50', completed: false },
      { id: 'y', text: 'Period products', completed: false },
      { id: 'z', text: 'Comfortable sandals', completed: false },
    ],
    created_at: '2026-11-24T12:00:00Z', updated_at: '2026-11-24T12:00:00Z',
  },
];

// ─── Note card colours ────────────────────────────────────────────────────────
const PASTEL_BG = [
  'rgba(255,240,246,0.9)', 'rgba(252,212,230,0.75)',
  'rgba(247,214,220,0.8)', 'rgba(248,168,204,0.25)',
  'rgba(238,159,179,0.2)',
];

function NoteCard({
  note, categories, onEdit, onPin, onDelete,
}: {
  note: Note; categories: NoteCategory[];
  onEdit: (n: Note) => void; onPin: (id: string) => void; onDelete: (id: string) => void;
}) {
  const cat = categories.find(c => c.id === note.category_id);
  const bg = PASTEL_BG[Math.abs(note.id.charCodeAt(0)) % PASTEL_BG.length];
  const checkDone = note.checklist_items?.filter(i => i.completed).length ?? 0;
  const checkTotal = note.checklist_items?.length ?? 0;

  return (
    <motion.div
      layout
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.9 }}
      whileHover={{ y: -2 }}
      transition={{ type: 'spring', stiffness: 400, damping: 30 }}
      className="rounded-card border border-petal-blush/40 shadow-glass cursor-pointer overflow-hidden"
      style={{ background: bg }}
      onClick={() => onEdit(note)}
    >
      <div className="p-4 flex flex-col gap-2">
        {/* Pin + Category row */}
        <div className="flex items-center justify-between gap-2">
          {cat && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-pill text-[10px] font-body font-semibold"
              style={{ background: `${cat.color}20`, color: cat.color }}>
              {cat.icon} {cat.name}
            </span>
          )}
          {note.is_pinned && <Pin size={12} className="text-vivid-peony flex-shrink-0 ml-auto" fill="currentColor" />}
        </div>

        {/* Title */}
        {note.title && (
          <h4 className="font-heading font-600 text-sm text-dark-peony leading-snug line-clamp-2">{note.title}</h4>
        )}

        {/* Content */}
        {note.content && !note.has_checklist && (
          <p className="font-body text-xs text-muted-mauve leading-relaxed line-clamp-3">{note.content}</p>
        )}

        {/* Checklist preview */}
        {note.has_checklist && note.checklist_items && (
          <div className="flex flex-col gap-1 mt-0.5">
            {note.checklist_items.slice(0, 3).map(item => (
              <div key={item.id} className="flex items-center gap-2">
                <div className={`w-3.5 h-3.5 rounded-full border flex items-center justify-center flex-shrink-0 ${
                  item.completed ? 'bg-deep-rose border-deep-rose' : 'border-muted-mauve/50'
                }`}>
                  {item.completed && <Check size={8} className="text-white" />}
                </div>
                <span className={`font-body text-xs ${item.completed ? 'line-through text-muted-mauve/60' : 'text-dark-peony'}`}>
                  {item.text}
                </span>
              </div>
            ))}
            {checkTotal > 3 && (
              <span className="font-body text-[10px] text-muted-mauve ml-5">+{checkTotal - 3} more</span>
            )}
            <span className="font-body text-[10px] text-muted-mauve mt-1">{checkDone}/{checkTotal} done</span>
          </div>
        )}

        {/* Footer */}
        <div className="flex items-center justify-between mt-1 pt-2 border-t border-petal-blush/30">
          <span className="font-body text-[10px] text-muted-mauve">
            {format(new Date(note.updated_at), 'MMM d')}
          </span>
          <div className="flex gap-1">
            <button
              onClick={e => { e.stopPropagation(); onPin(note.id); }}
              className="p-1.5 rounded-full hover:bg-petal-blush/60 text-muted-mauve transition-colors"
              aria-label={note.is_pinned ? 'Unpin' : 'Pin'}
            >
              <Pin size={12} className={note.is_pinned ? 'text-vivid-peony' : ''} />
            </button>
            <button
              onClick={e => { e.stopPropagation(); onDelete(note.id); }}
              className="p-1.5 rounded-full hover:bg-emergency/10 text-muted-mauve hover:text-emergency transition-colors"
              aria-label="Delete"
            >
              <Trash2 size={12} />
            </button>
          </div>
        </div>
      </div>
    </motion.div>
  );
}

export function NotesPage() {
  const [notes, setNotes] = useState<Note[]>(SAMPLE_NOTES);
  const [categories] = useState<NoteCategory[]>(DEFAULT_CATEGORIES);
  const [search, setSearch] = useState('');
  const [activeCat, setActiveCat] = useState<string | null>(null);
  const [editNote, setEditNote] = useState<Note | null>(null);
  const [editorOpen, setEditorOpen] = useState(false);
  const [showArchived, setShowArchived] = useState(false);

  // Draft for editor
  const [draftTitle, setDraftTitle] = useState('');
  const [draftContent, setDraftContent] = useState('');
  const [draftCat, setDraftCat] = useState<string>('personal');
  const [draftChecklist, setDraftChecklist] = useState(false);
  const [draftItems, setDraftItems] = useState<ChecklistItem[]>([]);
  const [newItemText, setNewItemText] = useState('');

  const openNew = () => {
    setEditNote(null);
    setDraftTitle(''); setDraftContent(''); setDraftCat('personal');
    setDraftChecklist(false); setDraftItems([]);
    setEditorOpen(true);
  };

  const openEdit = (note: Note) => {
    setEditNote(note);
    setDraftTitle(note.title); setDraftContent(note.content);
    setDraftCat(note.category_id ?? 'personal');
    setDraftChecklist(note.has_checklist);
    setDraftItems(note.checklist_items ?? []);
    setEditorOpen(true);
  };

  const saveNote = () => {
    if (!draftTitle.trim() && !draftContent.trim() && draftItems.length === 0) return;
    const now = new Date().toISOString();
    if (editNote) {
      setNotes(ns => ns.map(n => n.id === editNote.id
        ? { ...n, title: draftTitle, content: draftContent, category_id: draftCat, has_checklist: draftChecklist, checklist_items: draftItems, updated_at: now }
        : n));
    } else {
      const newNote: Note = {
        id: crypto.randomUUID(), user_id: 'u1',
        title: draftTitle, content: draftContent,
        category_id: draftCat, is_pinned: false, is_archived: false,
        has_checklist: draftChecklist, checklist_items: draftItems,
        created_at: now, updated_at: now,
      };
      setNotes(ns => [newNote, ...ns]);
    }
    setEditorOpen(false);
  };

  const togglePin = (id: string) => setNotes(ns => ns.map(n => n.id === id ? { ...n, is_pinned: !n.is_pinned } : n));
  const deleteNote = (id: string) => setNotes(ns => ns.filter(n => n.id !== id));
  const toggleItem = (id: string) => setDraftItems(items => items.map(i => i.id === id ? { ...i, completed: !i.completed } : i));
  const addItem = () => {
    if (!newItemText.trim()) return;
    setDraftItems(items => [...items, { id: crypto.randomUUID(), text: newItemText.trim(), completed: false }]);
    setNewItemText('');
  };
  const removeItem = (id: string) => setDraftItems(items => items.filter(i => i.id !== id));

  const filtered = useMemo(() => notes
    .filter(n => !n.is_archived || showArchived)
    .filter(n => !activeCat || n.category_id === activeCat)
    .filter(n => !search || n.title.toLowerCase().includes(search.toLowerCase()) || n.content.toLowerCase().includes(search.toLowerCase()))
    .sort((a, b) => {
      if (a.is_pinned && !b.is_pinned) return -1;
      if (!a.is_pinned && b.is_pinned) return 1;
      return new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime();
    }), [notes, activeCat, search, showArchived]);

  const pinned = filtered.filter(n => n.is_pinned);
  const unpinned = filtered.filter(n => !n.is_pinned);

  return (
    <div className="min-h-dvh bg-petal-white">
      <div className="pt-20 pb-6 px-4 max-w-xl mx-auto flex flex-col gap-4">

        {/* Header + New */}
        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="flex items-center justify-between">
          <h1 className="font-heading font-700 text-xl text-dark-peony">Notes</h1>
          <GlassButton variant="primary" size="sm" leftIcon={<Plus size={15} />} onClick={openNew}>
            New note
          </GlassButton>
        </motion.div>

        {/* Search */}
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 }}>
          <GlassInput
            placeholder="Search notes…"
            value={search}
            onChange={e => setSearch(e.target.value)}
            leftIcon={<Search size={15} />}
          />
        </motion.div>

        {/* Category filter chips */}
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.08 }}
          className="flex gap-2 overflow-x-auto pb-1 -mx-1 px-1">
          <button
            onClick={() => setActiveCat(null)}
            className={`flex-shrink-0 px-3 py-1.5 rounded-pill border text-xs font-body font-semibold transition-all ${
              !activeCat ? 'gradient-peony text-white border-transparent' : 'border-petal-blush/60 text-muted-mauve hover:bg-petal-blush/30'
            }`}
          >
            All
          </button>
          {categories.map(c => (
            <button key={c.id} onClick={() => setActiveCat(activeCat === c.id ? null : c.id)}
              className={`flex-shrink-0 px-3 py-1.5 rounded-pill border text-xs font-body font-semibold transition-all ${
                activeCat === c.id ? 'text-white border-transparent' : 'border-petal-blush/60 text-muted-mauve hover:bg-petal-blush/30'
              }`}
              style={activeCat === c.id ? { background: c.color } : {}}>
              {c.icon} {c.name}
            </button>
          ))}
        </motion.div>

        {/* Pinned */}
        {pinned.length > 0 && (
          <div>
            <p className="font-body text-xs font-semibold text-muted-mauve uppercase tracking-wider mb-2 flex items-center gap-1.5">
              <Pin size={11} fill="currentColor" /> Pinned
            </p>
            <div className="grid grid-cols-2 gap-3">
              <AnimatePresence>
                {pinned.map(n => <NoteCard key={n.id} note={n} categories={categories} onEdit={openEdit} onPin={togglePin} onDelete={deleteNote} />)}
              </AnimatePresence>
            </div>
          </div>
        )}

        {/* Others */}
        {unpinned.length > 0 && (
          <div>
            {pinned.length > 0 && <p className="font-body text-xs font-semibold text-muted-mauve uppercase tracking-wider mb-2 mt-1">Other notes</p>}
            <div className="grid grid-cols-2 gap-3">
              <AnimatePresence>
                {unpinned.map(n => <NoteCard key={n.id} note={n} categories={categories} onEdit={openEdit} onPin={togglePin} onDelete={deleteNote} />)}
              </AnimatePresence>
            </div>
          </div>
        )}

        {/* Empty */}
        {filtered.length === 0 && (
          <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} className="flex flex-col items-center py-16 gap-3">
            <span className="text-5xl">📝</span>
            <p className="font-heading font-600 text-base text-dark-peony">
              {search ? 'No notes found' : 'No notes yet'}
            </p>
            <p className="font-body text-sm text-muted-mauve text-center">
              {search ? 'Try a different search term.' : 'Tap "New note" to start writing.'}
            </p>
          </motion.div>
        )}
      </div>

      {/* ── Note Editor Sheet ── */}
      <GlassBottomSheet isOpen={editorOpen} onClose={() => setEditorOpen(false)}
        title={editNote ? 'Edit note' : 'New note'} snapHeight="full">
        <div className="flex flex-col gap-4 pb-6">

          {/* Title */}
          <GlassInput
            placeholder="Note title…"
            value={draftTitle}
            onChange={e => setDraftTitle(e.target.value)}
          />

          {/* Category */}
          <div>
            <p className="font-heading font-600 text-xs text-muted-mauve mb-2 uppercase tracking-wider">Category</p>
            <div className="flex gap-2 flex-wrap">
              {categories.map(c => (
                <button key={c.id} onClick={() => setDraftCat(c.id)}
                  className={`flex items-center gap-1 px-3 py-1.5 rounded-pill border text-xs font-body font-semibold transition-all ${
                    draftCat === c.id ? 'text-white border-transparent' : 'border-petal-blush/60 text-muted-mauve'
                  }`}
                  style={draftCat === c.id ? { background: c.color } : {}}>
                  {c.icon} {c.name}
                </button>
              ))}
            </div>
          </div>

          {/* Toggle checklist */}
          <div className="flex items-center justify-between p-3 rounded-card-sm glass-input">
            <div className="flex items-center gap-2 text-sm text-dark-peony font-body">
              <Check size={15} className="text-vivid-peony" /> Checklist mode
            </div>
            <button
              onClick={() => setDraftChecklist(v => !v)}
              className={`w-10 h-5.5 rounded-full relative transition-colors ${draftChecklist ? 'bg-deep-rose' : 'bg-petal-blush/60'}`}
              style={{ height: 22 }}
            >
              <span className={`absolute top-0.5 w-4.5 h-4.5 rounded-full bg-white shadow transition-transform ${draftChecklist ? 'translate-x-5' : 'translate-x-0.5'}`}
                style={{ width: 18, height: 18 }} />
            </button>
          </div>

          {/* Checklist editor */}
          {draftChecklist ? (
            <div className="flex flex-col gap-2">
              {draftItems.map(item => (
                <div key={item.id} className="flex items-center gap-2 p-2 rounded-xl bg-petal-blush/30">
                  <button onClick={() => toggleItem(item.id)}
                    className={`w-5 h-5 rounded-full border flex items-center justify-center flex-shrink-0 ${
                      item.completed ? 'bg-deep-rose border-deep-rose' : 'border-muted-mauve/50'
                    }`}>
                    {item.completed && <Check size={10} className="text-white" />}
                  </button>
                  <span className={`flex-1 font-body text-sm ${item.completed ? 'line-through text-muted-mauve/60' : 'text-dark-peony'}`}>{item.text}</span>
                  <button onClick={() => removeItem(item.id)} className="p-1 text-muted-mauve hover:text-emergency transition-colors">
                    <Trash2 size={13} />
                  </button>
                </div>
              ))}
              <div className="flex gap-2">
                <GlassInput placeholder="Add item…" value={newItemText}
                  onChange={e => setNewItemText(e.target.value)}
                  onKeyDown={e => e.key === 'Enter' && addItem()}
                  wrapperClassName="flex-1" />
                <GlassButton variant="glass" size="sm" onClick={addItem}><Plus size={15} /></GlassButton>
              </div>
            </div>
          ) : (
            <textarea
              value={draftContent}
              onChange={e => setDraftContent(e.target.value)}
              placeholder="Start writing…"
              rows={8}
              className="glass-input w-full px-4 py-3 text-sm font-body text-dark-peony placeholder-muted-mauve/60 focus:outline-none focus:ring-2 focus:ring-peony-red/40 resize-none leading-relaxed"
            />
          )}

          <GlassButton variant="primary" size="lg" fullWidth onClick={saveNote}>
            Save note ✓
          </GlassButton>
        </div>
      </GlassBottomSheet>
    </div>
  );
}
