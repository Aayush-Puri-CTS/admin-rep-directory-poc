import { TenantContext } from '../../../infrastructure/tenant/tenant-context';
import {
  makeFakeGroupRow,
  makeFakePartyRelationshipRow,
  makeFakeTenantPrismaForGroup,
} from './fake-tenant-prisma-group';
import { PrismaGroupReadRepository } from './group-read.repository';

describe('PrismaGroupReadRepository', () => {
  const tenantAGroup = makeFakeGroupRow({
    id: 'group-a',
    tenantId: 'tenant-a',
    groupName: 'Acme Co',
    groupCode: 'ACME',
    type: 'EMPLOYER',
    status: 'ACTIVE',
  });
  const tenantBGroup = makeFakeGroupRow({
    id: 'group-b',
    tenantId: 'tenant-b',
    groupName: 'Bravo Inc',
  });

  describe('findById', () => {
    it("tenant A cannot read tenant B's group by id", async () => {
      const { prisma } = makeFakeTenantPrismaForGroup([tenantAGroup, tenantBGroup]);
      const repo = new PrismaGroupReadRepository(prisma);

      const result = await TenantContext.run('tenant-a', () => repo.findById('group-b'));

      expect(result).toBeNull();
    });

    it('tenant A can read its own group by id', async () => {
      const { prisma } = makeFakeTenantPrismaForGroup([tenantAGroup, tenantBGroup]);
      const repo = new PrismaGroupReadRepository(prisma);

      const result = await TenantContext.run('tenant-a', () => repo.findById('group-a'));

      expect(result?.groupId).toBe('group-a');
    });

    it('returns null when the group does not exist', async () => {
      const { prisma } = makeFakeTenantPrismaForGroup([tenantAGroup]);
      const repo = new PrismaGroupReadRepository(prisma);

      const result = await TenantContext.run('tenant-a', () => repo.findById('unknown'));

      expect(result).toBeNull();
    });

    it('includes display settings when present', async () => {
      const { prisma } = makeFakeTenantPrismaForGroup(
        [tenantAGroup],
        [
          {
            id: 'ds-1',
            tenantId: 'tenant-a',
            groupId: 'group-a',
            themeId: 'theme-1',
            displayName: 'Acme',
            displayEmail: null,
            displayPhone: null,
            isDisplayAbout: true,
            isDisplayEmail: true,
            isDisplayPhone: true,
            isNoAddCart: false,
            appointmentUrl: null,
            skipValidationEmail: false,
            createdAt: new Date('2026-01-01'),
            updatedAt: new Date('2026-01-01'),
          },
        ],
      );
      const repo = new PrismaGroupReadRepository(prisma);

      const result = await TenantContext.run('tenant-a', () => repo.findById('group-a'));

      expect(result?.displaySettings?.themeId).toBe('theme-1');
    });

    it('returns null display settings when none exist', async () => {
      const { prisma } = makeFakeTenantPrismaForGroup([tenantAGroup]);
      const repo = new PrismaGroupReadRepository(prisma);

      const result = await TenantContext.run('tenant-a', () => repo.findById('group-a'));

      expect(result?.displaySettings).toBeNull();
    });
  });

  describe('search', () => {
    const groups = [
      makeFakeGroupRow({ id: 'g1', tenantId: 'tenant-a', groupName: 'Acme Co', groupCode: 'ACME', type: 'EMPLOYER', status: 'ACTIVE' }),
      makeFakeGroupRow({ id: 'g2', tenantId: 'tenant-a', groupName: 'Beta LLC', groupCode: 'BETA', type: 'GROUP', status: 'PENDING' }),
      makeFakeGroupRow({ id: 'g3', tenantId: 'tenant-a', groupName: 'Acme Holdings', groupCode: 'ACMEH', type: 'EMPLOYER', status: 'SUSPENDED' }),
      makeFakeGroupRow({ id: 'g-other-tenant', tenantId: 'tenant-b', groupName: 'Acme Co' }),
    ];

    it('excludes other tenants from search results', async () => {
      const { prisma } = makeFakeTenantPrismaForGroup(groups);
      const repo = new PrismaGroupReadRepository(prisma);

      const results = await TenantContext.run('tenant-a', () => repo.search({}));

      expect(results.map((g) => g.groupId).sort()).toEqual(['g1', 'g2', 'g3']);
    });

    it('filters by search (case-insensitive contains on groupName or groupCode)', async () => {
      const { prisma } = makeFakeTenantPrismaForGroup(groups);
      const repo = new PrismaGroupReadRepository(prisma);

      const results = await TenantContext.run('tenant-a', () => repo.search({ search: 'acme' }));

      expect(results.map((g) => g.groupId).sort()).toEqual(['g1', 'g3']);
    });

    it('filters by status only', async () => {
      const { prisma } = makeFakeTenantPrismaForGroup(groups);
      const repo = new PrismaGroupReadRepository(prisma);

      const results = await TenantContext.run('tenant-a', () => repo.search({ status: 'PENDING' as never }));

      expect(results.map((g) => g.groupId)).toEqual(['g2']);
    });

    it('filters by type only', async () => {
      const { prisma } = makeFakeTenantPrismaForGroup(groups);
      const repo = new PrismaGroupReadRepository(prisma);

      const results = await TenantContext.run('tenant-a', () => repo.search({ type: 'EMPLOYER' }));

      expect(results.map((g) => g.groupId).sort()).toEqual(['g1', 'g3']);
    });

    it('combines search, status, and type filters', async () => {
      const { prisma } = makeFakeTenantPrismaForGroup(groups);
      const repo = new PrismaGroupReadRepository(prisma);

      const results = await TenantContext.run('tenant-a', () =>
        repo.search({ search: 'acme', status: 'SUSPENDED' as never, type: 'EMPLOYER' }),
      );

      expect(results.map((g) => g.groupId)).toEqual(['g3']);
    });

    it('filters by isPendingSubmission=true (maps to PENDING status)', async () => {
      const { prisma } = makeFakeTenantPrismaForGroup(groups);
      const repo = new PrismaGroupReadRepository(prisma);

      const results = await TenantContext.run('tenant-a', () => repo.search({ isPendingSubmission: true }));

      expect(results.map((g) => g.groupId)).toEqual(['g2']);
    });

    it('filters by isPendingSubmission=false (excludes PENDING status)', async () => {
      const { prisma } = makeFakeTenantPrismaForGroup(groups);
      const repo = new PrismaGroupReadRepository(prisma);

      const results = await TenantContext.run('tenant-a', () => repo.search({ isPendingSubmission: false }));

      expect(results.map((g) => g.groupId).sort()).toEqual(['g1', 'g3']);
    });
  });

  describe('findByRep', () => {
    it('resolves Groups serviced by a Rep via the SERVICES_GROUP relationship', async () => {
      const groups = [
        makeFakeGroupRow({ id: 'g1', tenantId: 'tenant-a', groupName: 'Acme Co' }),
        makeFakeGroupRow({ id: 'g2', tenantId: 'tenant-a', groupName: 'Beta LLC' }),
      ];
      const relationships = [
        makeFakePartyRelationshipRow({ id: 'rel-1', tenantId: 'tenant-a', repId: 'rep-1', groupId: 'g1' }),
        makeFakePartyRelationshipRow({ id: 'rel-2', tenantId: 'tenant-a', repId: 'rep-1', groupId: 'g2' }),
      ];
      const { prisma } = makeFakeTenantPrismaForGroup(groups, [], relationships);
      const repo = new PrismaGroupReadRepository(prisma);

      const results = await TenantContext.run('tenant-a', () => repo.findByRep({ repId: 'rep-1' }));

      expect(results.map((g) => g.groupId).sort()).toEqual(['g1', 'g2']);
    });

    it('filters serviced groups by groupName', async () => {
      const groups = [
        makeFakeGroupRow({ id: 'g1', tenantId: 'tenant-a', groupName: 'Acme Co' }),
        makeFakeGroupRow({ id: 'g2', tenantId: 'tenant-a', groupName: 'Beta LLC' }),
      ];
      const relationships = [
        makeFakePartyRelationshipRow({ id: 'rel-1', tenantId: 'tenant-a', repId: 'rep-1', groupId: 'g1' }),
        makeFakePartyRelationshipRow({ id: 'rel-2', tenantId: 'tenant-a', repId: 'rep-1', groupId: 'g2' }),
      ];
      const { prisma } = makeFakeTenantPrismaForGroup(groups, [], relationships);
      const repo = new PrismaGroupReadRepository(prisma);

      const results = await TenantContext.run('tenant-a', () =>
        repo.findByRep({ repId: 'rep-1', groupName: 'acme' }),
      );

      expect(results.map((g) => g.groupId)).toEqual(['g1']);
    });

    it('returns an empty list — not an error — when the rep services no groups', async () => {
      const { prisma } = makeFakeTenantPrismaForGroup([tenantAGroup], [], []);
      const repo = new PrismaGroupReadRepository(prisma);

      const results = await TenantContext.run('tenant-a', () => repo.findByRep({ repId: 'rep-none' }));

      expect(results).toEqual([]);
    });
  });

  describe('findDirectory', () => {
    it("counts and lists only the active tenant's groups", async () => {
      const { prisma } = makeFakeTenantPrismaForGroup([tenantAGroup, tenantBGroup]);
      const repo = new PrismaGroupReadRepository(prisma);

      const page = await TenantContext.run('tenant-a', () => repo.findDirectory({ page: 1, pageSize: 20 }));

      expect(page.total).toBe(1);
      expect(page.items.map((g) => g.groupId)).toEqual(['group-a']);
    });

    it('paginates results', async () => {
      const groups = Array.from({ length: 5 }, (_, i) =>
        makeFakeGroupRow({ id: `g${i}`, tenantId: 'tenant-a', groupName: `Group ${i}` }),
      );
      const { prisma } = makeFakeTenantPrismaForGroup(groups);
      const repo = new PrismaGroupReadRepository(prisma);

      const page = await TenantContext.run('tenant-a', () => repo.findDirectory({ page: 2, pageSize: 2 }));

      expect(page.total).toBe(5);
      expect(page.items).toHaveLength(2);
      expect(page.items.map((g) => g.groupId)).toEqual(['g2', 'g3']);
    });

    it('excludes SOFT_DELETED groups by default', async () => {
      const groups = [
        tenantAGroup,
        makeFakeGroupRow({ id: 'g-deleted', tenantId: 'tenant-a', groupName: 'Deleted Co', status: 'SOFT_DELETED' }),
      ];
      const { prisma } = makeFakeTenantPrismaForGroup(groups);
      const repo = new PrismaGroupReadRepository(prisma);

      const page = await TenantContext.run('tenant-a', () => repo.findDirectory({ page: 1, pageSize: 20 }));

      expect(page.items.map((g) => g.groupId)).toEqual(['group-a']);
    });

    it('applies optional filters passed alongside pagination', async () => {
      const groups = [
        tenantAGroup,
        makeFakeGroupRow({ id: 'g-beta', tenantId: 'tenant-a', groupName: 'Beta LLC', type: 'GROUP' }),
      ];
      const { prisma } = makeFakeTenantPrismaForGroup(groups);
      const repo = new PrismaGroupReadRepository(prisma);

      const page = await TenantContext.run('tenant-a', () =>
        repo.findDirectory({ page: 1, pageSize: 20 }, { type: 'EMPLOYER' }),
      );

      expect(page.items.map((g) => g.groupId)).toEqual(['group-a']);
      expect(page.total).toBe(1);
    });
  });
});
