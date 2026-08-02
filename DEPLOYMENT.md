# Running & Deploying Vault

## Part 1 — Running locally (quick reference)

**Backend:**
```powershell
cd backend
python -m venv .venv
.venv\Scripts\Activate.ps1
pip install -r requirements.txt
copy .env.example .env
# edit .env: set JWT_SECRET_KEY, GOOGLE_CLIENT_ID, VAULT_ENCRYPTION_KEY
python -m uvicorn app.main:app --reload
```

**Frontend (separate terminal):**
```powershell
cd frontend
npm install
copy .env.example .env
# edit .env: set VITE_GOOGLE_CLIENT_ID
npm run dev
```

Open the URL `npm run dev` prints (usually `http://localhost:5173`).

---

## Part 2 — Deploying to production

This uses **Render** for the backend and **Netlify** (or Vercel — both work identically, config
for both is included) for the frontend. It's a genuinely free pairing for a project this size.

### Step 1 — Push to GitHub

```powershell
cd C:\Users\Acer\Downloads\login-system
git init
git add .
git commit -m "Vault login system"
```
Create a new repo on GitHub, then:
```powershell
git remote add origin https://github.com/<your-username>/<repo-name>.git
git branch -M main
git push -u origin main
```

### Step 2 — Deploy the backend to Render

1. Go to [render.com](https://render.com) → **New → Web Service** → connect your GitHub repo.
2. Set:
   - **Root Directory:** `backend`
   - **Build Command:** `pip install -r requirements.txt`
   - **Start Command:** `uvicorn app.main:app --host 0.0.0.0 --port $PORT`
3. Under **Environment**, add these variables (values from your local `.env`, but generate
   fresh secrets for production rather than reusing dev ones):
   - `JWT_SECRET_KEY`
   - `VAULT_ENCRYPTION_KEY`
   - `GOOGLE_CLIENT_ID`
   - `DATABASE_URL` = `sqlite:///./vault.db`
   - `FRONTEND_ORIGIN` = *(fill in after Step 3, once you have the Netlify URL)*
   - `COOKIE_SECURE` = `true`
   - `COOKIE_SAMESITE` = `none` — **required** since frontend and backend will be on different
     domains (see the note at the bottom of this file for why)
4. Deploy. Note the URL Render gives you, e.g. `https://vault-backend.onrender.com`.

### Step 3 — Deploy the frontend

**Netlify:**
1. [netlify.com](https://netlify.com) → **Add new site → Import from Git** → select your repo.
2. **Base directory:** `frontend` · **Build command:** `npm run build` · **Publish directory:**
   `frontend/dist`
3. Add environment variables: `VITE_API_URL` = your Render backend URL, `VITE_GOOGLE_CLIENT_ID`
4. Deploy. The included `public/_redirects` file makes client-side routing (the `/dashboard`
   route) work correctly — without it, refreshing on `/dashboard` would 404.

**Vercel (alternative):** same idea — root directory `frontend`, same env vars. The included
`vercel.json` handles the routing fallback.

### Step 4 — Connect the two

1. Copy your deployed frontend URL (e.g. `https://vault-app.netlify.app`).
2. Back in Render, set `FRONTEND_ORIGIN` to that exact URL and redeploy the backend.
3. In [Google Cloud Console → Credentials](https://console.cloud.google.com/apis/credentials),
   edit your OAuth client and add the frontend URL to **Authorized JavaScript origins**.
4. Reload the deployed site — sign-up, login, and Google auth should all work end to end.

---

## Why `COOKIE_SAMESITE=none` matters in production

Locally, `localhost:5173` and `localhost:8000` are treated as the same "site" by the browser
(different ports, same site), so the default `SameSite=Lax` cookie works fine. Once deployed,
your frontend and backend sit on two different domains — genuinely cross-site. `SameSite=Lax`
cookies are **not** sent on cross-site `fetch`/XHR requests, only on top-level navigation, so the
session-refresh call would silently stop working and you'd get logged out unpredictably.
`SameSite=None` fixes this, but browsers require `Secure` (HTTPS-only) alongside it — which
Render and Netlify give you automatically. This was tested directly: the `Set-Cookie` header was
inspected in both modes to confirm `SameSite=Lax` locally and `SameSite=None; Secure` in the
cross-domain configuration.

## Known limitation — storage persistence

Render's free tier uses an **ephemeral filesystem** — both the SQLite database (`vault.db`) and
uploaded vault files reset whenever the service restarts or redeploys. Fine for a demo or
portfolio piece; not fine for real user data. When you're ready to fix this:
- **Database:** switch to Render's free Postgres add-on and update `DATABASE_URL` — the code
  already uses SQLAlchemy, so this is a config change, not a code change.
- **Files:** swap the local-disk storage in `app/routers/vault_routes.py` for an object store
  (Render Persistent Disk, S3, Cloudinary, etc.).
