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

n8n is local only. Convex runs in the cloud and cannot reach `localhost`, so
calling n8n from Convex needs n8n Cloud, a hosted instance or a tunnel.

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
