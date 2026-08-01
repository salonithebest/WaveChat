# ChatSocket Frontend — Setup

A dark, Gen-Z-styled 1:1 chat UI: gradient story-ring avatars for online users,
sticker-style message bubbles with tape accents, glowing seen-ticks, and a
bouncing typing indicator. Talks directly to the `chatsocket-backend` you
already have running on `http://localhost:3000`.

## 1. Where these files go

Drop everything from `src/` into your existing `chat_app/src/` folder,
**overwriting** `App.tsx` (back it up first if you want to keep the old one).

```
chat_app/
└── src/
    ├── App.tsx              ← replace
    ├── api.ts                ← new
    ├── socket.ts              ← new
    ├── types.ts               ← new
    ├── styles/
    │   └── global.css         ← new
    └── components/
        ├── AuthScreen.tsx      ← new
        └── ChatApp.tsx         ← new
```

Your `main.tsx` should already do this (standard Vite setup) — no changes needed there:
```tsx
import App from "./App";
// ...
<App />
```

## 2. Install the one new dependency

This UI needs `socket.io-client` to talk to your backend in real time:
```powershell
cd chat_app
npm install socket.io-client
```

## 3. Make sure the backend is running
In a separate terminal:
```powershell
cd chatsocket-backend
npm run dev
```
You should see `MongoDB Connected...` and `Server is Listening on port: 3000`.

## 4. Run the frontend
```powershell
cd chat_app
npm run dev
```
Open the URL it gives you (usually `http://localhost:5173`).

## 5. Try it
- Register two different accounts (open a second browser or an incognito
  window for the second one).
- Click a username in the sidebar to open a chat.
- Send messages back and forth — watch the ticks change from grey single
  check → grey double check (delivered) → glowing lime double check (seen).
- Start typing without sending — the other window shows the bouncing typing
  indicator.
- Scroll to the top of a long conversation to load older messages.

## Notes / things you may want to tweak
- **`API_BASE`** in `api.ts` and **`SOCKET_URL`** in `socket.ts` both point
  to `http://localhost:3000`. If you later deploy the backend somewhere
  (Render, Railway, etc.), update both.
- **`CLIENT_URL`** in the backend's `.env` should match whatever URL your
  frontend runs on (e.g. `http://localhost:5173`) so CORS doesn't block it.
- Colors, fonts, and the bubble/avatar styling all live in one place:
  `src/styles/global.css` — the `:root` variables at the top control the
  whole palette if you want to adjust the vibe.
