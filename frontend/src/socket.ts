import { io, Socket } from "socket.io-client";

// Same host as API_BASE in api.ts, minus the /api suffix
const SOCKET_URL = import.meta.env.VITE_API_URL || "http://localhost:3000";

export function createSocket(token: string): Socket {
  return io(SOCKET_URL, {
    auth: { token },
    autoConnect: true,
  });
}
