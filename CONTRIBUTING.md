# Contributing to Classroom ERP

Classroom is a personal learning demo, not a production school system. Use fictional student records and local test accounts only. Never upload real student data, production credentials, database exports, or `.env` files.

## Local workflow

1. Install Node.js 22+ and run `npm ci`.
2. Start `npm run server` and `npm run dev` in separate terminals. Follow the [README](README.md) for sample accounts and optional local MySQL setup.
3. Make changes on a descriptive feature branch. Keep each contribution focused and document its purpose.
4. Run `npm test` and `npm run build` before opening a pull request. Use an isolated MySQL test database for database changes; never run tests against production.

## Verification checklist

- Confirm affected workflows in each relevant role: Super Admin, Teacher, Student.
- For API changes, test valid requests, invalid input, expired sessions, and forbidden cross-grade access. Frontend visibility alone is not authorization.
- For attendance or assignment changes, check persistence and history in the appropriate storage mode.
- For UI changes, check desktop and mobile layouts.
- Include a short summary, reproduction steps or screenshots with fictional records, and actual test results in the pull request. Wait for GitHub Actions checks before merging.

## Reporting problems

Open an issue with expected behavior, actual behavior, reproduction steps, and the affected role. Remove tokens, passwords, email addresses, and personal information from logs and screenshots.

This project is AI-assisted: review and understand generated changes, verify them with tests, and be transparent about limitations.
