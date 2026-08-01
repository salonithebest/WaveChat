import { useState } from "react";
import AuthScreen from "./components/AuthScreen";
import ChatApp from "./components/ChatApp";
import type { AuthUser } from "./types";

export default function App() {
  const [token, setToken] = useState<string | null>(() => localStorage.getItem("cs_token"));
  const [authUser, setAuthUser] = useState<AuthUser | null>(() => {
    const raw = localStorage.getItem("cs_user");
    return raw ? JSON.parse(raw) : null;
  });

  function handleAuthSuccess(newToken: string, user: AuthUser) {
    localStorage.setItem("cs_token", newToken);
    localStorage.setItem("cs_user", JSON.stringify(user));
    setToken(newToken);
    setAuthUser(user);
  }

  function handleLogout() {
    localStorage.removeItem("cs_token");
    localStorage.removeItem("cs_user");
    setToken(null);
    setAuthUser(null);
  }

  if (!token || !authUser) {
    return <AuthScreen onAuthSuccess={handleAuthSuccess} />;
  }

  return <ChatApp token={token} authUser={authUser} onLogout={handleLogout} />;
}
