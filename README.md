# Vault — Login System

A complete, production-shaped authentication system: FastAPI backend + React/TypeScript
frontend, with email/password and Google OAuth sign-in. Both were built and tested live
(see "What was tested" below) — this isn't just scaffolding.

```
login-system/
├── backend/     FastAPI + SQLAlchemy + JWT auth
└── frontend/    React + TypeScript + Vite, "Vault" design system
```

## Vault files (encrypted storage)

Once signed in, the dashboard has a **Vault files** section — a private store for images,
audio, and documents (PDF, Word, .txt), scoped to each user:

- Drag-and-drop or click-to-browse upload, up to 20MB per file by default (`MAX_UPLOAD_MB` in
  backend `.env`).
- Files are **encrypted at rest** on the server with a symmetric key (`VAULT_ENCRYPTION_KEY`) —
  what's on disk is never the plaintext file.
- Every read/write is scoped to the authenticated user; one account can never see another
  account's files, even by guessing IDs (returns 404, not 403, to avoid confirming existence).
- Images open in an inline lightbox, audio plays with a built-in player, documents download
  through your browser — nothing is ever rendered from an unauthenticated URL, since the browser
  fetches each file with your access token and turns it into a local blob before displaying it.
- Deleting a file removes both the database row and the encrypted file on disk.

This was tested the same way as the auth flow: live curl round-trips (upload → list → download →
byte-for-byte diff against the original → confirm the on-disk file is *not* readable as
plaintext → delete → confirm 404 → confirm a second account gets 404 on the first account's
file), plus a full run through the real browser UI (upload three files, open the image preview,
play the audio, delete a file, reload the page and confirm the session and files persist).

## How auth works

- **Passwords** are hashed with bcrypt, never stored in plain text.
- **Access tokens** are short-lived JWTs (15 min default), sent in the `Authorization: Bearer`
  header and kept only in memory on the frontend — never in `localStorage`, so they can't be
  stolen via XSS.
- **Refresh tokens** are longer-lived JWTs (7 days default) stored in an `httpOnly`, `SameSite=Lax`
  cookie scoped to `/auth`. JavaScript can't read them, which protects against token theft.
  Each refresh rotates the token.
- **Google sign-in** uses Google Identity Services on the frontend to get an ID token, which the
  backend verifies server-side against your Google Client ID before creating/logging in the user.
- On page reload, the frontend silently calls `/auth/refresh` using the cookie to restore the
  session without asking the user to log in again.

## 1. Backend setup

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate        # Windows: .venv\Scripts\activate
pip install -r requirements.txt

cp .env.example .env
# Generate a real secret:
python -c "import secrets; print(secrets.token_hex(32))"
# Paste it into .env as JWT_SECRET_KEY

uvicorn app.main:app --reload --port 8000
```

Backend runs at `http://localhost:8000`. Interactive API docs: `http://localhost:8000/docs`.

## 2. Frontend setup

```bash
cd frontend
npm install
cp .env.example .env
npm run dev
```

Frontend runs at `http://localhost:5173`.

## 3. Enabling Google sign-in

1. Go to [Google Cloud Console → Credentials](https://console.cloud.google.com/apis/credentials).
2. Create an **OAuth 2.0 Client ID** of type **Web application**.
3. Under **Authorized JavaScript origins**, add `http://localhost:5173` (and your production
   domain later).
4. Copy the Client ID into **both**:
   - `backend/.env` → `GOOGLE_CLIENT_ID`
   - `frontend/.env` → `VITE_GOOGLE_CLIENT_ID`
5. Restart both servers.

Until this is set, email/password auth works fully and the Google button will show an error if
clicked — everything else is unaffected.

## What was tested

The backend was started for real and hit end-to-end with curl: register → login → `/auth/me`
with the access token → `/auth/refresh` with the cookie → duplicate-email rejected with 409 →
wrong password rejected with 401 → logout. All passed.

The frontend was type-checked and built with `tsc -b && vite build` with zero errors, then
rendered in a real browser (desktop and mobile viewports) to confirm the layout, the password-driven
dial animation, and the strength meter all work.

## Design notes

The interface treats logging in as entering a vault rather than filling out a form: a brass dial
turns as you type your password and spins through a full unlock on success, the form sits on a
parchment "deposit slip" card with a perforated edge, and a ledger clock ticks in the corner.
Colors, type (Fraunces / Inter / IBM Plex Mono), and the dial are defined in
`frontend/src/index.css` and `frontend/src/styles/auth.css` — change the CSS variables at the top
of `index.css` to reskin it without touching component code.

## Going to production

See `DEPLOYMENT.md` for a full walkthrough (Render + Netlify/Vercel, connecting the two,
and an important cookie-configuration note for cross-domain deployments).

Quick summary:
- Set `COOKIE_SECURE=true` in the backend `.env` once you're serving over HTTPS.
- Set `COOKIE_SAMESITE=none` if the frontend and backend are on different domains — required,
  not optional, or session refresh silently breaks. See `DEPLOYMENT.md` for why.
- Swap SQLite for Postgres by changing `DATABASE_URL` (SQLAlchemy handles the rest).
- Set `FRONTEND_ORIGIN` to your real deployed frontend URL for CORS.
