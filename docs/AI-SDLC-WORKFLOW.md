# How Claude Code Is Used in This Repo

This document explains the AI-assisted SDLC set up for the **Admin Application**: the Coordinator/Implementor/Verifier (CIV) agent topology, what each configuration file does, the guardrail hooks, the GitHub connection, and how Zoho Sprints tickets are pulled in via MCP. It describes the *operating model* — the binding rules themselves live in `CLAUDE.md` and `REVIEW.md`.

---

## 1. The CIV topology (Coordinator -> Implementor -> Verifier)

Work is split across three specialized sub-agents defined in `.claude/agents/*.md`. The separation exists so that **no single agent can both write code and approve it** — the same principle as separation of duties in human code review.

```
                    COORDINATOR  (.claude/agents/coordinator.md)
                    model: opus | runs in the main thread
                    - classifies tier (A-E)
                    - cuts the branch, writes docs/specs/*.md
                    - OWNS git state (only agent that commits)
                    - opens the PR at the end
                              |
        delegates task N      |        ^  PASS/FAIL verdict
        (strictly sequential) v        |
   IMPLEMENTOR (implementor.md)      VERIFIER (verifier.md)
   model: sonnet                     model: sonnet
   tools: Read, Write, Edit,   --->  tools: Read, Bash, Grep, Glob
          Bash, Grep, Glob           Write/Edit DENIED
   - writes code + unit tests        - re-runs lint/test/prisma
   - NEVER touches git               - audits CLAUDE.md hard rules
     (PreToolUse guard)              - writes docs/reviews/<task>.md
   - never self-approves             - verdict: PASS or FAIL
```

**Roles in one line each:**

| Agent | Model | Can write code? | Can commit? | Job |
|-------|-------|-----------------|-------------|-----|
| Coordinator | opus | No | Yes (only it) | Plan, delegate, commit verified work, open PR |
| Implementor | sonnet | Yes (`src/**`) | No (blocked by hook) | Implement one task + tests to the spec |
| Verifier | sonnet | No (Write/Edit denied) | No | Independently re-test + audit hard rules, verdict PASS/FAIL |

**The per-task loop (strictly sequential):**

1. Coordinator classifies the feature/task tier and, for a green-lit task, delegates task N to the Implementor with the acceptance criteria + tier + prior-task context.
2. Implementor writes code and co-located tests, then reports done. It cannot mark itself complete or commit.
3. Coordinator delegates to the Verifier, which re-reads the spec, re-runs lint / tests (and `prisma validate` for Tier C), audits the hard rules, and returns PASS or FAIL.
4. On PASS -> Coordinator commits, one commit per file, message `(<task-name>): <what changed>`. On FAIL -> Coordinator re-delegates to the Implementor with the findings.
5. No PR is opened until every task passes — one PR per feature at the end.

The Coordinator is set as the default agent (`"agent": "coordinator"` in `settings.json`) so a session starts in planning/delegation mode rather than editing files directly.

---

## 2. `CLAUDE.md` — the binding rulebook

`CLAUDE.md` is auto-loaded at the start of every session. It is the operational summary of the AI SDLC framework and overrides default behavior. It encodes:

- **What the service is** — the Party-Role/Party-Relationship directory; write model for directory data, read model for cross-team aggregates.
- **Tech stack & exact commands** — TypeScript/NestJS, PostgreSQL + Prisma, NATS, pnpm only. The exact lint / test / prisma commands are stated here so they match the permission allowlist and the verification hook character-for-character.
- **Five hard rules (never violate):** (1) no live data, (2) tenant context via RLS + `TenantContext`, never hardcoded, (3) group-scoped queries filter by `groupId` but general queries tolerate its absence, (4) Tenant is not Group, (5) one-directional hexagonal boundary.
- **Repo conventions** — the `adapters/driving`, `adapters/driven`, `application/`, `domain/`, `infrastructure/outbox`, `infrastructure/prisma`, `/ADR/` layout.
- **Autonomy tiers A-E** and the commit/PR conventions.

Every sub-agent prompt references `CLAUDE.md`; its hard rules are what the Verifier audits and what the hooks enforce mechanically.

## 3. `REVIEW.md` — code-review guidelines

