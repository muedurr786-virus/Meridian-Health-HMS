import { useEffect, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { authFetch } from '../lib/firebase';
import { ROLE_LABELS, type DashboardData, type UserProfile } from '../lib/types';

export type NavSection =
  | 'dashboard'
  | 'directory'
  | 'patients'
  | 'records'
  | 'prescriptions'
  | 'attendance'
  | 'grades'
  | 'profile';

interface DashboardHomeProps {
  user: UserProfile;
  onNavigate: (section: NavSection) => void;
  notify: (message: string, tone?: 'success' | 'error') => void;
}

export function DashboardHome({ user, onNavigate, notify }: DashboardHomeProps) {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const load = async () => {
      setLoading(true);
      try {
        const res = await authFetch('/api/dashboard');
        const json = await res.json();
        if (!res.ok) {
          if (active) notify(json.error || 'Unable to load dashboard.', 'error');
          return;
        }
        if (active) setData(json);
      } catch {
        if (active) notify('Unable to load dashboard summary.', 'error');
      } finally {
        if (active) setLoading(false);
      }
    };
    void load();
    return () => {
      active = false;
    };
  }, [user.role]);

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-28 animate-pulse rounded-xl border border-slate-200 bg-white" />
          ))}
        </div>
        <div className="h-64 animate-pulse rounded-xl border border-slate-200 bg-white" />
      </div>
    );
  }

  const stats = data?.stats;

  const kpis: Array<{ label: string; value: string | number; meta: string }> =
    user.role === 'admin'
      ? [
          {
            label: 'Total Hospital IDs',
            value: stats?.totalUsers ?? 0,
            meta: `${stats?.doctors ?? 0} doctors · ${stats?.nurses ?? 0} nurses · ${stats?.staff ?? 0} staff`,
          },
          {
            label: 'Registered Patients',
            value: stats?.patients ?? 0,
            meta: `${stats?.medicalRecords ?? 0} records on file`,
          },
          {
            label: 'Active Prescriptions',
            value: stats?.activePrescriptions ?? 0,
            meta: 'Issued by physicians',
          },
          {
            label: 'Attendance Rate',
            value: `${stats?.attendanceRate ?? 0}%`,
            meta: `${stats?.gradeEntries ?? 0} grades · ${stats?.averageScore ?? 0}% avg`,
          },
        ]
      : user.role === 'doctor'
      ? [
          {
            label: 'Registered Patients',
            value: stats?.patients ?? 0,
            meta: 'Active hospital roster',
          },
          {
            label: 'Patient Reports',
            value: stats?.medicalRecords ?? 0,
            meta: 'Labs, imaging & notes',
          },
          {
            label: 'Active Prescriptions',
            value: stats?.activePrescriptions ?? 0,
            meta: 'Editable treatment plans',
          },
          {
            label: 'Clinical Team',
            value: (stats?.doctors ?? 0) + (stats?.nurses ?? 0),
            meta: `${stats?.doctors ?? 0} doctors · ${stats?.nurses ?? 0} nurses`,
          },
        ]
      : user.role === 'teacher'
      ? [
          {
            label: 'Attendance Rate',
            value: `${stats?.attendanceRate ?? 0}%`,
            meta: `${stats?.attendanceSessions ?? 0} logged entries`,
          },
          {
            label: 'Uploaded Grades',
            value: stats?.gradeEntries ?? 0,
            meta: `${stats?.averageScore ?? 0}% mean score`,
          },
          {
            label: 'Faculty Accounts',
            value: stats?.teachers ?? 0,
            meta: 'Academic medicine',
          },
          {
            label: 'Hospital ID',
            value: user.hospitalId,
            meta: user.department || 'Academic Medicine',
          },
        ]
      : user.role === 'patient'
      ? [
          {
            label: 'My Medical Records',
            value: stats?.medicalRecords ?? 0,
            meta: 'View, add, edit & delete',
          },
          {
            label: 'Active Prescriptions',
            value: stats?.activePrescriptions ?? 0,
            meta: 'Prescribed by doctors',
          },
          {
            label: 'Blood Group',
            value: user.bloodGroup || 'Unset',
            meta: user.allergies ? `Allergies: ${user.allergies}` : 'No allergies listed',
          },
          {
            label: 'Patient ID',
            value: user.hospitalId,
            meta: 'Self-registered profile',
          },
        ]
      : [
          {
            label: 'Registered Patients',
            value: stats?.patients ?? 0,
            meta: 'Active care directory',
          },
          {
            label: 'Doctors On Roster',
            value: stats?.doctors ?? 0,
            meta: 'Attending physicians',
          },
          {
            label: 'Nurses & Staff',
            value: (stats?.nurses ?? 0) + (stats?.staff ?? 0),
            meta: `${stats?.nurses ?? 0} nurses · ${stats?.staff ?? 0} staff`,
          },
          {
            label: 'Assigned Shift',
            value: user.shift ? user.shift.split(' ')[0] : 'Standard',
            meta: user.department || 'General Operations',
          },
        ];

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-2 border-b border-slate-200 pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight text-slate-900">
            Welcome, {user.fullName}
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            <span>{ROLE_LABELS[user.role]}</span>
            <span className="mx-2 text-slate-300" aria-hidden="true">·</span>
            <span className="font-mono text-xs text-slate-700 tabular-nums">{user.hospitalId}</span>
            {user.department && (
              <>
                <span className="mx-2 text-slate-300" aria-hidden="true">·</span>
                <span>{user.department}</span>
              </>
            )}
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('profile')}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-teal-700 hover:text-teal-800 whitespace-nowrap shrink-0"
        >
          <span>Manage Profile</span>
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      <section className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {kpis.map((item) => (
          <div key={item.label} className="rounded-xl border border-slate-200 bg-white p-5">
            <p className="text-xs font-medium text-slate-500">{item.label}</p>
            <p className="mt-2 font-mono text-2xl font-semibold text-slate-900 tabular-nums truncate">
              {item.value}
            </p>
            <p className="mt-1.5 text-xs text-slate-500 truncate">{item.meta}</p>
          </div>
        ))}
      </section>

      {(user.role === 'admin' || user.role === 'doctor' || user.role === 'patient') && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <section className="rounded-xl border border-slate-200 bg-white p-6">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <h3 className="text-base font-semibold text-slate-900">
                {user.role === 'patient' ? 'Recent Medical Records' : 'Recent Patient Reports'}
              </h3>
              <button
                type="button"
                onClick={() => onNavigate('records')}
                className="text-xs font-medium text-teal-700 hover:text-teal-800"
              >
                View all
              </button>
            </div>
            <div className="mt-4 divide-y divide-slate-100">
              {(data?.recentRecords ?? []).length === 0 ? (
                <p className="py-6 text-sm text-slate-500">No medical records yet.</p>
              ) : (
                data!.recentRecords.slice(0, 4).map((r) => (
                  <div key={r.id} className="py-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-sm font-medium text-slate-900">{r.title}</span>
                      <span className="font-mono text-xs text-slate-500 tabular-nums shrink-0">
                        {r.recordDate}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-slate-500">
                      {r.patientName} · {r.recordType} · {r.status}
                    </p>
                  </div>
                ))
              )}
            </div>
          </section>

          <section className="rounded-xl border border-slate-200 bg-white p-6">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <h3 className="text-base font-semibold text-slate-900">
                {user.role === 'patient' ? 'My Prescriptions' : 'Recent Prescriptions'}
              </h3>
              <button
                type="button"
                onClick={() => onNavigate('prescriptions')}
                className="text-xs font-medium text-teal-700 hover:text-teal-800"
              >
                View all
              </button>
            </div>
            <div className="mt-4 divide-y divide-slate-100">
              {(data?.recentPrescriptions ?? []).length === 0 ? (
                <p className="py-6 text-sm text-slate-500">No prescriptions recorded.</p>
              ) : (
                data!.recentPrescriptions.slice(0, 4).map((rx) => (
                  <div key={rx.id} className="py-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-sm font-medium text-slate-900">
                        {rx.medication} · {rx.dosage}
                      </span>
                      <span
                        className={`text-xs font-medium capitalize shrink-0 ${
                          rx.status === 'active' ? 'text-emerald-700' : 'text-slate-500'
                        }`}
                      >
                        {rx.status}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-slate-500">
                      {rx.patientName} · {rx.frequency} · {rx.duration}
                    </p>
                  </div>
                ))
              )}
            </div>
          </section>
        </div>
      )}

      {(user.role === 'admin' || user.role === 'teacher') && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <section className="rounded-xl border border-slate-200 bg-white p-6">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <h3 className="text-base font-semibold text-slate-900">Recent Attendance</h3>
              <button
                type="button"
                onClick={() => onNavigate('attendance')}
                className="text-xs font-medium text-teal-700 hover:text-teal-800"
              >
                Manage
              </button>
            </div>
            <div className="mt-4 divide-y divide-slate-100">
              {(data?.recentAttendance ?? []).length === 0 ? (
                <p className="py-6 text-sm text-slate-500">No attendance logged yet.</p>
              ) : (
                data!.recentAttendance.slice(0, 4).map((a) => (
                  <div key={a.id} className="flex items-center justify-between gap-4 py-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-slate-900">{a.studentName}</p>
                      <p className="truncate text-xs text-slate-500">
                        {a.courseName} · {a.sessionDate}
                      </p>
                    </div>
                    <span
                      className={`text-xs font-medium capitalize shrink-0 ${
                        a.status === 'present'
                          ? 'text-emerald-700'
                          : a.status === 'absent'
                          ? 'text-red-700'
                          : a.status === 'late'
                          ? 'text-amber-700'
                          : 'text-slate-600'
                      }`}
                    >
                      {a.status}
                    </span>
                  </div>
                ))
              )}
            </div>
          </section>

          <section className="rounded-xl border border-slate-200 bg-white p-6">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <h3 className="text-base font-semibold text-slate-900">Recent Grades</h3>
              <button
                type="button"
                onClick={() => onNavigate('grades')}
                className="text-xs font-medium text-teal-700 hover:text-teal-800"
              >
                Upload Grades
              </button>
            </div>
            <div className="mt-4 divide-y divide-slate-100">
              {(data?.recentGrades ?? []).length === 0 ? (
                <p className="py-6 text-sm text-slate-500">No grades uploaded yet.</p>
              ) : (
                data!.recentGrades.slice(0, 4).map((g) => (
                  <div key={g.id} className="flex items-center justify-between gap-4 py-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-slate-900">{g.studentName}</p>
                      <p className="truncate text-xs text-slate-500">
                        {g.assessmentTitle} · {g.courseName}
                      </p>
                    </div>
                    <div className="text-right font-mono text-xs tabular-nums shrink-0">
                      <span className="font-semibold text-teal-800">{g.letterGrade}</span>
                      <span className="ml-2 text-slate-500">
                        {g.score}/{g.maxScore}
                      </span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </section>
        </div>
      )}

      {(user.role === 'staff' || user.role === 'nurse') && (
        <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
            <h3 className="text-base font-semibold text-slate-900">Hospital Roster Overview</h3>
            {user.role === 'nurse' && (
              <button
                type="button"
                onClick={() => onNavigate('patients')}
                className="text-xs font-medium text-teal-700 hover:text-teal-800"
              >
                View Patients
              </button>
            )}
          </div>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                  <th className="px-6 py-3">ID</th>
                  <th className="px-6 py-3">Name</th>
                  <th className="px-6 py-3">Role</th>
                  <th className="px-6 py-3">Department</th>
                  <th className="px-6 py-3">Shift</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(data?.directoryPreview ?? []).map((member) => (
                  <tr key={member.id} className="hover:bg-slate-50/70">
                    <td className="px-6 py-3 font-mono text-xs text-slate-700 tabular-nums whitespace-nowrap">
                      {member.hospitalId}
                    </td>
                    <td className="px-6 py-3 font-medium text-slate-900">{member.fullName}</td>
                    <td className="px-6 py-3 text-slate-600">{ROLE_LABELS[member.role]}</td>
                    <td className="px-6 py-3 text-slate-600">{member.department || '—'}</td>
                    <td className="px-6 py-3 text-slate-500">{member.shift || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
