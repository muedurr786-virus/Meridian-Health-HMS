import React, { useEffect, useMemo, useState } from 'react';
import { Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import { authFetch } from '../lib/firebase';
import { ROLE_LABELS, type UserProfile, type UserRole } from '../lib/types';
import { ConfirmDialog } from './ConfirmDialog';

interface AdminDirectoryViewProps {
  currentUser: UserProfile;
  notify: (message: string, tone?: 'success' | 'error') => void;
  openCreateSignal?: number;
}

const ROLE_OPTIONS: UserRole[] = ['doctor', 'nurse', 'staff', 'teacher', 'patient', 'admin'];

export function AdminDirectoryView({
  currentUser,
  notify,
  openCreateSignal = 0,
}: AdminDirectoryViewProps) {
  const [usersList, setUsersList] = useState<UserProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<'all' | UserRole>('all');

  const [modalMode, setModalMode] = useState<'create' | 'edit' | null>(null);
  const [editingUser, setEditingUser] = useState<UserProfile | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<UserProfile | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [form, setForm] = useState({
    hospitalId: '',
    email: '',
    fullName: '',
    role: 'doctor' as UserRole,
    department: '',
    specialization: '',
    licenseNumber: '',
    phone: '',
    shift: '',
    bio: '',
    isActive: true,
  });

  const loadUsers = async () => {
    setLoading(true);
    try {
      const res = await authFetch('/api/admin/users');
      const data = await res.json();
      if (!res.ok) {
        notify(data.error || 'Unable to load hospital directory.', 'error');
        return;
      }
      setUsersList(data.users || []);
    } catch {
      notify('Unable to reach the server.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadUsers();
  }, []);

  useEffect(() => {
    if (openCreateSignal > 0) {
      openCreateModal();
    }
  }, [openCreateSignal]);

  const openCreateModal = () => {
    setEditingUser(null);
    setForm({
      hospitalId: '',
      email: '',
      fullName: '',
      role: 'doctor',
      department: '',
      specialization: '',
      licenseNumber: '',
      phone: '',
      shift: 'Day Shift (08:00 - 16:00)',
      bio: '',
      isActive: true,
    });
    setModalMode('create');
  };

  const openEditModal = (u: UserProfile) => {
    setEditingUser(u);
    setForm({
      hospitalId: u.hospitalId,
      email: u.email,
      fullName: u.fullName,
      role: u.role,
      department: u.department,
      specialization: u.specialization,
      licenseNumber: u.licenseNumber,
      phone: u.phone,
      shift: u.shift,
      bio: u.bio,
      isActive: u.isActive,
    });
    setModalMode('edit');
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return usersList.filter((u) => {
      if (roleFilter !== 'all' && u.role !== roleFilter) return false;
      if (!q) return true;
      return (
        u.fullName.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.hospitalId.toLowerCase().includes(q) ||
        u.department.toLowerCase().includes(q)
      );
    });
  }, [usersList, search, roleFilter]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      if (modalMode === 'create') {
        const res = await authFetch('/api/admin/users', {
          method: 'POST',
          body: JSON.stringify({
            hospitalId: form.hospitalId.trim() || undefined,
            email: form.email.trim(),
            fullName: form.fullName.trim(),
            role: form.role,
            department: form.department.trim(),
            specialization: form.specialization.trim(),
            licenseNumber: form.licenseNumber.trim(),
            phone: form.phone.trim(),
            shift: form.shift.trim(),
            bio: form.bio.trim(),
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          notify(data.error || 'Unable to create hospital ID.', 'error');
          return;
        }
        setUsersList((prev) => [data.user, ...prev]);
        notify(`Issued Hospital ID ${data.user.hospitalId} for ${data.user.fullName}.`);
      } else if (modalMode === 'edit' && editingUser) {
        const res = await authFetch(`/api/admin/users/${editingUser.id}`, {
          method: 'PATCH',
          body: JSON.stringify({
            fullName: form.fullName.trim(),
            role: form.role,
            department: form.department.trim(),
            specialization: form.specialization.trim(),
            licenseNumber: form.licenseNumber.trim(),
            phone: form.phone.trim(),
            shift: form.shift.trim(),
            bio: form.bio.trim(),
            isActive: form.isActive,
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          notify(data.error || 'Unable to update user profile.', 'error');
          return;
        }
        setUsersList((prev) => prev.map((item) => (item.id === editingUser.id ? data.user : item)));
        notify(`Updated profile for ${data.user.fullName}.`);
      }
      setModalMode(null);
    } catch {
      notify('Network error while saving account.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setSubmitting(true);
    try {
      const res = await authFetch(`/api/admin/users/${deleteTarget.id}`, {
        method: 'DELETE',
      });
      const data = await res.json();
      if (!res.ok) {
        notify(data.error || 'Unable to delete account.', 'error');
        return;
      }
      setUsersList((prev) => prev.filter((item) => item.id !== deleteTarget.id));
      notify(`Deleted ID ${deleteTarget.hospitalId}.`);
      setDeleteTarget(null);
    } catch {
      notify('Network error while deleting account.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1">
          {(['all', 'doctor', 'nurse', 'staff', 'teacher', 'patient', 'admin'] as const).map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => setRoleFilter(r)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                roleFilter === r
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {r === 'all' ? 'All Roles' : `${ROLE_LABELS[r]}s`}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-3">
          <div className="relative flex-1 sm:w-64 sm:flex-none">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, ID, email..."
              className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
            />
          </div>
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center gap-2 rounded-lg bg-teal-700 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-teal-800 whitespace-nowrap shrink-0"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Create ID</span>
          </button>
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                <th className="px-5 py-3">Hospital ID</th>
                <th className="px-5 py-3">Name &amp; Email</th>
                <th className="px-5 py-3">Role</th>
                <th className="px-5 py-3">Department</th>
                <th className="px-5 py-3">Status</th>
                <th className="px-5 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                Array.from({ length: 5 }).map((_, i) => (
                  <tr key={i} className="h-12">
                    <td colSpan={6} className="px-5 py-3">
                      <div className="h-4 w-full animate-pulse rounded bg-slate-100" />
                    </td>
                  </tr>
                ))
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-12 text-center text-sm text-slate-500">
                    No matching hospital accounts found.
                  </td>
                </tr>
              ) : (
                filtered.map((u) => (
                  <tr key={u.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="px-5 py-3 font-mono text-xs font-medium text-slate-800 tabular-nums whitespace-nowrap">
                      {u.hospitalId}
                    </td>
                    <td className="px-5 py-3">
                      <div className="font-medium text-slate-900">{u.fullName}</div>
                      <div className="text-xs text-slate-500">{u.email}</div>
                    </td>
                    <td className="px-5 py-3 text-slate-700 whitespace-nowrap">
                      {ROLE_LABELS[u.role]}
                    </td>
                    <td className="px-5 py-3 text-slate-600">
                      {u.department || '—'}
                    </td>
                    <td className="px-5 py-3 text-xs whitespace-nowrap">
                      <span className={u.isActive ? 'text-emerald-700 font-medium' : 'text-red-700 font-medium'}>
                        {u.isActive ? 'Active' : 'Inactive'}
                      </span>
                      <span className="mx-1.5 text-slate-300" aria-hidden="true">·</span>
                      <span className="text-slate-500">{u.uid ? 'Linked' : 'Awaiting sign-in'}</span>
                    </td>
                    <td className="px-5 py-3 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => openEditModal(u)}
                        aria-label={`Edit ${u.fullName}`}
                        className="inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
                      >
                        <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Edit</span>
                      </button>
                      {u.id !== currentUser.id && (
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(u)}
                          aria-label={`Delete ${u.fullName}`}
                          className="ml-1 inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Delete</span>
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {modalMode && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[1px]"
          role="dialog"
          aria-modal="true"
        >
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 pb-4">
              <div>
                <h3 className="text-lg font-semibold text-slate-900">
                  {modalMode === 'create' ? 'Issue New Hospital ID' : `Edit ${editingUser?.fullName}`}
                </h3>
                <p className="mt-0.5 text-xs text-slate-500">
                  {modalMode === 'create'
                    ? 'Pre-authorize a Staff, Nurse, Doctor, Teacher, or Admin account by Google email.'
                    : 'Update department, role, shift, or active status.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModalMode(null)}
                aria-label="Close modal"
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-sm font-medium text-slate-700" htmlFor="adm-name">
                  Full Name *
                </label>
                <input
                  id="adm-name"
                  required
                  value={form.fullName}
                  onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                  className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700" htmlFor="adm-email">
                  Google Email *
                </label>
                <input
                  id="adm-email"
                  type="email"
                  required
                  disabled={modalMode === 'edit'}
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 disabled:bg-slate-50 disabled:text-slate-500 focus:border-teal-700 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700" htmlFor="adm-role">
                  Role *
                </label>
                <select
                  id="adm-role"
                  value={form.role}
                  onChange={(e) => setForm({ ...form, role: e.target.value as UserRole })}
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
                >
                  {ROLE_OPTIONS.map((r) => (
                    <option key={r} value={r}>
                      {ROLE_LABELS[r]}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700" htmlFor="adm-id">
                  Hospital ID {modalMode === 'create' ? '(optional auto)' : ''}
                </label>
                <input
                  id="adm-id"
                  disabled={modalMode === 'edit'}
                  placeholder="e.g. HMS-DR-1102"
                  value={form.hospitalId}
                  onChange={(e) => setForm({ ...form, hospitalId: e.target.value })}
                  className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm text-slate-900 disabled:bg-slate-50 disabled:text-slate-500 focus:border-teal-700 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700" htmlFor="adm-dept">
                  Department / Ward
                </label>
                <input
                  id="adm-dept"
                  value={form.department}
                  onChange={(e) => setForm({ ...form, department: e.target.value })}
                  placeholder="Cardiology, ICU, Operations..."
                  className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700" htmlFor="adm-spec">
                  Specialization
                </label>
                <input
                  id="adm-spec"
                  value={form.specialization}
                  onChange={(e) => setForm({ ...form, specialization: e.target.value })}
                  className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700" htmlFor="adm-phone">
                  Phone Number
                </label>
                <input
                  id="adm-phone"
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700" htmlFor="adm-shift">
                  Shift / Hours
                </label>
                <input
                  id="adm-shift"
                  value={form.shift}
                  onChange={(e) => setForm({ ...form, shift: e.target.value })}
                  className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
                />
              </div>

              {modalMode === 'edit' && (
                <div className="sm:col-span-2">
                  <label className="inline-flex items-center gap-2 text-sm font-medium text-slate-700">
                    <input
                      type="checkbox"
                      checked={form.isActive}
                      onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
                      className="h-4 w-4 rounded border-slate-300 text-teal-700 focus:ring-teal-700"
                    />
                    <span>Active Hospital ID (uncheck to suspend access)</span>
                  </label>
                </div>
              )}

              <div className="mt-2 flex items-center justify-end gap-3 border-t border-slate-200 pt-4 sm:col-span-2">
                <button
                  type="button"
                  onClick={() => setModalMode(null)}
                  className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="rounded-lg bg-teal-700 px-5 py-2 text-sm font-medium text-white hover:bg-teal-800 disabled:opacity-60"
                >
                  {submitting
                    ? 'Saving...'
                    : modalMode === 'create'
                    ? 'Create Hospital ID'
                    : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title={`Delete ${deleteTarget?.fullName}?`}
        description={`Hospital ID ${deleteTarget?.hospitalId} will be permanently removed along with records directly tied to this user.`}
        confirmLabel="Delete Account"
        busy={submitting}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
