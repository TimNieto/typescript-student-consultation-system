# Student Consultation Management System

## Project Overview

- Institution: FEU Institute of Technology
- Professor: Designated professor
- Email: Configured during deployment
- Consultation location: F1505
- Expected daily requests: 51-100
- Administrators: One
- Target recurring cost: PHP 0

## Project Objective

Provide a simple consultation management website where students can
submit consultation requests and monitor their statuses, while the
professor can review, approve, reject and complete requests.

The system must be simple to use, maintain and hand over.

## Approved Technology Stack

- Frontend: React
- Programming language: TypeScript
- Build tool: Vite
- Styling: CSS Modules
- Routing: React Router
- Backend: Cloudflare Workers
- Database: Cloudflare D1 (SQLite)
- Authentication: Database-backed administrator email and password
- Security: Native Web Crypto and database-backed sessions
- Synchronization: 15-second API polling
- Hosting: Cloudflare Workers Static Assets
- Development and deployment: Wrangler
- Linting: Oxlint
- Testing: Manual functional testing
- Version control: Git and GitHub
- Development environment: Visual Studio Code
- Runtime: Node.js 24

## Student Functionality

- Identify using full name and student number without a password.
- Retrieve existing profiles and consultation history across devices.
- Preserve leading zeros in student numbers.
- Normalize student numbers and names for matching.
- Prevent duplicate student numbers.
- Reject mismatched names without overwriting existing profiles.
- Automatically populate read-only name and student number fields.
- Require degree program and purpose. Year level and all concerns are optional.
- Allow additional concerns.
- Submit consultation requests.
- View submitted requests and their current statuses.
- Edit Pending requests only.
- Preserve the original request ID and submission timestamp during edits.
- Move Pending, Approved and Rejected requests to the Recycle Bin without confirmation.
- Prevent removal of Completed requests.
- Log out of the current session.

## Professor Functionality

- Log in using a predefined email and password.
- View and filter all consultation requests.
- Review student details and consultation concerns.
- Approve or reject Pending requests.
- Mark Approved requests as Completed.
- Log out securely.

## Business Rules

- Every new consultation request starts as Pending.
- Pending requests may become Approved or Rejected.
- Approved requests may become Completed.
- Status transitions follow the reversible professor action rules below.
- Pending requests remain Pending indefinitely.
- Removed requests enter the Recycle Bin with individual 30-day retention.
- Removed requests disappear from both active dashboards.
- Approval permits the student to proceed to F1505.
- No appointment scheduling or automated email notifications.

## System Architecture

The React frontend and Cloudflare Worker API share one deployment.

All database operations are performed through the Worker.
The frontend must never access the database directly.

### Pages

- / : Student identification
- /student : Student dashboard
- /admin/login : Professor login
- /admin : Professor dashboard

### Student API

- POST /api/student/identify
- GET /api/student/profile
- POST /api/student/logout
- GET /api/student/requests
- POST /api/student/requests
- PATCH /api/student/requests/:id
- DELETE /api/student/requests/:id

### Administrator API

- POST /api/admin/login
- POST /api/admin/logout
- GET /api/admin/me
- GET /api/admin/requests
- PATCH /api/admin/requests/:id/status

### Development API

- GET /api/health

## Database Design

### Students

- Unique internal ID
- Unique student number
- Full name

### Consultations

- Unique request ID
- Student ID foreign key
- Degree program
- Year level
- Purpose
- Concerns stored as a JSON array
- Status
- Creation timestamp
- Modification timestamp
- Version number

### Administrator Accounts

Store the predefined administrator account with a securely hashed
password and unique salt. Never store plaintext passwords.

### Sessions

Store administrator sessions with expiration and revocation support.
Use a signed temporary student session for navigation and profile access.

The exact authentication schema will be finalized during implementation.

### Database Requirements

- Use prepared SQL statements.
- Enforce unique identifiers and foreign keys.
- Use conditional updates to prevent conflicting modifications.
- Store timestamps in UTC and display them in Asia/Manila time.
- Keep local development data separate from production data.

## Synchronization

- Retrieve data on initial page load.
- Refresh immediately after successful operations.
- Poll every 15 seconds while the dashboard is visible.
- Pause polling while the browser tab is hidden.
- Refresh when the browser tab becomes active.
- Avoid overlapping requests.
- Preserve unsaved form inputs, filters and selected requests.
- Use version checks to prevent stale updates and conflicting edits.

## Security and Privacy

- Validate all inputs on the backend.
- Enforce server-side authorization.
- Use secure password hashing and unique salts.
- Use secure session cookies and session expiration.
- Implement administrator login rate limiting.
- Never expose credentials or secrets to the frontend.
- Never commit private environment files or database contents.
- Verify password hashing performance against Workers free-tier CPU
  limits without weakening password security.

Student names and numbers are identifiers, not secure authentication
credentials. The proposed student identification mechanism does not
prevent impersonation.

