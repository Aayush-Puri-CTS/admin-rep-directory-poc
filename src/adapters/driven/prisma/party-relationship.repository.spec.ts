import { PartyRelationship } from '../../../domain/entities/party-relationship.entity';
import { PartyRelationshipType } from '../../../domain/value-objects/party-relationship-type';
import { RepId } from '../../../domain/value-objects/rep-id.vo';
import { OutboxService } from '../../../infrastructure/outbox/outbox.service';
import { TenantContext } from '../../../infrastructure/tenant/tenant-context';
import {
  makeFakePartyRelationshipRow,
  makeFakeTenantPrismaForPartyRelationship,
} from './fake-tenant-prisma-party-relationship';
import { PrismaPartyRelationshipRepository } from './party-relationship.repository';

function makeRelationship(overrides: { id?: string; repId?: string; groupId?: string } = {}): PartyRelationship {
  return PartyRelationship.create({
    id: overrides.id ?? 'rel-1',
    repId: RepId.of(overrides.repId ?? 'rep-1'),
    groupId: overrides.groupId ?? 'group-1',
    relationshipType: PartyRelationshipType.SERVICES_GROUP,
  });
}

describe('PrismaPartyRelationshipRepository', () => {
  describe('findGroupsByRepId', () => {
    it('returns the Groups serviced by a Rep, reconstituted from the persisted rows', async () => {
      const row = makeFakePartyRelationshipRow({ id: 'rel-1', tenantId: 'tenant-a', repId: 'rep-1', groupId: 'group-1' });
      const { prisma } = makeFakeTenantPrismaForPartyRelationship([row]);
      const repo = new PrismaPartyRelationshipRepository(prisma, new OutboxService());

      const result = await TenantContext.run('tenant-a', () => repo.findGroupsByRepId(RepId.of('rep-1')));

      expect(result).toHaveLength(1);
      expect(result[0].groupId).toBe('group-1');
      expect(result[0].repId.value).toBe('rep-1');
      expect(result[0].relationshipType).toBe(PartyRelationshipType.SERVICES_GROUP);
    });

    it('returns an empty array when the Rep services no Groups', async () => {
      const { prisma } = makeFakeTenantPrismaForPartyRelationship([]);
      const repo = new PrismaPartyRelationshipRepository(prisma, new OutboxService());

      const result = await TenantContext.run('tenant-a', () => repo.findGroupsByRepId(RepId.of('rep-1')));

      expect(result).toEqual([]);
    });

    it('does not return relationships belonging to a different tenant', async () => {
      const row = makeFakePartyRelationshipRow({ id: 'rel-1', tenantId: 'tenant-a', repId: 'rep-1' });
      const { prisma } = makeFakeTenantPrismaForPartyRelationship([row]);
      const repo = new PrismaPartyRelationshipRepository(prisma, new OutboxService());

      const result = await TenantContext.run('tenant-b', () => repo.findGroupsByRepId(RepId.of('rep-1')));

      expect(result).toEqual([]);
    });
  });

  describe('findServicingRepByGroupId', () => {
    it('returns the servicing Rep relationship for a Group', async () => {
      const row = makeFakePartyRelationshipRow({ id: 'rel-1', tenantId: 'tenant-a', repId: 'rep-1', groupId: 'group-1' });
      const { prisma } = makeFakeTenantPrismaForPartyRelationship([row]);
      const repo = new PrismaPartyRelationshipRepository(prisma, new OutboxService());

      const result = await TenantContext.run('tenant-a', () => repo.findServicingRepByGroupId('group-1'));

      expect(result?.repId.value).toBe('rep-1');
    });

    it('returns null when no Rep services the Group', async () => {
      const { prisma } = makeFakeTenantPrismaForPartyRelationship([]);
      const repo = new PrismaPartyRelationshipRepository(prisma, new OutboxService());

      const result = await TenantContext.run('tenant-a', () => repo.findServicingRepByGroupId('group-1'));

      expect(result).toBeNull();
    });
  });

  describe('save', () => {
    it('persists the relationship row and writes outbox events in the same transaction', async () => {
      const { prisma, rows, outboxEvents } = makeFakeTenantPrismaForPartyRelationship([]);
      const repo = new PrismaPartyRelationshipRepository(prisma, new OutboxService());

      await TenantContext.run('tenant-a', () => repo.save(makeRelationship()));

      expect(rows.get('rel-1')).toEqual(
        expect.objectContaining({
          id: 'rel-1',
          tenantId: 'tenant-a',
          repId: 'rep-1',
          groupId: 'group-1',
          relationshipType: PartyRelationshipType.SERVICES_GROUP,
        }),
      );
      expect(outboxEvents).toEqual(
        expect.arrayContaining([expect.objectContaining({ tenantId: 'tenant-a', eventType: 'RepGroupLinked' })]),
      );
    });

    it('clears domain events after a successful save', async () => {
      const { prisma } = makeFakeTenantPrismaForPartyRelationship([]);
      const repo = new PrismaPartyRelationshipRepository(prisma, new OutboxService());
      const relationship = makeRelationship();

      await TenantContext.run('tenant-a', () => repo.save(relationship));

      expect(relationship.domainEvents).toHaveLength(0);
    });

    it('rejects updating a relationship that belongs to a different tenant', async () => {
      const existing = makeFakePartyRelationshipRow({ id: 'rel-1', tenantId: 'tenant-a' });
      const { prisma } = makeFakeTenantPrismaForPartyRelationship([existing]);
      const repo = new PrismaPartyRelationshipRepository(prisma, new OutboxService());

      await expect(
        TenantContext.run('tenant-b', () => repo.save(makeRelationship({ id: 'rel-1' }))),
      ).rejects.toThrow(/row-level security/);
    });
  });
});
