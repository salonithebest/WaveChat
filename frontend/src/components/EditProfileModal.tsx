import React, { useState } from "react";

interface Avatar {
  color: string;
  emoji: string;
}

interface Settings {
  showOnlineStatus: boolean;
  showReadReceipts: boolean;
  whoCanMessageMe: "everyone" | "nobody";
  notifications: boolean;
}

interface User {
  username: string;
  displayName?: string;
  bio?: string;
  statusText?: string;
  avatar?: Avatar;
  settings?: Settings;
}

interface EditProfileModalProps {
  user: User;
  onClose: () => void;
  onSave: (data: Partial<User>) => void;
}

const API_BASE = import.meta.env.VITE_API_URL || "http://localhost:5000";

const AVATAR_COLORS = [
  "#9B5DE0", "#EC4899", "#F472B6", "#A855F7",
  "#7C3AED", "#F9A8D4", "#C99BF0", "#6D28D9",
];

const AVATAR_EMOJIS = ["", "😀", "🐱", "🔥", "🌸", "⚡", "🎧", "🌙", "☀️"];

type Tab = "profile" | "preferences" | "security";

const EditProfileModal: React.FC<EditProfileModalProps> = ({ user, onClose, onSave }) => {
  const [tab, setTab] = useState<Tab>("profile");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [displayName, setDisplayName] = useState(user.displayName || "");
  const [bio, setBio] = useState(user.bio || "");
  const [statusText, setStatusText] = useState(user.statusText || "");
  const [avatarColor, setAvatarColor] = useState(user.avatar?.color || AVATAR_COLORS[0]);
  const [avatarEmoji, setAvatarEmoji] = useState(user.avatar?.emoji || "");

  const [settings, setSettings] = useState<Settings>({
    showOnlineStatus: user.settings?.showOnlineStatus ?? true,
    showReadReceipts: user.settings?.showReadReceipts ?? true,
    whoCanMessageMe: user.settings?.whoCanMessageMe ?? "everyone",
    notifications: user.settings?.notifications ?? true,
  });

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  const token = localStorage.getItem("token");
  const authHeaders = {
    "Content-Type": "application/json",
    Authorization: `Bearer ${token}`,
  };

  const handleSaveProfile = async () => {
    setError("");
    setSuccess("");
    setSaving(true);
    try {
      const res = await fetch(`${API_BASE}/api/users/me`, {
        method: "PUT",
        headers: authHeaders,
        body: JSON.stringify({
          displayName,
          bio,
          statusText,
          avatar: { color: avatarColor, emoji: avatarEmoji },
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Failed to save profile");

      onSave({
        displayName,
        bio,
        statusText,
        avatar: { color: avatarColor, emoji: avatarEmoji },
      });
      setSuccess("Profile updated");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setSaving(false);
    }
  };

  const saveSettings = async (next: Settings) => {
    setError("");
    setSaving(true);
    try {
      const res = await fetch(`${API_BASE}/api/users/me/settings`, {
        method: "PUT",
        headers: authHeaders,
        body: JSON.stringify(next),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Failed to save settings");
      setSettings(data.settings);
      onSave({ settings: data.settings });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setSaving(false);
    }
  };

  const toggleSetting = (key: keyof Settings) => {
    const next = { ...settings, [key]: !settings[key] };
    setSettings(next);
    saveSettings(next);
  };

  const handleChangePassword = async () => {
    setError("");
    setSuccess("");
    if (newPassword !== confirmPassword) {
      setError("New passwords don't match");
      return;
    }
    setSaving(true);
    try {
      const res = await fetch(`${API_BASE}/api/users/me/password`, {
        method: "PUT",
        headers: authHeaders,
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Failed to change password");
      setSuccess("Password changed");
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteAccount = async () => {
    setError("");
    setSaving(true);
    try {
      const res = await fetch(`${API_BASE}/api/users/me`, {
        method: "DELETE",
        headers: authHeaders,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Failed to delete account");

      localStorage.removeItem("token");
      window.location.href = "/"; // send them back to the login screen
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
      setSaving(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2>Edit Profile</h2>
          <button className="modal-close" onClick={onClose}>✕</button>
        </div>

        <div className="modal-tabs">
          <button className={`modal-tab ${tab === "profile" ? "active" : ""}`} onClick={() => setTab("profile")}>
            Profile
          </button>
          <button className={`modal-tab ${tab === "preferences" ? "active" : ""}`} onClick={() => setTab("preferences")}>
            Preferences
          </button>
          <button className={`modal-tab ${tab === "security" ? "active" : ""}`} onClick={() => setTab("security")}>
            Security
          </button>
        </div>

        <div className="modal-body">
          {error && <div className="auth-error">{error}</div>}
          {success && <div className="modal-success">{success}</div>}

          {tab === "profile" && (
            <>
              <div className="avatar-preview-row">
                <div className="avatar-circle avatar-circle-lg" style={{ background: avatarColor }}>
                  {avatarEmoji || (displayName?.[0]?.toUpperCase() || user.username[0]?.toUpperCase() || "?")}
                </div>
              </div>

              <div className="form-field">
                <label>Avatar color</label>
                <div className="swatch-row">
                  {AVATAR_COLORS.map((c) => (
                    <button
                      key={c}
                      type="button"
                      className={`color-swatch ${avatarColor === c ? "selected" : ""}`}
                      style={{ background: c }}
                      onClick={() => setAvatarColor(c)}
                    />
                  ))}
                </div>
              </div>

              <div className="form-field">
                <label>Avatar emoji (optional)</label>
                <div className="swatch-row">
                  {AVATAR_EMOJIS.map((e) => (
                    <button
                      key={e || "none"}
                      type="button"
                      className={`emoji-swatch ${avatarEmoji === e ? "selected" : ""}`}
                      onClick={() => setAvatarEmoji(e)}
                    >
                      {e || "Aa"}
                    </button>
                  ))}
                </div>
              </div>

              <div className="form-field">
                <label>Username</label>
                {/* Username is read-only here since it's the login identifier
                    your backend looks up by — changing it would break login
                    unless you also update it server-side. If you do want it
                    editable, add a PUT handler for it in userController.js. */}
                <input className="auth-input" value={user.username} disabled />
              </div>

              <div className="form-field">
                <label>Display name</label>
                <input
                  className="auth-input"
                  maxLength={40}
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                />
              </div>

              <div className="form-field">
                <label>Status</label>
                <input
                  className="auth-input"
                  maxLength={60}
                  placeholder="e.g. Busy, Available, Do not disturb"
                  value={statusText}
                  onChange={(e) => setStatusText(e.target.value)}
                />
              </div>

              <div className="form-field">
                <label>Bio</label>
                <textarea
                  className="auth-input textarea-input"
                  maxLength={160}
                  rows={3}
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                />
              </div>

              <div className="modal-buttons">
                <button onClick={onClose}>Cancel</button>
                <button className="auth-submit" disabled={saving} onClick={handleSaveProfile}>
                  {saving ? "Saving…" : "Save"}
                </button>
              </div>
            </>
          )}

          {tab === "preferences" && (
            <>
              <ToggleRow
                label="Show online status"
                checked={settings.showOnlineStatus}
                onChange={() => toggleSetting("showOnlineStatus")}
              />
              <ToggleRow
                label="Show read receipts"
                checked={settings.showReadReceipts}
                onChange={() => toggleSetting("showReadReceipts")}
              />
              <ToggleRow
                label="Notifications"
                checked={settings.notifications}
                onChange={() => toggleSetting("notifications")}
              />

              <div className="form-field">
                <label>Who can message me</label>
                <div className="segmented">
                  {(["everyone", "nobody"] as const).map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      className={`segmented-btn ${settings.whoCanMessageMe === opt ? "active" : ""}`}
                      onClick={() => {
                        const next = { ...settings, whoCanMessageMe: opt };
                        setSettings(next);
                        saveSettings(next);
                      }}
                    >
                      {opt === "everyone" ? "Everyone" : "No one"}
                    </button>
                  ))}
                </div>
              </div>
            </>
          )}

          {tab === "security" && (
            <>
              <div className="form-field">
                <label>Current password</label>
                <input
                  type="password"
                  className="auth-input"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                />
              </div>
              <div className="form-field">
                <label>New password</label>
                <input
                  type="password"
                  className="auth-input"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                />
              </div>
              <div className="form-field">
                <label>Confirm new password</label>
                <input
                  type="password"
                  className="auth-input"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                />
              </div>
              <button className="auth-submit" disabled={saving} onClick={handleChangePassword}>
                {saving ? "Updating…" : "Change password"}
              </button>

              <div className="danger-zone">
                <label>Danger zone</label>
                {!confirmingDelete ? (
                  <button
                    type="button"
                    className="danger-btn"
                    onClick={() => setConfirmingDelete(true)}
                  >
                    Delete my account
                  </button>
                ) : (
                  <div className="danger-confirm">
                    <p>This permanently deletes your account. This can't be undone. Are you sure?</p>
                    <div className="modal-buttons">
                      <button type="button" onClick={() => setConfirmingDelete(false)}>
                        Cancel
                      </button>
                      <button
                        type="button"
                        className="danger-btn"
                        disabled={saving}
                        onClick={handleDeleteAccount}
                      >
                        {saving ? "Deleting…" : "Yes, delete permanently"}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

interface ToggleRowProps {
  label: string;
  checked: boolean;
  onChange: () => void;
}

const ToggleRow: React.FC<ToggleRowProps> = ({ label, checked, onChange }) => {
  return (
    <div className="toggle-row">
      <span>{label}</span>
      <button
        type="button"
        className={`toggle-switch ${checked ? "on" : ""}`}
        onClick={onChange}
      >
        <span className="toggle-knob" />
      </button>
    </div>
  );
};

export default EditProfileModal;
