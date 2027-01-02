
import { BrowserRouter, Routes, Route, Navigate, useMatch } from 'react-router-dom';
import { useAuth } from '@/features/authentication/hooks/useAuth';
import { lazy, Suspense } from 'react';
import { LoadingScreen } from '@/components/ui/LoadingScreen';

const WelcomePage = lazy(() => import('@/features/authentication/components/WelcomePage').then(m => ({ default: m.WelcomePage })));
const AuthCallback = lazy(() => import('@/features/authentication/components/AuthCallback').then(m => ({ default: m.AuthCallback })));
const OnboardingFlow = lazy(() => import('@/features/onboarding/components/OnboardingFlow').then(m => ({ default: m.OnboardingFlow })));
const DashboardPage = lazy(() => import('@/features/dashboard/components/DashboardPage').then(m => ({ default: m.DashboardPage })));
const HealthHubPage = lazy(() => import('@/features/dashboard/components/HealthHubPage').then(m => ({ default: m.HealthHubPage })));
const PeriodTrackerPage = lazy(() => import('@/features/period-tracking/components/PeriodTrackerPage').then(m => ({ default: m.PeriodTrackerPage })));
const PeriodCalendarPage = lazy(() => import('@/features/period-tracking/components/PeriodCalendarPage').then(m => ({ default: m.PeriodCalendarPage })));
const SelfCareGuidePage = lazy(() => import('@/features/period-tracking/components/SelfCareGuidePage').then(m => ({ default: m.SelfCareGuidePage })));
const PeriodCarePage = lazy(() => import('@/features/period-tracking/components/PeriodCarePage').then(m => ({ default: m.PeriodCarePage })));
const WellnessPage = lazy(() => import('@/features/wellness/components/WellnessPage').then(m => ({ default: m.WellnessPage })));
const NotesPage = lazy(() => import('@/features/notes/components/NotesPage').then(m => ({ default: m.NotesPage })));
const SafetyPage = lazy(() => import('@/features/safety/components/SafetyPage').then(m => ({ default: m.SafetyPage })));
const ProfilePage = lazy(() => import('@/features/profile/components/ProfilePage').then(m => ({ default: m.ProfilePage })));
const NotificationsPage = lazy(() => import('@/features/notifications/components/NotificationsPage').then(m => ({ default: m.NotificationsPage })));
const AppLayout = lazy(() => import('@/components/navigation/AppLayout').then(m => ({ default: m.AppLayout })));

function HomeRedirect() {
  const { user, isGuest, isLoading } = useAuth();

  if (isLoading) return <LoadingScreen />;

  if (user || isGuest) {
    const onboarded = localStorage.getItem('herlife_onboarded') === 'true';
    return <Navigate to={onboarded ? '/app' : '/onboarding'} replace />;
  }

  return <WelcomePage />;
}

function RequireAuth({ children }: { children: React.ReactNode }) {
  const { user, isGuest, isLoading } = useAuth();

  if (isLoading) return <LoadingScreen />;
  if (!user && !isGuest) return <Navigate to="/" replace />;

  return <>{children}</>;
}

function RequireOnboarding({ children }: { children: React.ReactNode }) {
  const onboarded = localStorage.getItem('herlife_onboarded') === 'true';
  const periodRoute = useMatch('/app/health/period/*');

  if (!onboarded && !periodRoute) return <Navigate to="/onboarding" replace />;

  return <>{children}</>;
}

export function AppRouter() {
  return (
    <BrowserRouter>
      <Suspense fallback={<LoadingScreen />}>
        <Routes>
          <Route path="/" element={<HomeRedirect />} />
          <Route path="/auth/callback" element={<AuthCallback />} />

          <Route
            path="/onboarding"
            element={
              <RequireAuth>
                <OnboardingFlow />
              </RequireAuth>
            }
          />

          <Route
            path="/app"
            element={
              <RequireAuth>
                <RequireOnboarding>
                  <AppLayout />
                </RequireOnboarding>
              </RequireAuth>
            }
          >
            <Route index element={<DashboardPage />} />
            <Route path="health" element={<HealthHubPage />} />
            <Route path="health/period" element={<PeriodTrackerPage />} />
            <Route path="health/period/calendar" element={<PeriodCalendarPage />} />
            <Route path="health/period/self-care" element={<SelfCareGuidePage />} />
            <Route path="health/period/care" element={<PeriodCarePage />} />
            <Route path="health/wellness" element={<WellnessPage />} />
            <Route path="safety" element={<SafetyPage />} />
            <Route path="notes" element={<NotesPage />} />
            <Route path="profile" element={<ProfilePage />} />
            <Route path="notifications" element={<NotificationsPage />} />
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
    </BrowserRouter>
  );
}
