# Implementation Phases

This document breaks the [plan](./plan.md) into ordered phases. Each phase builds on the previous one unless noted.

---

## Phase 1 — Monorepo and stack foundation

- Initialize a Turborepo monorepo with shared tooling (TypeScript, linting, env handling).
- **Frontend app:** React + Vite, TanStack Query, Zustand, code editor plugin, Axios.
- **Backend app:** Fastify on Node.js, PostgreSQL with Drizzle ORM and Neon.
- Wire local/dev database and a minimal health check so both apps run end-to-end.

**Exit criteria:** `turbo dev` (or equivalent) runs frontend and backend; DB connects successfully.

---

## Phase 2 — Core data models (no auth yet)

- Add a Yarn workspace package **`shared`** at [`packages/shared`](packages/shared): shared **TypeScript types**, **Zod** contracts (API request/response shapes), and anything both **`apps/web`** and **`apps/api`** must agree on. Keep **Drizzle table definitions and migrations** in **`apps/api`** unless you later promote schema into `shared` and have the API import from there; the goal is one place for cross-app models and validation—not duplicate stringly-typed payloads.
- Define Drizzle schemas for **users** and **workflows** (and any join/metadata tables needed for triggers/results).
- Run migrations against Neon.
- Add a **seed file** (and a package script such as `yarn workspace api db:seed`) that inserts **mock data** into the database—enough representative rows to exercise the app in local development (e.g. sample users and workflows aligned with the schemas).
- Expose minimal internal APIs or server helpers to create/read users and workflows as needed for later phases.

**Exit criteria:** Models exist in DB; you can create a user and a workflow row programmatically; running the seed populates mock data reliably; the **`shared`** package exists and is depended on by `web` and/or `api` where types or validators must stay in sync.

---

## Phase 3 — Workflow persistence: DB row + filesystem code

- **Save workflow:** Persist the workflow **row** in PostgreSQL.
- **Long payloads:** Design the save path so large user code is handled reliably (streaming/chunked upload or high body limits on Fastify, with clear limits documented).
- **Code storage:** Write workflow code to the local filesystem as `<workflow_id>.js` (path convention documented in env/config).
- **Update workflow:** Updating a workflow updates the **same DB row** and **overwrites** the same file.

**Exit criteria:** Create/update workflow stores metadata in DB and code on disk under the agreed naming rule.

---

## Phase 4 — Validation and pre-flight checks

- **Language / format:** Reject or block non-JS workflows at **create** (and optionally update) if the stack only supports JavaScript for now.
- **Schema:** Validate that submitted workflow definitions match the **expected schema** before persisting.
- **Executability smoke test:** Before finishing **create workflow**, run a **short** validation execution (or equivalent) so obviously broken code fails early with a clear message.

**Exit criteria:** Invalid language, bad schema, or non-runnable code does not create a persisted workflow without a clear error.

---

## Phase 5 — Homepage and workflow management UI

### Routing and data

- **Homepage — workflow list:** Fetch and display all workflows belonging to the current user. Each workflow card/row is clickable and navigates to a **Workflow Details** page (`/workflows/:id`).
- **"Add workflow" button:** A prominent call-to-action on the homepage that navigates to the **Add Workflow** page (`/workflows/new`).
- **Routing split:** Two distinct routes exist:
  - `/workflows/new` — create a new workflow.
  - `/workflows/:id/edit` — update an existing workflow.
- **Shared form components:** Both routes render the same underlying form components (code editor, name/description fields, action buttons, etc.). Each component accepts props or reads context to distinguish *create* vs *update* mode and adjusts accordingly (e.g. pre-filling fields, changing the submit label from "Create" to "Save changes", conditionally showing a delete option).
- Wire form submission to the backend APIs from Phase 3 (create / update endpoints).

### Design system and theme

