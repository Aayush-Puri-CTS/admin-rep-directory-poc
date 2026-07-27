# Tenant Context Propagation

How the active tenant flows from an inbound HTTP request all the way to a Row-Level-Security
(RLS) check in PostgreSQL — and why it never has to be passed around by hand.

> TL;DR: a single **`AsyncLocalStorage<string>`** carries the tenant id implicitly through the
> whole async call chain of a request; the Prisma layer reads it back at transaction time and
> sets it as a **transaction-local** Postgres setting that RLS policies enforce. See ADR-002.

## Components

| Piece | File | Role |
|-------|------|------|
| `TenantContext` | `src/infrastructure/tenant/tenant-context.ts` | Wraps one `AsyncLocalStorage<string>`; `run()` to set, `get()`/`getOrNull()` to read |
| `TenantMiddleware` | `src/adapters/driving/http/middleware/tenant.middleware.ts` | Reads `X-Tenant-Id`, opens the ALS scope for the request |
| `PrismaService.withTenantTransaction` | `src/infrastructure/prisma/prisma.service.ts` | Reads the tenant, opens a tx, sets `app.current_tenant_id` (tx-local) |
| RLS policies | `prisma/migrations/*_add_tenant_id_rls` | `tenant_id = current_setting('app.current_tenant_id', true)` |

## Request → RLS: the happy path

```
   HTTP request
   Header: X-Tenant-Id: tenant-abc
        │
        ▼
┌─────────────────────────────────────────────────────────────────────┐
│ TenantMiddleware.use(req, res, next)                                  │
│   const id = req.headers['x-tenant-id']   // 'tenant-abc'             │
│   if (!id) throw 400                                                   │
│   TenantContext.run(id, () => next())                                  │
│        │                                                               │
│        │  ── opens an AsyncLocalStorage scope ──                       │
│        ▼                                                               │
│   ┌───────────────────────────────────────────────────────────────┐  │
│   │  ALS store = "tenant-abc"  (implicit, ambient for this request) │  │
│   │                                                                 │  │
│   │   GroupController.getGroupById(groupId)                         │  │
│   │        │  (no tenant arg — never passed explicitly)             │  │
│   │        ▼                                                        │  │
│   │   GetGroupByIdHandler.execute({ groupId })                      │  │
│   │        │                                                        │  │
│   │        ▼                                                        │  │
│   │   PrismaGroupReadRepository.findById(groupId)                   │  │
│   │        │                                                        │  │
│   │        ▼                                                        │  │
│   │   prisma.withTenantTransaction(TenantContext.get(), fn)         │  │
│   │        │        └── reads "tenant-abc" back out of ALS          │  │
│   │        ▼                                                        │  │
│   │   $transaction(tx => {                                          │  │
│   │      SELECT set_config('app.current_tenant_id',                 │  │
│   │                        'tenant-abc', true)  // true = tx-local   │  │
│   │      → fn(tx): tx.group.findUnique(...)                          │  │
│   │   })                                                            │  │
│   └───────────────────────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────────────────────┘
        │
        ▼
┌───────────────────────────────────────────────────────────────────────┐
│ PostgreSQL — Row-Level Security                                         │
│   POLICY: tenant_id = current_setting('app.current_tenant_id', true)    │
│   ⇒ only rows WHERE tenant_id = 'tenant-abc' are visible/writable       │
└───────────────────────────────────────────────────────────────────────┘
```

## Why AsyncLocalStorage (and not a request-scoped param)

- **No plumbing.** Domain/application code (handlers, entities) stays tenant-agnostic — the tenant
  is ambient. Only the edges touch it: the middleware sets it, the Prisma layer reads it. This keeps
  the hexagonal boundary clean (CLAUDE.md rule 5) — no `tenantId` threaded through every method.
- **Async-safe.** ALS preserves the value across `await`s, timers, and callbacks within the same
  logical request, without leaking between concurrent requests (each `run()` gets its own store).
- **Hard to bypass.** `TenantContext.get()` THROWS if no scope is active, so a code path that forgot
  the middleware fails loudly instead of silently querying cross-tenant. Never hardcode a tenant and
  never accept one from a request param/body/query (CLAUDE.md rule 2).

## Why the Postgres setting is transaction-local (`true`)

`set_config(..., true)` scopes the setting to the current transaction only (equivalent to
`SET LOCAL`). Because it lives inside `$transaction`, the tenant binding cannot leak to the next
query that reuses the same pooled connection — critical under PgBouncer/connection pooling.

## The relay exception (no request = no ALS)

`OutboxRelayService` runs on a timer, not inside a request, so there is **no ALS scope**. It cannot
call `TenantContext.get()`. Instead it iterates a known-tenant list and calls
`withTenantTransaction(tenantId, ...)` with an explicit id per tenant (see ADR-003). This is the one
place a tenant id is passed explicitly — and it's deliberate, documented, and outside the request path.

```
setInterval → relay() → for (tenantId of KNOWN_TENANTS)
                           → withTenantTransaction(tenantId, tx => poll + publish)
```

## Sequence, compact

1. `X-Tenant-Id` header arrives (resolved upstream by the Lambda Authorizer from the JWT issuer).
2. `TenantMiddleware` validates it and calls `TenantContext.run(id, next)`.
3. Everything downstream in that request shares the ALS store implicitly.
4. `withTenantTransaction` reads `TenantContext.get()`, opens a tx, sets the tx-local Postgres var.
5. RLS filters every row by `tenant_id = current_setting('app.current_tenant_id', true)`.

See also: ADR-002 (RLS tenant isolation), ADR-003 (outbox relay RLS role).
