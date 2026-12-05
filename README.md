# Student Consultation Management System

A TypeScript-based student consultation management system with a React frontend, Cloudflare Workers backend, and SQLite database storage through Cloudflare D1.

This project demonstrates full-stack web development, REST API design, session management, database operations, input validation, automatic synchronization, and concurrent update handling.

## Features

- Passwordless student identification
- Student consultation history
- Consultation submission, editing, and removal
- Sequential consultation identifiers
- Professor authentication and session management
- Centralized consultation management dashboard
- Consultation approval, rejection, and completion
- Reversible consultation status updates
- Global multi-keyword search
- Combined filters and pagination
- Automatic consultation status synchronization
- Frontend and backend input validation
- Version-based concurrency protection
- Responsive desktop and mobile interface
- Recycle Bin with individual 30-day retention
- Professor-only request restoration
- Automatic expiration and scheduled permanent deletion
- Removal source and retention tracking
- Immediate actions without confirmation dialogs
- Stable interface with silent background synchronization

## Technologies Used

- TypeScript
- React
- React Router
- HTML and CSS
- Vite
- Cloudflare Workers
- Cloudflare D1
- Cloudflare Cron Triggers
- SQLite
- Web Crypto API
- Wrangler
- Node.js
- Oxlint
- Git and GitHub

## Project Structure

```text
typescript-student-consultation-system/
├── assets/
│   ├── sample-output.png
│   ├── sample-output2.png
│   ├── sample-output3.png
│   └── sample-output4.png
├── migrations/
│   ├── 0001_initial_schema.sql
│   ├── 0002_sequential_consultation_ids.sql
│   ├── 0003_consultation_search.sql
│   └── 0004_consultation_recycle_bin.sql
├── scripts/
│   ├── backfill-search.mjs
│   ├── deploy-production.mjs
│   └── provision-admin.mjs
├── shared/
│   ├── search.ts
│   └── validation.ts
├── src/
│   ├── lib/
│   │   └── polling.ts
│   ├── pages/
│   │   ├── AdminDashboardPage.tsx
│   │   ├── AdminLoginPage.tsx
│   │   ├── StudentDashboardPage.tsx
│   │   └── StudentEntryPage.tsx
│   ├── App.module.css
│   ├── App.tsx
│   ├── index.css
│   └── main.tsx
├── worker/
│   ├── admin-consultations.ts
│   ├── admin.ts
│   ├── consultations.ts
│   ├── index.ts
│   ├── recycle-bin.ts
│   └── student.ts
├── .dev.vars.example
├── .gitignore
├── .oxlintrc.json
├── AGENTS.md
├── DEVELOPMENT_PROGRESS.md
├── PROJECT_SPEC.md
├── README.md
├── index.html
├── package-lock.json
├── package.json
├── tsconfig.app.json
├── tsconfig.json
├── tsconfig.node.json
├── tsconfig.worker.json
├── vite.config.ts
├── worker-configuration.d.ts
└── wrangler.jsonc
```

## How to Run

### Prerequisites

- Node.js 24.x
- npm
- Git

### Windows PowerShell

1. Clone the repository:

```powershell
git clone https://github.com/TimNieto/typescript-student-consultation-system.git
```

2. Go to the project folder:

```powershell
cd typescript-student-consultation-system
```

3. Install dependencies:

```powershell
npm.cmd ci
```

4. Generate local environment secrets:

```powershell
if (!(Test-Path .dev.vars)) {
    $secret = node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
    $pepper = node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"

    @(
        'APP_ENV=development'
        "STUDENT_SESSION_SECRET=$secret"
        "ADMIN_PASSWORD_PEPPER=$pepper"
    ) | Set-Content .dev.vars -Encoding ascii
}
```

5. Generate Cloudflare types and initialize the local database:

```powershell
npm.cmd run cf-typegen
npm.cmd run db:migrate
```

6. Create the local professor account:

```powershell
node --env-file=.dev.vars scripts/provision-admin.mjs
```

Save the generated credentials privately. Running this command again resets the local professor credentials.

7. Start the development server:

```powershell
npm.cmd run dev -- --host 127.0.0.1 --port 5173 --strictPort
```

8. Open the website:

```text
http://127.0.0.1:5173/
```

### Available Pages

| Page | Route |
|---|---|
| Student Identification | / |
| Student Dashboard | /student |
| Professor Login | /admin/login |
| Professor Dashboard | /admin |

## Sample Output

### Student Identification

![Student Identification](assets/sample-output.png)

### Student Dashboard

![Student Dashboard](assets/sample-output2.png)

### Professor Login

![Professor Login](assets/sample-output3.png)

### Professor Dashboard

![Professor Dashboard](assets/sample-output4.png)

## Database Notes

The application uses Cloudflare D1, a SQLite-based database.

The database contains four application tables:

- students
- consultations
- administrators
- admin_sessions

Database migrations initialize the schema, introduce sequential consultation identifiers, support normalized consultation search, and implement soft deletion.

The consultations table stores deletion timestamps and removal sources. Each deleted request has an independent 30-day retention period.

Local database files, environment secrets, and generated build files are excluded from Git.

## Recycle Bin

- Professors can trash requests of any status.
- Students can remove Pending, Approved and Rejected requests.
- Students cannot remove Completed requests.
- Only professors can restore requests.
- Restored requests retain their original ID, status and submission date.
- Expired requests cannot be restored.
- Scheduled cleanup runs every 15 minutes.
- Trashing a restored request starts a new retention period.

## Concepts Used

- Full-stack web development
- REST API architecture
- CRUD operations
- Relational database design
- Prepared SQL statements
- Password hashing
- Cookie-based session management
- Shared input validation
- Unicode-normalized database search
- Automatic polling
- Optimistic concurrency control
- Soft deletion and data retention
- Scheduled background processing
- Responsive web design

## Testing

```powershell
npm.cmd run lint
npm.cmd run typecheck
npm.cmd run build
npm.cmd run db:check
```

Manual functional testing covers student and professor workflows, validation, search, filtering, synchronization, and responsiveness.

## Security and Privacy

Student identification using a name and student number does not independently verify a student's identity.

Use fictional information during development and demonstrations. Institutional authorization and appropriate privacy safeguards are required before processing real student information.

Never commit credentials, environment secrets, or private records.

## Live Website

Student Portal:
https://student-consultation-system-production.timnieto.workers.dev/

Professor Portal:
https://student-consultation-system-production.timnieto.workers.dev/admin/login

## Deployment

The application is hosted on Cloudflare Workers with Cloudflare D1.

Local and production environments use separate databases.

To deploy an authorized production update:

```powershell
npm.cmd run deploy
```

Production credentials and environment secrets are configured
privately and are not included in this repository.

The deployed system is for fictional-data testing until
institutional authorization and privacy safeguards are in place.

## Future Improvements

- Institution-backed student identity verification
- Improved account recovery and credential management
- Consultation reporting and export functionality
- Additional accessibility improvements
- Search optimization as database usage grows

## Documentation

- PROJECT_SPEC.md - Project requirements
- AGENTS.md - Development instructions
- DEVELOPMENT_PROGRESS.md - Development milestones

## License

This project is for educational and portfolio purposes only. All rights are reserved.

You may view the source code, but you may not copy, modify, distribute, or use this code without permission from the author.

## Author

Created by Tim Nieto.
