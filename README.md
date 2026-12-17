# Simple Money

Simple Money is a personal finance app with a Spanish UI. It tracks accounts, transactions, transfers, recurring payments, monthly budgets and savings goals (including an emergency fund). It plans how much you could invest each month and includes an AI assistant that answers from your live data and your own planning notes.

| Layer | Technology |
| --- | --- |
| App / routing | TanStack Start (React 19, TypeScript, Vite 8, Tailwind v4) |
| Backend | Convex 1.51: database, reactive queries, mutations, actions, scheduler |
| Auth | Clerk (`@clerk/react` with `ConvexProviderWithClerk`), Spanish UI |
| UI components | [Arc UI](https://uiarc.dev) (vendored in `src/components/arc`), styled with Simple Money's brand tokens |
| Design file | pen.dev: `design/simple-money.pen` |
| AI chat | `@convex-dev/agent`: persistent threads, streaming deltas, read tools, and write tools that need the user's confirmation |
| Retrieval | `@convex-dev/rag`, with one namespace per user plus a shared reference namespace |
| Models | Groq, Gemini, OpenAI or Anthropic, chosen with server-side env vars |

See [VERIFICATION.md](VERIFICATION.md) for the verification report.

---

## 1. Local setup

Requirements: Node 20+ and a Convex account.

```bash
npm install
npx convex dev --once        # log in, create or choose a project, write .env.local
```

Set up Clerk:

1. In the [Clerk Dashboard](https://dashboard.clerk.com), create an application and choose its sign-in methods.
2. Activate the [Convex integration](https://dashboard.clerk.com/apps/setup/convex).
3. Copy the **Publishable Key** (`pk_test_…`) into `.env.local` as `VITE_CLERK_PUBLISHABLE_KEY`. This key is public by design, and no Clerk secret key is used.
4. Set the Clerk **Frontend API URL** (the token issuer) on the dev deployment:

```bash
npx convex env set CLERK_JWT_ISSUER_DOMAIN https://<your-app>.clerk.accounts.dev
```

Set the model keys on the **dev** deployment. They live only in Convex: never in `.env.local`, never in the browser.

```bash
npx convex env set GROQ_API_KEY ...                  # chat (default)
npx convex env set GOOGLE_GENERATIVE_AI_API_KEY ...  # fallback + thread titles (default)
npx convex env set OPENAI_API_KEY ...                # embeddings (default)
```

Seed the shared reference documents (glossary and method notes used by RAG). The seed is idempotent:

```bash
npx convex run reference:seed
```

Run the app:

```bash
npm run dev          # convex dev (watch + push) + vite on http://localhost:3000
```

Open http://localhost:3000, sign up with Clerk and complete onboarding: choose a currency, add an account with its opening balance, then record a first transaction.

### Scripts

| Script | What it does |
| --- | --- |
| `npm run dev` | Convex watcher plus the Vite dev server |
| `npm run lint` | `tsc --noEmit` plus ESLint with zero warnings allowed |
| `npm run build` | Type-check, then build the client and SSR server into `dist/` |
| `npm start` | Serve the production build (`vite preview`, port `$PORT` or 3000) |

---

## 2. Model configuration

Each model is set as `provider:model-id`. Providers are `groq`, `google`, `openai` and `anthropic`.

| Env var | Default | Purpose |
| --- | --- | --- |
| `CHAT_MODEL` | `groq:openai/gpt-oss-120b` | Assistant replies and tool calls |
| `CHAT_MODEL_OPTIONS` | 7 tested models (see `convex/lib/ai.ts`) | Comma-separated specs users can pick in the chat's model menu. The default `CHAT_MODEL` is always included. |
| `CHAT_FALLBACK_MODEL` | `google:gemini-flash-lite-latest` | Used once if the main model errors or times out (90 s per attempt) |
| `TITLE_MODEL` | `google:gemini-flash-lite-latest` | Short thread titles |
| `EMBEDDING_MODEL` | `openai:text-embedding-3-small` | RAG embeddings |
| `EMBEDDING_DIMENSION` | `1536` | Must match `EMBEDDING_MODEL` |

You only need a provider's API key if one of the four models uses that provider.

If you change `EMBEDDING_MODEL` or `EMBEDDING_DIMENSION` after notes are indexed, existing vectors become incompatible. Re-save each note and saved scenario (saving re-indexes it), then run `npx convex run reference:seed`. The "Reintentar" button in **Notas** only appears for sources whose indexing failed.

**In the app:**
- A floating "Asistente" button is on every page; the full page at `/asistente` stays available.
- A chip in the assistant header ("Groq · Gemini · OpenAI") opens the list of configured models and what each one does. It also flags any provider whose key is missing.
- The model menu under the chat box (for example "GPT-OSS 120B · Alto") lets users pick the model and, where supported, the reasoning level (Auto, Bajo, Medio, Alto).
  - The server accepts only models on the `CHAT_MODEL_OPTIONS` list whose key is set.
  - The pick is remembered on the device and saved on each conversation.
  - The default list was tested on 2026-12-14 with these keys, for streaming and tool calls: GPT-OSS 120B and 20B, and Qwen 3.8 27B (Groq); GPT-5.5 and GPT-5.4 mini (OpenAI); Gemini 3.5 Flash-Lite and Gemini Flash-Lite (Google).
  - Gemini Pro models returned "quota exceeded" on the current Gemini plan, and `gemini-flash-latest` and `gemini-3.8-flash` timed out, so they are left off the list.
- Each reply ends with the model that wrote it, marked "(respaldo)" when the fallback answered.
- Only provider and model names reach the browser, never keys.

**Groq free tier:** `gpt-oss-120b` is limited to 8,000 tokens per minute. Questions that need several tool calls can exceed this. The assistant then retries once on the fallback model, so the answer still arrives, just more slowly. A paid Groq tier, or another `CHAT_MODEL`, avoids this.

---

## 3. Production deployment

### 3.1 Backend (Convex)

```bash
npx convex deploy                                   # push functions + schema to prod
npx convex env set GROQ_API_KEY ... --prod
npx convex env set GOOGLE_GENERATIVE_AI_API_KEY ... --prod
npx convex env set OPENAI_API_KEY ... --prod
npx convex env set CLERK_JWT_ISSUER_DOMAIN https://clerk.<your-domain> --prod
# optional: CHAT_MODEL / CHAT_FALLBACK_MODEL / TITLE_MODEL / EMBEDDING_* --prod
npx convex run reference:seed --prod
```

Use a Clerk **production instance** for production. Its Frontend API URL is `https://clerk.<your-domain>`, and its publishable key starts with `pk_live_`.

### 3.2 Frontend (TanStack Start)

The build needs two values:
- `VITE_CONVEX_URL`: the **production** URL (`https://<prod-deployment>.convex.cloud`).
- `VITE_CLERK_PUBLISHABLE_KEY`: the production `pk_live_…` key. Add it to the host's build environment.

In Clerk, add the production domain to the application's allowed origins and redirect URLs.

**Vercel or Netlify (recommended):** let Convex deploy the backend and inject the URL in one step.

1. In the Convex dashboard, generate a production deploy key. Add it to the host as `CONVEX_DEPLOY_KEY`.
2. Set the build command to `npx convex deploy --cmd 'npm run build'`. This deploys the functions and exports `VITE_CONVEX_URL` for the Vite build.
3. Add the TanStack Start hosting adapter for your platform, as described in TanStack Start's *Hosting* guide (for example the Nitro or Netlify Vite plugin in `vite.config.ts`). Without an adapter the build produces a generic SSR bundle in `dist/`.

**Any Node host or container:**

```bash
VITE_CONVEX_URL=https://<prod>.convex.cloud npm run build
PORT=8080 npm start
```

After deploying, sign up in production, complete onboarding and ask the assistant one question to confirm the model keys work.

---

## 4. UI and design

### Arc UI

The UI building blocks come from [Arc UI](https://uiarc.dev). They are installed with the shadcn CLI from the public `@uiarc` registry, which is configured in `components.json`. The files are copied into `src/components/arc/<name>/`. They belong to this project and can be edited.

```bash
npx shadcn@latest add @uiarc/<name>    # e.g. @uiarc/tooltip
```

- **Adapters:** pages don't import Arc directly. They use three files:
  - `src/components/ui.tsx`: Button, Field, Input, Select, Textarea, Checkbox, Toggle (Switch), Dialog, Badge, Progress, Tabs (SegmentedControl), Notice (Alert), ActionMenu (DropdownMenu), SearchBox, FilterChips (ChipGroup), DateField (DatePicker), plus re-exports of Tooltip, Avatar, Stepper, Slider, Accordion, ConfirmMorph, RadioCards and Arc Tabs.
  - `src/components/finance.tsx`: `Amount` (signed, tabular money), `CategoryIcon` (an icon chosen from the category name, tinted with its colour), `MoneyField` (Arc MoneyInput in minor units), `SpendingDonut` (DonutChart, largest slice first) and `BudgetMeter` (UsageMeter, actual spend only; the month-end projection is shown as text). `categoryTint` maps the bright colours older categories were created with to Simple Money's muted set, so icons and charts stay on-brand without rewriting stored data; `goalIcon` picks a goal's icon from its name.
  - `states.tsx` and `charts.tsx` for empty, loading and error states and the line charts.
- **Toasts:** Arc ToastStack. `useApp().toast(message, tone)` keeps its API.
- **Still custom:** the `Card` panel. Arc's Card is an expandable entity card, not a panel.
- **Brand:** Arc reads its tokens (`--accent`, `--surface`, `--border`, `--radius-control`…) from `src/components/arc/foundation.css`. The unlayered `:root` block in `src/styles/app.css` maps them to Simple Money's palette:
  - mist background `#f2f5f3`
  - forest balance card `#063d2e`
  - emerald actions and income `#0a7a5a`
  - mango savings `#f5b53d`
  - coral overspending `#c8402c`
- **Type:** one family, [Archivo](https://fonts.google.com/specimen/Archivo), used at two widths. Body text is normal width. The `display` (headings) and `money` (amounts) utilities use it expanded and heavy with tabular figures.
- **Vendored edits:** I changed a few Arc files, and they are marked in the source:
  - Spanish strings throughout.
  - The `.primary` button uses `--accent`.
  - UsageMeter has a `formatValue` prop.
  - DropdownMenu has an `iconOnly` trigger.

  Re-adding a component with the CLI overwrites these edits, so diff before you accept.
- **CSS cascade layers:** the order is `properties, arc-tokens, theme, base, arc, components, utilities`.
  - A small PostCSS plugin in `vite.config.ts` wraps every Arc `*.module.css` in `@layer arc` and re-declares that order. Keep it in sync with the top of `app.css`.
  - Result: Tailwind utilities passed through `className` override Arc styles, and Tailwind's preflight never does.
- **Lint:** ESLint ignores `src/components/arc` because it holds vendored code. `tsc` still type-checks it.

### pen.dev design file

`design/simple-money.pen` holds:

- **Variables:** colours, fonts, radii and spacing, with the same values as `app.css`.
- **`Design system` page:** a token board and reusable components that mirror `ui.tsx`: Button, Field, Select, Checkbox, Badge, Progress, Tabs, Card, Empty State, Nav Item, and the Balance Card.
- **`Pantallas · Arc` page:** every signed-in screen imported from the running app at desktop (1280 px) and mobile (390 px) widths, as editable layers.
- **`Page 1`:** the earlier imports, made before the switch to Arc, including the sign-in screen.

To refresh a screen, run `npm run dev`, open the page in pen.dev's browser (signed in), and use "import to canvas".

## 5. Project structure

```
src/
  routes/            Thin TanStack route files: path, search params, page title, and the page component.
  features/          One folder per screen or flow. Each owns its components and its messages.ts catalog.
    dashboard/       Home ("Inicio")
    transactions/    Transactions page, recurring payments, and the add/edit transaction dialog
    budgets/         Monthly budgets
    goals/           Savings goals and reservations
    investment/      Investment plan and simulator
    notes/           Planning notes and the retrieval test
    reference/       Reference articles
    assistant/       AI assistant page, floating chat and conversation UI
    settings/        Profile, accounts and categories
    onboarding/      First-run setup
    auth/            Sign-in page
    shell/           Signed-in layout: sidebar, mobile bars, auth gate
  components/        Shared UI used by several features
    arc/             Vendored Arc UI components (editable, lint-ignored)
    ui.tsx           App primitives built on Arc (Button, Field, Dialog…)
    finance.tsx      Money widgets (Amount, CategoryIcon, MoneyField, SpendingDonut, BudgetMeter)
    charts.tsx       MonthlyBars, TrendChart, ProjectionChart
    states.tsx       Loading, empty and error states; errorMessage()
  i18n/              Language store, typed catalogs, date formatting, ES/EN switch, page titles
  lib/app.tsx        Signed-in app context: profile, today, money formatting, dialogs, toasts
  styles/app.css     Tailwind v4 theme and Arc token mapping
convex/              Backend, one file per domain (accounts, transactions, budgets, goals…)
  lib/               Pure shared logic: money, dates, ledger, planning, auth, i18n
```

Imports use aliases instead of long relative paths: `~/…` for `src/` and `@convex/…` for `convex/`. Both are set in `tsconfig.json`.

**Rules of thumb**
- A route file only wires a URL to a page. Screen logic lives in `features/`.
- A feature may import from `components/`, `lib/`, `i18n/` and `@convex/`, but not from another feature. The one exception is the shell, which composes onboarding, the transaction dialog and the floating chat.
- Something used by two or more features moves to `components/`, or `lib/` if it isn't UI.

## 6. Languages (Spanish / English)

- The switch is in the sidebar, the mobile "more" menu, Ajustes, onboarding and the sign-in page.
- The choice is kept in `localStorage` (`simple-money.lang`), so the sign-in page already knows it.
- Once signed in, it is also saved on the profile (`profiles.language`). That way it follows the user to other devices, and the assistant answers in it.
- Each feature has a `messages.ts`:

  ```ts
  export const messages = defineMessages({
    es: { title: 'Metas', count: (n: number) => `${n} metas` },
    en: { title: 'Goals', count: (n: number) => `${n} goals` },
  })
  const t = useT(messages) // in a component
  ```

  Spanish is the source of truth. TypeScript fails the build if the English catalog is missing a key or has a different signature.
- Dates use `useFormat()` (`monthLabel`, `dateLabel`, `relativeDay`, `dayHeading`…). Money keeps using `useApp().money`, which follows the profile's number locale.
- The server sends user-facing text in both languages:
  - errors through `fail(es, en)` in `convex/lib/i18n.ts`
  - other messages as `{ es, en }`

  The client shows one with `pick()`, and `errorMessage()` does this for errors.
- Not translated: user data (account, category, goal and note names), and the reference articles the assistant searches.
- New accounts get their default categories in the language chosen during onboarding.

## 7. Architecture notes

- **Money** is stored as integer minor units (`amountMinor`). Each user has one currency, chosen at onboarding.
- **Authentication:** Clerk signs users in and issues a token. Convex verifies the token against `CLERK_JWT_ISSUER_DOMAIN` (`convex/auth.config.ts`).
  - After sign-in, the client calls `users.store`, which creates or updates the matching `users` row by `tokenIdentifier`.
  - Email, password, two-step verification and sessions are managed in Clerk (Ajustes → "Gestionar cuenta").
- **Authorization:** every public query, mutation and action resolves the user on the server with `requireUserId`, which maps the verified token to the `users` row. It loads documents and checks `userId` before reading or writing.
  - Agent tools receive the user ID from the server-side thread, never from the model.
  - RAG searches only the caller's namespace plus the shared reference namespace.
  - Chat thread access is checked on list, send, retry, stop and delete.
- **Ledger:** account balances and per-category `monthlyStats` are updated in the same transaction as every create, edit or delete.
  - A transfer is two linked legs (`transferGroup`). It changes the two account balances but never the combined balance, income or expenses.
- **Goals:** reservations (`goalAllocations`) reduce *free cash* (balance − reserved), not account balances or spending. You can't reserve more than the account's free cash or the goal's remaining amount. You can't release more than is held.
- **Planning:** `convex/lib/plan.ts` is the single calculation shared by the dashboard, the Investment page and the assistant's tools. Surplus = expected income − planned expenses − remaining goal contributions.
  - The emergency fund is counted once.
  - Recurring payments that a budget already covers are listed as excluded duplicates.
  - A negative surplus is shown as a shortfall and sets the suggested investment to 0.
- **Recurring payments** are forecasts until you confirm them as transactions.
- **Assistant actions** (`convex/aiActions.ts`): the assistant can propose changes, but never saves without the user's confirmation.
  - **What it can do:** create, edit and delete goals; reserve and release goal money; record, edit and delete transactions; set, remove and copy budget limits. It can't delete accounts.
  - **How it works:** every write tool uses the Agent's `needsApproval`, so generation pauses and the chat shows a confirmation card. The card's contents come from `aiActions.preview`. That query resolves names to the user's own records on the server and runs the same checks as the real write, such as free cash and the remaining goal amount.
  - **Confirming:** **Confirmar** calls `chat.respondToApproval` and resumes generation. Only then does the tool run `aiActions.execute`, which plans again from fresh data and calls the shared helpers the app's own mutations use (`lib/goalops`, `lib/budgetops`, `lib/txops`).
  - **Safeguards:** a failed check rolls the whole write back. Each approved call writes at most once and is logged in `aiActions`. Only proposals from the latest turn can be confirmed.
- **RAG sources:**
  - User planning notes.
  - Saved scenario explanations.
  - Shared reference docs.

  Sources are reindexed on edit and removed on delete. Retrieved text goes to the model as quoted reference only. Figures always come from structured tools.
- **Sample data:** the only sample data is the trend chart on an empty dashboard. It is labelled "Datos de ejemplo" and disappears once you have activity.
- **Dev-only hook:** in development builds, `window.__convex` exposes the Convex client for scripted checks. It is stripped from production builds by `import.meta.env.DEV`.
