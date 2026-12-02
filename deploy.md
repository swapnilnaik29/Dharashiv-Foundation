# Step-by-Step Deployment Guide — Dharashiv Foundation

This project is strictly separated into `frontend/` and `backend/`, each with its own `.env` / `.env.example` and `package.json`:
- **Frontend (`frontend/`):** Static HTML5, CSS3, Vanilla JS + `frontend/.env` — deployed on **Vercel**
- **Backend (`backend/`):** Scalable Node.js / Express API + `backend/.env` — deployed on **AWS Elastic Beanstalk** (or **Render**)
- **Relational Database:** **Supabase PostgreSQL** (`supabase/migrations/`)
- **File / Disk Storage:** **Supabase Storage Buckets** (`post-media`, `avatars`, `attachments`, `resumes`) — *no AWS S3 bucket required*
- **Local Testing:** **SQLite** (`backend/local_data/dharashiv.db`) + **Local Folder Buckets** (`backend/local_buckets/`)

---

## Step 1: Test Locally First (SQLite + Local Folder Bucket)

Before deploying to the cloud, you can verify everything locally with zero cloud dependencies.

1. Configure local environment files (already isolated per folder):
   - `backend/.env` (copy from `backend/.env.example`): set `DB_MODE=sqlite` and `STORAGE_MODE=local`.
   - `frontend/.env` (copy from `frontend/.env.example`): set `PORT=3000` and `API_BASE_URL=http://127.0.0.1:8080/api/v1`.

2. Open Terminal 1 and start the backend in local mode:
   ```bash
   cd backend
   npm install
   npm run dev:local
   ```
   This starts the API at `http://127.0.0.1:8080` using:
   - SQLite database at `backend/local_data/dharashiv.db`
   - Local folder buckets at `backend/local_buckets/{post-media,avatars,attachments,resumes}`

3. Open Terminal 2 (at the project root) and start the frontend:
   ```bash
   node frontend/dev-server.js
   ```
4. Open `http://127.0.0.1:3000/login.html` in your browser and use the **Local SQLite Testing Sign-In** box to test Member, Employer, Messaging, Job Applications, and Admin Moderation flows.

---

## Step 2: Set Up Supabase (Relational DB + Storage Buckets + Auth)

