import { useState } from "react";
import { loginUser, registerUser } from "../api";
import type { AuthUser } from "../types";
import Mascot from "./Mascot";

interface Props {
  onAuthSuccess: (token: string, user: AuthUser) => void;
}

export default function AuthScreen({ onAuthSuccess }: Props) {
  const [mode, setMode] = useState<"login" | "register">("login");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
  e.preventDefault();
  setError("");

  if (!username.trim() || !password) {
    setError("Fill in both fields to continue.");
    return;
  }

  setLoading(true);

  try {
    const fn = mode === "login" ? loginUser : registerUser;
    const { token, user } = await fn(username.trim(), password);
    onAuthSuccess(token, user);
  } catch (err: unknown) {
    if (err instanceof Error) {
      setError(err.message);
    } else {
      setError("Something went wrong.");
    }
  } finally {
    setLoading(false);
  }
}

  return (
    <div className="auth-screen">
      <div className="auth-hero">
        <div className="blob blob-1" />
        <div className="blob blob-2" />
        <div className="blob blob-3" />
        <div className="auth-eyebrow">// wavechat</div>
        <div className="auth-headline">
          Your people are <span className="highlight">already typing.</span>
        </div>
        <div className="auth-hero-sub">
          Jump in, drop a message, watch it land instantly. No refresh, no
          waiting around — just conversations that actually feel alive.
        </div>
        <div className="auth-features">
          <div className="auth-feature">
            <div className="auth-feature-icon">⚡</div>
            Messages arrive the second you hit send
          </div>
          <div className="auth-feature">
            <div className="auth-feature-icon">✓✓</div>
            See exactly when they've read it
          </div>
          <div className="auth-feature">
            <div className="auth-feature-icon">●</div>
            Know who's online, right now
          </div>
        </div>
        <Mascot />
      </div>

      <div className="auth-form-side">
        <div className="auth-card">
          <div className="auth-brand">
            wavechat <span className="dot" />
          </div>
          <div className="auth-sub">
            {mode === "login" ? "Good to see you again." : "Pick a username, you're two taps from your first chat."}
          </div>

          <div className="auth-tabs">
            <button
              className={`auth-tab ${mode === "login" ? "active" : ""}`}
              onClick={() => { setMode("login"); setError(""); }}
              type="button"
            >
              Log in
            </button>
            <button
              className={`auth-tab ${mode === "register" ? "active" : ""}`}
              onClick={() => { setMode("register"); setError(""); }}
              type="button"
            >
              Sign up
            </button>
          </div>

          {error && <div className="auth-error">{error}</div>}

          <form onSubmit={handleSubmit}>
            <div className="auth-field">
              <label>Username</label>
              <input
                className="auth-input"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="e.g. saloni"
                autoComplete="username"
              />
            </div>
            <div className="auth-field">
              <label>Password</label>
              <input
                className="auth-input"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                autoComplete={mode === "login" ? "current-password" : "new-password"}
              />
            </div>
            <button className="auth-submit" type="submit" disabled={loading}>
              {loading ? "One sec..." : mode === "login" ? "Log in" : "Create account"}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
