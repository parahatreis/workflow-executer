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

- Implement the **HTTP API** that will invoke a workflow (the one users will call from their systems). The **invoke route includes the globally unique workflow `slug`** (see Phase 7); **when a workflow is created**, return or surface a **ready-made trigger URL** (same pattern) so users do not hand-assemble it.
- Return stable response shapes for success and failure.
- **Surface in the UI:** Show the user **where** and **how** to call this API (copyable URL with **slug**, method, example payload/headers as appropriate). Make clear that **invoke succeeds only when the workflow is `active`** (see Phase 7).

**Exit criteria:** Documented invoke URL (slug-based) works in dev for **active** workflows; **create (or detail) shows the generated trigger URL**; UI points users to it.

---

## Phase 7 — Sandbox execution and trigger logging

- **Invoke API for created workflows:** Provide an HTTP API so **external systems** can **trigger** workflows that already exist (same persisted rows as in Phase 3—created/“ready” workflows with code on disk). This is the runtime counterpart to Phase 6’s developer-facing documentation; implementation may land in Phase 6 or 7, but Phase 7 owns **execution** and **logging**.
- **Globally unique `slug` in the public contract:** Callers identify the workflow by **`slug`** only; the database enforces **global uniqueness** on `slug`. **Canonical shape:** `POST /w/:slug/invoke` on the API server; in local dev with the Vite proxy, that appears as **`POST /api/w/:slug/invoke`** from the web origin. The trailing **`/invoke`** segment makes the action explicit.
- **Generated URL on create:** When a workflow is **created** (Phase 3 create endpoint), include a computed **`invokeUrl`** (or equivalent) in the JSON response and/or show the same string in the UI so users immediately have the trigger address.
- Integrate **e2b** (or the chosen sandbox) for **isolated** execution.
- On invoke: resolve the workflow by **globally unique `slug`**; **only allow invoke when `status === 'active'`** (otherwise respond with **409** and do not run). If active, load code from `<workflow_id>.js`, run in sandbox with a **hard time limit** (e.g. no execution longer than one minute).
- **Persist each trigger:** Save invocation record to the DB (**result + errors**), including when the workflow throws.
- Map sandbox/workflow errors to **clear, user-facing error messages** for API consumers.

**Exit criteria:** Invoke works for **active** workflows only (`status === 'active'`) via a **slug-based** API path; non-active invoke returns **409**; successful and failing runs are recorded; timeouts and throws are visible and stored.

---

## Phase 8 — Rate limiting and abuse protection

### Our API layer (Fastify)

- Add a **default rate limiter** on the public invoke endpoint (e.g. `@fastify/rate-limit`) to handle high-volume spikes.
- Start with a conservative default (e.g. 60 requests / minute per IP or API key) that can be tightened or relaxed per workflow/tenant without rewriting the limiter.
- Return `429 Too Many Requests` with a `Retry-After` header and a consistent JSON error body when the limit is exceeded.
- Structure the config (env var or DB column) so per-workflow or per-tenant overrides can be layered on later without a rewrite.

### e2b sandbox rate limits (platform constraints)

The e2b platform enforces its own hard limits that our system must respect and work within — these are not configurable on our side ([e2b rate limits docs](https://e2b.dev/docs/sandbox/rate-limits)):

| Limit | Hobby tier | Pro tier |
| --- | --- | --- |
| Sandbox lifecycle & management API | 20,000 req / 30 s | 20,000 req / 30 s |
| Sandbox operations (run code, files, commands) | 40,000 req / 60 s per IP | 40,000 req / 60 s per IP |
| Concurrent sandboxes | 20 | 100 (up to 1,100 with add-on) |
| Sandbox creation rate | 1 / sec | 5 / sec |
| Egress connections per sandbox | 2,500 | 2,500 |

- When e2b returns `429` (JS SDK: `RateLimitError`), surface it to the API caller as a `503 Service Unavailable` (or `429`) with a clear message — do **not** silently swallow it.
- **Concurrency guard:** Before spawning a new sandbox, check the number of currently running sandboxes (via the e2b management API or an in-process counter). If at or near the plan limit, queue or reject early with a meaningful error rather than letting e2b hard-fail the create call.
- **Sandbox creation rate:** Our invoke handler should not attempt to create more than 1 sandbox/sec (Hobby) or 5/sec (Pro). If the platform is upgraded, update this guard via env config rather than a code change.
- Document the current e2b plan tier in the project `.env.example` / README so operators know which limits apply.

**Exit criteria:** Invoke API is rate-limited at the Fastify layer with a configurable default; e2b `RateLimitError` is caught and mapped to a user-facing error; a concurrency guard prevents hitting the sandbox creation ceiling silently; plan tier is documented in config.

---

## Phase 9 — Trigger data access

- **Widen `WorkflowRunInput`:** Extend the shared type (currently `Record<string, never>`) to carry a structured envelope passed into every `run()` call:
  - `payload` — the caller’s raw JSON body (`Record<string, unknown>`).
  - `triggeredAt` — ISO timestamp of the invocation.
  - `workflowId` — the workflow’s UUID.
  - `invocationId` — correlates with the trigger log record.
- **Invoke endpoint:** Deserialise the HTTP request body, wrap it in the `WorkflowRunInput` envelope, validate the envelope shape with Zod, and pass it into the sandbox runner. Do **not** validate the caller’s `payload` contents at the platform level — that is the user’s responsibility inside their `run()` function.
- **Sandbox runner:** Forward the envelope as the single argument to `run(input)` inside the sandbox.
- **User-facing contract:** Document the `run(input)` signature in the UI (Phase 6 API surface) so users know what fields are available without reading source code.

```js
// Example workflow using trigger data
export async function run({ payload, triggeredAt, invocationId }) {
  const { customerId } = payload;
  // ...
}
```

**Exit criteria:** `WorkflowRunInput` is a versioned Zod schema in `packages/shared`; the invoke endpoint populates all envelope fields; `run()` receives the full envelope in the sandbox; the smoke-test worker passes a typed stub so existing validation still passes.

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
| Trigger data contract       | Phase 9                                    |
| Trade-offs from plan        | Phases 4, 7, 8                             |

Use this file together with [plan](./plan.md) for sequencing work and tracking completion.
