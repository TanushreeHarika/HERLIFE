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
    <div className="ios-app-shell min-h-dvh flex flex-col bg-petal-white">
      <AppHeader />

      <main className="flex-1 pb-nav">
        <AnimatePresence mode="wait">
          <motion.div
            key={location.pathname}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
            className="min-h-full"
          >
            <Outlet />
          </motion.div>
        </AnimatePresence>
      </main>

      {/* Mobile bottom nav */}
      <nav className="ios-tab-bar fixed bottom-0 left-1/2 z-40 w-full max-w-[430px] -translate-x-1/2 px-3 pb-[env(safe-area-inset-bottom)]">
        <div className="ios-tab-bar-inner flex items-center justify-around px-1 py-2">
          {navItems.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                `flex min-h-12 min-w-[56px] flex-col items-center justify-center gap-1 rounded-2xl px-2 py-1.5 transition-all active:scale-[0.97] ${
                  isActive
                    ? 'text-deep-rose'
                    : 'text-muted-mauve'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <div className={`relative rounded-xl p-1 transition-all ${isActive ? 'bg-petal-blush/60' : ''}`}>
                    <Icon size={22} strokeWidth={isActive ? 2.2 : 1.8} />
                    {isActive && (
                      <motion.div
                        layoutId="nav-indicator"
                        className="absolute inset-0 rounded-xl bg-vivid-peony/10"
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

    </div>
  );
}
