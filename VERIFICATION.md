# Verification report

**Run date:** 2026-12-14
**Where:** Convex dev deployment, app at `localhost:3000`
**Models:** real calls, not mocks.
- Chat: `groq:openai/gpt-oss-120b`
- Fallback and thread titles: `google:gemini-flash-lite-latest`
- Embeddings: `openai:text-embedding-3-small`

**Test users** (both still exist on the dev deployment):
- **A:** `prueba_ana`, USD
- **B:** `prueba_beto`, DOP

**How each check was run:**
- Through the UI in the in-app browser preview.
- Through the app's real public Convex functions, called as the signed-in user via the dev-only `window.__convex` hook.

Every amount was compared with a hand calculation.

**Static checks:**
- `npm run lint` passes: `tsc --noEmit` and ESLint with zero warnings.
- `npm run build` succeeds.
- The built SSR bundle serves pages via `npm start`.

> **Auth change after this report:** sign-in moved from Convex Auth (username and password) to Clerk. Checks 1–9 below ran under Convex Auth.
>
> The authorization code is unchanged: every function still resolves the user on the server with `requireUserId`, which now maps the verified Clerk token to the `users` row. After the switch, this was re-checked with simulated Clerk identities (`npx convex run --identity`):
> - Signed-out calls are refused.
> - Signing in creates exactly one user per Clerk identity.
> - A second identity can't read or post to another user's conversation.
>
> A real browser sign-in through Clerk has not been verified yet. The old test accounts (`prueba_ana`, `prueba_beto`) can no longer sign in; their data remains in the dev database.

## Data set (user A)

**Accounts**
- Banco Popular
- Ahorros: $2,000
- Visa: credit, stored as negative

**Activity**
- Transactions in October, November and December 2026, including groceries, rent and restaurants.
- Budgets set for November, then 5 of them copied to December with "Copiar mes anterior".
- Recurring payments: Salario, Renta, Netflix.

**Goals**
- Fondo de emergencia: $6,000, due 2027-12-31, with $1,500 reserved from Ahorros.
- Vacaciones Samaná: $2,000, due 2027-06-30.

**Notes:** one planning note, "Prioridades 2027".

**Onboarding through the UI** worked end to end:
1. Chose USD.
2. Created an account with $3,500.
3. Recorded a first expense of $85.40.
4. The dashboard showed $3,414.60.

## Results

| # | Requirement | Result |
| --- | --- | --- |
| 1 | CRUD updates balances, monthly totals and budgets | **Pass** |
| 2 | Transfers keep the combined balance and stay out of income and expenses | **Pass** |
| 3 | Goal reservations | **Pass** |
| 4 | No double counting in the investment projection | **Pass** |
| 5 | Chat answers match the dashboard | **Pass** |
| 6 | A note combined with live data | **Pass** |
| 7 | Streaming, reload survival, error recovery without duplicates | **Pass** |
| 8 | Cross-user isolation | **Pass** |
| 9 | Mobile and desktop | **Pass (viewport emulation)** |

### 1. CRUD
- **Edit:** a grocery expense changed from $120 to $350. Each of these moved by exactly $230:
  - combined balance (down)
  - December expenses (up)
  - the Supermercado budget's "spent" (up)

  The budget turned "over", shown in both text and red.
- **Delete:** deleting a $95 restaurant expense reversed all three figures exactly.
- **Balances:** account balances after seeding matched hand totals: Banco Popular $7,376.10, Visa −$478.98.

### 2. Transfers
- **$500 from Banco Popular to Ahorros:**
  - Banco Popular went down $500 and Ahorros up $500.
  - Combined balance, monthly income and monthly expenses did not change.
- **Edit to $600:** the transfer was re-applied atomically, and the combined balance still did not change.
- **Transaction list:** without an account filter the transfer appears once. With an account filter, each side shows its own leg.

### 3. Reservations
- **Reserving:** lowered "dinero libre" (free cash) only. Account balances and monthly spending stayed the same.
- **Server guards:**
  - Reserving more than the account's free cash was rejected: "No hay suficiente dinero libre…".
  - Releasing more than the goal holds was rejected.
