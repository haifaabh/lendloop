# LendLoop

Next.js (App Router) + TypeScript, Clerk (auth), Convex (data and backend), n8n (automation).

## Layout

| Folder      | What it holds                                         |
| ----------- | ----------------------------------------------------- |
| `frontend/` | The Next.js app (pages, components)                   |
| `backend/`  | Convex functions (`convex/`), their tests and test setup |
| `n8n`       | Runs from `docker-compose.yml` at the repo root       |

## First-time setup

1. `npm install` (from the repo root)
2. Create an app at https://dashboard.clerk.com, then activate the Convex
   integration (https://dashboard.clerk.com/apps/setup/convex). Copy the
   Frontend API URL it shows.
3. In the Clerk dashboard, go to Sessions, Customize session token, and add
   `"email": "{{user.primary_email_address}}"` to the claims.
4. Start the backend once: `npm run dev:backend`. Log in to Convex when asked.
   It writes `backend/.env.local`.
5. Set the Clerk issuer on the Convex deployment, from `backend/`:
   `npx convex env set CLERK_JWT_ISSUER_DOMAIN <Frontend API URL>`
6. Copy `frontend/.env.example` to `frontend/.env.local`. Add the two Clerk
   keys and the Convex URL (the `.convex.cloud` address shown by step 4).

## Run

| Service | Command                | URL                   |
| ------- | ---------------------- | --------------------- |
| Convex  | `npm run dev:backend`  |                       |
| Next.js | `npm run dev`          | http://localhost:3000 |
| n8n     | `docker compose up -d` | http://localhost:5678 |

## Automation (n8n)

| Workflow (`n8n/workflows/`)   | What it does                                                      |
| ----------------------------- | ----------------------------------------------------------------- |
| `request-notification.json`   | Receives a signed webhook from Convex when a request is made or answered |
| `overdue-reminders.json`      | Every day at 9:00, fetches due reminders from Convex              |
| `send-event.json`             | Claims one event, emails it, writes the result back               |
| `error-handler.json`          | Emails the admin when a workflow fails                            |

Emails go to Mailpit, a fake inbox at http://localhost:8025. Nothing is really
sent. To send real email, edit the "LendLoop SMTP" credential in n8n.

### Setup

1. Copy `.env.example` to `.env` and fill it in. Set the same secret in Convex,
   from `backend/`: `npx convex env set N8N_WEBHOOK_SECRET <value>`
2. `docker compose up -d`, then open http://localhost:5678 and create the owner account.
3. Import the credential and workflows, publish them, and restart:

       docker compose exec n8n n8n import:credentials --input=/lendloop/credentials/mailpit.json
       docker compose exec n8n n8n import:workflow --separate --input=/lendloop/workflows
       docker compose exec n8n n8n publish:workflow --id=lendloopErrors01
       docker compose exec n8n n8n publish:workflow --id=lendloopSendEvt1
       docker compose exec n8n n8n publish:workflow --id=lendloopNotify01
       docker compose exec n8n n8n publish:workflow --id=lendloopRemind01
       docker compose restart n8n

Reminders work now, because n8n calls out to Convex. Request notifications need
Convex (in the cloud) to reach n8n, so it needs a public address: n8n Cloud, a
hosted instance or a tunnel. Then, from `backend/`:

    npx convex env set N8N_WEBHOOK_URL https://<public-n8n-address>/webhook/lendloop-events

Without it, events are recorded in `automationEvents` and stay `pending`.

### How it is protected

- Both directions are signed with HMAC-SHA256 over the time and body; requests
  older than 5 minutes are refused.
- The webhook carries only an event id. Email address and text are returned only
  to a signed claim.
- One event per idempotency key, and a claimed or sent event is not handed out
  again, so retries don't send duplicates.
- Delivery to n8n is retried with a growing delay; each n8n step retries 3 times.

## Checks

    npm test          # backend tests
    npm run typecheck # both packages
    npm run lint      # frontend
    npm run build     # frontend

## Roles

Everyone who signs in starts as `user`. Roles are stored in Convex and checked
inside Convex functions. Admins and members are separate: an admin sees only the
admin console and cannot lend or borrow, so use a different account to try the member
side. To make someone an admin (after they have signed in once),
run this from `backend/`:

    npx convex run users:setRole "{email:'you@example.com',role:'admin'}"
