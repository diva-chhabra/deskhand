# Deskhand

TaskRabbit for code. A client describes a small coding task and sees the developer we recommend, plus every other developer who can do it, each with an hourly rate, skills and reviews. The client chooses. The developer accepts, delivers a pull request, and is paid from escrow when the client approves it.

This folder is the backend and website. The iPhone and Android app is in `deskhand-mobile` and uses the API described below. The full task loop runs end to end on your machine with no external accounts.

## Run it

Needs Node 20 or newer.

```bash
npm install
cp .env.example .env        # then set SESSION_SECRET to a long random string
npm run setup               # creates deskhand.db and loads demo data
npm run dev                 # http://localhost:3000
```

Demo accounts (log in with any name; the email decides the account):

| Email | Role |
| --- | --- |
| client@demo.dev | Client with one task waiting for a developer to be chosen and one PR to review |
| maya@demo.dev | Developer, $90/h (Next.js, Node, Postgres, Stripe…) |
| lucas@demo.dev | Developer, $110/h (payments and integrations) |
| priya@demo.dev | Developer, $70/h (React, Next.js) |
| tom@demo.dev | Developer, $40/h, new with no reviews |
| sam@demo.dev, aisha@demo.dev, hana@demo.dev | Backend, DevOps and Rails developers |

Any new email creates a new account. Open two browser profiles to play both sides.

## What works

- **Developer profiles:** hourly rate, headline, bio, stacks, years of experience, availability, average rating, tasks delivered, and every review.
- **The brief:** task type, title, stack, what's wrong, what done looks like, estimated hours, optional budget, deadline. Nothing is charged yet.
- **Recommendation and choice:** every available developer with at least one matching stack, ranked. The top pick shows why it was chosen (stack coverage, rating, track record, budget fit). The client can open any profile and hire anyone on the list.
- **Hiring:** price = developer's rate x estimated hours. Escrow is held when you hire. The developer accepts, or declines and the client is refunded and picks again.
- **Delivery:** PR link from GitHub, GitLab or Bitbucket. Approve, request changes (2 rounds), then dispute. Unanswered PRs auto-approve after 72 hours.
- **Payments:** 10% client fee plus 10% developer commission, all simulated (`src/lib/payments.ts`).
- **Chat** once someone is hired (messages that look like API keys are blocked), and **ratings** on both sides that feed the profile.

### How the recommendation is scored (`rankDevelopers` in `src/lib/tasks.ts`)

| Factor | Weight | Notes |
| --- | --- | --- |
| Stack coverage | 40 | Share of the task's stacks the developer has |
| Rating | 30 | Bayesian average, so one 5-star review doesn't beat a long record; new developers start a little below proven ones |
| Track record | 15 | Tasks delivered on Deskhand, capped at 20 |
| Price | 15 | Cheaper is better; over-budget developers are penalised but still shown |

Tune the weights in `SCORE_WEIGHTS` once you have real data.

## Mobile API (`/api/v1`)

Send `Authorization: Bearer <token>` (from `/login`) on every call except `/login` and `/catalog`.

| Method and path | What it does |
| --- | --- |
| `POST /login` | Sign in or sign up; returns `{ token, user }` |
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
src/lib/session.ts      Signed-cookie session (replace with Auth.js before launch)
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
| `npm run db:seed` | Reset demo data |

## Before launch

1. **Auth:** replace `src/lib/session.ts` with Auth.js (email magic link and GitHub sign-in). Everything else calls `getCurrentUser()` and `requireUser()`, so nothing else changes.
2. **Payments:** implement `holdFunds`, `releaseFunds` and `refundFunds` in `src/lib/payments.ts` with Stripe Connect (the mapping is in the file's comments). Developers onboard with Stripe Express accounts.
3. **Database:** SQLite is fine for development. For production, point `DATABASE_URL` at a hosted libsql database (Turso, set `DATABASE_AUTH_TOKEN`), or port `src/db/schema.ts` to `drizzle-orm/pg-core` for Postgres.
4. **Auto-approve:** `runAutoApprovals()` currently runs when the task list loads. Call it from a scheduled job (for example, a Vercel cron route) instead.
5. **GitHub App:** grant scoped repo access on claim, revoke it on close, and read CI status on the PR.
6. **Real-time chat:** add Pusher or Ably so messages appear without a refresh.
