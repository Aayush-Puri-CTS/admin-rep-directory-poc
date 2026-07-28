import { PrismaService } from '../../../infrastructure/prisma/prisma.service';

/**
 * In-memory stand-in for PrismaService.withTenantTransaction scoped to the
 * groups (and party_relationships) tables, mirroring fake-tenant-prisma.ts's
 * approach for reps: every read is filtered by the tenantId passed to
 * withTenantTransaction, the same way the tenant_isolation RLS policy filters
 * by current_setting('app.current_tenant_id').
 */
export interface FakeGroupRow {
  id: string;
  tenantId: string;
  groupName: string;
  groupCode: string | null;
  taxId: string | null;
  industry: string | null;
  type: string | null;
  contactFirstName: string;
  contactLastName: string;
  contactEmail: string;
  contactPhone: string | null;
  contactFax: string | null;
  status: string;
  logoUrl: string | null;
  logoUploadedAt: Date | null;
  coverPhotoUrl: string | null;
  coverPhotoUploadedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface FakeGroupDisplaySettingsRow {
  id: string;
  tenantId: string;
  groupId: string;
  themeId: string | null;
  displayName: string | null;
  displayEmail: string | null;
  displayPhone: string | null;
  isDisplayAbout: boolean;
  isDisplayEmail: boolean;
  isDisplayPhone: boolean;
  isNoAddCart: boolean;
  appointmentUrl: string | null;
  skipValidationEmail: boolean;
  createdAt: Date;
  updatedAt: Date;
}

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

export function makeFakeGroupRow(overrides: Partial<FakeGroupRow> = {}): FakeGroupRow {
  return {
    id: 'group-1',
    tenantId: 'tenant-a',
    groupName: 'Acme Co',
    groupCode: null,
    taxId: null,
    industry: null,
    type: null,
    contactFirstName: 'Jane',
    contactLastName: 'Doe',
    contactEmail: 'jane@acme.com',
    contactPhone: null,
    contactFax: null,
    status: 'ACTIVE',
    logoUrl: null,
    logoUploadedAt: null,
    coverPhotoUrl: null,
    coverPhotoUploadedAt: null,
    createdAt: new Date('2026-01-01'),
    updatedAt: new Date('2026-01-01'),
    ...overrides,
  };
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

function matchesSearchWhere(row: FakeGroupRow, where: Record<string, unknown>): boolean {
  if (where.OR) {
    const or = where.OR as Array<Record<string, { contains: string }>>;
    const matches = or.some((clause) => {
      const [field, cond] = Object.entries(clause)[0];
      const value = (row as unknown as Record<string, string | null>)[field];
      return value != null && value.toLowerCase().includes(cond.contains.toLowerCase());
    });
    if (!matches) return false;
  }
  if (where.type !== undefined && row.type !== where.type) return false;
  if (where.status !== undefined) {
    if (typeof where.status === 'object' && where.status !== null && 'not' in where.status) {
      if (row.status === (where.status as { not: string }).not) return false;
    } else if (row.status !== where.status) {
      return false;
    }
  }
  if (where.id !== undefined && typeof where.id === 'object' && where.id !== null && 'in' in where.id) {
    if (!(where.id as { in: string[] }).in.includes(row.id)) return false;
  }
  if (where.groupName !== undefined && typeof where.groupName === 'object') {
    const cond = where.groupName as { contains: string };
    if (!row.groupName.toLowerCase().includes(cond.contains.toLowerCase())) return false;
  }
  return true;
}

export function makeFakeTenantPrismaForGroup(
  seedGroups: FakeGroupRow[] = [],
  seedDisplaySettings: FakeGroupDisplaySettingsRow[] = [],
  seedRelationships: FakePartyRelationshipRow[] = [],
) {
  const groups = new Map(seedGroups.map((g) => [g.id, g]));
  const displaySettings = new Map(seedDisplaySettings.map((d) => [d.groupId, d]));
  const relationships = new Map(seedRelationships.map((r) => [r.id, r]));

  function scopedTx(tenantId: string) {
    return {
      group: {
        findUnique: async ({ where }: { where: { id: string }; include?: { displaySettings?: boolean } }) => {
          const row = groups.get(where.id);
          if (!row || row.tenantId !== tenantId) return null;
          const settings = displaySettings.get(row.id) ?? null;
          return { ...row, displaySettings: settings };
        },
        findMany: async ({
          where = {},
          skip,
          take,
        }: {
          where?: Record<string, unknown>;
          orderBy?: unknown;
          skip?: number;
          take?: number;
        } = {}) => {
          let result = Array.from(groups.values())
            .filter((g) => g.tenantId === tenantId)
            .filter((g) => matchesSearchWhere(g, where))
            .sort((a, b) => a.groupName.localeCompare(b.groupName));
          if (typeof skip === 'number') result = result.slice(skip);
          if (typeof take === 'number') result = result.slice(0, take);
          return result;
        },
        count: async ({ where = {} }: { where?: Record<string, unknown> } = {}) =>
          Array.from(groups.values())
            .filter((g) => g.tenantId === tenantId)
            .filter((g) => matchesSearchWhere(g, where)).length,
      },
      partyRelationship: {
        findMany: async ({
          where,
        }: {
          where: { repId?: string; groupId?: string; relationshipType?: string };
          select?: { groupId: boolean };
        }) => {
          let result = Array.from(relationships.values()).filter((r) => r.tenantId === tenantId);
          if (where.repId != null) result = result.filter((r) => r.repId === where.repId);
          if (where.groupId != null) result = result.filter((r) => r.groupId === where.groupId);
          if (where.relationshipType != null) {
            result = result.filter((r) => r.relationshipType === where.relationshipType);
          }
          return result.map((r) => ({ groupId: r.groupId }));
        },
      },
    };
  }

  const withTenantTransaction = jest.fn((tenantId: string, fn: (tx: ReturnType<typeof scopedTx>) => unknown) =>
    fn(scopedTx(tenantId)),
  );

  return {
    prisma: { withTenantTransaction } as unknown as PrismaService,
    groups,
    displaySettings,
    relationships,
  };
}
