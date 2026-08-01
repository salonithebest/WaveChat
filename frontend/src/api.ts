import type { AuthUser, Message, User } from "./types";

// Reads VITE_API_URL from your .env / Netlify build settings.
// Falls back to localhost for local development.
export const API_BASE = `${import.meta.env.VITE_API_URL || "http://localhost:3000"}/api`;

console.log("API_BASE =", API_BASE);

async function handle(res: Response) {
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || "Something went wrong");
  return data;
}

export async function registerUser(username: string, password: string) {
  const res = await fetch(`${API_BASE}/auth/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username, password }),
  });
  return handle(res) as Promise<{ token: string; user: AuthUser }>;
}

export async function loginUser(username: string, password: string) {
  const res = await fetch(`${API_BASE}/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username, password }),
  });
  return handle(res) as Promise<{ token: string; user: AuthUser }>;
}

export async function fetchUsers(token: string) {
  const res = await fetch(`${API_BASE}/auth/users`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  return handle(res) as Promise<User[]>;
}

export async function fetchMessages(
  token: string,
  otherUserId: string,
  page = 1,
  limit = 50
) {
  const res = await fetch(
    `${API_BASE}/messages/${otherUserId}?page=${page}&limit=${limit}`,
    { headers: { Authorization: `Bearer ${token}` } }
  );
  return handle(res) as Promise<{
    messages: Message[];
    page: number;
    limit: number;
    hasMore: boolean;
  }>;
}