- **Light mode by default.** The app ships in light mode; do not enable dark mode unless the user explicitly requests it later. Set Tailwind's `darkMode` strategy to `'class'` so it is opt-in, but do not apply the `dark` class at launch.
- **Neutral, minimal palette.** Use white/off-white backgrounds (`white`, `gray-50`), dark-gray text (`gray-900` / `gray-700`), and a single accent colour (e.g. `indigo-600`) for primary actions. Avoid heavy gradients or decorative colour.
- **Consistent spacing scale.** Follow an 8 px base unit throughout (Tailwind's default spacing scale). Sections use generous padding; cards use `p-6`; inline elements use `gap-2` / `gap-4`.
- **Typography.** One font family (system-ui or Inter). Clear hierarchy: page titles `text-2xl font-semibold`, section labels `text-sm font-medium text-gray-500 uppercase tracking-wide`, body `text-sm text-gray-700`.

### UI/UX best practices

- **Empty state:** When a user has no workflows, show a centred illustration or icon, a short explanation ("You haven't created any workflows yet"), and the primary "Add workflow" CTA — no blank white space.
- **Loading state:** Use skeleton cards (not spinners) while the workflow list is fetching to prevent layout shift.
- **Error state:** Inline, dismissable banners for API errors; field-level validation messages beneath each input (not alert dialogs).
- **Optimistic UI:** After creating or updating a workflow, update the list immediately via TanStack Query's cache invalidation rather than waiting for a full refetch.
- **Accessible interactions:** All interactive elements meet WCAG AA contrast; focus rings are visible; buttons have descriptive `aria-label` values where icon-only.
- **Keyboard nav:** The workflow list is navigable by keyboard; forms are tab-ordered logically.
- **Confirmation on destructive actions:** Show an inline confirmation step (e.g. a "Are you sure?" popover, not a browser dialog) before deleting a workflow.
- **Responsive layout:** Single-column on mobile, 2–3 column card grid on ≥ md breakpoint.

**Exit criteria:** Homepage lists real workflows from the DB; clicking one opens its detail/edit page; "Add workflow" opens a blank form; both routes share the same component tree with mode-aware conditionals; the app renders in light mode by default with no dark-mode artefacts; all empty, loading, and error states are handled; UI passes a basic accessibility check.

---

## Phase 6 — Public workflow API and developer surface

- Implement the **HTTP API** that will invoke a workflow (the one users will call from their systems).
- Return stable response shapes for success and failure.
- **Surface in the UI:** Show the user **where** and **how** to call this API (URL, method, example payload/headers as appropriate).

**Exit criteria:** Documented invoke URL works in dev; UI points users to it.

---

## Phase 7 — Sandbox execution and trigger logging

- Integrate **e2b** (or the chosen sandbox) for **isolated** execution.
- On invoke: load code from `<workflow_id>.js`, run in sandbox with a **hard time limit** (e.g. no execution longer than one minute).
- **Persist each trigger:** Save invocation record to the DB (**result + errors**), including when the workflow throws.
- Map sandbox/workflow errors to **clear, user-facing error messages** for API consumers.

**Exit criteria:** Successful and failing runs are recorded; timeouts and throws are visible and stored.

---

## Phase 8 — Rate limiting and abuse protection

- Add a **default rate limiter** on the public invoke endpoint (addressing high volume, e.g. spikes toward ~1000 req/min).
- Structure configuration so **per-workflow or per-tenant customization** can be added later without rewriting the limiter.

**Exit criteria:** Invoke API is rate-limited by default; behavior is configurable via env or DB in a way that can extend to user-specific limits later.

---

## Phase 9 — Libraries and isolation (hardening)

- Define how **third-party libraries** are handled inside the sandbox (allowed list, bundling policy, or “no arbitrary installs” — align with e2b constraints).
- Ensure isolation assumptions (filesystem, network if any) match the security model.

**Exit criteria:** Documented policy for dependencies; sandbox behavior matches that policy.

---

## Phase 10 — Future extensions (out of initial scope)

- **Object storage:** Replace or mirror local `<workflow_id>.js` files with **AWS S3** (same keying by `workflow_id`).
- **Auth:** Add authentication and authorization when product requirements land.
- **Custom rate limits:** Expose UI or API for users to tune limits per workflow/API key.

---

## Cross-cutting concerns (apply across phases)

| Concern                     | Where it lands                    |
| --------------------------- | --------------------------------- |
| `packages/shared` workspace | Phase 2 (types, Zod, cross-app contracts)  |
| Long code save path         | Phase 3 (with Phase 4 validation)          |
| Workflow management UI      | Phase 5 (list, add, update, shared forms)  |
| Clear errors on API failure | Phases 6–7                                 |
| Rate limiting               | Phase 8                                    |
| Sandbox timeout (≤ 1 min)   | Phase 7                                    |
| Trade-offs from plan        | Phases 4, 7, 8, 9                          |

Use this file together with [plan](./plan.md) for sequencing work and tracking completion.
