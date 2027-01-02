import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { Home, Heart, Shield, FileText, User } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { AppHeader } from './AppHeader';

const navItems = [
  { to: '/app', label: 'Home', icon: Home, end: true },
  { to: '/app/health', label: 'Health', icon: Heart, end: false },
  { to: '/app/safety', label: 'Safety', icon: Shield, end: false },
  { to: '/app/notes', label: 'Notes', icon: FileText, end: false },
  { to: '/app/profile', label: 'Profile', icon: User, end: false },
];

export function AppLayout() {
  const location = useLocation();

  return (
    <div className="min-h-dvh flex flex-col bg-petal-white">
      {/* Desktop sidebar + mobile bottom nav */}
      <AppHeader />

      <main className="flex-1 pb-nav lg:pb-0 lg:pl-64">
        <AnimatePresence mode="wait">
          <motion.div
            key={location.pathname}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
            className="h-full"
          >
            <Outlet />
          </motion.div>
        </AnimatePresence>
      </main>

      {/* Mobile bottom nav */}
      <nav className="glass-nav fixed bottom-0 left-0 right-0 z-40 safe-bottom lg:hidden">
        <div className="flex items-center justify-around px-2 py-2">
          {navItems.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                `flex flex-col items-center gap-0.5 px-3 py-1.5 rounded-2xl transition-all min-w-[52px] ${
                  isActive
                    ? 'text-deep-rose'
                    : 'text-muted-mauve'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <div className={`relative p-1.5 rounded-xl transition-all ${isActive ? 'bg-petal-blush' : ''}`}>
                    <Icon size={22} strokeWidth={isActive ? 2.2 : 1.8} />
                    {isActive && (
                      <motion.div
                        layoutId="nav-indicator"
                        className="absolute inset-0 rounded-xl gradient-peony opacity-15"
                      />
                    )}
                  </div>
                  <span className={`text-[10px] font-body font-medium leading-none ${isActive ? 'text-deep-rose' : 'text-muted-mauve'}`}>
                    {label}
                  </span>
                </>
              )}
            </NavLink>
          ))}
        </div>
      </nav>

      {/* Desktop sidebar */}
      <aside className="hidden lg:flex flex-col fixed top-0 left-0 h-full w-64 z-40 glass-card border-r border-petal-blush/40 rounded-none">
        <div className="p-6 border-b border-petal-blush/30">
          <span className="font-heading font-800 text-2xl text-gradient-peony">HERLIFE</span>
        </div>
        <nav className="flex-1 p-4 flex flex-col gap-1">
          {navItems.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                `flex items-center gap-3 px-4 py-3 rounded-card-sm font-body font-medium text-sm transition-all ${
                  isActive
                    ? 'bg-petal-blush text-deep-rose'
                    : 'text-muted-mauve hover:bg-petal-blush/40 hover:text-deep-rose'
                }`
              }
            >
              <Icon size={20} strokeWidth={1.8} />
              {label}
            </NavLink>
          ))}
        </nav>
      </aside>
    </div>
  );
}
