# TalentHub

TalentHub is served by Node.js and Express, with MySQL for application data and
the existing HTML, CSS, and browser JavaScript frontend. The frontend keeps the
original pages and design. The existing SQLite database is retained as the
read-only migration source at `talenthub.db`.

## Requirements

- Node.js 22 or newer (the migration reads SQLite with Node's built-in `node:sqlite`)
- MySQL 8.x

## Setup

1. Install MySQL and create or configure a MySQL account with permission to
   create/use the application database. The migration command creates the
   database named by `DB_NAME` if necessary.
2. Edit `.env` and set `DB_HOST`, `DB_PORT`, `DB_USER`, and `DB_PASSWORD` for
   your MySQL server. `.env` is ignored by Git; `.env.example` documents the
   configuration fields.
3. Install dependencies:

   ```sh
   npm install
   ```

4. Create the tables and import the existing SQLite records:

   ```sh
   npm run migrate
   ```

   The migration opens `talenthub.db` read-only, creates only missing MySQL
   tables, preserves source IDs and password hashes, and reports verified
   source and MySQL counts. It is safe to run again: duplicate keys are left
   unchanged, and a conflicting record causes the migration to stop rather
   than overwrite it. It does not drop tables or modify the SQLite file.

5. Start the server:

   ```sh
   npm run dev
   ```

   Open [http://localhost:3000](http://localhost:3000). Use `npm start` for a
   normal Node.js start.

## Existing accounts and password hashes

The SQLite migration transfers current student and recruiter accounts without
changing their IDs or password hashes. Authentication supports the Werkzeug
scrypt and PBKDF2 hashes used by the Flask application as well as bcrypt hashes
for newly registered accounts. New student registrations use bcrypt; passwords
are never stored as plain text.

## API routes

Existing API methods and URLs are retained:

- `GET /api/me`, `POST /api/login`, `POST /api/logout`, `POST /api/register`
- `GET /api/student`, `GET /api/jobs`, `POST /api/apply`
- `GET /api/applications`, `GET /api/interviews`, `GET /api/offers`
- `POST /api/offers/:oid/respond`
- `GET /api/recruiter/summary`, `GET|POST /api/recruiter/jobs`
- `GET /api/recruiter/applicants`
- `POST /api/recruiter/applications/:aid/status`
- `POST /api/recruiter/applications/:aid/interview`
- `POST /api/recruiter/applications/:aid/offer`

Student and recruiter API access is role-restricted. Recruiter queries and
mutations are scoped to the signed-in company's records. Applications are
unique per student/job, and job postings and related branch rows are written
transactionally.

## Project layout

- `backend/server.js` — Express server, static frontend, and per-tab sessions
- `backend/config/db.js` — MySQL connection pool and transaction helper
- `backend/routes/` — authentication, student, recruiter, job, application,
  interview, and offer API routes
- `backend/middleware/` — per-tab session loader and role checks
- `backend/services/authService.js` — bcrypt and legacy Werkzeug hash checks
- `backend/database/schema.sql` — additive MySQL schema
- `backend/database/migrate.js` — repeatable SQLite-to-MySQL migration
- `frontend/` — your original pages, styles, and browser script (unchanged)

The original `app.py`, SQLite schema, requirements file, and `static/` directory
are retained as source/backup material. The Node application does not import or
run the Flask application.

## Using several accounts at once

Each browser tab has its own login. A login creates a token that is kept in that
tab's `sessionStorage` and sent as `Authorization: Bearer <token>`; only a hash
of it is stored in the MySQL `auth_sessions` table (8 hour expiry). So a student
in one tab and a recruiter in another stay signed in independently, and logging
out in one tab does not affect the others. Closing a tab signs that tab out.
