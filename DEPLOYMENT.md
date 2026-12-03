# 🚀 Arogya Clinic Management System - Production Deployment Guide

This guide covers deploying the **Frontend to Vercel** and the **Backend to Render (with PostgreSQL)**.

---

## 🔒 Security & Local Data Policy

- All sensitive `.env` files (`.env`, `.env.local`, `.env.production`) and local databases (`*.db`, `*.sqlite3`) are **strictly excluded via `.gitignore`** and will **never be pushed to GitHub**.
- They remain completely safe on your local development machine.
- Safe templates (`backend/.env.example` and `frontend/.env.example`) are provided with placeholders for production deployment.

---

## Part 1: Deploy Backend to Render

### Step 1.1: Create Web Service on Render
1. Log in to [Render.com](https://render.com).
2. Click **New +** &rarr; **Web Service**.
3. Connect your GitHub repository.
4. Configure the service settings:
   - **Name**: `arogya-clinic-backend` (or your chosen name)
   - **Region**: Choose the region closest to your users (e.g., Singapore, Oregon, Frankfurt)
   - **Branch**: `main`
   - **Root Directory**: `backend`
   - **Runtime**: `Python 3`
   - **Build Command**: `pip install -r requirements.txt`
   - **Start Command**: `uvicorn app.main:app --host 0.0.0.0 --port $PORT`
   - **Plan**: Free or Starter

### Step 1.2: Configure Environment Variables on Render
Under **Environment Variables** in Render, add the following:

| Key | Example Value | Description |
|---|---|---|
| `PYTHON_VERSION` | `3.11.9` | Recommended Python version |
| `ENVIRONMENT` | `production` | Deployment mode |
| `DEBUG` | `false` | Disable debug in production |
| `PROJECT_NAME` | `Arogya Clinic Management System API` | API Title |
| `API_V1_STR` | `/api/v1` | Base API prefix |
| `DATABASE_URL` | `postgresql://user:password@host:5432/dbname` | Render PostgreSQL, Supabase, or Neon connection string |
| `SECRET_KEY` | `your-64-character-random-hex-secret` | Generate via `openssl rand -hex 32` |
| `ALGORITHM` | `HS256` | JWT algorithm |
| `ACCESS_TOKEN_EXPIRE_MINUTES` | `720` | Token expiration (12 hours) |
| `REFRESH_TOKEN_EXPIRE_DAYS` | `14` | Refresh token lifespan |
| `BACKEND_CORS_ORIGINS` | `https://clinic.drabhishekanand.co.in,http://localhost:3000` | Allowed frontend domains (comma-separated) |
| `INITIAL_SUPER_ADMIN_USERNAME` | `admin@clinic.com` | Initial admin username |
| `INITIAL_SUPER_ADMIN_PASSWORD` | `YourStrongPassword2026!` | Initial admin password |
| `INITIAL_SUPER_ADMIN_EMAIL` | `admin@clinic.com` | Initial admin email |
| `INITIAL_SUPER_ADMIN_NAME` | `Super Administrator` | Initial admin display name |

> [!NOTE]
> Render dynamically assigns the `$PORT` environment variable. The start command `uvicorn app.main:app --host 0.0.0.0 --port $PORT` automatically binds to Render's allocated port.

### Step 1.3: Health Check Verification
Once deployed, verify your backend:
- Health check URL: `https://<your-render-service>.onrender.com/health` (should return `{"status": "healthy"}`)
- API Documentation: `https://<your-render-service>.onrender.com/docs`

---

## Part 2: Deploy Frontend to Vercel

### Step 2.1: Import Project to Vercel
1. Log in to [Vercel.com](https://vercel.com).
2. Click **Add New...** &rarr; **Project**.
3. Import your GitHub repository.
4. In the configuration window:
   - **Framework Preset**: `Next.js` (automatically detected)
   - **Root Directory**: Click **Edit** and select `frontend` 👈 **(Important!)**
   - **Build Command**: `npm run build` (default)
   - **Output Directory**: `.next` (default)
   - **Install Command**: `npm install` (default)

### Step 2.2: Add Environment Variables in Vercel
Under the **Environment Variables** section, add:

| Key | Value | Notes |
|---|---|---|
| `NEXT_PUBLIC_API_URL` | `https://<your-render-service>.onrender.com/api/v1` | Point to your live Render backend URL |

> [!TIP]
> The frontend client safely sanitizes `NEXT_PUBLIC_API_URL`. You can supply either `https://your-backend.onrender.com` or `https://your-backend.onrender.com/api/v1`. Both will work seamlessly.

For production, browser API calls go directly to `NEXT_PUBLIC_API_URL` so API response bytes do not pass through Vercel. The `/api/v1` Next.js rewrite is only used when `NEXT_PUBLIC_USE_API_PROXY=true` is explicitly set; enable it only if the deployment requires same-origin proxying.

### Step 2.3: Deploy & Verify
1. Click **Deploy**.
2. Once the build finishes, Vercel will provide your initial deployment URL (e.g., `https://arogya-clinic.vercel.app`).
3. Visit the URL to verify that login, appointments, consultation, prescriptions, and inventory load cleanly.

### Step 2.4: Attach Custom Domain (`clinic.drabhishekanand.co.in`)
1. In your Vercel Project Dashboard, navigate to **Settings** &rarr; **Domains**.
2. Enter `clinic.drabhishekanand.co.in` and click **Add**.
3. In your DNS provider (e.g. Cloudflare, GoDaddy, Namecheap):
   - Add a **CNAME** record:
     - **Name / Host**: `clinic`
     - **Target / Value**: `cname.vercel-dns.com`
4. Once DNS propagates (usually within 1–5 minutes), Vercel will provision an SSL certificate automatically.

---

## Part 3: Link Vercel & Render (CORS Setup)

To allow the frontend to securely communicate with the backend:
1. In Render Dashboard &rarr; **arogya-clinic-backend** &rarr; **Environment**.
2. Verify `BACKEND_CORS_ORIGINS`:
   ```bash
   BACKEND_CORS_ORIGINS="https://clinic.drabhishekanand.co.in,http://localhost:3000"
   ```
3. Render will automatically redeploy the backend with the new CORS policy.

> [!NOTE]
> The backend automatically includes `allow_origin_regex=r"https://.*\.vercel\.app"`, which means all your Vercel preview deployments (e.g. `https://*-your-team.vercel.app`) will work without manual CORS adjustments.

