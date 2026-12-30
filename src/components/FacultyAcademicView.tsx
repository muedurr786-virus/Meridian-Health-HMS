import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Pencil, Plus, Search, Trash2, Upload, X } from 'lucide-react';
import { authFetch } from '../lib/firebase';
import type { AttendanceItem, AttendanceStatus, GradeItem } from '../lib/types';
import { ConfirmDialog } from './ConfirmDialog';

interface FacultyAcademicViewProps {
  initialTab?: 'attendance' | 'grades';
  notify: (message: string, tone?: 'success' | 'error') => void;
}

export function FacultyAcademicView({
  initialTab = 'attendance',
  notify,
}: FacultyAcademicViewProps) {
  const [tab, setTab] = useState<'attendance' | 'grades'>(initialTab);
  const [attendance, setAttendance] = useState<AttendanceItem[]>([]);
  const [grades, setGrades] = useState<GradeItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | AttendanceStatus>('all');

  const [attModalOpen, setAttModalOpen] = useState(false);
  const [editingAtt, setEditingAtt] = useState<AttendanceItem | null>(null);
  const [attForm, setAttForm] = useState({
    studentName: '',
    studentCode: '',
    courseName: 'Clinical Pharmacology',
    sessionDate: new Date().toISOString().slice(0, 10),
    status: 'present' as AttendanceStatus,
    notes: '',
  });

  const [gradeModalOpen, setGradeModalOpen] = useState(false);
  const [editingGrade, setEditingGrade] = useState<GradeItem | null>(null);
  const [gradeForm, setGradeForm] = useState({
    studentName: '',
    studentCode: '',
    courseName: 'Clinical Pharmacology',
    assessmentTitle: '',
    term: 'Fall 2026',
    score: '90',
    maxScore: '100',
    remarks: '',
  });

  const [deleteTarget, setDeleteTarget] = useState<{ type: 'attendance' | 'grade'; id: number; label: string } | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const csvInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  const loadData = async () => {
    setLoading(true);
    try {
      const [attRes, grRes] = await Promise.all([
        authFetch('/api/attendance'),
        authFetch('/api/grades'),
      ]);
      const attData = await attRes.json();
      const grData = await grRes.json();
      setAttendance(attData.attendance || []);
      setGrades(grData.grades || []);
    } catch {
      notify('Unable to load academic records.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
  }, []);

  const filteredAttendance = useMemo(() => {
    const q = search.trim().toLowerCase();
    return attendance.filter((a) => {
      if (statusFilter !== 'all' && a.status !== statusFilter) return false;
      if (!q) return true;
      return (
        a.studentName.toLowerCase().includes(q) ||
        a.studentCode.toLowerCase().includes(q) ||
        a.courseName.toLowerCase().includes(q)
      );
    });
  }, [attendance, search, statusFilter]);

  const filteredGrades = useMemo(() => {
    const q = search.trim().toLowerCase();
    return grades.filter((g) => {
      if (!q) return true;
      return (
        g.studentName.toLowerCase().includes(q) ||
        g.studentCode.toLowerCase().includes(q) ||
        g.courseName.toLowerCase().includes(q) ||
        g.assessmentTitle.toLowerCase().includes(q)
      );
    });
  }, [grades, search]);

  const saveAttendance = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      if (editingAtt) {
        const res = await authFetch(`/api/attendance/${editingAtt.id}`, {
          method: 'PATCH',
          body: JSON.stringify(attForm),
        });
        const data = await res.json();
        if (!res.ok) {
          notify(data.error || 'Unable to update attendance.', 'error');
          return;
        }
        setAttendance((prev) =>
          prev.map((item) => (item.id === editingAtt.id ? { ...item, ...data.record } : item)),
        );
        notify('Attendance record updated.');
      } else {
        const res = await authFetch('/api/attendance', {
          method: 'POST',
          body: JSON.stringify(attForm),
        });
        const data = await res.json();
        if (!res.ok) {
          notify(data.error || 'Unable to save attendance.', 'error');
          return;
        }
        setAttendance((prev) => [data.record, ...prev]);
        notify('Attendance marked.');
      }
      setAttModalOpen(false);
    } catch {
      notify('Network error while saving attendance.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const quickUpdateStatus = async (record: AttendanceItem, status: AttendanceStatus) => {
    try {
      const res = await authFetch(`/api/attendance/${record.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      const data = await res.json();
      if (!res.ok) {
        notify(data.error || 'Unable to update status.', 'error');
        return;
      }
      setAttendance((prev) =>
        prev.map((item) => (item.id === record.id ? { ...item, status: data.record.status } : item)),
      );
    } catch {
      notify('Network error.', 'error');
    }
  };

  const saveGrade = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    const payload = {
      studentName: gradeForm.studentName.trim(),
      studentCode: gradeForm.studentCode.trim(),
      courseName: gradeForm.courseName.trim(),
      assessmentTitle: gradeForm.assessmentTitle.trim(),
      term: gradeForm.term.trim(),
      score: Number(gradeForm.score),
      maxScore: Number(gradeForm.maxScore),
      remarks: gradeForm.remarks.trim(),
    };
    try {
      if (editingGrade) {
        const res = await authFetch(`/api/grades/${editingGrade.id}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
        const data = await res.json();
        if (!res.ok) {
          notify(data.error || 'Unable to update grade.', 'error');
          return;
        }
        setGrades((prev) =>
          prev.map((item) => (item.id === editingGrade.id ? { ...item, ...data.grade } : item)),
        );
        notify('Grade updated.');
      } else {
        const res = await authFetch('/api/grades', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        const data = await res.json();
        if (!res.ok) {
          notify(data.error || 'Unable to upload grade.', 'error');
          return;
        }
        setGrades((prev) => [data.grade, ...prev]);
        notify('Grade uploaded.');
      }
      setGradeModalOpen(false);
    } catch {
      notify('Network error while saving grade.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCsvUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const lines = text
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean);
      if (lines.length < 2) {
        notify('CSV must include a header row and at least one grade row.', 'error');
        return;
      }
      // Expected columns: studentName,studentCode,courseName,assessmentTitle,term,score,maxScore,remarks
      const entries = lines.slice(1).map((line) => {
        const cols = line.split(',').map((c) => c.trim().replace(/^"|"$/g, ''));
        return {
          studentName: cols[0] || '',
          studentCode: cols[1] || '',
          courseName: cols[2] || 'Clinical Rotation',
          assessmentTitle: cols[3] || 'Assessment',
          term: cols[4] || 'Fall 2026',
          score: Number(cols[5] || 0),
          maxScore: Number(cols[6] || 100),
          remarks: cols[7] || '',
        };
      });

      const res = await authFetch('/api/grades/bulk', {
        method: 'POST',
        body: JSON.stringify({ entries }),
      });
      const data = await res.json();
      if (!res.ok) {
        notify(data.error || 'CSV upload failed. Check columns and score values.', 'error');
        return;
      }
      setGrades((prev) => [...data.grades, ...prev]);
      notify(`Uploaded ${data.count} grade entries from CSV.`);
    } catch {
      notify('Unable to parse CSV file.', 'error');
    } finally {
      if (csvInputRef.current) csvInputRef.current.value = '';
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setSubmitting(true);
    try {
      const endpoint =
        deleteTarget.type === 'attendance'
          ? `/api/attendance/${deleteTarget.id}`
          : `/api/grades/${deleteTarget.id}`;
      const res = await authFetch(endpoint, { method: 'DELETE' });
      const data = await res.json();
      if (!res.ok) {
        notify(data.error || 'Unable to delete entry.', 'error');
        return;
      }
      if (deleteTarget.type === 'attendance') {
        setAttendance((prev) => prev.filter((item) => item.id !== deleteTarget.id));
      } else {
        setGrades((prev) => prev.filter((item) => item.id !== deleteTarget.id));
      }
      notify('Entry deleted.');
      setDeleteTarget(null);
    } catch {
      notify('Network error.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1 w-fit">
          <button
            type="button"
            onClick={() => setTab('attendance')}
            className={`rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              tab === 'attendance' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Attendance
          </button>
          <button
            type="button"
            onClick={() => setTab('grades')}
            className={`rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              tab === 'grades' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Grades
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {tab === 'attendance' && (
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'all' | AttendanceStatus)}
              aria-label="Filter attendance status"
              className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 focus:border-teal-700 focus:outline-none"
            >
              <option value="all">All Statuses</option>
              <option value="present">Present</option>
              <option value="late">Late</option>
              <option value="excused">Excused</option>
              <option value="absent">Absent</option>
            </select>
          )}

          <div className="relative flex-1 sm:w-56 sm:flex-none">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search trainee or course..."
              className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
            />
          </div>

          {tab === 'attendance' ? (
            <button
              type="button"
              onClick={() => {
                setEditingAtt(null);
                setAttForm({
                  studentName: '',
                  studentCode: '',
                  courseName: 'Clinical Pharmacology',
                  sessionDate: new Date().toISOString().slice(0, 10),
                  status: 'present',
                  notes: '',
                });
                setAttModalOpen(true);
              }}
              className="inline-flex items-center gap-2 rounded-lg bg-teal-700 px-4 py-2 text-sm font-medium text-white hover:bg-teal-800 whitespace-nowrap shrink-0"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Mark Attendance</span>
            </button>
          ) : (
            <>
              <input
                ref={csvInputRef}
                type="file"
                accept=".csv,text/csv"
                className="hidden"
                onChange={handleCsvUpload}
              />
              <button
                type="button"
                onClick={() => csvInputRef.current?.click()}
                className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
              >
                <Upload className="h-4 w-4" aria-hidden="true" />
                <span>Upload CSV</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setEditingGrade(null);
                  setGradeForm({
                    studentName: '',
                    studentCode: '',
                    courseName: 'Clinical Pharmacology',
                    assessmentTitle: '',
                    term: 'Fall 2026',
                    score: '90',
                    maxScore: '100',
                    remarks: '',
                  });
                  setGradeModalOpen(true);
                }}
                className="inline-flex items-center gap-2 rounded-lg bg-teal-700 px-4 py-2 text-sm font-medium text-white hover:bg-teal-800 whitespace-nowrap shrink-0"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>Add Grade</span>
              </button>
            </>
          )}
        </div>
      </div>

      {tab === 'grades' && (
        <p className="text-xs text-slate-500">
          CSV format: <span className="font-mono text-slate-700">studentName,studentCode,courseName,assessmentTitle,term,score,maxScore,remarks</span>
        </p>
      )}

      {tab === 'attendance' ? (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                  <th className="px-5 py-3">Date</th>
                  <th className="px-5 py-3">Trainee</th>
                  <th className="px-5 py-3">Course</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3">Notes</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading ? (
                  <tr>
                    <td colSpan={6} className="px-5 py-6">
                      <div className="h-4 w-full animate-pulse rounded bg-slate-100" />
                    </td>
                  </tr>
                ) : filteredAttendance.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-5 py-12 text-center text-sm text-slate-500">
                      No attendance records match your filter.
                    </td>
                  </tr>
                ) : (
                  filteredAttendance.map((a) => (
                    <tr key={a.id} className="hover:bg-slate-50/70">
                      <td className="px-5 py-3 font-mono text-xs text-slate-700 tabular-nums whitespace-nowrap">
                        {a.sessionDate}
                      </td>
                      <td className="px-5 py-3">
                        <div className="font-medium text-slate-900">{a.studentName}</div>
                        <div className="font-mono text-xs text-slate-500 tabular-nums">{a.studentCode}</div>
                      </td>
                      <td className="px-5 py-3 text-slate-700">{a.courseName}</td>
                      <td className="px-5 py-3">
                        <select
                          value={a.status}
                          aria-label={`Attendance status for ${a.studentName}`}
                          onChange={(e) => quickUpdateStatus(a, e.target.value as AttendanceStatus)}
                          className={`rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium capitalize focus:border-teal-700 focus:outline-none ${
                            a.status === 'present'
                              ? 'text-emerald-700'
                              : a.status === 'absent'
                              ? 'text-red-700'
                              : a.status === 'late'
                              ? 'text-amber-700'
                              : 'text-slate-700'
                          }`}
                        >
                          <option value="present">Present</option>
                          <option value="late">Late</option>
                          <option value="excused">Excused</option>
                          <option value="absent">Absent</option>
                        </select>
                      </td>
                      <td className="px-5 py-3 text-xs text-slate-500">{a.notes || '—'}</td>
                      <td className="px-5 py-3 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingAtt(a);
                            setAttForm({
                              studentName: a.studentName,
                              studentCode: a.studentCode,
                              courseName: a.courseName,
                              sessionDate: a.sessionDate,
                              status: a.status,
                              notes: a.notes,
                            });
                            setAttModalOpen(true);
                          }}
                          className="inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
                        >
                          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Edit</span>
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setDeleteTarget({
                              type: 'attendance',
                              id: a.id,
                              label: `${a.studentName} (${a.sessionDate})`,
                            })
                          }
                          className="ml-1 inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Delete</span>
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                  <th className="px-5 py-3">Trainee</th>
                  <th className="px-5 py-3">Course &amp; Assessment</th>
                  <th className="px-5 py-3">Term</th>
                  <th className="px-5 py-3 text-right">Score</th>
                  <th className="px-5 py-3 text-right">Grade</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading ? (
                  <tr>
                    <td colSpan={6} className="px-5 py-6">
                      <div className="h-4 w-full animate-pulse rounded bg-slate-100" />
                    </td>
                  </tr>
                ) : filteredGrades.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-5 py-12 text-center text-sm text-slate-500">
                      No grade entries uploaded yet.
                    </td>
                  </tr>
                ) : (
                  filteredGrades.map((g) => (
                    <tr key={g.id} className="hover:bg-slate-50/70">
                      <td className="px-5 py-3">
                        <div className="font-medium text-slate-900">{g.studentName}</div>
                        <div className="font-mono text-xs text-slate-500 tabular-nums">{g.studentCode}</div>
                      </td>
                      <td className="px-5 py-3">
                        <div className="text-slate-900">{g.assessmentTitle}</div>
                        <div className="text-xs text-slate-500">{g.courseName}</div>
                      </td>
                      <td className="px-5 py-3 text-slate-600 whitespace-nowrap">{g.term}</td>
                      <td className="px-5 py-3 text-right font-mono text-xs text-slate-800 tabular-nums whitespace-nowrap">
                        {g.score} / {g.maxScore}
                      </td>
                      <td className="px-5 py-3 text-right font-mono text-xs font-semibold text-teal-800 tabular-nums whitespace-nowrap">
                        {g.letterGrade}
                      </td>
                      <td className="px-5 py-3 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingGrade(g);
                            setGradeForm({
                              studentName: g.studentName,
                              studentCode: g.studentCode,
                              courseName: g.courseName,
                              assessmentTitle: g.assessmentTitle,
                              term: g.term,
                              score: String(g.score),
                              maxScore: String(g.maxScore),
                              remarks: g.remarks,
                            });
                            setGradeModalOpen(true);
                          }}
                          className="inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
                        >
                          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Edit</span>
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setDeleteTarget({
                              type: 'grade',
                              id: g.id,
                              label: `${g.studentName} — ${g.assessmentTitle}`,
                            })
                          }
                          className="ml-1 inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Delete</span>
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {attModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[1px]" role="dialog" aria-modal="true">
          <div className="w-full max-w-lg rounded-xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 pb-4">
              <h3 className="text-lg font-semibold text-slate-900">
                {editingAtt ? 'Edit Attendance' : 'Mark Attendance'}
              </h3>
              <button type="button" onClick={() => setAttModalOpen(false)} aria-label="Close" className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100">
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>
            <form onSubmit={saveAttendance} className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-sm font-medium text-slate-700">Student Name *</label>
                <input
                  required
                  value={attForm.studentName}
                  onChange={(e) => setAttForm({ ...attForm, studentName: e.target.value })}
                  className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-700 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700">Student Code *</label>
                <input
                  required
                  placeholder="MED-2026-045"
                  value={attForm.studentCode}
                  onChange={(e) => setAttForm({ ...attForm, studentCode: e.target.value })}
                  className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm focus:border-teal-700 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700">Course *</label>
                <input
                  required
                  value={attForm.courseName}
                  onChange={(e) => setAttForm({ ...attForm, courseName: e.target.value })}
                  className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-700 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700">Session Date *</label>
                <input
                  type="date"
                  required
                  value={attForm.sessionDate}
                  onChange={(e) => setAttForm({ ...attForm, sessionDate: e.target.value })}
                  className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-700 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700">Status</label>
                <select
                  value={attForm.status}
                  onChange={(e) => setAttForm({ ...attForm, status: e.target.value as AttendanceStatus })}
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-teal-700 focus:outline-none"
                >
                  <option value="present">Present</option>
                  <option value="late">Late</option>
                  <option value="excused">Excused</option>
                  <option value="absent">Absent</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700">Notes</label>
                <input
                  value={attForm.notes}
                  onChange={(e) => setAttForm({ ...attForm, notes: e.target.value })}
                  className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-700 focus:outline-none"
                />
              </div>
              <div className="flex items-center justify-end gap-3 border-t border-slate-200 pt-4 sm:col-span-2">
                <button type="button" onClick={() => setAttModalOpen(false)} className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">
                  Cancel
                </button>
                <button type="submit" disabled={submitting} className="rounded-lg bg-teal-700 px-5 py-2 text-sm font-medium text-white hover:bg-teal-800 disabled:opacity-60">
                  {submitting ? 'Saving...' : 'Save'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {gradeModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[1px]" role="dialog" aria-modal="true">
          <div className="w-full max-w-lg rounded-xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 pb-4">
              <h3 className="text-lg font-semibold text-slate-900">
                {editingGrade ? 'Edit Grade Entry' : 'Upload Grade'}
              </h3>
              <button type="button" onClick={() => setGradeModalOpen(false)} aria-label="Close" className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100">
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>
            <form onSubmit={saveGrade} className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-sm font-medium text-slate-700">Student Name *</label>
                <input
                  required
                  value={gradeForm.studentName}
                  onChange={(e) => setGradeForm({ ...gradeForm, studentName: e.target.value })}
                  className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-700 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700">Student Code *</label>
                <input
                  required
                  value={gradeForm.studentCode}
                  onChange={(e) => setGradeForm({ ...gradeForm, studentCode: e.target.value })}
                  className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm focus:border-teal-700 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700">Course *</label>
                <input
                  required
                  value={gradeForm.courseName}
                  onChange={(e) => setGradeForm({ ...gradeForm, courseName: e.target.value })}
                  className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-700 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700">Term *</label>
                <input
                  required
                  value={gradeForm.term}
                  onChange={(e) => setGradeForm({ ...gradeForm, term: e.target.value })}
                  className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-700 focus:outline-none"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-sm font-medium text-slate-700">Assessment Title *</label>
                <input
                  required
                  placeholder="e.g. OSCE Practical Exam"
                  value={gradeForm.assessmentTitle}
                  onChange={(e) => setGradeForm({ ...gradeForm, assessmentTitle: e.target.value })}
                  className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-700 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700">Score *</label>
                <input
                  type="number"
                  min={0}
                  max={1000}
                  required
                  value={gradeForm.score}
                  onChange={(e) => setGradeForm({ ...gradeForm, score: e.target.value })}
                  className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm focus:border-teal-700 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700">Max Score *</label>
                <input
                  type="number"
                  min={1}
                  max={1000}
                  required
                  value={gradeForm.maxScore}
                  onChange={(e) => setGradeForm({ ...gradeForm, maxScore: e.target.value })}
                  className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm focus:border-teal-700 focus:outline-none"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-sm font-medium text-slate-700">Remarks</label>
                <input
                  value={gradeForm.remarks}
                  onChange={(e) => setGradeForm({ ...gradeForm, remarks: e.target.value })}
                  className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-700 focus:outline-none"
                />
              </div>
              <div className="flex items-center justify-end gap-3 border-t border-slate-200 pt-4 sm:col-span-2">
                <button type="button" onClick={() => setGradeModalOpen(false)} className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">
                  Cancel
                </button>
                <button type="submit" disabled={submitting} className="rounded-lg bg-teal-700 px-5 py-2 text-sm font-medium text-white hover:bg-teal-800 disabled:opacity-60">
                  {submitting ? 'Saving...' : 'Save Grade'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title={`Delete ${deleteTarget?.type === 'attendance' ? 'attendance record' : 'grade entry'}?`}
        description={`"${deleteTarget?.label}" will be permanently deleted.`}
        confirmLabel="Delete"
        busy={submitting}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
