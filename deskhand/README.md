# Deskhand

TaskRabbit for office work. A client picks a category (accounting, software, planning, marketing, design and more), describes a small task, and sees the professional Deskhand recommends plus every other approved professional who can do it, each with an hourly rate, skills and reviews. The client chooses. The professional accepts, shares the finished work, and is paid from escrow when the client approves it.

This folder is the backend and website. The iPhone and Android app is in `deskhand-mobile` and uses the API described below. The full task loop runs end to end on your machine with no external accounts.

## Run it on your computer

Needs Node 20 or newer.

```bash
npm install
cp .env.example .env      # set SESSION_SECRET to any long random text; add your email to ADMIN_EMAILS
npm run setup             # creates or upgrades the database. Never deletes anything.
npm run dev               # http://localhost:3000
```

Open http://localhost:3000, click **Sign up** and create an account. Without an email service, the confirmation link is printed in the Terminal and shown on screen.

**Demo data (optional, local only):** `npm run db:demo` **wipes the database** and fills it with 7 demo developers and a demo client. Every demo account uses the password `demo-pass-2026` (for example `client@demo.dev` or `maya@demo.dev`). It refuses to run against an online database.

## What works

- **8 categories**, each with its own skills and task types: Software & IT, Accounting & Bookkeeping, Finance & Financial Planning, Business & Project Planning, Events & Travel Planning, Marketing & Content, Design & Presentations, Admin & Operations. Clients pick a category, then a task type, then the skills needed; only professionals with those skills are recommended.
- **Real accounts:** sign up with email and password or Google; confirm your email; log in and out; forgot and reset password; delete your account. Passwords are hashed with scrypt. Sessions are stored server-side and expire after 30 days. Logins lock for 15 minutes after 5 wrong passwords.
- **Professional review:** new professionals are hidden from clients until an admin approves them at `/admin` (check qualifications, e.g. ACCA/ICAEW for accountants). Admins also settle disputes there.
- **Professional profiles:** hourly rate, headline, bio, stacks, years of experience, availability, average rating, tasks delivered, and every review.
- **The brief:** task type, title, stack, what's wrong, what done looks like, estimated hours, optional budget, deadline.
- **Recommendation and choice:** every approved, available professional with a matching skill, ranked, with the reasons for the top pick. The client can hire anyone on the list.
- **Hiring:** price = rate x estimated hours, held in escrow at hiring. The professional accepts, or declines and the client is refunded.
- **Delivery:** a secure link to the finished work (a shared Google Drive or Dropbox file, a document, or a pull request), then approve, request changes (2 rounds), or dispute. Auto-approve after 72 hours.
- **Email notifications** for offers, acceptances, PRs, change requests and approvals.
- **Payments:** simulated (beta). The site footer says so. See "Before taking real money".
- **Terms and Privacy** pages: drafts for a solicitor to check.

### How the recommendation is scored (`rankDevelopers` in `src/lib/tasks.ts`)

| Factor | Weight | Notes |
| --- | --- | --- |
| Stack coverage | 40 | Share of the task's stacks the developer has |
| Rating | 30 | Bayesian average, so one 5-star review doesn't beat a long record; new developers start a little below proven ones |
| Track record | 15 | Tasks delivered on Deskhand, capped at 20 |
| Price | 15 | Cheaper is better; over-budget developers are penalised but still shown |

Tune the weights in `SCORE_WEIGHTS` once you have real data.

## Mobile API (`/api/v1`)

Send `Authorization: Bearer <token>` (from `/auth/login`, `/auth/signup` or Google sign-in) on every call except the `/auth/*` calls and `/catalog`. Google sign-in runs in the browser: `GET /api/auth/google/start?role=CLIENT&return=<app url>` redirects back to `<app url>#token=...`.

| Method and path | What it does |
| --- | --- |
| `POST /auth/signup`, `POST /auth/login`, `POST /auth/logout` | Accounts; signup and login return `{ token, user }` |
| `POST /auth/2fa` | Finish login for an account with two-factor on: `{ mfaToken, code }` returns `{ token, user }`. `POST /auth/login` answers `{ mfaRequired: true, mfaToken }` for such accounts |
| `POST /auth/forgot`, `POST /auth/resend`, `GET /auth/config` | Password reset email, resend confirmation, whether Google sign-in is on |
| `POST /me/delete` | Delete your account (password required) |
| `GET /me`, `POST /me` | Your account; developers update rate, bio, stacks, availability |
| `GET /catalog` | Task types, stacks, fee rates |
| `GET /tasks`, `POST /tasks` | Your tasks (clients) or offers, work and earnings (developers); post a brief |
| `GET /tasks/:id` | Task detail with messages |
| `GET /tasks/:id/candidates` | `{ recommended, others[] }` for the task's client |
| `POST /tasks/:id/actions` | `hire` (with `developerId`), `accept`, `decline`, `submit` (with `prUrl`), `requestChanges`, `approve`, `dispute`, `cancel` |
| `POST /tasks/:id/messages`, `POST /tasks/:id/reviews` | Chat and ratings |
| `GET /developers/:id` | Public profile with reviews |

