import { useState, useEffect } from "react";

const API_BASE = import.meta.env.VITE_API_URL || "http://localhost:5000";

export interface CurrentUser {
  _id: string;
  username: string;
  displayName?: string;
  bio?: string;
  statusText?: string;
  avatar?: { color: string; emoji: string };
  settings?: {
    showOnlineStatus: boolean;
    showReadReceipts: boolean;
    whoCanMessageMe: "everyone" | "nobody";
    notifications: boolean;
  };
}

/**
 * Call this once at the top of your app (wherever you currently hold
 * the logged-in user's state — e.g. App.tsx). It fetches the FULL
 * profile from /api/users/me, since your /login and /register
 * responses only return { id, username }.
 *
 * Usage:
 *   const { user, loading, refetch } = useCurrentUser();
 *
 * Pass `refetch` down to EditProfileModal's onSave if you want the
 * full app state to refresh after a profile edit, instead of just
 * patching the local field.
 */
export function useCurrentUser() {
  const [user, setUser] = useState<CurrentUser | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchUser = async () => {
    const token = localStorage.getItem("token");
    if (!token) {
      setUser(null);
      setLoading(false);
      return;
    }
    try {
      const res = await fetch(`${API_BASE}/api/users/me`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) {
        // token expired/invalid — log them out
        localStorage.removeItem("token");
        setUser(null);
        return;
      }
      const data = await res.json();
      setUser(data);
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchUser();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  

  return { user, loading, refetch: fetchUser };
}