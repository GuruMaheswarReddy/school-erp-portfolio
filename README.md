# Classroom — School ERP portfolio demo

A focused full-stack application for student enrolment and daily attendance. Built as an AI-assisted personal learning project; it is not a client system and uses fictional records only.

## What it does

- Administrator sign-in and logout with expiring session tokens
- Add, list, search and delete sample students
- Mark Present, Absent or Late by date
- Attendance dashboard, responsive frontend, validation and error states
- MySQL repository with parameterised queries and foreign keys; in-memory mode for easy demonstration
- API integration tests and GitHub Actions build checks

## Run locally

Requires Node.js 22+.

```sh
npm ci
npm run server
```

In a second terminal:

```sh
npm run dev
```

Open the Vite URL (normally http://localhost:5173). Use admin / demo1234. Demo data resets when the server restarts. Do not enter real student data.

## MySQL mode

Create an empty local MySQL database, run database/schema.sql within it (only fictional seed data), then copy .env.example to .env. Set MYSQL_URL to your local database connection string and ADMIN_PASSWORD to a strong password at least 12 characters. If MySQL requires TLS, set MYSQL_CA_FILE to the trusted CA certificate file and use the server hostname matching its certificate in MYSQL_URL. Restart the server. Keep .env out of Git. The server listens only on localhost; production hosting would require secure HTTPS, persistent session/rate-limit controls, role design and operational hardening. This is a learning demo, not a production school system.

## Test and build

```sh
npm test
npm run build
npm start
```

The built frontend is served at http://localhost:3001.

## Architecture

React form and dashboard → JSON REST requests → Express validation and authentication → repository → MySQL (or in-memory demo). The repository interface allows API tests to run without a database service. A separate MySQL integration test runs in CI against a disposable MySQL 8.4 service using its trusted CA.

| Method | Endpoint | Purpose |
|---|---|---|
| GET | /api/health | Report demo or MySQL mode |
| POST | /api/login | Create temporary session |
| POST | /api/logout | Invalidate session |
| GET | /api/students?date=YYYY-MM-DD | List records and attendance |
| POST | /api/students | Add a validated student |
| DELETE | /api/students/:id | Remove a sample record |
| PUT | /api/attendance/:id | Save attendance for a date |

## Interview practice

1. Start with the student form in src/main.jsx and trace a POST request to server/app.js.
2. Explain why MySQL uses parameterised queries and a composite attendance primary key.
3. Change a validation rule, add a test, and run npm test yourself.
4. Explain demo mode versus persistent MySQL, and what would need security hardening before deployment.
5. Be honest about AI assistance and only claim the portions you personally understand, test and improve.

## Next improvements

Edit student records, database-backed integration tests, pagination, roles and deployment practice.
