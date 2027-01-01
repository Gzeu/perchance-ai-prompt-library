# Secrets & permissions — perchance-ai-prompt-library

## Workflow permissions
Set `permissions: contents: read` at workflow level; grant `pull-requests: write` only to jobs that comment or open PRs.

## Local hygiene
- Keep `.env` in `.gitignore`; commit only `.env.example` with placeholder names.
- Never paste tokens (`ghp_`, `sk-`, `NODE_AUTH_TOKEN`) into workflows, README or tests.
- Use repository secrets for publishing, not literal placeholders.

## Reporting
Private vulnerability reporting: https://github.com/Gzeu/perchance-ai-prompt-library/security/advisories/new
