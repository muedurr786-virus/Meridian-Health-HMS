import { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, type User as FirebaseUser } from 'firebase/auth';
import {
  CalendarCheck2,
  ClipboardList,
  FileText,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  Menu,
  Pill,
  ShieldCheck,
  UserCog,
  Users,
  X,
} from 'lucide-react';
import { auth, authFetch, logOut, signInWithGoogle } from './lib/firebase';
import { ROLE_LABELS, type UserProfile } from './lib/types';
import { LandingAuth } from './components/LandingAuth';
import { PatientOnboarding } from './components/PatientOnboarding';
import { DashboardHome, type NavSection } from './components/DashboardHome';
import { AdminDirectoryView } from './components/AdminDirectoryView';
import { ClinicalRecordsView } from './components/ClinicalRecordsView';
import { FacultyAcademicView } from './components/FacultyAcademicView';
import { ProfileView } from './components/ProfileView';

type AppState =
  | { status: 'loading' }
  | { status: 'signed_out' }
  | { status: 'needs_onboarding'; email: string; suggestedName: string }
  | { status: 'ready'; user: UserProfile };

export default function App() {
  const [appState, setAppState] = useState<AppState>({ status: 'loading' });
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [section, setSection] = useState<NavSection>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [createIdSignal, setCreateIdSignal] = useState(0);
  const [toast, setToast] = useState<{ message: string; tone: 'success' | 'error' } | null>(null);

  const notify = useCallback((message: string, tone: 'success' | 'error' = 'success') => {
    setToast({ message, tone });
    window.setTimeout(() => {
      setToast((prev) => (prev?.message === message ? null : prev));
    }, 4000);
  }, []);

  const syncUser = useCallback(async (fbUser: FirebaseUser | null) => {
    if (!fbUser) {
      setAppState({ status: 'signed_out' });
      return;
    }
    try {
      const res = await authFetch('/api/auth/me');
      const data = await res.json();
      if (!res.ok) {
        setAuthError(data.error || 'Unable to verify your account.');
        setAppState({ status: 'signed_out' });
        return;
      }
      if (!data.registered) {
        setAppState({
          status: 'needs_onboarding',
          email: data.email || fbUser.email || '',
          suggestedName: data.suggestedName || fbUser.displayName || '',
        });
        return;
      }
      setAppState({ status: 'ready', user: data.user });
      setSection('dashboard');
      setAuthError(null);
    } catch {
      setAuthError('Unable to reach Meridian Health servers. Please try again.');
      setAppState({ status: 'signed_out' });
    }
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (fbUser) => {
      void syncUser(fbUser);
    });
    return () => unsub();
  }, [syncUser]);

  const handleSignIn = async () => {
    setAuthError(null);
    setAuthBusy(true);
    try {
      await signInWithGoogle();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Sign-in was cancelled.';
      if (!msg.includes('popup-closed-by-user')) {
        setAuthError('Sign-in could not be completed. Please allow popups and try again.');
      }
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSignOut = async () => {
    await logOut();
    setAppState({ status: 'signed_out' });
    setSection('dashboard');
    setMobileMenuOpen(false);
  };

  if (appState.status === 'loading') {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <div className="text-center">
          <div className="mx-auto h-7 w-7 animate-spin rounded-full border-2 border-slate-200 border-t-teal-700" />
          <p className="mt-3 text-sm text-slate-600">Loading Meridian Health...</p>
        </div>
      </div>
    );
  }

  if (appState.status === 'signed_out') {
    return <LandingAuth onSignIn={handleSignIn} busy={authBusy} error={authError} />;
  }

  if (appState.status === 'needs_onboarding') {
    return (
      <PatientOnboarding
        email={appState.email}
        suggestedName={appState.suggestedName}
        onRegistered={(user) => {
          setAppState({ status: 'ready', user });
          setSection('dashboard');
          notify(`Welcome, ${user.fullName}. Your Patient ID is ${user.hospitalId}.`);
        }}
        onSignOut={handleSignOut}
      />
    );
  }

  const user = appState.user;

  const navItems: Array<{ id: NavSection; label: string; icon: typeof LayoutDashboard }> = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  ];

  if (user.role === 'admin') {
    navItems.push(
      { id: 'directory', label: 'Hospital IDs', icon: ShieldCheck },
      { id: 'patients', label: 'Patients', icon: Users },
      { id: 'records', label: 'Reports', icon: FileText },
      { id: 'prescriptions', label: 'Prescriptions', icon: Pill },
      { id: 'attendance', label: 'Attendance', icon: CalendarCheck2 },
      { id: 'grades', label: 'Grades', icon: GraduationCap },
    );
  } else if (user.role === 'doctor') {
    navItems.push(
      { id: 'patients', label: 'Patients', icon: Users },
      { id: 'records', label: 'Patient Reports', icon: FileText },
      { id: 'prescriptions', label: 'Prescriptions', icon: Pill },
    );
  } else if (user.role === 'nurse') {
    navItems.push({ id: 'patients', label: 'Patients', icon: Users });
  } else if (user.role === 'teacher') {
    navItems.push(
      { id: 'attendance', label: 'Attendance', icon: CalendarCheck2 },
      { id: 'grades', label: 'Grades', icon: GraduationCap },
    );
  } else if (user.role === 'patient') {
    navItems.push(
      { id: 'records', label: 'Medical Records', icon: ClipboardList },
      { id: 'prescriptions', label: 'Prescriptions', icon: Pill },
    );
  }

  navItems.push({ id: 'profile', label: 'My Profile', icon: UserCog });

  const sectionTitle =
    navItems.find((item) => item.id === section)?.label || 'Dashboard';

  const handleNav = (id: NavSection) => {
    setSection(id);
    setMobileMenuOpen(false);
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 lg:flex">
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-30 bg-slate-900/40 lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
          aria-hidden="true"
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r border-slate-200 bg-white transition-transform duration-200 lg:static lg:translate-x-0 ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex h-16 items-center justify-between border-b border-slate-200 px-6">
          <span className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap">
            Meridian Health
          </span>
          <button
            type="button"
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 lg:hidden"
            onClick={() => setMobileMenuOpen(false)}
            aria-label="Close navigation"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-5" aria-label="Workspace">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = section === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNav(item.id)}
                className={`flex w-full items-center gap-3 rounded-lg px-3.5 py-2.5 text-sm font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-teal-50 text-teal-800'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="border-t border-slate-200 p-4">
          <div className="px-2">
            <p className="truncate text-sm font-medium text-slate-900">{user.fullName}</p>
            <p className="mt-0.5 truncate text-xs text-slate-500">
              {ROLE_LABELS[user.role]} · <span className="font-mono tabular-nums">{user.hospitalId}</span>
            </p>
          </div>
          <button
            type="button"
            onClick={handleSignOut}
            className="mt-3 flex w-full items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap"
          >
            <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-4 border-b border-slate-200 bg-white px-5 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
              aria-label="Open navigation"
            >
              <Menu className="h-5 w-5" aria-hidden="true" />
            </button>
            <div className="flex min-w-0 items-center gap-2 text-sm">
              <span className="hidden text-slate-400 sm:inline">{ROLE_LABELS[user.role]}</span>
              <span className="hidden text-slate-300 sm:inline" aria-hidden="true">/</span>
              <h1 className="truncate font-semibold text-slate-900">{sectionTitle}</h1>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {user.role === 'admin' && (
              <button
                type="button"
                onClick={() => {
                  setSection('directory');
                  setCreateIdSignal((n) => n + 1);
                }}
                className="rounded-lg bg-teal-700 px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-teal-800 whitespace-nowrap shrink-0"
              >
                Create Hospital ID
              </button>
            )}
            {user.role === 'doctor' && section !== 'prescriptions' && (
              <button
                type="button"
                onClick={() => setSection('prescriptions')}
                className="rounded-lg bg-teal-700 px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-teal-800 whitespace-nowrap shrink-0"
              >
                Prescriptions
              </button>
            )}
            {user.role === 'teacher' && section !== 'grades' && (
              <button
                type="button"
                onClick={() => setSection('grades')}
                className="rounded-lg bg-teal-700 px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-teal-800 whitespace-nowrap shrink-0"
              >
                Upload Grades
              </button>
            )}
            {user.role === 'patient' && section !== 'records' && (
              <button
                type="button"
                onClick={() => setSection('records')}
                className="rounded-lg bg-teal-700 px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-teal-800 whitespace-nowrap shrink-0"
              >
                Medical Records
              </button>
            )}
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 px-5 py-8 lg:px-8">
          {toast && (
            <div
              role="status"
              className={`mb-6 flex items-center justify-between rounded-lg border px-4 py-3 text-sm ${
                toast.tone === 'error'
                  ? 'border-red-200 bg-red-50 text-red-800'
                  : 'border-teal-200 bg-teal-50 text-teal-900'
              }`}
            >
              <span>{toast.message}</span>
              <button
                type="button"
                onClick={() => setToast(null)}
                aria-label="Dismiss notification"
                className="ml-4 opacity-70 hover:opacity-100"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          )}

          {section === 'dashboard' && (
            <DashboardHome user={user} onNavigate={handleNav} notify={notify} />
          )}

          {section === 'directory' && user.role === 'admin' && (
            <AdminDirectoryView
              currentUser={user}
              notify={notify}
              openCreateSignal={createIdSignal}
            />
          )}

          {(section === 'patients' || section === 'records' || section === 'prescriptions') && (
            <ClinicalRecordsView
              currentUser={user}
              initialTab={
                section === 'patients'
                  ? 'patients'
                  : section === 'prescriptions'
                  ? 'prescriptions'
                  : 'records'
              }
              notify={notify}
            />
          )}

          {(section === 'attendance' || section === 'grades') &&
            (user.role === 'teacher' || user.role === 'admin') && (
              <FacultyAcademicView
                initialTab={section === 'grades' ? 'grades' : 'attendance'}
                notify={notify}
              />
            )}

          {section === 'profile' && (
            <ProfileView
              user={user}
              onUpdated={(updated) => setAppState({ status: 'ready', user: updated })}
              onDeleted={handleSignOut}
              notify={notify}
            />
          )}
        </main>
      </div>
    </div>
  );
}