`REVIEW.md` is the human/AI code-review contract. It says what to skip (test-file structure, generated files, formatting, boilerplate, comment volume) and what to always check (the five hard rules, mapped to blocking gates), the tier-specific merge gates, and a PR checklist. The Verifier's hard-rule audit and the Coordinator's PR framing both align to this file, so AI review and human review apply the same bar.

---

## 4. Autonomy tiers (A-E)

Every feature and task is classified before work starts (defined in `CLAUDE.md`, gated in `REVIEW.md`):

| Tier | Meaning | Handling |
|------|---------|----------|
| A | Standard CI + review | proceed |
| B | Existing PR review tier | proceed (the Group domain model work was Tier B) |
| C | + DB/Prisma-familiar reviewer | proceed, name the extra reviewer; Verifier runs `prisma validate` itself |
| D | New/changed NATS event contract / architecturally significant | STOP — approved ADR in `/ADR` required first |
| E | Live data, secrets, deployment | Refuse — no AI access |

The Coordinator stops on Tier D/E and escalates rather than guessing.

---

## 5. `.claude/settings.json` — permissions + hooks

This is the project-level policy file. It does two things:

### 5a. Sets the default agent
`"agent": "coordinator"` — sessions begin as the Coordinator.

### 5b. Three-tier permission model

- **deny** (hard-blocked, no override): reading secrets (`.env*`, `**/secrets/**`, `*.pem`, `*.key`); dangerous shells / live-system CLIs and anything matching a production pattern; the wrong package managers (npm/yarn install/add); and `WebFetch`. These enforce hard rule 1 (no live data) and the pnpm-only rule at the tool layer.
- **ask** (requires explicit human approval each time): `git push`; `prisma migrate` / `prisma db push`; and writes to `prisma/schema.prisma`, `**/infrastructure/outbox/**`, `**/adapters/driven/nats/**` (the Tier C/D-sensitive paths).
- **allow** (auto-approved): reads anywhere; writes/edits under `src/**`; the safe read-only + additive commands (pnpm lint/test/build, prisma generate/validate, pnpm install/add, read-only git, git add/commit, `git restore .`, `git checkout -b feat/*`).

Because the deny/ask matcher scans the whole command string, even documentation prose that quotes a blocked command (or the word for a live environment) can trip it — that is expected, fail-safe behavior.

### 5c. PostToolUse hook registration
`settings.json` wires `verify-loop.sh` to run after every `Write|Edit` (see section 7).

### `.claude/settings.local.json` (developer-local, not the shared policy)
Allows the IDE diagnostics tool and the four Zoho Sprints MCP tools (see section 9), and disables the project-file MCP server `zoho-sprints` in favor of the claude.ai-hosted connector.

---

## 6. PreToolUse hook — `implementor-git-guard.sh`

Registered in the frontmatter of `.claude/agents/implementor.md` (not the global settings), so it applies only to the Implementor, on every Bash call.

- It reads the proposed command and blocks (exit 2) any state-changing git verb: add, commit, restore, reset, rm, mv, stash, checkout, switch, branch, merge, rebase, cherry-pick, revert, push, tag, apply, clean (word-boundary, case-insensitive match).
- Read-only git is allowed: status, diff, log, show.
- The block message tells the Implementor to report done and let the Coordinator commit.

This enforces the CIV separation at the permission layer, not just by prompt instruction — the Implementor literally cannot self-approve by committing.

---

## 7. PostToolUse hook — `verify-loop.sh` (Loop Engineering)

Registered in `settings.json` under `hooks.PostToolUse` with matcher `Write|Edit`. After any file write/edit it:

1. **Scopes itself** — only runs for `*.ts` files under `/src/`; skips schema, config, markdown, etc.
2. **Runs lint** (eslint on the file) and, for non-spec files, runs the co-located test (`<base>.spec.ts` / `.test.ts` via jest).
3. **Loop budget = 3.** It keeps a per-`session:file` attempt counter under `.claude/hooks/.state/`:
   - If lint/tests fail and attempts are within budget -> returns a `block` decision feeding the failures back so the agent self-corrects in the same turn.
   - On a clean pass -> the counter resets.
   - After 3 consecutive failures -> it stops blocking and escalates ("flagged for human review"). The philosophy: repeated local failure means the approach needs a person, not another automatic retry.