- **UI dialog:** it caps the amount at min(free cash, goal remaining) and shows the error before submit. A reservation made through it succeeded.
- **New goals:** a goal created this month is never shown as "Atrasada" (behind). Progress is judged on completed months only.

### 4. Investment projection, December 2026

**Base plan**

| Line | Amount |
| --- | --- |
| Expected income | $2,800.00 |
| Planned expenses | $1,925.99 |
| Goal contributions | $603.31 |
| **Surplus** | **$270.70** |

- Planned expenses are budgets ($1,910.00) plus Netflix ($15.99).
- Renta is listed under "No contados dos veces" because the Vivienda budget already covers it.
- Goal contributions include the emergency fund once.
- The surplus matches the hand calculation exactly.

**What-if scenarios**

| Scenario | Surplus |
| --- | --- |
| Rent +$150 | $120.70 |
| Expenses +$400 | −$129.30 |

With expenses up $400, the page shows a $129.30 shortfall in red, and "Aporte sugerido a inversión" (suggested investment) is $0.

**Later check:** a final desktop check came after another $450 was reserved for Vacaciones. The page showed $2,800 − $1,925.99 − $346.16 − $221.43 = $306.42, which also matches by hand.

**Layout:** free cash ($6,812.12) is shown in its own card, separate from the monthly surplus.

**Simulator:**
- It prefills from link parameters (`?capital=1000&aporte=200&anos=15&rend=6`).
- It shows contributed $37,000, growth $23,617.84, final $60,617.84, and the chart.
- Saving a scenario indexes its explanation for RAG.

### 5. Chat vs. dashboard
Every answer below came from tool calls, and the figures matched the dashboard or plan.

| Question | Answer | Matches |
| --- | --- | --- |
| Groceries last month vs the prior month | Oct $310.00 vs Nov $420.50 (+35.6%), with links | Report data |
| "Show me the transactions behind that calculation" | Exactly the 3 November grocery transactions, each linked | Report data |
| Rent goes up $150 | Possible investment $120.70 | Investment page |
| Free cash | $7,062.12 | Dashboard at the time |
| Budgets likely to go over | Only Supermercado (forecast $635.70) | See note below |
| Emergency fund monthly by December | First run assumed December 2026 ($4,500 this month) | Figure matched the goal; wording fixed, see note below |
| Question in English | Answered in English; Spanish questions got Spanish answers | — |

The budget forecast now uses up to three months of category history, so a once-a-month bill such as rent is no longer projected from daily pace.

After the December answer, a prompt rule was added: a month named without a year means its next occurrence, and when that is the current month the assistant also gives next year's figure. The answer after this change was **not** re-run, so that behaviour is unverified.

### 6. Note combined with live data
- **Indexing:** the note "Prioridades 2027" was indexed (status "ready"), as were the 5 reference docs.
- **Question:** "According to my note, how much is still missing for the emergency fund?"
  - The answer combined the note's rule (50% of $6,000 = $3,000) with the live reservation of $1,500, giving $1,500 to go.
  - It cited both the note and the goal with links.

### 7. Streaming and recovery
- **Streaming:** the answer text grew progressively in the UI.
- **Reload:** reloading the page mid-answer reattached to the live stream, and the answer completed.
- **Stop:** "Detener" stopped generation and set the thread to idle. The partial answer is marked "Respuesta interrumpida".
- **Retry:** after a forced failure, "Reintentar" produced a new answer. The thread still had exactly one copy of each user message.
- **Fallback:** `CHAT_MODEL` was temporarily set to an invalid model.
  - Gemini Flash-Lite answered correctly.
  - The failed main-model attempt leaves no empty bubble.
  - `CHAT_MODEL` was then restored.

### 8. Cross-user isolation (B against A's IDs)
**Writes:** every write was refused:
- accounts: update, remove
- transactions: create, remove, transfer
- goals: reserve, release, remove
- notes: update
- chat: send, retry, stop, remove, listMessages
- recurring: confirm
- budgets: set, remove
- categories: update

**Reads:** reads of A's IDs returned `null` or empty lists.

**Search:** `notes.search` as B returned only shared reference docs.

**Assistant:** B's assistant could not find A's note or A's "Banco Popular" account.

