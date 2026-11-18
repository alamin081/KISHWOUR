# KISHWOUR — Vercel Staging & Production Deployment Guide

**Repository:** `https://github.com/alamin081/KISHWOUR`

This guide documents the complete architecture, environment strategy, database configuration, Git workflow, and Vercel setup required to deploy **KISHWOUR** to a dedicated **Staging** environment on Vercel and later promote changes to **Production**.

---

## 1. Project Architecture Overview

KISHWOUR is a full-stack monolithic web application built on **Next.js 16 (App Router)** with **React 19** and **TypeScript 5**. There is no separate backend server to host; all backend logic runs inside Next.js Server Components, Server Actions, and Route Handlers deployed as Vercel Functions.

| Layer | Technology | Details |
|---|---|---|
| **Framework** | Next.js `16.4.6` (App Router, Turbopack, Cache Components + PPR) | Single unified codebase for Storefront + Admin Panel |
| **Runtime** | Node.js `>=22.12` (22.x LTS on Vercel) | Package manager: `npm` (`package-lock.json`) |
| **Database & ORM** | Neon Serverless PostgreSQL + Prisma `7.10.1` | Uses `@prisma/adapter-pg` (pooled TCP) by default; generated client in `src/generated/prisma` |
| **Authentication** | Auth.js v5 (`next-auth@5.0.0-beta.32`) | Credentials provider with `scrypt` password hashing, stateless JWT sessions (`trustHost: true`), and route protection via `src/proxy.ts` |
| **Media Storage** | Cloudinary | Direct signed browser-to-Cloudinary uploads (`res.cloudinary.com`), no local disk writes |
| **Email Service** | Resend (HTTPS API) | Transactional B2B inquiry & quotation notifications (gracefully degrades if not configured) |
| **PDF Generation** | `@react-pdf/renderer` | On-demand server-rendered PDFs at `/catalog.pdf` and `/admin/quotations/[id]/pdf` (`outputFileTracingIncludes` configured in `next.config.ts`) |
| **Health Check** | `/api/health` | Dynamic GET route verifying database connectivity (`200 OK` or `503 Service Unavailable`) |

---

## 2. Environment Strategy (Local vs. Staging vs. Production)

| Environment | Git Branch | Hosting Target | Database (Neon) | Purpose |
|---|---|---|---|---|
| **Local** | `feature/*` or `staging` | `http://localhost:3000` (`.env`) | Local/Dev Neon branch | Daily development and local testing |
| **Staging** | `staging` | Vercel **Preview** (`staging` branch URL) | Neon `staging` branch (recommended) or shared dev DB | Pre-production QA, content review, and integration testing |
| **Production** | `main` | Vercel **Production** (custom domain) | Neon `main` (production) branch | Live public B2B storefront and admin panel |

### Isolation Rules
- **Local `.env` is gitignored** (`.gitignore` excludes `.env*` except `.env.example`). Your local `.env` remains untouched for local development.
- **Search Engine Protection on Staging**: `src/app/robots.ts` automatically serves `Disallow: /` whenever `VERCEL_ENV === "preview"`, preventing Google from indexing staging deployments.
- **Automatic Site URL Resolution**: `src/lib/env/client.ts` uses `NEXT_PUBLIC_SITE_URL` when set, and automatically falls back to `NEXT_PUBLIC_VERCEL_BRANCH_URL` / `NEXT_PUBLIC_VERCEL_URL` on Vercel Preview deployments so metadata, sitemaps, and PDF links never point to `localhost:3000`.

---

## 3. Required Environment Variables for Vercel

In Vercel, navigate to **Project → Settings → Environment Variables** and configure the following variables. Assign **Staging** values to the **Preview** environment (or specifically to the `staging` branch) and **Production** values to the **Production** environment.

### A. Required Variables (Build & Runtime)

| Variable | Scope | Required? | Description / Value Format |
|---|---|---|---|
| `DATABASE_URL` | Preview, Production | **Yes** | Neon **Pooled** connection string (`-pooler` hostname) with `?sslmode=verify-full` (or `sslmode=require`). Used by the app at runtime. |
| `DIRECT_URL` | Preview, Production | **Yes** | Neon **Direct** (unpooled) connection string. Required by `prisma migrate deploy` during `vercel-build`. |
| `AUTH_SECRET` | Preview, Production | **Yes** | 32+ byte random secret for Auth.js JWT encryption. Generate via `openssl rand -base64 33`. Use different secrets for Staging and Production. |
| `CLOUDINARY_CLOUD_NAME` | Preview, Production | **Yes** | Your Cloudinary cloud name (e.g. `woyxiz3i`). |
| `CLOUDINARY_API_KEY` | Preview, Production | **Yes** | Your Cloudinary API key. |
| `CLOUDINARY_API_SECRET` | Preview, Production | **Yes** | Your Cloudinary API secret (server-only, never exposed to client). |
| `NEXT_PUBLIC_SITE_URL` | Preview, Production | Recommended | Canonical URL with `https://` (e.g., `https://kishwour-git-staging-alamin081.vercel.app` for Preview/Staging, `https://kishwour.com` for Production). If omitted on Preview, automatically falls back to Vercel's branch URL. |

### B. Optional / Feature-Specific Variables

| Variable | Scope | Required? | Description / Value Format |
|---|---|---|---|
| `AUTH_URL` | Preview, Production | Optional | Leave **unset** on Vercel Preview so Auth.js (`trustHost: true`) automatically uses the active deployment/branch host. Only set on Production if needed. |
| `RESEND_API_KEY` | Preview, Production | Optional | Resend API key (`re_...`). If omitted, inquiry submissions still succeed in DB while email sending is skipped. |
| `ADMIN_EMAIL` | Preview, Production | Optional | Staff email address that receives inquiry notifications (must be a valid email). |
| `EMAIL_FROM` | Preview, Production | Optional | Verified sender address in Resend, e.g., `Kishwour <quotes@yourdomain.com>`. |
| `DATABASE_DRIVER` | Preview, Production | Optional | Defaults to `pg` (recommended on Vercel). Do not set unless forcing `neon-http`. |

