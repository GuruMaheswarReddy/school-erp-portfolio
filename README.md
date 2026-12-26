# Classroom — Role-based School ERP

A personal, AI-assisted full-stack learning project with three separate portals. All initial records are fictional. This is not a production school system or client code.

## Screenshots

Captured from the running local demo using fictional students and sample role accounts. The images show real application screens, not design mockups.

![Super Admin dashboard - all grades, attendance and student records](docs/screenshots/super-admin-dashboard.png)

| Teacher portal — assigned grade only | Student portal — personal profile and attendance |
|---|---|
| ![Teacher dashboard](docs/screenshots/teacher-dashboard.png) | ![Student dashboard](docs/screenshots/student-dashboard.png) |

<details>
<summary>More screenshots: role login, account management and assignment completion</summary>

### Role-based sign-in

![Role-based login](docs/screenshots/login.png)

### Admin account management

![Create and manage teacher and student accounts](docs/screenshots/super-admin-accounts.png)

### Student assignment completion

![Student marks a class assignment complete](docs/screenshots/student-assignments.png)

</details>

## Working features

| Role | Permissions and workflows |
|---|---|
| **Super Admin** | View all grades, add/edit/remove student records, mark attendance and view history, create/update/revoke teacher and student accounts, publish and remove assignments. |
| **Teacher** | Access only assigned grade, view students, mark attendance and review attendance history, publish class assignments, see completion totals, remove own assignments. |
| **Student** | View own profile and attendance history, view assignments for own grade and update own completion status. Cannot see other students or modify attendance. |

The API enforces roles and grade boundaries independently of the frontend. Passwords for teacher and student accounts are salted and hashed with scrypt; the temporary session token expires in one hour. Changing an account password or revoking access invalidates that account's sessions.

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

Open the Vite URL (normally http://localhost:5173). The built app can also be run with `npm run build`, then `npm start` at http://localhost:3001.

### Sample login credentials (in-memory demo only)

| Portal | Username | Password |
|---|---|---|
| Super Admin | admin | demo1234 |
| Teacher (Grade 8) | teacher | teacher1234 |
| Student (Aarav Demo) | student | student1234 |

Click a demo role on the login screen to fill the sample credentials. Data resets when the server restarts. Never enter real student information.

## MySQL mode

Create an empty local MySQL database and run database/schema.sql within it. This file can also be rerun to create the new role and assignment tables for the earlier demo schema. Copy .env.example to .env, set MYSQL_URL to your local database connection string and ADMIN_PASSWORD to a strong password at least 12 characters, and restart the server. If MySQL requires TLS, set MYSQL_CA_FILE to a trusted CA certificate and use the hostname matching its certificate in MYSQL_URL. Keep .env private.

In MySQL mode only the Super Admin login is initially available. Use the Accounts page to create a teacher assigned to a grade and a student account linked to an existing student. This avoids creating a shared default password in the database. Student records, attendance, accounts, assignments and completion statuses persist in MySQL.

## Test and build

```sh
npm test
npm run build
```

Automated tests cover role/grade isolation, invalid credentials, CRUD, account password reset and revocation, attendance history and assignment completion. GitHub Actions runs the tests and production build, including real MySQL integration tests against a temporary MySQL service with its trusted certificate.

## Architecture

![Classroom architecture: role portals through the React frontend and Express REST API to MySQL or in-memory storage](docs/architecture.svg)

The browser sends JSON REST requests to the Express API. The server checks the session, role and grade permissions before using a shared repository interface. MySQL stores persistent records; the local demo uses an in-memory repository. Both storage modes keep the same API. GitHub Actions verifies the API, MySQL integration and frontend build.



React forms/dashboards → Express REST API → role and class authorization → repository → MySQL or an in-memory demo repository. The repository interface allows API tests without a database. The database uses parameterised queries, unique keys and foreign-key relationships.

| Endpoint | Purpose |
|---|---|
| POST /api/login, POST /api/logout | Authenticate, revoke session |
| GET /api/me | Current profile |
| GET/POST /api/students; PUT/DELETE /api/students/:id | Role-scoped student view; admin mutations |
| GET /api/students/:id/history; PUT /api/attendance/:id | Date records and staff attendance |
| GET/POST /api/accounts; PUT/DELETE /api/accounts/:id | Super Admin only |
| GET/POST /api/assignments; DELETE /api/assignments/:id | Class-scoped view and staff publishing |
| PUT /api/assignments/:id/completion | Student updates own completion |

## Interview practice

1. Follow the login flow from src/main.jsx to server/app.js; explain why a frontend check alone is not access control.
2. Trace a teacher's attendance request and reproduce a forbidden cross-grade request in test/roles.test.js.
3. Explain why the attendance and completion tables use composite primary keys, and why parameterised queries prevent SQL injection.
4. Try adding an account, switching roles, changing a password, and running tests yourself.
5. Be honest about AI assistance: explain what you reviewed, tested, understood and improved.

The application is for localhost only. Production deployment would require HTTPS, rate limits, persistent session storage, credential recovery, auditing, multi-school isolation, appropriate data protections, and further security review. It is a feature-complete portfolio demo for the scope listed above, not a school production platform.
