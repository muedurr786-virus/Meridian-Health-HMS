import React, { useEffect, useMemo, useState } from 'react';
import { Pencil, Pill, Plus, Search, Trash2, X } from 'lucide-react';
import { authFetch } from '../lib/firebase';
import type {
  MedicalRecordItem,
  PrescriptionItem,
  PrescriptionStatus,
  UserProfile,
} from '../lib/types';
import { ConfirmDialog } from './ConfirmDialog';

interface PatientSummary {
  id: number;
  hospitalId: string;
  email: string;
  fullName: string;
  phone: string;
  dateOfBirth: string;
  gender: string;
  bloodGroup: string;
  allergies: string;
}

interface ClinicalRecordsViewProps {
  currentUser: UserProfile;
  initialTab?: 'records' | 'prescriptions' | 'patients';
  notify: (message: string, tone?: 'success' | 'error') => void;
}

export function ClinicalRecordsView({
  currentUser,
  initialTab = 'records',
  notify,
}: ClinicalRecordsViewProps) {
  const isDoctorOrAdmin = currentUser.role === 'doctor' || currentUser.role === 'admin';
  const isPatient = currentUser.role === 'patient';
  const isNurse = currentUser.role === 'nurse';

  const [tab, setTab] = useState<'records' | 'prescriptions' | 'patients'>(
    isNurse ? 'patients' : initialTab,
  );
  const [patients, setPatients] = useState<PatientSummary[]>([]);
  const [records, setRecords] = useState<MedicalRecordItem[]>([]);
  const [prescriptions, setPrescriptions] = useState<PrescriptionItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [patientFilter, setPatientFilter] = useState<string>('all');

  const [recordModalOpen, setRecordModalOpen] = useState(false);
  const [editingRecord, setEditingRecord] = useState<MedicalRecordItem | null>(null);
  const [recordForm, setRecordForm] = useState({
    patientId: '',
    recordType: 'Lab Report',
    title: '',
    diagnosis: '',
    findings: '',
    recordDate: new Date().toISOString().slice(0, 10),
    doctorName: '',
    fileReference: '',
    status: 'Finalized' as 'Pending Review' | 'Finalized' | 'Follow-up Required',
  });

  const [rxModalOpen, setRxModalOpen] = useState(false);
  const [editingRx, setEditingRx] = useState<PrescriptionItem | null>(null);
  const [rxForm, setRxForm] = useState({
    patientId: '',
    medication: '',
    dosage: '',
    frequency: '',
    duration: '',
    instructions: '',
    status: 'active' as PrescriptionStatus,
    prescribedDate: new Date().toISOString().slice(0, 10),
  });

  const [deleteTarget, setDeleteTarget] = useState<{ type: 'record' | 'rx'; id: number; label: string } | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!isNurse) setTab(initialTab);
  }, [initialTab, isNurse]);

  const loadData = async () => {
    setLoading(true);
    try {
      const promises: Array<Promise<Response>> = [];
      if (isDoctorOrAdmin || isNurse) {
        promises.push(authFetch('/api/patients'));
      }
      if (isDoctorOrAdmin || isPatient) {
        promises.push(authFetch('/api/medical-records'));
        promises.push(authFetch('/api/prescriptions'));
      }

      const responses = await Promise.all(promises);
      let idx = 0;
      if (isDoctorOrAdmin || isNurse) {
        const pData = await responses[idx++].json();
        setPatients(pData.patients || []);
      }
      if (isDoctorOrAdmin || isPatient) {
        const rData = await responses[idx++].json();
        const rxData = await responses[idx++].json();
        setRecords(rData.records || []);
        setPrescriptions(rxData.prescriptions || []);
      }
    } catch {
      notify('Unable to load clinical records.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
  }, [currentUser.role]);

  const filteredRecords = useMemo(() => {
    const q = search.trim().toLowerCase();
    return records.filter((r) => {
      if (patientFilter !== 'all' && String(r.patientId) !== patientFilter) return false;
      if (!q) return true;
      return (
        r.title.toLowerCase().includes(q) ||
        r.diagnosis.toLowerCase().includes(q) ||
        r.fileReference.toLowerCase().includes(q) ||
        (r.patientName || '').toLowerCase().includes(q)
      );
    });
  }, [records, search, patientFilter]);

  const filteredRx = useMemo(() => {
    const q = search.trim().toLowerCase();
    return prescriptions.filter((p) => {
      if (patientFilter !== 'all' && String(p.patientId) !== patientFilter) return false;
      if (!q) return true;
      return (
        p.medication.toLowerCase().includes(q) ||
        p.instructions.toLowerCase().includes(q) ||
        (p.patientName || '').toLowerCase().includes(q) ||
        (p.doctorName || '').toLowerCase().includes(q)
      );
    });
  }, [prescriptions, search, patientFilter]);

  const filteredPatients = useMemo(() => {
    const q = search.trim().toLowerCase();
    return patients.filter((p) => {
      if (!q) return true;
      return (
        p.fullName.toLowerCase().includes(q) ||
        p.hospitalId.toLowerCase().includes(q) ||
        p.email.toLowerCase().includes(q)
      );
    });
  }, [patients, search]);

  const openNewRecord = () => {
    setEditingRecord(null);
    setRecordForm({
      patientId: isPatient ? String(currentUser.id) : patients[0] ? String(patients[0].id) : '',
      recordType: isPatient ? 'Medical History' : 'Lab Report',
      title: '',
      diagnosis: '',
      findings: '',
      recordDate: new Date().toISOString().slice(0, 10),
      doctorName: currentUser.role === 'doctor' ? currentUser.fullName : '',
      fileReference: '',
      status: 'Finalized',
    });
    setRecordModalOpen(true);
  };

  const openEditRecord = (r: MedicalRecordItem) => {
    setEditingRecord(r);
    setRecordForm({
      patientId: String(r.patientId),
      recordType: r.recordType,
      title: r.title,
      diagnosis: r.diagnosis,
      findings: r.findings,
      recordDate: r.recordDate,
      doctorName: r.doctorName,
      fileReference: r.fileReference,
      status: r.status as 'Pending Review' | 'Finalized' | 'Follow-up Required',
    });
    setRecordModalOpen(true);
  };

  const saveRecord = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      if (editingRecord) {
        const res = await authFetch(`/api/medical-records/${editingRecord.id}`, {
          method: 'PATCH',
          body: JSON.stringify({
            recordType: recordForm.recordType,
            title: recordForm.title.trim(),
            diagnosis: recordForm.diagnosis.trim(),
            findings: recordForm.findings.trim(),
            recordDate: recordForm.recordDate,
            doctorName: recordForm.doctorName.trim(),
            fileReference: recordForm.fileReference.trim(),
            status: recordForm.status,
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          notify(data.error || 'Unable to update medical record.', 'error');
          return;
        }
        setRecords((prev) =>
          prev.map((item) => (item.id === editingRecord.id ? { ...item, ...data.record } : item)),
        );
        notify('Medical record updated.');
      } else {
        const res = await authFetch('/api/medical-records', {
          method: 'POST',
          body: JSON.stringify({
            patientId: isPatient ? undefined : Number(recordForm.patientId),
            recordType: recordForm.recordType,
            title: recordForm.title.trim(),
            diagnosis: recordForm.diagnosis.trim(),
            findings: recordForm.findings.trim(),
            recordDate: recordForm.recordDate,
            doctorName: recordForm.doctorName.trim(),
            fileReference: recordForm.fileReference.trim(),
            status: recordForm.status,
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          notify(data.error || 'Unable to create medical record.', 'error');
          return;
        }
        setRecords((prev) => [data.record, ...prev]);
        notify('Medical record saved.');
      }
      setRecordModalOpen(false);
    } catch {
      notify('Network error while saving record.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const openNewRx = (defaultPatientId?: number) => {
    setEditingRx(null);
    setRxForm({
      patientId: defaultPatientId
        ? String(defaultPatientId)
        : patients[0]
        ? String(patients[0].id)
        : '',
      medication: '',
      dosage: '',
      frequency: '',
      duration: '',
      instructions: '',
      status: 'active',
      prescribedDate: new Date().toISOString().slice(0, 10),
    });
    setRxModalOpen(true);
  };

  const openEditRx = (p: PrescriptionItem) => {
    setEditingRx(p);
    setRxForm({
      patientId: String(p.patientId),
      medication: p.medication,
      dosage: p.dosage,
      frequency: p.frequency,
      duration: p.duration,
      instructions: p.instructions,
      status: p.status,
      prescribedDate: p.prescribedDate,
    });
    setRxModalOpen(true);
  };

  const saveRx = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      if (editingRx) {
        const res = await authFetch(`/api/prescriptions/${editingRx.id}`, {
          method: 'PATCH',
          body: JSON.stringify({
            medication: rxForm.medication.trim(),
            dosage: rxForm.dosage.trim(),
            frequency: rxForm.frequency.trim(),
            duration: rxForm.duration.trim(),
            instructions: rxForm.instructions.trim(),
            status: rxForm.status,
            prescribedDate: rxForm.prescribedDate,
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          notify(data.error || 'Unable to update prescription.', 'error');
          return;
        }
        setPrescriptions((prev) =>
          prev.map((item) => (item.id === editingRx.id ? { ...item, ...data.prescription } : item)),
        );
        notify('Prescription updated.');
      } else {
        const res = await authFetch('/api/prescriptions', {
          method: 'POST',
          body: JSON.stringify({
            patientId: Number(rxForm.patientId),
            medication: rxForm.medication.trim(),
            dosage: rxForm.dosage.trim(),
            frequency: rxForm.frequency.trim(),
            duration: rxForm.duration.trim(),
            instructions: rxForm.instructions.trim(),
            status: rxForm.status,
            prescribedDate: rxForm.prescribedDate,
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          notify(data.error || 'Unable to save prescription.', 'error');
          return;
        }
        setPrescriptions((prev) => [data.prescription, ...prev]);
        notify('Prescription issued.');
      }
      setRxModalOpen(false);
    } catch {
      notify('Network error while saving prescription.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setSubmitting(true);
    try {
      const endpoint =
        deleteTarget.type === 'record'
          ? `/api/medical-records/${deleteTarget.id}`
          : `/api/prescriptions/${deleteTarget.id}`;
      const res = await authFetch(endpoint, { method: 'DELETE' });
      const data = await res.json();
      if (!res.ok) {
        notify(data.error || 'Delete failed.', 'error');
        return;
      }
      if (deleteTarget.type === 'record') {
        setRecords((prev) => prev.filter((item) => item.id !== deleteTarget.id));
        notify('Medical record deleted.');
      } else {
        setPrescriptions((prev) => prev.filter((item) => item.id !== deleteTarget.id));
        notify('Prescription deleted.');
      }
      setDeleteTarget(null);
    } catch {
      notify('Network error while deleting item.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const statusTone = (status: string) => {
    if (status === 'active' || status === 'Finalized') return 'text-emerald-700';
    if (status === 'Pending Review' || status === 'Follow-up Required') return 'text-amber-700';
    if (status === 'discontinued') return 'text-red-700';
    return 'text-slate-600';
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1 w-fit">
          {!isNurse && (
            <>
              <button
                type="button"
                onClick={() => setTab('records')}
                className={`rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  tab === 'records' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {isPatient ? 'My Medical Records' : 'Patient Reports'}
              </button>
              <button
                type="button"
                onClick={() => setTab('prescriptions')}
                className={`rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  tab === 'prescriptions' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Prescriptions
              </button>
            </>
          )}
          {(isDoctorOrAdmin || isNurse) && (
            <button
              type="button"
              onClick={() => setTab('patients')}
              className={`rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                tab === 'patients' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Patients
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {isDoctorOrAdmin && tab !== 'patients' && patients.length > 0 && (
            <select
              value={patientFilter}
              onChange={(e) => setPatientFilter(e.target.value)}
              aria-label="Filter by patient"
              className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 focus:border-teal-700 focus:outline-none"
            >
              <option value="all">All Patients</option>
              {patients.map((p) => (
                <option key={p.id} value={String(p.id)}>
                  {p.fullName} ({p.hospitalId})
                </option>
              ))}
            </select>
          )}

          <div className="relative flex-1 sm:w-60 sm:flex-none">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search..."
              className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
            />
          </div>

          {tab === 'records' && (isDoctorOrAdmin || isPatient) && (
            <button
              type="button"
              onClick={openNewRecord}
              className="inline-flex items-center gap-2 rounded-lg bg-teal-700 px-4 py-2 text-sm font-medium text-white hover:bg-teal-800 whitespace-nowrap shrink-0"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>{isPatient ? 'Add Record' : 'Add Report'}</span>
            </button>
          )}

          {tab === 'prescriptions' && isDoctorOrAdmin && (
            <button
              type="button"
              onClick={() => openNewRx()}
              className="inline-flex items-center gap-2 rounded-lg bg-teal-700 px-4 py-2 text-sm font-medium text-white hover:bg-teal-800 whitespace-nowrap shrink-0"
            >
              <Pill className="h-4 w-4" aria-hidden="true" />
              <span>New Prescription</span>
            </button>
          )}
        </div>
      </div>

      {tab === 'records' && (
        <div className="space-y-4">
          {loading ? (
            <div className="rounded-xl border border-slate-200 bg-white p-8">
              <div className="h-5 w-48 animate-pulse rounded bg-slate-100" />
              <div className="mt-3 h-4 w-full animate-pulse rounded bg-slate-100" />
            </div>
          ) : filteredRecords.length === 0 ? (
            <div className="rounded-xl border border-slate-200 bg-white p-12 text-center">
              <p className="text-sm font-medium text-slate-900">No medical records found</p>
              <p className="mt-1 text-sm text-slate-500">
                Add a record or diagnostic report to build the patient timeline.
              </p>
            </div>
          ) : (
            filteredRecords.map((r) => (
              <article
                key={r.id}
                className="rounded-xl border border-slate-200 bg-white p-6"
              >
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div>
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
                      <span className="font-mono text-slate-700 tabular-nums">{r.fileReference || `REC-${r.id}`}</span>
                      <span aria-hidden="true">·</span>
                      <span>{r.recordType}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">{r.recordDate}</span>
                      <span aria-hidden="true">·</span>
                      <span className={`font-medium ${statusTone(r.status)}`}>{r.status}</span>
                    </div>
                    <h3 className="mt-2 text-lg font-semibold text-slate-900">{r.title}</h3>
                    <p className="mt-1 text-sm text-slate-600">
                      {!isPatient && r.patientName && (
                        <>
                          <span className="font-medium text-slate-800">{r.patientName}</span>
                          <span className="mx-1.5 text-slate-300" aria-hidden="true">·</span>
                        </>
                      )}
                      <span>{r.diagnosis || 'General clinical note'}</span>
                      {r.doctorName && (
                        <>
                          <span className="mx-1.5 text-slate-300" aria-hidden="true">·</span>
                          <span>{r.doctorName}</span>
                        </>
                      )}
                    </p>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => openEditRecord(r)}
                      className="inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
                    >
                      <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Edit</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget({ type: 'record', id: r.id, label: r.title })}
                      className="inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Delete</span>
                    </button>
                  </div>
                </div>
                <p className="mt-4 border-t border-slate-100 pt-4 text-sm leading-relaxed text-slate-700">
                  {r.findings}
                </p>
              </article>
            ))
          )}
        </div>
      )}

      {tab === 'prescriptions' && (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                  <th className="px-5 py-3">Medication</th>
                  {!isPatient && <th className="px-5 py-3">Patient</th>}
                  <th className="px-5 py-3">Regimen</th>
                  <th className="px-5 py-3">Prescribed</th>
                  <th className="px-5 py-3">Status</th>
                  {isDoctorOrAdmin && <th className="px-5 py-3 text-right">Actions</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading ? (
                  <tr>
                    <td colSpan={6} className="px-5 py-6">
                      <div className="h-4 w-full animate-pulse rounded bg-slate-100" />
                    </td>
                  </tr>
                ) : filteredRx.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-5 py-12 text-center text-sm text-slate-500">
                      No prescriptions recorded yet.
                    </td>
                  </tr>
                ) : (
                  filteredRx.map((rx) => (
                    <tr key={rx.id} className="hover:bg-slate-50/70">
                      <td className="px-5 py-3.5 align-top">
                        <div className="font-medium text-slate-900">
                          {rx.medication} <span className="font-normal text-slate-600">· {rx.dosage}</span>
                        </div>
                        {rx.instructions && (
                          <p className="mt-1 max-w-md text-xs text-slate-500">{rx.instructions}</p>
                        )}
                      </td>
                      {!isPatient && (
                        <td className="px-5 py-3.5 align-top">
                          <div className="text-slate-900">{rx.patientName}</div>
                          <div className="font-mono text-xs text-slate-500 tabular-nums">{rx.patientHospitalId}</div>
                        </td>
                      )}
                      <td className="px-5 py-3.5 align-top text-slate-700">
                        <div>{rx.frequency}</div>
                        <div className="text-xs text-slate-500">{rx.duration}</div>
                      </td>
                      <td className="px-5 py-3.5 align-top text-slate-600">
                        <div className="font-mono text-xs tabular-nums">{rx.prescribedDate}</div>
                        <div className="text-xs text-slate-500">{rx.doctorName}</div>
                      </td>
                      <td className="px-5 py-3.5 align-top whitespace-nowrap">
                        <span className={`text-xs font-medium capitalize ${statusTone(rx.status)}`}>
                          {rx.status}
                        </span>
                      </td>
                      {isDoctorOrAdmin && (
                        <td className="px-5 py-3.5 align-top text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => openEditRx(rx)}
                            className="inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
                          >
                            <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Update</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget({ type: 'rx', id: rx.id, label: rx.medication })}
                            className="ml-1 inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Delete</span>
                          </button>
                        </td>
                      )}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'patients' && (isDoctorOrAdmin || isNurse) && (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                  <th className="px-5 py-3">Patient ID</th>
                  <th className="px-5 py-3">Name &amp; Contact</th>
                  <th className="px-5 py-3">Blood Group</th>
                  <th className="px-5 py-3">Allergies</th>
                  {isDoctorOrAdmin && <th className="px-5 py-3 text-right">Actions</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading ? (
                  <tr>
                    <td colSpan={5} className="px-5 py-6">
                      <div className="h-4 w-full animate-pulse rounded bg-slate-100" />
                    </td>
                  </tr>
                ) : filteredPatients.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-5 py-12 text-center text-sm text-slate-500">
                      No patients registered yet.
                    </td>
                  </tr>
                ) : (
                  filteredPatients.map((p) => (
                    <tr key={p.id} className="hover:bg-slate-50/70">
                      <td className="px-5 py-3 font-mono text-xs font-medium text-slate-800 tabular-nums whitespace-nowrap">
                        {p.hospitalId}
                      </td>
                      <td className="px-5 py-3">
                        <div className="font-medium text-slate-900">{p.fullName}</div>
                        <div className="text-xs text-slate-500">{p.phone || p.email}</div>
                      </td>
                      <td className="px-5 py-3 font-mono text-xs text-slate-700">
                        {p.bloodGroup || '—'}
                      </td>
                      <td className="px-5 py-3 text-slate-600">
                        {p.allergies || 'None listed'}
                      </td>
                      {isDoctorOrAdmin && (
                        <td className="px-5 py-3 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => {
                              setPatientFilter(String(p.id));
                              setTab('records');
                            }}
                            className="rounded-md px-2.5 py-1.5 text-xs font-medium text-teal-700 hover:bg-teal-50"
                          >
                            View Reports
                          </button>
                          <button
                            type="button"
                            onClick={() => openNewRx(p.id)}
                            className="ml-1 rounded-md px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
                          >
                            Prescribe
                          </button>
                        </td>
                      )}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {recordModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[1px]"
          role="dialog"
          aria-modal="true"
        >
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 pb-4">
              <h3 className="text-lg font-semibold text-slate-900">
                {editingRecord ? 'Edit Medical Record' : isPatient ? 'Add Medical Record' : 'Add Patient Report'}
              </h3>
              <button
                type="button"
                onClick={() => setRecordModalOpen(false)}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
                aria-label="Close"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={saveRecord} className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
              {isDoctorOrAdmin && !editingRecord && (
                <div className="sm:col-span-2">
                  <label className="block text-sm font-medium text-slate-700" htmlFor="rec-patient">
                    Patient *
                  </label>
                  <select
                    id="rec-patient"
                    required
                    value={recordForm.patientId}
                    onChange={(e) => setRecordForm({ ...recordForm, patientId: e.target.value })}
                    className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-teal-700 focus:outline-none"
                  >
                    {patients.map((p) => (
                      <option key={p.id} value={String(p.id)}>
                        {p.fullName} ({p.hospitalId})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label className="block text-sm font-medium text-slate-700" htmlFor="rec-type">
                  Record Type *
                </label>
                <select
                  id="rec-type"
                  value={recordForm.recordType}
                  onChange={(e) => setRecordForm({ ...recordForm, recordType: e.target.value })}
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-teal-700 focus:outline-none"
                >
                  <option value="Lab Report">Lab Report</option>
                  <option value="Imaging">Imaging</option>
                  <option value="Consultation Note">Consultation Note</option>
                  <option value="Medical History">Medical History</option>
                  <option value="Allergy Log">Allergy Log</option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700" htmlFor="rec-date">
                  Record Date *
                </label>
                <input
                  id="rec-date"
                  type="date"
                  required
                  value={recordForm.recordDate}
                  onChange={(e) => setRecordForm({ ...recordForm, recordDate: e.target.value })}
                  className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-700 focus:outline-none"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-sm font-medium text-slate-700" htmlFor="rec-title">
                  Title *
                </label>
                <input
                  id="rec-title"
                  required
                  value={recordForm.title}
                  onChange={(e) => setRecordForm({ ...recordForm, title: e.target.value })}
                  placeholder="e.g. Complete Blood Count & Lipid Panel"
                  className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-700 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700" htmlFor="rec-diag">
                  Diagnosis / Summary
                </label>
                <input
                  id="rec-diag"
                  value={recordForm.diagnosis}
                  onChange={(e) => setRecordForm({ ...recordForm, diagnosis: e.target.value })}
                  className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-700 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700" htmlFor="rec-status">
                  Status
                </label>
                <select
                  id="rec-status"
                  value={recordForm.status}
                  onChange={(e) =>
                    setRecordForm({
                      ...recordForm,
                      status: e.target.value as 'Pending Review' | 'Finalized' | 'Follow-up Required',
                    })
                  }
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-teal-700 focus:outline-none"
                >
                  <option value="Finalized">Finalized</option>
                  <option value="Pending Review">Pending Review</option>
                  <option value="Follow-up Required">Follow-up Required</option>
                </select>
              </div>

              <div className="sm:col-span-2">
                <label className="block text-sm font-medium text-slate-700" htmlFor="rec-findings">
                  Findings &amp; Clinical Notes *
                </label>
                <textarea
                  id="rec-findings"
                  required
                  rows={4}
                  value={recordForm.findings}
                  onChange={(e) => setRecordForm({ ...recordForm, findings: e.target.value })}
                  className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-700 focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-end gap-3 border-t border-slate-200 pt-4 sm:col-span-2">
                <button
                  type="button"
                  onClick={() => setRecordModalOpen(false)}
                  className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="rounded-lg bg-teal-700 px-5 py-2 text-sm font-medium text-white hover:bg-teal-800 disabled:opacity-60"
                >
                  {submitting ? 'Saving...' : 'Save Record'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {rxModalOpen && isDoctorOrAdmin && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[1px]"
          role="dialog"
          aria-modal="true"
        >
          <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 pb-4">
              <h3 className="text-lg font-semibold text-slate-900">
                {editingRx ? 'Update Prescription' : 'Issue Prescription'}
              </h3>
              <button
                type="button"
                onClick={() => setRxModalOpen(false)}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
                aria-label="Close"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={saveRx} className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
              {!editingRx && (
                <div className="sm:col-span-2">
                  <label className="block text-sm font-medium text-slate-700" htmlFor="rx-patient">
                    Patient *
                  </label>
                  <select
                    id="rx-patient"
                    required
                    value={rxForm.patientId}
                    onChange={(e) => setRxForm({ ...rxForm, patientId: e.target.value })}
                    className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-teal-700 focus:outline-none"
                  >
                    {patients.map((p) => (
                      <option key={p.id} value={String(p.id)}>
                        {p.fullName} ({p.hospitalId})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label className="block text-sm font-medium text-slate-700" htmlFor="rx-med">
                  Medication *
                </label>
                <input
                  id="rx-med"
                  required
                  value={rxForm.medication}
                  onChange={(e) => setRxForm({ ...rxForm, medication: e.target.value })}
                  className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-700 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700" htmlFor="rx-dose">
                  Dosage *
                </label>
                <input
                  id="rx-dose"
                  required
                  placeholder="e.g. 500 mg"
                  value={rxForm.dosage}
                  onChange={(e) => setRxForm({ ...rxForm, dosage: e.target.value })}
                  className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-700 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700" htmlFor="rx-freq">
                  Frequency *
                </label>
                <input
                  id="rx-freq"
                  required
                  placeholder="e.g. Twice daily"
                  value={rxForm.frequency}
                  onChange={(e) => setRxForm({ ...rxForm, frequency: e.target.value })}
                  className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-700 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700" htmlFor="rx-dur">
                  Duration *
                </label>
                <input
                  id="rx-dur"
                  required
                  placeholder="e.g. 14 days"
                  value={rxForm.duration}
                  onChange={(e) => setRxForm({ ...rxForm, duration: e.target.value })}
                  className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-700 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700" htmlFor="rx-date">
                  Prescribed Date *
                </label>
                <input
                  id="rx-date"
                  type="date"
                  required
                  value={rxForm.prescribedDate}
                  onChange={(e) => setRxForm({ ...rxForm, prescribedDate: e.target.value })}
                  className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-700 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700" htmlFor="rx-status">
                  Status
                </label>
                <select
                  id="rx-status"
                  value={rxForm.status}
                  onChange={(e) => setRxForm({ ...rxForm, status: e.target.value as PrescriptionStatus })}
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-teal-700 focus:outline-none"
                >
                  <option value="active">Active</option>
                  <option value="completed">Completed</option>
                  <option value="discontinued">Discontinued</option>
                </select>
              </div>

              <div className="sm:col-span-2">
                <label className="block text-sm font-medium text-slate-700" htmlFor="rx-inst">
                  Patient Instructions
                </label>
                <textarea
                  id="rx-inst"
                  rows={3}
                  value={rxForm.instructions}
                  onChange={(e) => setRxForm({ ...rxForm, instructions: e.target.value })}
                  className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-700 focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-end gap-3 border-t border-slate-200 pt-4 sm:col-span-2">
                <button
                  type="button"
                  onClick={() => setRxModalOpen(false)}
                  className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="rounded-lg bg-teal-700 px-5 py-2 text-sm font-medium text-white hover:bg-teal-800 disabled:opacity-60"
                >
                  {submitting ? 'Saving...' : editingRx ? 'Save Updates' : 'Issue Prescription'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title={`Delete ${deleteTarget?.type === 'record' ? 'medical record' : 'prescription'}?`}
        description={`"${deleteTarget?.label}" will be permanently removed from the database.`}
        confirmLabel="Delete"
        busy={submitting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
