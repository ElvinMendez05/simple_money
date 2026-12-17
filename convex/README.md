# Simple Money backend (Convex)

Each file is one domain, and its exports are the public API (`api.<file>.<function>`). Moving a file changes its API path, so the layout stays flat on purpose.

| File | What it does |
| --- | --- |
| `schema.ts` | Tables and indexes |
| `users.ts` | Creates or refreshes the app user after Clerk sign-in |
| `profile.ts` | Profile, onboarding, settings, interface language |
| `accounts.ts` | Accounts and balances |
| `categories.ts` | Income and expense categories |
| `transactions.ts` | Transactions and transfers (ledger writes go through `lib/txops.ts`) |
| `recurring.ts` | Recurring payments and income, confirmed into transactions |
| `budgets.ts` | Monthly budgets per category |
| `goals.ts` | Savings goals and reservations |
| `planning.ts` | Investment plan and saved scenarios |
| `dashboard.ts` | The home page's one-shot overview query |
| `reports.ts` | Shared read helpers (account, spending, budget and goal summaries) used by the queries and the assistant; no public functions |
| `notes.ts`, `knowledge.ts`, `reference.ts` | Planning notes, RAG indexing and search, shared reference articles |
| `chat.ts`, `assistant.ts`, `assistantData.ts` | AI assistant threads, the agent, its read tools and approval flow |
| `aiActions.ts` | Changes the assistant proposes: server-side preview for the confirmation card and the confirmed write |
| `lib/goalops.ts`, `lib/budgetops.ts`, `lib/txops.ts` | Write logic shared by the app's mutations and the assistant's confirmed actions |
| `auth.config.ts`, `convex.config.ts` | Clerk token verification and installed components (agent, RAG) |

`lib/` holds plain functions shared by the files above and by the client:

| File | What it does |
| --- | --- |
| `auth.ts` | `requireUserId` / `getProfile`: every public function resolves the user here |
| `money.ts` | Minor units, currencies, `formatMoney` |
| `dates.ts` | `YYYY-MM-DD` / `YYYY-MM` helpers and month or date labels in both languages |
| `ledger.ts`, `txops.ts` | Balance and monthly-stats bookkeeping |
| `plan.ts` | The planning calculation shared by the dashboard, Investment page and assistant |
| `ai.ts` | Model selection |
| `i18n.ts` | `Language`, `Bilingual` text, and `fail(es, en)` for user-facing errors |

Convex docs for the installed version are in `node_modules/convex/docs/`.
