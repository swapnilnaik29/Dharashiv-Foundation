# Dharashiv Foundation — Community Network Platform

A cloud-based regional networking and community platform built for **Dharashiv District**, connecting local entrepreneurs, professionals, healthcare providers, and innovators across all 8 talukas: **Dharashiv, Tuljapur, Omerga, Paranda, Bhoom, Kalamb, Washi, and Lohara**.

---

## Architecture

* **Frontend (`frontend/`):** HTML5, CSS3, Vanilla JavaScript (ES Modules) — hosted on **Vercel**
* **Backend API (`backend/`):** Scalable Node.js + Express REST API (clustering, compression, helmet, rate-limiting, graceful shutdown) — hosted on **AWS Elastic Beanstalk** or **Render**
* **Relational Database (`supabase/migrations/`):** **Supabase PostgreSQL**
* **Object & File Storage:** **Supabase Storage** (`post-media`, `resumes`, `avatars`, `attachments` buckets managed via backend)
* **Authentication & Realtime:** **Supabase Auth** (Google OAuth + JWT) & **Supabase Realtime**

---

## Project Structure

```
dharashiv-foundation/
├── frontend/                  # Static Web Frontend (Vercel)
│   ├── index.html             # Landing page
│   ├── login.html             # Sign-in page
│   ├── auth-callback.html     # OAuth callback handler
│   ├── register.html          # Profile completion wizard
│   ├── dashboard.html         # Member dashboard
│   ├── feed.html              # Community social feed
│   ├── discover.html          # Member directory & filters
│   ├── profile.html           # Member profile view & edit
│   ├── connections.html       # Connections & network requests
│   ├── messages.html          # Direct messaging & chat
│   ├── jobs.html              # Regional job board
│   ├── job-details.html       # Job details & application modal
│   ├── applications.html      # Candidate & employer applications
│   ├── events.html            # Events calendar & RSVP
│   ├── announcements.html     # Announcements & submissions
│   ├── notifications.html     # Notifications center
│   ├── settings.html          # Account & theme settings
│   ├── admin/                 # Administration Portal
│   ├── assets/                # Logos, avatars, and illustrations
│   ├── css/                   # Modular design system & stylesheets
│   ├── js/                    # Client logic & API client
│   ├── dev-server.js          # Local frontend dev server
│   ├── build-env.js           # Build-time env generator for Vercel
│   ├── .env.example           # Frontend environment template
│   ├── package.json
│   └── vercel.json            # Vercel static routing (when rootDir=frontend)
│
├── backend/                   # Scalable Express API (AWS Elastic Beanstalk / Render)
│   ├── src/
│   │   ├── config/            # Environment & Supabase clients
│   │   ├── db/                # SQLite & Supabase data adapters
│   │   ├── middleware/        # JWT auth, admin RBAC, rate limiters, error handler
│   │   ├── routes/            # REST API v1 routes (/api/v1/*)
│   │   ├── storage/           # Local bucket & Supabase Storage handlers
│   │   ├── app.js             # Express app & CORS/security setup
│   │   └── server.js          # HTTP server & multi-core cluster entrypoint
│   ├── .platform/nginx/       # AWS Elastic Beanstalk Nginx upload limit config
│   ├── Procfile               # AWS Beanstalk / Render process definition
│   ├── render.yaml            # Render service configuration
│   ├── .env.example           # Backend environment template
│   └── package.json
│
├── supabase/
│   └── migrations/            # PostgreSQL schema, triggers, RLS & Storage buckets
├── deploy.md                  # Step-by-step deployment guide
├── vercel.json                # Root Vercel config routing to frontend/
└── package.json
```

---

## Local Development

### 1. Start the Backend API (`http://127.0.0.1:8080`)

**Option A — Local Testing Mode (SQLite DB + `backend/local_buckets/` folder, no cloud setup needed):**
```bash
cd backend
npm install
npm run dev:local
```

**Option B — Connected to Live Supabase:**
```bash
cd backend
cp .env.example .env
# Fill in SUPABASE_URL, SUPABASE_ANON_KEY, and SUPABASE_SERVICE_ROLE_KEY in .env
npm install
npm run dev
```

### 2. Start the Frontend (`http://127.0.0.1:3000`)
```bash
node frontend/dev-server.js
```
Open **`http://127.0.0.1:3000`** in your browser.

---

## Cloud Deployment

See the full step-by-step guide in [`deploy.md`](deploy.md) covering:
- Local testing (SQLite + `backend/local_buckets/`)
- Supabase PostgreSQL migrations & Storage buckets ([`supabase/migrations/`](supabase/migrations))
- AWS Elastic Beanstalk & Render backend deployment
- Vercel frontend deployment

### Backend on Render
1. Push this repository to GitHub.
2. In Render, click **New > Blueprint** (uses `render.yaml`) or **New > Web Service** with **Root Directory** set to `backend`.
3. Set environment variables: `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `ALLOWED_ORIGINS`.
4. Health check path: `/health`.

### Backend on AWS Elastic Beanstalk
1. Package/deploy the `backend/` folder (`eb init -p node.js-20` inside `backend/` or zip contents of `backend/`).
2. Set environment properties in Elastic Beanstalk Configuration: `PORT=8080`, `NODE_ENV=production`, `ENABLE_CLUSTER=true`, `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `ALLOWED_ORIGINS`.
3. Health check path: `/health`.

### Frontend on Vercel
1. Set `API_BASE_URL` in [`frontend/js/config.js`](frontend/js/config.js) to your deployed Render or AWS Elastic Beanstalk backend URL (e.g. `https://your-backend.onrender.com/api/v1`).
2. Deploy to Vercel (supports either **Root Directory** = `frontend` or repo root `./`).
