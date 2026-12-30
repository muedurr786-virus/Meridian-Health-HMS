import React, { useEffect, useState } from 'react';
import { Save, Trash2 } from 'lucide-react';
import { authFetch } from '../lib/firebase';
import { ROLE_LABELS, type UserProfile } from '../lib/types';
import { ConfirmDialog } from './ConfirmDialog';

interface ProfileViewProps {
  user: UserProfile;
  onUpdated: (user: UserProfile) => void;
  onDeleted: () => void;
  notify: (message: string, tone?: 'success' | 'error') => void;
}

const AVATAR_DOCTOR = '/src/assets/images/avatar_medical_director_1798624514702.jpg';

export function ProfileView({ user, onUpdated, onDeleted, notify }: ProfileViewProps) {
  const [form, setForm] = useState({
    fullName: user.fullName,
    phone: user.phone,
    department: user.department,
    specialization: user.specialization,
    licenseNumber: user.licenseNumber,
    shift: user.shift,
    bio: user.bio,
    dateOfBirth: user.dateOfBirth,
    gender: user.gender,
    bloodGroup: user.bloodGroup,
    address: user.address,
    emergencyContact: user.emergencyContact,
    allergies: user.allergies,
  });
  const [saving, setSaving] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [avatarError, setAvatarError] = useState(false);

  useEffect(() => {
    setForm({
      fullName: user.fullName,
      phone: user.phone,
      department: user.department,
      specialization: user.specialization,
      licenseNumber: user.licenseNumber,
      shift: user.shift,
      bio: user.bio,
      dateOfBirth: user.dateOfBirth,
      gender: user.gender,
      bloodGroup: user.bloodGroup,
      address: user.address,
      emergencyContact: user.emergencyContact,
      allergies: user.allergies,
    });
  }, [user]);

  const isPatient = user.role === 'patient';

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (form.fullName.trim().length < 2) {
      notify('Full name must be at least 2 characters.', 'error');
      return;
    }
    setSaving(true);
    try {
      const res = await authFetch('/api/profile/me', {
        method: 'PATCH',
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) {
        notify(data.error || 'Unable to update profile.', 'error');
        return;
      }
      onUpdated(data.user);
      notify('Profile details updated.');
    } catch {
      notify('Network error while saving profile.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    setDeleting(true);
    try {
      const res = await authFetch('/api/profile/me', { method: 'DELETE' });
      const data = await res.json();
      if (!res.ok) {
        notify(data.error || 'Unable to delete profile.', 'error');
        setConfirmOpen(false);
        return;
      }
      setConfirmOpen(false);
      onDeleted();
    } catch {
      notify('Network error while deleting profile.', 'error');
    } finally {
      setDeleting(false);
    }
  };

  const initials = user.fullName
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('');

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-5 rounded-xl border border-slate-200 bg-white p-6 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-4">
          {user.role === 'doctor' && !avatarError ? (
            <img
              src={AVATAR_DOCTOR}
              alt={user.fullName}
              referrerPolicy="no-referrer"
              onError={() => setAvatarError(true)}
              className="h-16 w-16 rounded-full border border-slate-200 object-cover"
            />
          ) : (
            <div className="flex h-16 w-16 items-center justify-center rounded-full border border-slate-200 bg-teal-50 text-lg font-semibold text-teal-800">
              {initials || 'MH'}
            </div>
          )}
          <div>
            <h2 className="text-xl font-semibold text-slate-900">{user.fullName}</h2>
            <p className="mt-0.5 text-sm text-slate-600">
              <span>{ROLE_LABELS[user.role]}</span>
              <span className="mx-2 text-slate-300" aria-hidden="true">·</span>
              <span className="font-mono text-xs text-slate-700 tabular-nums">{user.hospitalId}</span>
              <span className="mx-2 text-slate-300" aria-hidden="true">·</span>
              <span>{user.email}</span>
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setConfirmOpen(true)}
          className="inline-flex items-center justify-center gap-2 rounded-lg border border-red-200 bg-white px-4 py-2 text-sm font-medium text-red-700 transition-colors hover:bg-red-50 whitespace-nowrap shrink-0"
        >
          <Trash2 className="h-4 w-4" aria-hidden="true" />
          <span>Delete Profile</span>
        </button>
      </div>

      <form onSubmit={handleSave} className="rounded-xl border border-slate-200 bg-white p-6 lg:p-8">
        <div className="border-b border-slate-200 pb-4">
          <h3 className="text-base font-semibold text-slate-900">Profile Details</h3>
          <p className="mt-1 text-sm text-slate-500">
            Update your personal and contact information. Role and Hospital ID are managed by Administration.
          </p>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2">
          <div>
            <label className="block text-sm font-medium text-slate-700" htmlFor="prof-name">
              Full Name
            </label>
            <input
              id="prof-name"
              required
              value={form.fullName}
              onChange={(e) => setForm({ ...form, fullName: e.target.value })}
              className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700" htmlFor="prof-phone">
              Phone Number
            </label>
            <input
              id="prof-phone"
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
            />
          </div>

          {!isPatient ? (
            <>
              <div>
                <label className="block text-sm font-medium text-slate-700" htmlFor="prof-dept">
                  Department / Ward
                </label>
                <input
                  id="prof-dept"
                  value={form.department}
                  onChange={(e) => setForm({ ...form, department: e.target.value })}
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700" htmlFor="prof-spec">
                  Specialization
                </label>
                <input
                  id="prof-spec"
                  value={form.specialization}
                  onChange={(e) => setForm({ ...form, specialization: e.target.value })}
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700" htmlFor="prof-lic">
                  License / Credential Number
                </label>
                <input
                  id="prof-lic"
                  value={form.licenseNumber}
                  onChange={(e) => setForm({ ...form, licenseNumber: e.target.value })}
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 font-mono text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700" htmlFor="prof-shift">
                  Assigned Shift / Hours
                </label>
                <input
                  id="prof-shift"
                  value={form.shift}
                  onChange={(e) => setForm({ ...form, shift: e.target.value })}
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-sm font-medium text-slate-700" htmlFor="prof-bio">
                  Professional Summary
                </label>
                <textarea
                  id="prof-bio"
                  rows={3}
                  value={form.bio}
                  onChange={(e) => setForm({ ...form, bio: e.target.value })}
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
                />
              </div>
            </>
          ) : (
            <>
              <div>
                <label className="block text-sm font-medium text-slate-700" htmlFor="prof-dob">
                  Date of Birth
                </label>
                <input
                  id="prof-dob"
                  type="date"
                  value={form.dateOfBirth}
                  onChange={(e) => setForm({ ...form, dateOfBirth: e.target.value })}
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700" htmlFor="prof-gender">
                  Gender
                </label>
                <select
                  id="prof-gender"
                  value={form.gender}
                  onChange={(e) => setForm({ ...form, gender: e.target.value })}
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
                >
                  <option value="">Select</option>
                  <option value="Female">Female</option>
                  <option value="Male">Male</option>
                  <option value="Non-binary">Non-binary</option>
                  <option value="Prefer not to say">Prefer not to say</option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700" htmlFor="prof-blood">
                  Blood Group
                </label>
                <select
                  id="prof-blood"
                  value={form.bloodGroup}
                  onChange={(e) => setForm({ ...form, bloodGroup: e.target.value })}
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
                >
                  <option value="">Select</option>
                  <option value="A+">A+</option>
                  <option value="A-">A-</option>
                  <option value="B+">B+</option>
                  <option value="B-">B-</option>
                  <option value="AB+">AB+</option>
                  <option value="AB-">AB-</option>
                  <option value="O+">O+</option>
                  <option value="O-">O-</option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700" htmlFor="prof-allergies">
                  Known Allergies
                </label>
                <input
                  id="prof-allergies"
                  value={form.allergies}
                  onChange={(e) => setForm({ ...form, allergies: e.target.value })}
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-sm font-medium text-slate-700" htmlFor="prof-address">
                  Home Address
                </label>
                <input
                  id="prof-address"
                  value={form.address}
                  onChange={(e) => setForm({ ...form, address: e.target.value })}
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-sm font-medium text-slate-700" htmlFor="prof-emergency">
                  Emergency Contact
                </label>
                <input
                  id="prof-emergency"
                  value={form.emergencyContact}
                  onChange={(e) => setForm({ ...form, emergencyContact: e.target.value })}
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
                />
              </div>
            </>
          )}
        </div>

        <div className="mt-8 flex items-center justify-end border-t border-slate-200 pt-5">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-lg bg-teal-700 px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-teal-800 disabled:opacity-60 whitespace-nowrap shrink-0"
          >
            <Save className="h-4 w-4" aria-hidden="true" />
            <span>{saving ? 'Saving...' : 'Save Changes'}</span>
          </button>
        </div>
      </form>

      <ConfirmDialog
        open={confirmOpen}
        title="Delete your profile?"
        description="This permanently removes your hospital profile and any records tied directly to this account. You will be signed out immediately."
        confirmLabel="Delete Profile"
        busy={deleting}
        onConfirm={handleDelete}
        onCancel={() => setConfirmOpen(false)}
      />
    </div>
  );
}
