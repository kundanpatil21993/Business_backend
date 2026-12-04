# GoPaper Business API

This is a standalone API for the business application. It uses its own MongoDB database and does not import or call retail API routes.

## Local setup

1. Use Node.js 20 or newer.
2. Copy `.env.example` to `.env` and set `DATABASE_URL` to the dedicated business database. Do not reuse the retail database.
3. Generate a private `JWT_SECRET` with at least 32 characters. Configure the business frontend origin in `FRONTEND_URL`; use `CORS_ORIGINS` only for additional exact origins. If changing `JWT_COOKIE_NAME`, set the same value as `BUSINESS_AUTH_COOKIE_NAME` in the frontend runtime environment.
4. Configure the ZeptoMail sender and API key to enable email-code sign-in.
5. Install dependencies with `npm install`.
6. Start the API with `npm run dev`.

The API listens on port 4001 by default. It creates the required unique email indexes when connecting to the dedicated business database.
Set `TRUST_PROXY` to the exact number of trusted reverse-proxy hops in deployment (for example, `1` behind one trusted proxy). Leave it at `0` for direct connections.

## Sign-in API

All paths are prefixed with `/api`.

- `POST /auth/business/login` — email and password sign-in.
- `POST /auth/admin/login` — email and password sign-in for an active, verified `ADMIN` user only.
- `POST /auth/send-otp` — send an authentication or registration verification code.
- `POST /auth/business/register` — verify a six-digit email code, create an active business user and organisation, and sign in.
- `POST /auth/business/verify-otp` — verify a six-digit sign-in code.
- `GET /auth/me` — return the user for a valid session cookie.
- `GET /business-accounts/me` — return the signed-in user's business memberships.
- `GET /admin/overview` — admin-only business customer count.
- `GET /admin/business-customers` — admin-only list of up to 100 business customers.
- `GET /admin/users` — admin-only list of up to 100 administrators.
- `PATCH /admin/users/role` — grant or remove admin access for an existing active, verified account.
- `POST /auth/logout` — clear the session cookie.

Successful sign-in sets an HttpOnly, SameSite=Lax cookie. Production cookies are Secure and the server rejects non-HTTPS requests. API origins are allowlisted, auth requests are rate-limited, request bodies are schema-validated, and unexpected errors are not returned to clients.

New registrations are email-verified and activated immediately with an approved owner account. The initial owner account is stored in the user's document so registration does not depend on multi-document transactions. Password recovery and invitation acceptance are not implemented yet.

The admin portal is available at `/business-admin/login`. There is no public admin registration or unauthenticated role assignment: bootstrap the first admin through a trusted, access-controlled database workflow, then manage roles from the protected admin portal. Role changes only apply to active, email-verified accounts and invalidate their current sessions. Admin pages are excluded from indexing, protected by a server-side session and role check before rendering, and admin API routes independently require an authenticated `ADMIN` role. Successful admin login and protected admin API actions are written to the application log without customer data.

The default rate limiter stores counters in process memory. Use a shared rate-limit store before running multiple API instances.

MongoDB connection pooling uses the ODM and driver defaults; keep the single shared connection per API process and monitor connection counts and request latency before tuning pool settings. Account for all deployed API instances when reviewing database connection limits.
