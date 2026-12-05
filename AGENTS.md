# Development Instructions

## Project References

Read PROJECT_SPEC.md, README.md and DEVELOPMENT_PROGRESS.md before
starting any development work.

## General Principles

- Preserve approved requirements and architectural decisions.
- Prioritize simplicity, security, reliability and maintainability.
- Avoid overengineering.
- Do not introduce unnecessary software, packages or external services.
- Use the approved technology stack.
- Ask questions only when genuine blockers arise.
- Do not make unapproved changes to functional requirements.

## Development Environment

- Project root: C:\Users\Tim\Desktop\student-consultation-system
- Operating system: Windows
- Terminal: PowerShell
- Editor: Visual Studio Code
- Use npm.cmd when executing npm commands in PowerShell.
- Prefer relative paths within project configurations.
- Keep project-specific files inside the project directory wherever practical.
- Do not modify unrelated files or global system settings.

## Development Workflow

- Work according to the approved development roadmap.
- Complete and verify each stage before proceeding.
- Provide complete code, exact file paths and executable commands.
- Preserve existing work when making modifications.
- Verify actual results before recording tasks as complete.
- Keep project documentation synchronized with approved decisions.
- Prefer small, understandable and maintainable changes.

## Testing

- Manual functional testing is the primary testing method.
- Run linting, TypeScript checks and production builds.
- Introduce automated tests only when technically justified.

## Security

- Use fictional student data during development.
- Never commit credentials, secrets or local database contents.
- Never store plaintext administrator passwords.
- Enforce backend input validation and authorization.
- Do not treat student names and numbers as secure authentication.

## Authorization

- Do not create external resources without approval.
- Do not push to GitHub without approval.
- Do not deploy without approval.
- Do not begin Stage 6 until explicitly instructed.
