# ADR-005 — NATS Event Contract for Group (Employer) Domain Events

## Status

**Proposed** — pending Lead/Architect approval. **Tier D.**
Consuming teams must not take a dependency on these subjects until this ADR is **Accepted**.
Zoho #23 (NATS adapter: publish Group events) MUST NOT be implemented until this ADR is Accepted.

| Sign-off required | Team | Status |
|-------------------|------|--------|
| Lead / Architect | Platform | ⬜ Pending |
| Phase 6 — Aggregated Dashboard | Admin Application | ⬜ Pending |
| Plan Selection | Plan Selection service | ⬜ Pending |
| Enrollment | Enrollment service | ⬜ Pending |
| Commissions | Commissions service | ⬜ Pending |

---

## Date
2026-07-27

## Author
Admin Application team (Coordinator-drafted, AI-assisted)

---

## Context

Extends ADR-001 to the Group (Employer) aggregate. Phase 1 (#18) added the Group domain and
Phase 2 (#19–#25) adds persistence, handlers, and the outbox write (#22). Group domain events are
written to the `outbox_events` table in the same transaction as the aggregate save; the existing
`OutboxRelayService` will publish them once #23 registers the subjects.

**Naming reconciliation (the key decision):** Zoho ticket #22/#23 informally list four event
"shapes" — `GroupCreated`, `GroupUpdated`, `GroupRepLinked`, `GroupMemberLinked`. But the merged
Group aggregate (#18) and command handlers (#20) already emit a **granular** event set, mirroring
how Rep events are modeled in ADR-001. This ADR proposes adopting the **granular** set (not the
four coarse names), because: (a) it is consistent with ADR-001's Rep contract; (b) coarse
`GroupUpdated` erases which facet changed, forcing consumers to diff; (c) the granular events
already exist in code and tests. `GroupRepLinked` is served by the existing `RepGroupLinked` event
(ADR-001 §3) emitted by the PartyRelationship aggregate. `GroupMemberLinked` is **deferred** — it
depends on the `EMPLOYER_OF` relationship and a Member model that does not yet exist (see
docs/specs/group-phase.md Task 3 Part B).

---

## Decision

### 1. Subject hierarchy (`admin.group.<event-slug>`)

| Event type | NATS subject |
|------------|-------------|
| `GroupCreated` | `admin.group.created` |
| `GroupProfileUpdated` | `admin.group.profile-updated` |
| `GroupContactUpdated` | `admin.group.contact-updated` |
| `GroupApproved` | `admin.group.approved` |
| `GroupSuspended` | `admin.group.suspended` |
| `GroupSoftDeleted` | `admin.group.soft-deleted` |
| `GroupRestored` | `admin.group.restored` |
| `GroupAddressAdded` | `admin.group.address-added` |
| `GroupAddressDeleted` | `admin.group.address-deleted` |
| `GroupPrimaryAddressSet` | `admin.group.primary-address-set` |
| `GroupDisplaySettingsSaved` | `admin.group.display-settings-saved` |
| `GroupDisplayThemeUpdated` | `admin.group.display-theme-updated` |
| `GroupLogoUpdated` | `admin.group.logo-updated` |
| `GroupLogoRemoved` | `admin.group.logo-removed` |
| `GroupCoverPhotoUpdated` | `admin.group.cover-photo-updated` |
| `GroupCoverPhotoRemoved` | `admin.group.cover-photo-removed` |
| `RepGroupLinked` (existing, ADR-001) | `admin.rep.group-linked` |

Wildcard `admin.group.*` for all Group events. Unknown types fall back to `admin.events.<EventType>`
until registered here (same rule as ADR-001).

### 2. Message envelope
Identical to ADR-001 §2: `{ eventType, aggregateId (Group ID uuid), occurredAt (ISO-8601 UTC),
payload }`.

### 3. Per-event payload schemas (as currently emitted by the Group aggregate — RATIFY or AMEND)
- `GroupCreated`: `{ groupName: string, email: string }`
- `GroupProfileUpdated`: `{ groupName: string, groupCode: string | null }`
- `GroupContactUpdated`: `{ firstName: string, lastName: string, email: string }`
- `GroupApproved`: `{ from: "PENDING" | "SUSPENDED" }`
- `GroupSuspended` / `GroupSoftDeleted` / `GroupRestored`: `{}` (empty)
- `GroupAddressAdded` / `GroupAddressDeleted` / `GroupPrimaryAddressSet`: `{ addressId: string }`  ⚠️ CONFIRM fields with consumers
- `GroupDisplaySettingsSaved`: `{}` / `GroupDisplayThemeUpdated`: `{ themeId: string }`  ⚠️ CONFIRM
- `GroupLogoUpdated` / `GroupCoverPhotoUpdated`: `{ url: string }`; `*Removed`: `{}`  ⚠️ CONFIRM
> The payloads above reflect what #18/#20 emit today. Reviewers should ratify or request amendments
> BEFORE #22's outbox write is considered contract-stable, since outbox payload == published payload.

### 4. Transport / 5. Versioning
Same as ADR-001 (NATS core, at-most-once transport + transactional-outbox at-least-once; additive
changes update this ADR, breaking changes need a new ADR). Subjects stable once Accepted.

---

## Consequences
- **Positive:** consistent with ADR-001; granular events give consumers precise semantics; contract auditable in code (the NATS SUBJECT_MAP in #23 must match this table exactly).
- **Negative:** more subjects to maintain; a consumer wanting "any change" must use the `admin.group.*` wildcard.

## Open items
- [ ] Ratify/amend the per-event payloads in §3 (esp. address / display / logo events).
- [ ] Confirm the granular set is preferred over the ticket's 4 coarse names.
- [ ] `GroupMemberLinked` deferred until the Member model + `EMPLOYER_OF` relationship exist.
- [ ] Decide JetStream vs NATS core before production (shared with ADR-001).
