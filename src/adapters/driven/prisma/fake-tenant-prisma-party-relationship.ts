import { PrismaService } from '../../../infrastructure/prisma/prisma.service';

/**
 * In-memory stand-in for PrismaService.withTenantTransaction scoped to the
 * party_relationships table, mirroring fake-tenant-prisma.ts's approach for
 * reps: every read is filtered by the tenantId passed to withTenantTransaction,
 * the same way the tenant_isolation RLS policy filters by
 * current_setting('app.current_tenant_id').
 */
export interface FakePartyRelationshipRow {
  id: string;
  tenantId: string;
  repId: string;
  groupId: string;
  relationshipType: string;
  startDate: Date;
  endDate: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export function makeFakePartyRelationshipRow(
  overrides: Partial<FakePartyRelationshipRow> = {},
): FakePartyRelationshipRow {
  return {
    id: 'rel-1',
    tenantId: 'tenant-a',
    repId: 'rep-1',
    groupId: 'group-1',
    relationshipType: 'SERVICES_GROUP',
    startDate: new Date('2026-01-01'),
    endDate: null,
    createdAt: new Date('2026-01-01'),
    updatedAt: new Date('2026-01-01'),
    ...overrides,
  };
}

export function makeFakeTenantPrismaForPartyRelationship(seedRows: FakePartyRelationshipRow[] = []) {
  const rows = new Map(seedRows.map((r) => [r.id, r]));
  const outboxEvents: Array<Record<string, unknown>> = [];

  function scopedTx(tenantId: string) {
    return {
      partyRelationship: {
        findMany: async ({
          where,
          orderBy,
          take,
        }: {
          where: { repId?: string; groupId?: string; relationshipType?: string };
          orderBy?: { createdAt?: 'asc' | 'desc' };
          take?: number;
        }) => {
          let result = Array.from(rows.values()).filter((r) => r.tenantId === tenantId);
          if (where.repId != null) result = result.filter((r) => r.repId === where.repId);
          if (where.groupId != null) result = result.filter((r) => r.groupId === where.groupId);
          if (where.relationshipType != null) {
            result = result.filter((r) => r.relationshipType === where.relationshipType);
          }
          if (orderBy?.createdAt) {
            result = [...result].sort((a, b) =>
              orderBy.createdAt === 'asc'
                ? a.createdAt.getTime() - b.createdAt.getTime()
                : b.createdAt.getTime() - a.createdAt.getTime(),
            );
          }
          if (typeof take === 'number') result = result.slice(0, take);
          return result;
        },
        upsert: async ({
          where,
          create,
          update,
        }: {
          where: {
            repId_groupId_relationshipType: { repId: string; groupId: string; relationshipType: string };
          };
          create: Record<string, unknown>;
          update: Record<string, unknown>;
        }) => {
          const key = where.repId_groupId_relationshipType;
          const existing = Array.from(rows.values()).find(
            (r) =>
              r.repId === key.repId &&
              r.groupId === key.groupId &&
              r.relationshipType === key.relationshipType,
          );
          if (existing && existing.tenantId !== tenantId) {
            throw new Error('row-level security policy violation on "party_relationships"');
          }
          const row = (
            existing ? { ...existing, ...update } : { ...create, tenantId }
          ) as FakePartyRelationshipRow;
          rows.set(row.id, row);
          return row;
        },
      },
      outboxEvent: {
        createMany: async ({ data }: { data: Array<Record<string, unknown>> }) => {
          outboxEvents.push(...data);
        },
      },
    };
  }

  const withTenantTransaction = jest.fn((tenantId: string, fn: (tx: ReturnType<typeof scopedTx>) => unknown) =>
    fn(scopedTx(tenantId)),
  );

  return {
    prisma: { withTenantTransaction } as unknown as PrismaService,
    rows,
    outboxEvents,
  };
}
