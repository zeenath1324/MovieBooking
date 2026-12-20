import React, { useEffect, useState } from 'react';
import { Loader2, Save, User } from 'lucide-react';
import { authFetch } from '../lib/firebase';
import type { UserProfile } from '../types';

interface ProfilePageProps {
  user: UserProfile | null;
  onSignIn: () => void;
  onProfileUpdated: (profile: UserProfile) => void;
}

export function ProfilePage({ user, onSignIn, onProfileUpdated }: ProfilePageProps) {
  const [fullName, setFullName] = useState(user?.fullName ?? '');
  const [phone, setPhone] = useState(user?.phone ?? '');
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (user) {
      setFullName(user.fullName);
      setPhone(user.phone);
    }
  }, [user]);

  if (!user) {
    return (
      <div className="mx-auto max-w-xl px-5 py-24 text-center">
        <User className="mx-auto h-10 w-10 text-blue-400" />
        <h1 className="mt-4 font-display text-3xl font-bold text-white">User Profile</h1>
        <p className="mt-2 text-sm text-slate-400">Sign in to manage your account details.</p>
        <button
          type="button"
          onClick={onSignIn}
          className="mt-6 rounded-lg bg-blue-600 px-6 py-2.5 text-sm font-semibold text-white hover:bg-blue-500 cursor-pointer"
        >
          Sign In with Google
        </button>
      </div>
    );
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMessage('');
    setError('');
    try {
      const res = await authFetch('/api/profile', {
        method: 'PUT',
        body: JSON.stringify({ fullName, phone }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.error || 'Could not update profile.');
      onProfileUpdated(body.user as UserProfile);
      setMessage('Profile updated.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save profile.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="cine-bg-radial mx-auto max-w-2xl px-5 py-12 md:px-8">
      <div className="border-b border-white/10 pb-8">
        <h1 className="font-display text-3xl font-bold text-white">Profile</h1>
        <p className="mt-2 text-sm text-slate-400">
          Update the contact details shown on your ticket confirmations.
        </p>
      </div>

      <form
        onSubmit={handleSave}
        className="mt-8 space-y-5 rounded-2xl border border-white/10 bg-[#0b0917] p-6 md:p-8"
      >
        <div>
          <label className="block text-xs font-medium text-slate-400">Email</label>
          <input
            type="email"
            value={user.email}
            disabled
            className="mt-1.5 w-full rounded-lg border border-white/10 bg-white/[0.03] px-3.5 py-2.5 text-sm text-slate-400"
          />
        </div>

        <div>
          <label htmlFor="profile-name" className="block text-xs font-medium text-slate-300">
            Full Name
          </label>
          <input
            id="profile-name"
            type="text"
            required
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            className="mt-1.5 w-full rounded-lg border border-white/15 bg-white/5 px-3.5 py-2.5 text-sm text-white focus:border-blue-500 focus:outline-none"
          />
        </div>

        <div>
          <label htmlFor="profile-phone" className="block text-xs font-medium text-slate-300">
            Phone Number
          </label>
          <input
            id="profile-phone"
            type="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="+91 98765 43210"
            className="mt-1.5 w-full rounded-lg border border-white/15 bg-white/5 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-blue-500 focus:outline-none"
          />
        </div>

        <p className="text-xs text-slate-400">
          Account role: <span className="font-medium text-slate-200">{user.role === 'admin' ? 'Administrator' : 'Member'}</span>
        </p>

        {message && <p className="text-sm text-emerald-400">{message}</p>}
        {error && <p className="text-sm text-rose-400">{error}</p>}

        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-500 disabled:opacity-60 cursor-pointer"
        >
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
          Save Changes
        </button>
      </form>
    </div>
  );
}
