Stack:
Monorepo with turporepo
Frontend: React + Vite, React Query, Zustand, Code Editor Plugin, Axios
Backend: Fastify + Nodejs, Postgresql, Drizzle ORM, Neon, Basic Rate limiter, e2b (Sandbox).
User Flow:
No Auth flow for now but make core users models.
Phase 2: add a seed script and seed file that inserts mock data into the DB (e.g. sample users and workflows) for local development.
If user inputs very long code and clicks save, how can we send it to the backend and save it in db?
Save the workflow row in db.
Save Workflow Code in the local filesystem (later it should be extended to AWS S3), with the name of `<workflow_id>.js`
Introduce an API and show to the user where they can call it.
When the provided API is called:
Execute the workflow in the sandbox.
Save triggered workflow to the db (result + errors)
Updating workflow: updates workflow row in db and updates the same file.

Trade-Offs & Solutions
What if user provides non JS code?
Validate that user is actually sending expected schema.
Validate the language is supported or not before making create workflow operation.
What if the workflow is cannot be executed because of throws error?
Test executability before Create Workflow operation.
What if the API of Workflow throws error? Or if API is being called a lot in short time period (1000req/min)?
Workflow can throw error but we need to show clear error message to the user;
Add default rate limiter to that API, but later user should be able to customize rate limiter.
If user wants to use libraries how can we handle that case?
Make isolated sandbox
Do not allow code execution no more that a minute.