### 9. Responsive UI
- **Mobile** (390×844, iPhone 12 Pro preset): Overview, Transactions, Budgets and Goals render without horizontal overflow. The bottom navigation and the floating "add transaction" button are present.
  - A date-filter overflow on Transactions was found and fixed.
- **Desktop** (1280×800): Overview, Assistant and Investment Planning checked, with sidebar navigation and "Agregar transacción" in the header.
- **Keyboard:**
  - Forms use labelled inputs.
  - Dialogs trap focus and close with Esc.
  - Enter sends a chat message.
- **States:**
  - Empty, loading and error states exist on every list page.

## Assistant actions (added 2026-12-17)

This changes the original brief's "read-only assistant in the first release". The assistant can now propose changes. Nothing is saved until the user confirms.

**Run:** dev deployment, real `groq:openai/gpt-oss-120b` calls. The flows were driven through the app's public functions with `npx convex run --identity` as a fresh test user (`user_cli_test_a`, DOP, one account with RD$100,000).

| Check | Result |
| --- | --- |
| "Quiero crear una meta…": the model proposes `createGoal`, generation pauses, and the card shows target, deadline and monthly amount needed (RD$7,142.86 × 7 months) | **Pass** |
| Confirm creates the goal and the reply links to it. A second confirm of the same card is rejected | **Pass** |
| Cancel on a reservation leaves data unchanged, nothing is logged, and the model acknowledges | **Pass** |
| Confirmed reservation of RD$5,000: account balance stays RD$100,000, reserved becomes RD$5,000, the goal shows RD$5,000 (10 %) | **Pass** |
| Record a RD$850 expense, then edit it to RD$900: the model found the transaction's `id` through `listTransactions`, and the card showed RD$850.00 → RD$900.00. Then delete it: the balance returned to RD$100,000 | **Pass** |
| Set a RD$8,000 limit for Supermercado in December 2026 | **Pass** |
| Reserving more than the free cash: the card shows "hay RD$95,000.00 disponibles" and there's no Confirm button | **Pass** |
| An old proposal can't be confirmed after the user sends a new message ("Esa propuesta ya no está pendiente"), and the goal is not created | **Pass** |
| User B: A's conversation, A's goal by name, A's live transaction ID and A's account ID are all refused or "not found" | **Pass** |
| Currency in replies: the first run wrote "₱50,000". Fixed by returning the card's formatted lines with each result and adding a prompt rule; later replies used RD$ | **Pass after fix** |

**Not verified yet:**
- The card in a real signed-in browser, on desktop or mobile. The preview browser was signed out.
- Several proposals in one reply. The prompt asks for one change per reply, and the server only resumes once every proposal of the step is decided.
- Models other than GPT-OSS 120B. Approval flows depend on the model calling tools reliably.

## Not verified, and caveats

- **Assistant prompt rule for months without a year:** not re-tested after it was added (see item 5).
- **Assistant, Investment, Notes and Settings on mobile:** not checked at phone width.
- **Real devices and screen readers:** mobile was checked with viewport emulation only, not on a physical phone. No full screen-reader pass was done (VoiceOver or NVDA).
- **Production deploy:** only the dev deployment was exercised. `npx convex deploy`, prod env vars and a hosted frontend were not run, because that needs your hosting choice and deploy key. The steps are in [README.md](README.md).
- **Groq free tier (8,000 tokens per minute):** questions that need several tool calls can exceed it. The fallback then answers, but more slowly (several seconds extra).
- **Gemini availability:** at test time, `gemini-flash-latest` and `gemini-3.x-flash` returned 503 "high demand", and their streaming hung. That is why the fallback is `gemini-flash-lite-latest` and each attempt has a 90-second timeout.
- **Stop timing:** Groq is fast, so on short answers most of the text may already have arrived before "Detener" takes effect. Stopping does work: generation halts and the answer is marked interrupted.
- **Automated tests:** there is no automated test suite yet (for example convex-test for the ledger and `lib/plan.ts`). Verification was manual and scripted against the live dev deployment.
- **Test data:** the test users and their data remain on the dev deployment. The dev-only `window.__convex` hook is excluded from production builds.
