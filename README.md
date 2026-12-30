# LinkForge

LinkForge is a full-stack URL management application built with React, Tailwind CSS, Node.js, Express and PostgreSQL.

## Features

- User registration and login with bcrypt password hashing and JWT authentication
- Create short links, optional custom aliases and expiration dates
- List, update and delete links owned by the signed-in user
- Public short-link redirects with expiry and blocked-link checks
- Per-link click totals and analytics
- Downloadable QR codes
- Public destination previews and link reporting
- Admin overview, user and platform URL listings, platform analytics and report moderation
- Request validation, security headers and API rate limits

## Run with Docker (recommended)

Requirements: Docker Desktop with Docker Compose enabled.

1. Copy `.env.example` to `.env` in the project root.
2. Set `DB_PASSWORD` and `JWT_SECRET` to long, unique values.
3. Run:

   ```bash
   docker compose up --build
   ```

4. Open http://localhost:3000.

The first database start runs `database/init.sql` automatically. PostgreSQL data is stored in the named `linkforge_pgdata` volume and remains available when containers are restarted.

Stop the application with `Ctrl+C`, or run `docker compose down`. To stop and **also erase the database volume**, run `docker compose down -v` (destructive).

## Run without Docker

Requirements: Node.js 22+ and PostgreSQL 16+.

1. Create a PostgreSQL database named `linkforge_db`.
2. Run the SQL in `database/init.sql` against that database.
3. In `backend/.env`, configure:

   ```env
   DB_HOST=localhost
   DB_PORT=5432
   DB_NAME=linkforge_db
   DB_USER=your_postgres_user
   DB_PASSWORD=your_postgres_password
   JWT_SECRET=use_a_long_random_secret
   JWT_EXPIRES_IN=1d
   APP_BASE_URL=http://localhost:5000
   PORT=5000
   ```

4. Start the backend:

   ```bash
   cd backend
   npm install
   npm run dev
   ```

5. In a second terminal:

   ```bash
   cd frontend
   npm install
   npm run dev
   ```

6. Open the Vite URL printed in the terminal (normally http://localhost:5173).

The Vite development server forwards `/api` requests to the backend on port 5000.

## API overview

| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/api/auth/register` | Register |
| POST | `/api/auth/login` | Login |
| GET | `/api/auth/me` | Current token identity |
| POST | `/api/urls` | Create a short link |
| GET | `/api/urls` | List your links |
| PUT | `/api/urls/:id` | Update destination |
| DELETE | `/api/urls/:id` | Delete a link |
| GET | `/api/urls/analytics` | Your click totals |
| GET | `/api/urls/:id/qr` | Download QR PNG |
| GET | `/api/preview/:shortCode` | Preview destination and safety status |
| POST | `/api/preview/:shortCode/report` | Report a link |
| GET | `/api/admin/analytics` | Platform totals (admin) |
| GET | `/api/admin/users` | Users (admin) |
| GET | `/api/admin/urls` | Platform links (admin) |
| GET | `/api/admin/reports` | Reports (admin) |
| PATCH | `/api/admin/reports/:id` | Moderate a report (admin) |

## Create an administrator

Registration deliberately creates ordinary user accounts. To promote an account, run this SQL in the LinkForge database after registering:

```sql
UPDATE users
SET role = 'admin'
WHERE email = 'the-account-email@example.com';
```
This command must be executed against the running LinkForge PostgreSQL database, not in the PowerShell terminal.
Sign out and sign back in to receive a JWT containing the updated role.

## Important notes

- Never commit `.env` files, passwords, JWT secrets or database credentials.
- The phishing check uses the Phishunt feed configured in `backend/src/services/urlSecurityService.js`. Feed availability and feed format are external dependencies; an unavailable feed is reported as `unavailable`, not incorrectly labelled safe.
- Docker Compose's initialization SQL runs only when the PostgreSQL data volume is first created. If you change the SQL later, existing volumes are not automatically migrated. Apply schema changes deliberately to an existing database.
- This is a portfolio/MVP implementation. Before production use, add automated integration tests, email verification/password reset, stronger abuse controls, observability and a managed secret strategy.