### 2.1 Create Project & Copy Keys
1. Go to [https://supabase.com/dashboard](https://supabase.com/dashboard) and click **New Project**.
2. Wait for provisioning, then go to **Project Settings -> API** and copy:
   - **Project URL** (`SUPABASE_URL`)
   - **`anon` public key** (`SUPABASE_ANON_KEY`)
   - **`service_role` secret key** (`SUPABASE_SERVICE_ROLE_KEY`) — *keep this secret on your backend only!*

### 2.2 Run SQL Migrations (Creates All Tables + Storage Buckets)
1. In Supabase Dashboard, open **SQL Editor -> New query**.
2. Run each file from `supabase/migrations/` **one by one in this exact order**:
   1. `supabase/migrations/20261028000001_initial_schema.sql` *(creates all 18 PostgreSQL tables)*
   2. `supabase/migrations/20261028000002_functions_triggers.sql` *(creates auto-profile trigger, counters, and `is_admin()`)*
   3. `supabase/migrations/20261028000003_rls_policies.sql` *(enables Row-Level Security policies)*
   4. `supabase/migrations/20261028000004_seed_data.sql` *(seeds the 10 industry categories and platform settings)*
   5. `supabase/migrations/20261202000005_storage_buckets.sql` *(creates the 4 Supabase Storage buckets & policies)*

3. Verify the buckets:
   - Go to **Storage -> Buckets** in Supabase.
   - Confirm you see:
     - `post-media` (**Public**)
     - `avatars` (**Public**)
     - `attachments` (**Public**)
     - `resumes` (**Private** — accessed only via backend-verified signed URLs)

### 2.3 Configure Google OAuth
1. Go to [Google Cloud Console -> APIs & Services -> Credentials](https://console.cloud.google.com/apis/credentials).
2. Create (or edit) an **OAuth 2.0 Client ID** (Application type: **Web application**):
   - **Authorized JavaScript origins:**
     - `http://127.0.0.1:3000`
     - `https://your-vercel-app.vercel.app` *(update after Step 4)*
   - **Authorized redirect URIs:**
     - `https://<your-supabase-project-ref>.supabase.co/auth/v1/callback`
3. Copy the **Client ID** and **Client Secret**.
4. In **Supabase -> Authentication -> Providers -> Google**, toggle **Enable Sign in with Google** and paste the Client ID and Client Secret, then click **Save**.
5. In **Supabase -> Authentication -> URL Configuration**:
   - **Site URL:** `https://your-vercel-app.vercel.app`
   - **Redirect URLs:** add:
     - `http://127.0.0.1:3000/auth-callback.html`
     - `https://your-vercel-app.vercel.app/auth-callback.html`
     - `https://your-vercel-app.vercel.app/**`

---

## Step 3: Deploy Backend on AWS Elastic Beanstalk

The `backend/` folder is pre-configured for Elastic Beanstalk with:
- `backend/Procfile` (`web: node src/server.js`)
- `backend/.platform/nginx/conf.d/proxy.conf` (`client_max_body_size 20M;` so 15 MB uploads succeed)
- `/health` health-check endpoint and multi-core Node clustering (`ENABLE_CLUSTER=true`)

### 3.1 Package the Backend
Do **not** include `node_modules/`, `local_data/`, `local_buckets/`, or `.env` in the ZIP. Elastic Beanstalk runs `npm install` automatically.

From PowerShell inside the `backend/` folder:
```powershell
cd backend
Compress-Archive -Path package.json, Procfile, .platform, src -DestinationPath ..\dharashiv-backend.zip -Force
cd ..
```
*(Verify that `package.json` is at the top level of `dharashiv-backend.zip`, not nested inside a subfolder.)*

### 3.2 Create the AWS Elastic Beanstalk Environment
1. Log in to **AWS Console -> Elastic Beanstalk -> Create Application**.
2. Set:
   - **Application name:** `dharashiv-foundation-api`
   - **Environment tier:** Web server environment
   - **Platform:** **Node.js** -> **Node.js 22** (or Node.js 20) on **64bit Amazon Linux 2023**
   - **Application code:** Upload `dharashiv-backend.zip`
3. Click **Configure more options** (or edit **Configuration** after creation):
   - **Presets:** Single instance (for dev) or Load-balanced, auto-scaling (for production HTTPS & scaling)
   - **Load balancer / Process -> Health check path:** `/health`
   - **Software -> Environment properties**, add these exact variables:

     | Name | Value |
     |---|---|
     | `NODE_ENV` | `production` |
     | `PORT` | `8080` |
     | `ENABLE_CLUSTER` | `true` |
     | `DB_MODE` | `supabase` |
     | `STORAGE_MODE` | `supabase` |
     | `SUPABASE_URL` | `https://<your-project-ref>.supabase.co` |
     | `SUPABASE_ANON_KEY` | `<your-supabase-anon-key>` |
     | `SUPABASE_SERVICE_ROLE_KEY` | `<your-supabase-service-role-key>` |
     | `ALLOWED_ORIGINS` | `https://your-vercel-app.vercel.app,http://127.0.0.1:3000` |

4. Launch the environment and wait for **Health: Ok**.
5. Test the backend health endpoint in your browser:
   ```
   http://<your-eb-domain>.elasticbeanstalk.com/health
   ```
   You should see `"status": "healthy"`, `"dbMode": "supabase"`, `"storageMode": "supabase"`, `"adminClientConfigured": true`.

### 3.3 Enable HTTPS on Your Backend URL (Required for Vercel)
Vercel serves the frontend over `https://`, so browsers block requests to `http://` APIs (Mixed Content).
- **Recommended on AWS:** Use an Application Load Balancer on Elastic Beanstalk with an **HTTPS (443)** listener and a free SSL certificate from **AWS Certificate Manager (ACM)** on a custom domain (e.g. `https://api.yourdomain.com`), **or** put an **AWS CloudFront** distribution in front of your Elastic Beanstalk URL so you get an instant `https://xxxx.cloudfront.net` URL with SSL!
- *(Alternative if you don't have a domain/ACM cert yet: deploy `backend/` to **Render** using `backend/render.yaml` / setting Root Directory to `backend`, which gives an `https://...onrender.com` URL automatically.)*

---

## Step 4: Deploy Frontend on Vercel

### 4.1 Point Frontend to Your Backend API
You can configure the frontend via **`frontend/.env`** (or Vercel Environment Variables using `frontend/package.json` `build` script `node build-env.js`) or directly in `frontend/js/config.js`:
1. `SUPABASE_URL` and `SUPABASE_ANON_KEY` (your Supabase project values).
2. `API_BASE_URL` production URL (your HTTPS Elastic Beanstalk / CloudFront / Render URL + `/api/v1`):
   ```env
   SUPABASE_URL=https://<your-project-ref>.supabase.co
   SUPABASE_ANON_KEY=<your-supabase-anon-key>
   API_BASE_URL=https://your-https-backend-url/api/v1
   ```
   *(If deploying without running a build step on Vercel, also set the production fallback URL in `frontend/js/config.js`.)*

### 4.2 Push to GitHub & Deploy on Vercel
1. Commit and push your code to GitHub:
   ```bash
   git add -A
   git commit -m "deploy: configure backend and supabase storage"
   git push origin main
   ```
2. Open [https://vercel.com/dashboard](https://vercel.com/dashboard) -> **Add New... -> Project**.
3. Import your GitHub repository.
4. Set **Framework Preset** to **Other** (root `vercel.json` automatically serves `frontend/`, or you can set **Root Directory** to `frontend`).
5. Click **Deploy** and copy your live Vercel URL (e.g. `https://dharashiv-foundation-seven.vercel.app`).

### 4.3 Whitelist Your Live Vercel URL Everywhere
Make sure your exact Vercel URL is added to all three places:
1. **Google Cloud Console -> OAuth Client -> Authorized JavaScript origins**
2. **Supabase -> Authentication -> URL Configuration** (`Site URL` and `Redirect URLs` with `/auth-callback.html`)
3. **AWS Elastic Beanstalk -> Environment properties -> `ALLOWED_ORIGINS`**

---

## Step 5: Promote Admin & Verify Live Flows

1. Open your Vercel URL and sign in once with Google.
2. Complete your profile on `/register.html`.
3. In **Supabase -> SQL Editor**, promote your account to admin:
   ```sql
   UPDATE public.profiles
   SET role = 'admin'
   WHERE email = 'your-email@gmail.com';
   ```
4. Sign out and sign back in, then verify:
   - **Posts with Media (`/feed.html`):** Upload an image -> stored in Supabase `post-media` bucket -> visible on feed.
   - **Jobs & Applications (`/jobs.html`, `/applications.html`):** Apply with a PDF/DOCX resume -> stored in private Supabase `resumes` bucket -> visible to applicant in **My Submitted Applications** and to employer in **Applications Received** with working **Download Resume**.
   - **Direct Messaging (`/messages.html`):** Click **Message** on a member's profile -> conversation creates automatically -> messages send and load.
   - **Moderation Queue (`/admin/moderation.html`):** Report a post -> admin sees the reporter, reason, and full reported post content/image and can resolve or dismiss.
