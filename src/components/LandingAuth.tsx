import { useState } from 'react';
import { ArrowRight, Building2, ClipboardList, GraduationCap, ShieldCheck, Stethoscope } from 'lucide-react';

interface LandingAuthProps {
  onSignIn: () => Promise<void>;
  busy: boolean;
  error: string | null;
}

const HERO_IMAGE = '/src/assets/images/hospital_campus_hero_1798624515027.jpg';

export function LandingAuth({ onSignIn, busy, error }: LandingAuthProps) {
  const [imgFailed, setImgFailed] = useState(false);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-8 px-6 lg:px-10">
          <span className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0">
            Meridian Health
          </span>
          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600">
            <a href="#roles" className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0">
              Access Roles
            </a>
            <a href="#clinical" className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0">
              Clinical Care
            </a>
            <a href="#academic" className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0">
              Faculty Portal
            </a>
            <a href="#patients" className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0">
              Patient Access
            </a>
          </nav>
          <button
            type="button"
            onClick={onSignIn}
            disabled={busy}
            className="rounded-lg bg-teal-700 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-teal-800 disabled:opacity-60 whitespace-nowrap shrink-0"
          >
            {busy ? 'Signing in...' : 'Sign In'}
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-6 py-10 lg:px-10 lg:py-14">
        <section className="grid grid-cols-1 items-stretch gap-8 lg:grid-cols-12">
          <div className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-8 lg:col-span-6 lg:p-12">
            <div>
              <p className="text-xs font-medium tracking-wide text-teal-700">
                Teaching Hospital &amp; Medical Center
              </p>
              <h1
                className="mt-4 text-balance text-3xl font-semibold leading-tight tracking-tight text-slate-900 sm:text-4xl lg:text-[2.65rem]"
                style={{ textWrap: 'balance' }}
              >
                Unified care, faculty, and patient records under one secure system
              </h1>
              <p className="mt-5 max-w-xl text-base leading-relaxed text-slate-600">
                Role-based hospital management connecting administrators, physicians, nurses,
                operations staff, academic faculty, and patients with verified access to every record.
              </p>

              {error && (
                <div
                  role="alert"
                  className="mt-6 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
                >
                  {error}
                </div>
              )}

              <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
                <button
                  type="button"
                  onClick={onSignIn}
                  disabled={busy}
                  className="inline-flex items-center justify-center gap-2.5 rounded-lg bg-teal-700 px-6 py-3 text-sm font-medium text-white transition-colors hover:bg-teal-800 disabled:opacity-60 whitespace-nowrap shrink-0"
                >
                  <span>{busy ? 'Connecting...' : 'Continue with Google'}</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>

            <div className="mt-10 border-t border-slate-200 pt-6 text-sm text-slate-600">
              <p className="leading-relaxed">
                Hospital IDs for <span className="font-medium text-slate-900">Staff, Nurses, Doctors, and Teachers</span> are issued exclusively by an Administrator.{' '}
                <span className="font-medium text-slate-900">Patients</span> may sign in with Google to register their own profile immediately.
              </p>
            </div>
          </div>

          <div className="relative min-h-[320px] overflow-hidden rounded-xl border border-slate-200 bg-slate-200 lg:col-span-6 lg:min-h-[480px]">
            {!imgFailed ? (
              <img
                src={HERO_IMAGE}
                alt="Sunlit atrium of Meridian Health Teaching Hospital"
                referrerPolicy="no-referrer"
                onError={() => setImgFailed(true)}
                className="h-full w-full object-cover object-center"
              />
            ) : (
              <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-teal-900 via-slate-800 to-slate-900 p-8 text-white">
                <Building2 className="h-12 w-12 text-teal-200" aria-hidden="true" />
                <p className="mt-4 text-lg font-medium">Meridian Health Campus</p>
              </div>
            )}
            <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-950/80 via-slate-950/35 to-transparent p-6 sm:p-8">
              <p className="text-sm font-medium text-white">
                Main Clinical Wing &amp; Academic Atrium
              </p>
              <p className="mt-1 text-xs text-slate-200">
                Role-verified access · Inpatient care · Outpatient diagnostics · Resident training
              </p>
            </div>
          </div>
        </section>

        <section
          id="roles"
          className="mt-10 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4"
        >
          <div className="rounded-xl border border-slate-200 bg-white p-6">
            <ShieldCheck className="h-5 w-5 text-teal-700" aria-hidden="true" />
            <h2 className="mt-4 text-base font-semibold text-slate-900">Administration</h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              Sole authority to create, assign, edit, and deactivate hospital IDs across every department.
            </p>
          </div>

          <div id="clinical" className="rounded-xl border border-slate-200 bg-white p-6">
            <Stethoscope className="h-5 w-5 text-teal-700" aria-hidden="true" />
            <h2 className="mt-4 text-base font-semibold text-slate-900">Doctors, Nurses &amp; Staff</h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              Dedicated dashboards and profile management. Physicians review patient reports and update prescriptions.
            </p>
          </div>

          <div id="academic" className="rounded-xl border border-slate-200 bg-white p-6">
            <GraduationCap className="h-5 w-5 text-teal-700" aria-hidden="true" />
            <h2 className="mt-4 text-base font-semibold text-slate-900">Academic Faculty</h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              Teachers track daily clinical rotation attendance and upload individual or batch CSV assessment grades.
            </p>
          </div>

          <div id="patients" className="rounded-xl border border-slate-200 bg-white p-6">
            <ClipboardList className="h-5 w-5 text-teal-700" aria-hidden="true" />
            <h2 className="mt-4 text-base font-semibold text-slate-900">Patient Self-Service</h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              Patients create and edit their own profile, manage personal medical records, and view active prescriptions.
            </p>
          </div>
        </section>
      </main>

      <footer className="mt-8 border-t border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-2 px-6 py-6 text-xs text-slate-500 sm:flex-row sm:items-center lg:px-10">
          <span>Meridian Health Teaching Hospital</span>
          <span>Encrypted PostgreSQL record storage · Role-based access enforcement</span>
        </div>
      </footer>
    </div>
  );
}
