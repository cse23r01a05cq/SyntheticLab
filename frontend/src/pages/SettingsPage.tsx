import { useState, type FormEvent } from "react";
import { AlertCircle, CheckCircle2, KeyRound, Save, UserCog } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { authService } from "../services/authService";

export function SettingsPage() {
  const { user, updateProfile } = useAuth();

  const [fullName, setFullName] = useState(user?.full_name || "");
  const [role, setRole] = useState(user?.role || "");
  const [organization, setOrganization] = useState(user?.organization || "");
  const [defaultLocation, setDefaultLocation] = useState(
    user?.preferences.default_geographic_location || "United States"
  );
  const [defaultPersonaCount, setDefaultPersonaCount] = useState(
    user?.preferences.default_persona_count || 4
  );

  const [profileSaving, setProfileSaving] = useState(false);
  const [profileMessage, setProfileMessage] = useState<string | null>(null);
  const [profileError, setProfileError] = useState<string | null>(null);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [passwordSaving, setPasswordSaving] = useState(false);
  const [passwordMessage, setPasswordMessage] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);

  const handleProfileSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setProfileMessage(null);
    setProfileError(null);
    setProfileSaving(true);
    try {
      await updateProfile({
        full_name: fullName.trim(),
        role: role.trim(),
        organization: organization.trim(),
        preferences: {
          default_geographic_location: defaultLocation.trim() || "United States",
          default_persona_count: Number(defaultPersonaCount) || 4,
          show_ai_disclaimers: true,
        },
      });
      setProfileMessage("Profile and research preferences saved.");
    } catch (err: unknown) {
      setProfileError(err instanceof Error ? err.message : "Failed to save profile");
    } finally {
      setProfileSaving(false);
    }
  };

  const handlePasswordSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setPasswordMessage(null);
    setPasswordError(null);
    if (newPassword.length < 8) {
      setPasswordError("New password must be at least 8 characters long.");
      return;
    }

    setPasswordSaving(true);
    try {
      await authService.changePassword({
        current_password: currentPassword,
        new_password: newPassword,
      });
      setCurrentPassword("");
      setNewPassword("");
      setPasswordMessage("Password changed successfully.");
    } catch (err: unknown) {
      setPasswordError(err instanceof Error ? err.message : "Failed to update password");
    } finally {
      setPasswordSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white">Researcher Settings</h1>
        <p className="mt-1 text-sm text-slate-400">
          Manage your profile, default synthetic research parameters, and account security.
        </p>
      </div>

      <section className="rounded-xl border border-slate-800 bg-[#0d1528] p-6">
        <div className="flex items-center gap-2 text-base font-semibold text-white">
          <UserCog className="h-4 w-4 text-violet-400" />
          Profile & Research Defaults
        </div>

        {profileMessage ? (
          <div className="mt-4 flex items-center gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-200">
            <CheckCircle2 className="h-4 w-4 text-emerald-400" />
            <span>{profileMessage}</span>
          </div>
        ) : null}
        {profileError ? (
          <div className="mt-4 flex items-center gap-2 rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-200">
            <AlertCircle className="h-4 w-4 text-rose-400" />
            <span>{profileError}</span>
          </div>
        ) : null}

        <form onSubmit={handleProfileSubmit} className="mt-5 space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="set-name" className="block text-xs font-medium text-slate-300">
                Full Name
              </label>
              <input
                id="set-name"
                type="text"
                required
                minLength={2}
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-900/80 px-3 py-2 text-sm text-white focus:border-violet-500 focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="set-email" className="block text-xs font-medium text-slate-300">
                Email (Read-only)
              </label>
              <input
                id="set-email"
                type="email"
                disabled
                value={user?.email || ""}
                className="mt-1.5 w-full rounded-lg border border-slate-800 bg-slate-950 px-3 py-2 text-sm text-slate-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="set-role" className="block text-xs font-medium text-slate-300">
                Role
              </label>
              <input
                id="set-role"
                type="text"
                value={role}
                onChange={(e) => setRole(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-900/80 px-3 py-2 text-sm text-white focus:border-violet-500 focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="set-org" className="block text-xs font-medium text-slate-300">
                Organization
              </label>
              <input
                id="set-org"
                type="text"
                value={organization}
                onChange={(e) => setOrganization(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-900/80 px-3 py-2 text-sm text-white focus:border-violet-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="set-geo" className="block text-xs font-medium text-slate-300">
                Default Geographic Location
              </label>
              <input
                id="set-geo"
                type="text"
                value={defaultLocation}
                onChange={(e) => setDefaultLocation(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-900/80 px-3 py-2 text-sm text-white focus:border-violet-500 focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="set-count" className="block text-xs font-medium text-slate-300">
                Default Personas per Project (1–12)
              </label>
              <input
                id="set-count"
                type="number"
                min={1}
                max={12}
                value={defaultPersonaCount}
                onChange={(e) => setDefaultPersonaCount(Number(e.target.value))}
                className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-900/80 px-3 py-2 text-sm text-white focus:border-violet-500 focus:outline-none"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={profileSaving}
            className="inline-flex items-center gap-2 rounded-lg bg-violet-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-violet-500 disabled:opacity-60"
          >
            <Save className="h-4 w-4" />
            {profileSaving ? "Saving..." : "Save Settings"}
          </button>
        </form>
      </section>

      <section className="rounded-xl border border-slate-800 bg-[#0d1528] p-6">
        <div className="flex items-center gap-2 text-base font-semibold text-white">
          <KeyRound className="h-4 w-4 text-violet-400" />
          Change Password
        </div>

        {passwordMessage ? (
          <div className="mt-4 flex items-center gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-200">
            <CheckCircle2 className="h-4 w-4 text-emerald-400" />
            <span>{passwordMessage}</span>
          </div>
        ) : null}
        {passwordError ? (
          <div className="mt-4 flex items-center gap-2 rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-200">
            <AlertCircle className="h-4 w-4 text-rose-400" />
            <span>{passwordError}</span>
          </div>
        ) : null}

        <form onSubmit={handlePasswordSubmit} className="mt-5 space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="pw-current" className="block text-xs font-medium text-slate-300">
                Current Password
              </label>
              <input
                id="pw-current"
                type="password"
                required
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-900/80 px-3 py-2 text-sm text-white focus:border-violet-500 focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="pw-new" className="block text-xs font-medium text-slate-300">
                New Password (min. 8 chars)
              </label>
              <input
                id="pw-new"
                type="password"
                required
                minLength={8}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-900/80 px-3 py-2 text-sm text-white focus:border-violet-500 focus:outline-none"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={passwordSaving}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-900 px-4 py-2 text-sm font-medium text-slate-200 transition hover:border-violet-500/50 hover:bg-slate-800 disabled:opacity-60"
          >
            <KeyRound className="h-4 w-4" />
            {passwordSaving ? "Updating..." : "Update Password"}
          </button>
        </form>
      </section>
    </div>
  );
}