Use fictional data during development.

Institutional authorization, appropriate privacy safeguards, data
retention policies and production ownership must be resolved before
processing real student information.

## Testing Strategy

Manual functional testing is the primary testing method.

Systematically verify:

- Student identification
- Request submission, retrieval, editing and removal
- Administrator login and logout
- Authorization and access restrictions
- Database persistence and integrity
- Business rules and status transitions
- Input validation
- Synchronization
- Concurrent modifications
- Desktop and mobile responsiveness
- Error handling

Run linting, TypeScript checks and production builds throughout
development.

Automated testing is optional and should only be introduced when
there is a compelling technical justification.

## Deployment and Handover

- Develop and verify locally before deployment.
- Target zero recurring hosting costs.
- Verify free-tier limitations before production deployment.
- Keep the system simple to maintain.
- Provide documentation for operation and handover.
- Do not deploy without explicit approval.

## Scope Exclusions

- Firebase
- Playwright
- Vitest or mandatory automated testing infrastructure
- Student password accounts
- Google Sign-In
- Appointment scheduling
- Automated email notifications
- Multiple administrator roles
- Unnecessary dependencies and infrastructure

## Finalized Database Specification

The current database contains four application tables and 24 columns.

- students: id, student_number, full_name
- consultations: id, student_id, degree_program, year_level, purpose, concerns, status, created_at, updated_at, version, search_text, deleted_at, deleted_by
- administrators: id, email, password_hash, login_attempts, login_window_expires_at
- admin_sessions: token_hash, administrator_id, expires_at

Normalize names during backend comparison rather than storing normalized names.
Year level defaults to NULL when omitted.
Concerns default to an empty JSON array.
Session and login-window expiration values use Unix timestamps in seconds.

The SQL migration defines the authoritative database schema.
Database operations and constraints will be tested alongside implemented features.

## Input Validation

Frontend and backend share validation rules in shared/validation.ts.

- Student number: exactly nine numeric digits, no prefix restriction.
- Full name: required; letters, accented characters, spaces,
  hyphens, apostrophes and periods; maximum 150 characters.
- Degree program: required free text, maximum 150 characters.
- Year level: optional; 1st Year, 2nd Year, 3rd Year, 4th Year, Other.
- Purpose: required; Academic concern, Thesis consultation,
  Project consultation, Document signing, Other.
- Concerns: optional, maximum 2000 characters per concern.
- Trim unnecessary whitespace and reject empty required values.
- Validate every submission independently on the backend.
- Retain existing database integrity constraints.

## Professor Consultation Table

Column order:
1. Consultation ID
2. Student Number
3. Full Name
4. Degree Program
5. Year Level
6. Purpose
7. Concerns
8. Date and Time Submitted
9. Status
10. Actions

Display the sequential integer consultation ID generated by SQLite.
Display a concern preview of up to 100 characters.
Provide complete request details through View.
Provide status-appropriate actions directly within each row.
Retain status filtering, pagination and newest-first ordering.

## Sequential Consultation Identifiers

- SQLite INTEGER PRIMARY KEY AUTOINCREMENT.
- IDs are automatically assigned upon submission.
- IDs remain unchanged during edits and status transitions.
- Deleted consultation IDs are never automatically reused.
- Gaps in the sequence are permitted.
- Migration 0002 replaces UUID-based consultation identifiers.


## Revised Professor Status Actions

These rules supersede previous irreversible status transition rules.

- Remove confirmation dialogs for professor status actions.
- Highlight the currently selected approval or rejection.
- Clicking the selected action returns the request to Pending.
- Approved and Rejected requests can switch between either status.
- Only Approved requests can become Completed.
- Completed requests can return to Approved by undoing completion.
- Retain version-based concurrency protection and synchronization.


## Reversible Completion

- Clicking Complete on an Approved request marks it Completed.
- Clicking Complete again returns it to Approved.
- Approval and rejection remain disabled until completion is undone.
- All status changes retain concurrency protection and synchronization.
- This supersedes the previous irreversible completion rule.

## Final Recycle Bin and Interface Rules

These rules supersede conflicting earlier removal and interface requirements.

- Professors may trash requests of any status.
- Existing student removal restrictions remain unchanged.
- Only professors may restore unexpired requests.
- Trash and Restore actions execute without confirmation dialogs.
- Retention is calculated independently for each deleted request.
- Expired requests cannot be restored.
- Scheduled cleanup runs every 15 minutes.
- Restoration preserves the original consultation record.
- Recycle Bin displays removal source and remaining retention.
- Purpose labels use title case without altering stored values.
- Global search includes partial matches across consultation information.
- Tables use balanced column widths and multiline text wrapping.
- Background synchronization avoids unnecessary loading animations.
- Refresh is positioned directly below Clear Filters.

Institutional authorization and student identity safeguards remain required before actual institutional use.