## Project layout

```
src/lib/tasks.ts        Lifecycle rules, fees, recommendation ranking (pure functions, unit tested)
src/lib/service.ts      Business operations shared by the website and the mobile API
src/app/api/v1/         Mobile API routes
src/lib/payments.ts     Escrow provider: swap the mock for Stripe Connect here
src/lib/auth.ts         Accounts: sign-up, login, sessions, email links, Google sign-in, deletion
src/lib/session.ts      Website session cookie
src/lib/email.ts        Emails via Resend (printed to the Terminal when not set up)
src/db/schema.ts        Database tables (Drizzle ORM)
src/app/actions.ts      Server actions: login, post, claim/submit/approve, chat, reviews
src/app/...             Pages: home, login, tasks, brief, task detail, developers, profile
scripts/                Migrate and seed scripts
drizzle/                SQL migrations
tests/tasks.test.ts     Unit tests for the lifecycle and fees
```

## Commands

| Command | What it does |
| --- | --- |
| `npm run dev` | Development server |
| `npm test` | Unit tests |
| `npm run typecheck` | TypeScript check |
| `npm run build && npm start` | Production build |
| `npm run db:generate` | New migration after editing `src/db/schema.ts` |
| `npm run db:migrate` | Apply migrations |
| `npm run db:demo` | **Wipe** and load demo data (local only) |

## Adding or changing categories

Everything lives in `src/lib/catalog.ts`, in the `FIELDS` list: each category has a name, what to call its professionals, a list of skills and a list of task types (with typical hours and an example). Add a new block to add a category. Keep existing `key` values unchanged once tasks exist, because they're stored in the database; names can change freely. A skill removed from the list is simply dropped from profiles the next time they're saved.

Note on regulated work: Deskhand doesn't offer regulated advice (for example FCA-regulated financial advice or legal advice). The terms say professionals must hold any licence their work legally requires.

## Naming in the code

The database still calls professionals `DEVELOPER` (role) and their skills `stacks`, because those names predate categories and renaming them needs a data migration. In the interface they're "professionals" and "skills".

## Launching: what you need to set up

| Service | Why | Cost |
| --- | --- | --- |
| [Vercel](https://vercel.com) | Hosts the website, backend and API | Free to start |
| [Turso](https://turso.tech) | Online database | Free to start |
| [Resend](https://resend.com) | Sends emails (confirmation, password reset, notifications) | Free for 3,000 emails/month. Needs a domain you own to email anyone but yourself. |
| A domain, e.g. deskhand.co.uk | Required by Resend; looks professional | About £10/year |
| [Google Cloud](https://console.cloud.google.com) | "Continue with Google" | Free |

**Environment variables on Vercel:** everything in `.env.example`. `SITE_URL` must be your live address.

**Google sign-in setup:** in Google Cloud Console, create a project. Under **APIs and Services**, open **OAuth consent screen** and fill it in (External). Then go to **Credentials**, choose **Create credentials**, then **OAuth client ID**, then **Web application**. Add these **Authorised redirect URIs**:
`https://YOUR-SITE/api/auth/google/callback` and `http://localhost:3000/api/auth/google/callback`.
Copy the client ID and secret into `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`.

**Without a domain yet:** set `REQUIRE_EMAIL_VERIFICATION="false"` to run a beta. Password reset needs email, so add Resend before inviting many people.

**First admin:** put your email in `ADMIN_EMAILS`, sign up with that email, and the **Admin** link appears.

## Before taking real money

1. **Payments:** implement `holdFunds`, `releaseFunds` and `refundFunds` in `src/lib/payments.ts` with Stripe Connect (the mapping is in the file's comments). Developers onboard with Stripe Express accounts. Then remove the "payments are simulated" notice.
2. **Legal:** fill in and have a solicitor check `/terms` and `/privacy`. Register with the ICO (UK data protection fee, from £40/year) and set up a business for Stripe.
3. **Auto-approve:** call `runAutoApprovals()` from a scheduled job (for example a Vercel cron route) instead of on page load.
4. **GitHub App:** grant scoped repo access on hire, revoke it on close, and read CI status on the PR.
5. **Real-time chat and push notifications.**
