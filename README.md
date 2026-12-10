# LendLoop

Next.js (App Router) + TypeScript, Clerk (auth), Convex (data and backend), n8n (automation).

## First-time setup

1. `npm install`
2. Create an app at https://dashboard.clerk.com, then activate the Convex
   integration (https://dashboard.clerk.com/apps/setup/convex). Copy the
   Frontend API URL it shows.
3. Copy `.env.example` to `.env.local` and add the two Clerk keys.
4. Run `npx convex dev` and log in. When it asks for `CLERK_JWT_ISSUER_DOMAIN`,
   set it to the Frontend API URL:
   `npx convex env set CLERK_JWT_ISSUER_DOMAIN <url>`

## Run

| Service | Command                | URL                   |
| ------- | ---------------------- | --------------------- |
| Convex  | `npx convex dev`       |                       |
| Next.js | `npm run dev`          | http://localhost:3000 |
| n8n     | `docker compose up -d` | http://localhost:5678 |

n8n is local only. Convex runs in the cloud and cannot reach `localhost`, so
calling n8n from Convex needs n8n Cloud, a hosted instance or a tunnel.

## Roles

Everyone who signs in starts as `user`. Roles are stored in Convex and checked
inside Convex functions. To make someone an admin (after they have signed in once):

    npx convex run users:setRole "{email:'you@example.com',role:'admin'}"

## Tests

    npm test