---

## 4. Vercel Project Setup Instructions

When importing `https://github.com/alamin081/KISHWOUR` into Vercel:

1. **Framework Preset:** `Next.js` (auto-detected)
2. **Root Directory:** `./` (project root — leave default)
3. **Node.js Version:** `22.x` (matches `"engines": { "node": ">=22.12" }` in `package.json`)
4. **Build Command:**
   - Override to: `npm run vercel-build`
   - *(Why: `npm run vercel-build` executes `prisma migrate deploy && next build`, ensuring any pending Prisma migrations are applied to the target database before building Next.js.)*
5. **Install Command:**
   - Default (`npm install`)
   - *(Note: `postinstall` automatically runs `prisma generate` to generate the Prisma Client into `src/generated/prisma`.)*
6. **Output Directory:**
   - Default (Next.js default `.next` — leave blank/default)

> **Note on `vercel.json`:** No `vercel.json` file is needed because Next.js 16 native configuration (`next.config.ts`) already defines security headers, redirects, image optimization (`res.cloudinary.com`), and `outputFileTracingIncludes` for `/catalog.pdf`.

---

## 5. GitHub Branch Configuration & Staging Workflow

### Branch Structure
- `main` → **Production** branch (deployed to production domain on Vercel)
- `staging` → **Staging** branch (deployed to staging preview domain on Vercel)
- `feature/*` → Short-lived development branches branched off `staging`

### Standard Workflow
```bash
# 1. Work on staging or a feature branch
git checkout staging

# 2. Validate everything locally before pushing
npm run validate
npm run build

# 3. Commit and push to staging to trigger a Vercel Staging deployment
git add .
git commit -m "feat: description of change"
git push origin staging
```

### Stable Staging URL on Vercel
Vercel automatically assigns a predictable Git branch URL to the `staging` branch:
- `https://<project-name>-git-staging-<team-or-username>.vercel.app`
- You can also assign a custom staging subdomain (e.g., `staging.kishwour.com`) in **Vercel → Project → Settings → Domains**: add the domain, select **Connect to an environment → Preview**, and choose the **`staging`** git branch.

---

## 6. Database Configuration (Neon PostgreSQL)

For true isolation between Staging and Production:
1. Open the **Neon Console** (`https://console.neon.tech`).
2. Create a **`staging` branch** from your `main` database branch (Neon branches copy schema + data instantly via copy-on-write).
3. Copy both the **Pooled** (`DATABASE_URL`) and **Direct** (`DIRECT_URL`) connection strings for the `staging` Neon branch.
4. Set those in Vercel's **Preview** environment variables (scoped to the `staging` Git branch), while keeping the `main` Neon branch credentials scoped to Vercel's **Production** environment.
5. **Creating the Initial Admin User on Staging:**
   Once the staging database is migrated, run the admin creation script once against your staging `DATABASE_URL` from your local terminal:
   ```bash
   ADMIN_EMAIL="admin@yourdomain.com" ADMIN_INITIAL_PASSWORD="YourStrongPassword123!" ADMIN_NAME="Admin" npm run admin:create
   ```

---

## 7. Post-Deployment Verification Checklist

After Vercel finishes building the `staging` branch:
1. **Health Endpoint:** Open `https://<staging-url>/api/health`
   - Expected response (`200 OK`):
     ```json
     {"status":"ok","database":"ok","driver":"pg","timestamp":"..."}
     ```
2. **Public Storefront:** Open `https://<staging-url>/` and verify Homepage sections, Categories, Products, and Cloudinary images load with zero console errors.
3. **PDF Catalogue:** Open `https://<staging-url>/catalog.pdf` and verify the PDF renders with the Kishwour logo.
4. **Admin Login & Page Editor:**
   - Sign in at `https://<staging-url>/admin/login`.
   - Open `/admin/pages/home`, test uploading/editing an image, click **Save draft**, then **Publish**, and verify the live staging homepage updates immediately.

---

## 8. Common Deployment Errors & Solutions

| Issue / Symptom | Cause | Solution |
|---|---|---|
| Build fails with `Invalid server environment variables: DATABASE_URL is required` | `DATABASE_URL` is missing in Vercel for the target environment (Preview/Production). | Add `DATABASE_URL` and `DIRECT_URL` in Vercel → Settings → Environment Variables and check the **Preview** box. |
| `prisma migrate deploy` hangs or fails with lock error during build | `DIRECT_URL` was set to the `-pooler` URL instead of the direct Neon URL. | Set `DIRECT_URL` to the unpooled Neon connection string (hostname without `-pooler`). |
| Admin login redirects to `localhost:3000` on Vercel | `AUTH_URL=http://localhost:3000` was copied into Vercel environment variables. | Remove `AUTH_URL` from Vercel Preview environment variables (or set it to the actual `https://` staging domain). Auth.js automatically detects the host via `trustHost: true`. |
| Image upload button disabled in Admin Panel | One or more of `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` is missing in Vercel. | Add all three Cloudinary variables in Vercel Environment Variables and redeploy. |

---

## 9. Promoting Staging to Production

Once features are verified on the `staging` deployment:
```bash
# 1. Checkout main and pull latest
git checkout main
git pull origin main

# 2. Merge verified staging branch into main
git merge staging

# 3. Push to main to trigger Vercel Production deployment
git push origin main
```
Alternatively, open a **Pull Request** on GitHub from `staging` → `main` and merge it once all checks pass.
