# Spec: Group (Employer) Phase — Zoho Automation #19–#25

Ticket source: Zoho Sprints "Automation" project, Sprint 1. Coordinator-owned decomposition.
Rollback point: main @ 89edd44.

## Context
Phase 1 (#18, merged fd38a7a) delivered the Group domain: `Group` entity + value objects
(`GroupId`, `GroupProfile`, `GroupContact`, `GroupStatus`). This phase adds persistence,
application handlers, relationships, outbox, HTTP, and (gated) NATS publishing.

## Tier map & order (dependency-topological)
1. #19 Prisma schema            — Tier C — branch task/group-prisma-schema
2. #20 Command handlers         — Tier B — branch task/group-command-handlers
3. #21 Rep<->Group relationships— Tier B — branch task/group-relationships
4. #24 Query handlers           — Tier B — branch task/group-query-handlers
5. #22 Outbox integration       — Tier C — branch task/group-outbox-integration
6. #25 HTTP adapter             — Tier B — branch task/group-http-adapter
7. #23 NATS adapter             — Tier D — BLOCKED on approved ADR; implementor NOT dispatched

## Out of scope (whole phase)
- No migration SQL applied in #19 (schema only).
- No NATS publishing until #23, which is gated on ADR approval.
- No frontend (separate repo).

## Open contract question (for the ADR, blocks #23; informs #22)
Entity emits GroupCreated / GroupProfileUpdated / GroupContactUpdated / status events.
Tickets #22/#23 name events GroupCreated / GroupUpdated / GroupRepLinked / GroupMemberLinked.
The ADR must reconcile these names before #22 hard-codes payload shapes and before #23 publishes.

## Task 1 — #19 Prisma schema (Tier C)
Add models mirroring the existing Rep* conventions (@@map snake_case, tenantId + @@index([tenantId]),
uuid ids, createdAt/updatedAt).
- Group: profile fields (groupName, groupCode?, taxId?, industry?, type?), contact fields
  (firstName, lastName, email, phone?, fax?), status (new GroupStatus enum matching
  src/domain/value-objects/group-status.ts: PENDING/ACTIVE/SUSPENDED/SOFT_DELETED). Relations to
  GroupAddress[] and GroupDisplaySettings[] (ticket says two one-to-many). Logo/cover photo
  METADATA ONLY (url + uploadedAt), no file bytes.
- GroupAddress: address1, address2?, city, state, zip, type, isPrimary, uspsVerified (mirror RepAddress).
- GroupDisplaySettings: themeId, displayName, displayEmail, displayPhone, isDisplayAbout,
  isDisplayEmail, isDisplayPhone, isNoAddCart, appointmentUrl, skipValidationEmail.
Acceptance criteria (TESTABLE):
- `pnpm exec prisma validate` passes.
- NO migration file added/applied.
- Enum GroupStatus values exactly match the domain enum.
- Every new table is tenant-scoped (tenantId + @@index([tenantId])) and @@map'd to snake_case.
- PR flags: Tier C -> requires DB/Prisma-familiar reviewer; flag the one-to-many-vs-one-to-one
  choice for GroupDisplaySettings and any invented address-type enum as proposed decisions.

## Task 3 — #21 Rep<->Group relationships (SPLIT)
### Part A (this ticket, Tier B/C) — Rep<->Group query side + persistence
- Implement PrismaPartyRelationshipRepository.findGroupsByRepId (currently a throwing stub -> live 500).
- Add inverse: given a Group, find its servicing Rep (findServicingRepByGroupId).
- Complete the half-stubbed save() upsert (today writes outbox events but never persists the row).
- Uses existing PartyRelationship model + SERVICES_GROUP. No schema change.
- Reuse the exact existing type name (SERVICES_GROUP) — do not introduce a second name.
- "with size" (member count) is DEFERRED to Part B (no Member model exists yet).
### Part B (DEFERRED to a separate follow-up ticket, Tier C) — Group<->Member
- Relationship name: EMPLOYER_OF (product decision, 2026-07-27).
- BLOCKED: no Member model/table exists; PartyRelationship.repId is a required FK to Rep and
  cannot represent a Group<->Member link. Requires a schema change (member dimension or a
  separate relationship model) => Tier C, needs DB/Prisma reviewer. Must stay optional per
  Member (CLAUDE.md rule 3). Coordinator cannot create Zoho tickets (read-only) — human to file it.