Note: `verify-loop.sh` deliberately does not cover `schema.prisma`. For Tier C changes the Verifier must run `prisma validate` itself — called out in both the Coordinator and Verifier agent definitions. The lint/test commands in the script must match `CLAUDE.md`'s "Tech stack & commands" exactly, or the hook silently no-ops.

---

## 8. GitHub connection

- **Remote:** `origin` -> `git@github.com:Aayush-Puri-CTS/admin-rep-directory-poc.git` (SSH).
- **Branching:** the Coordinator cuts one feature branch per ticket and records the starting SHA as a rollback point.
- **Commits:** one commit per file, message format `(<task-name>): <what changed>`.
- **Push is gated:** push is in the ask list — a human must approve each one.
- **PRs via the `gh` CLI:** the Coordinator opens the PR with a branch-format title (`feat(<scope>): ...`), the tier stated in the body, the `ai-assisted` label applied, and an extra DB/Prisma reviewer named if any task was Tier C. The Coordinator never merges.

---

## 9. Zoho Sprints via MCP — how tickets are pulled

Tickets live in Zoho Sprints and are reached through an MCP (Model Context Protocol) server.

### Topology
- `.mcp.json` (repo root) declares an HTTP MCP server named `zoho-sprints` pointing at a hosted Zoho Sprints orchestrator URL.
- `.claude/settings.local.json` disables that project-file server (`"disabledMcpjsonServers": ["zoho-sprints"]`) and instead allows the claude.ai-hosted connector (`ZOHO-CTS`), exposing four read tools:
  - `ZohoSprints_GetProjects` — list projects
  - `ZohoSprints_GetSprints` — list sprints within a project
  - `ZohoSprints_GetItems` — list work items (tickets) in a sprint
  - `ZohoSprints_GetItemDetails` — full detail for one ticket

These are all read-only — the workflow pulls ticket context in; it does not write status back from the agent.

### How a ticket flows into the loop
1. Resolve project -> sprint -> item(s) with GetProjects / GetSprints / GetItems, then GetItemDetails for the specific ticket.
2. The Coordinator reads the description/acceptance criteria, classifies the tier, and turns it into `docs/specs/<feature>.md`.
3. From there the CIV per-task loop (section 1) runs.

Note: the connector may still be initializing at session start; if the Zoho tools are not yet available, the ticket can be pasted in manually and the Coordinator proceeds identically from the pasted description.

### Setup checklist
1. **Server definition** — keep the hosted server entry in `.mcp.json` (HTTP transport + the Zoho orchestrator URL), OR use the claude.ai-hosted `ZOHO-CTS` connector.
2. **Choose one** — if using the claude.ai connector, disable the project-file server in `settings.local.json` (as done here) to avoid two servers competing.
3. **Allowlist the tools** — add the `mcp__..._ZohoSprints_*` tool names to `permissions.allow` in `settings.local.json` so they run without prompting.
4. **Authorize** — complete the Zoho OAuth/authorization for the connector so the tools return data. Verify by calling `ZohoSprints_GetProjects`.
5. **Least privilege** — only the four read tools are granted; no write-back tool is enabled.

---

## 10. File map (quick reference)

| Path | Purpose |
|------|---------|
| `CLAUDE.md` | Binding hard rules, tech stack/commands, tiers, conventions (auto-loaded) |
| `REVIEW.md` | Code-review guidelines: skip-list, always-check, tier gates, PR checklist |
| `.claude/settings.json` | Default agent, permission tiers (deny/ask/allow), PostToolUse hook |
| `.claude/settings.local.json` | Local: IDE + Zoho MCP tool allowlist, disabled project MCP server |
| `.claude/agents/coordinator.md` | Coordinator role (opus): plan, delegate, own git, open PR |
| `.claude/agents/implementor.md` | Implementor role (sonnet) + PreToolUse git guard |
| `.claude/agents/verifier.md` | Verifier role (sonnet): re-test + audit, Write/Edit denied |
| `.claude/hooks/implementor-git-guard.sh` | PreToolUse: blocks Implementor git-write commands |
| `.claude/hooks/verify-loop.sh` | PostToolUse: lint/test loop, 3-strike escalation |
| `.mcp.json` | Zoho Sprints MCP server declaration (HTTP) |
| `/ADR/` | Architecture Decision Records — required before any Tier D change |
| `docs/specs/` | Per-feature task plans written by the Coordinator |
| `docs/reviews/` | Per-task verdicts written by the Verifier |
</content>
