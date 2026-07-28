import { Group } from '../../../domain/entities/group.entity';
import { GroupAddress } from '../../../domain/value-objects/group-address.vo';
import { GroupAddressType } from '../../../domain/value-objects/group-address-type';
import { GroupContact } from '../../../domain/value-objects/group-contact.vo';
import { GroupDisplaySettings } from '../../../domain/value-objects/group-display-settings.vo';
import { GroupId } from '../../../domain/value-objects/group-id.vo';
import { GroupProfile } from '../../../domain/value-objects/group-profile.vo';
import { OutboxService } from '../../../infrastructure/outbox/outbox.service';
import { TenantContext } from '../../../infrastructure/tenant/tenant-context';
import {
  makeFakeGroupAddressRow,
  makeFakeGroupRow,
  makeFakeTenantPrismaForGroup,
} from './fake-tenant-prisma-group';
import { PrismaGroupRepository } from './group.repository';

function makeGroup(overrides: { id?: string } = {}): Group {
  return Group.create({
    id: GroupId.of(overrides.id ?? 'group-1'),
    profile: GroupProfile.create({ groupName: 'Acme Co' }),
    contact: GroupContact.create({ firstName: 'Jane', lastName: 'Doe', email: 'jane@acme.com' }),
  });
}

describe('PrismaGroupRepository', () => {
  describe('findById', () => {
    it('returns null when the group does not exist', async () => {
      const { prisma } = makeFakeTenantPrismaForGroup([]);
      const repo = new PrismaGroupRepository(prisma, new OutboxService());

      const result = await TenantContext.run('tenant-a', () => repo.findById(GroupId.of('unknown')));

      expect(result).toBeNull();
    });

    it("returns null when the group belongs to a different tenant", async () => {
      const row = makeFakeGroupRow({ id: 'group-1', tenantId: 'tenant-a' });
      const { prisma } = makeFakeTenantPrismaForGroup([row]);
      const repo = new PrismaGroupRepository(prisma, new OutboxService());

      const result = await TenantContext.run('tenant-b', () => repo.findById(GroupId.of('group-1')));

      expect(result).toBeNull();
    });

    it('returns a fully-hydrated aggregate with addresses, display settings, and logo metadata', async () => {
      const row = makeFakeGroupRow({
        id: 'group-1',
        tenantId: 'tenant-a',
        logoUrl: 'https://cdn.example.com/logo.png',
        logoUploadedAt: new Date('2026-02-01'),
        coverPhotoUrl: 'https://cdn.example.com/cover.png',
        coverPhotoUploadedAt: new Date('2026-02-02'),
      });
      const address = makeFakeGroupAddressRow({ id: 'addr-1', groupId: 'group-1', tenantId: 'tenant-a' });
      const displaySettings = {
        id: 'ds-1',
        tenantId: 'tenant-a',
        groupId: 'group-1',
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
      };
      const { prisma } = makeFakeTenantPrismaForGroup([row], [displaySettings], [], [address]);
      const repo = new PrismaGroupRepository(prisma, new OutboxService());

      const result = await TenantContext.run('tenant-a', () => repo.findById(GroupId.of('group-1')));

      expect(result?.id.value).toBe('group-1');
      expect(result?.addresses).toHaveLength(1);
      expect(result?.addresses[0].id).toBe('addr-1');
      expect(result?.displaySettings?.themeId).toBe('theme-1');
      expect(result?.logoUrl).toBe('https://cdn.example.com/logo.png');
      expect(result?.coverPhotoUrl).toBe('https://cdn.example.com/cover.png');
    });
  });

  describe('save', () => {
    it('stamps the create payload with the active tenant and writes the GroupCreated outbox event in the same transaction', async () => {
      const { prisma, groups, outboxEvents } = makeFakeTenantPrismaForGroup([]);
      const repo = new PrismaGroupRepository(prisma, new OutboxService());

      await TenantContext.run('tenant-a', () => repo.save(makeGroup()));

      expect(groups.get('group-1')?.tenantId).toBe('tenant-a');
      expect(outboxEvents).toEqual(
        expect.arrayContaining([expect.objectContaining({ tenantId: 'tenant-a', eventType: 'GroupCreated' })]),
      );
    });

    it('clears domain events on the aggregate after a successful save', async () => {
      const { prisma } = makeFakeTenantPrismaForGroup([]);
      const repo = new PrismaGroupRepository(prisma, new OutboxService());
      const group = makeGroup();

      await TenantContext.run('tenant-a', () => repo.save(group));

      expect(group.domainEvents).toHaveLength(0);
    });

    it("rejects updating a group that belongs to a different tenant (no cross-tenant writes)", async () => {
      const existing = makeFakeGroupRow({ id: 'group-1', tenantId: 'tenant-a' });
      const { prisma } = makeFakeTenantPrismaForGroup([existing]);
      const repo = new PrismaGroupRepository(prisma, new OutboxService());

      await expect(
        TenantContext.run('tenant-b', () => repo.save(makeGroup({ id: 'group-1' }))),
      ).rejects.toThrow(/row-level security/);
    });

    it('writes one outbox row per accumulated domain event', async () => {
      const { prisma, outboxEvents } = makeFakeTenantPrismaForGroup([]);
      const repo = new PrismaGroupRepository(prisma, new OutboxService());
      const group = makeGroup();
      group.updateProfile(GroupProfile.create({ groupName: 'Acme Corp' }));

      await TenantContext.run('tenant-a', () => repo.save(group));

      expect(outboxEvents.map((e) => e.eventType)).toEqual(['GroupCreated', 'GroupProfileUpdated']);
    });

    it('persists addresses as a full replacement on subsequent saves', async () => {
      const { prisma, groupAddresses } = makeFakeTenantPrismaForGroup([]);
      const repo = new PrismaGroupRepository(prisma, new OutboxService());
      const group = makeGroup();
      group.addAddress(
        GroupAddress.create({
          id: 'addr-1',
          type: GroupAddressType.MAILING,
          address1: '123 Main St',
          city: 'Springfield',
          state: 'IL',
          zip: '62704',
        }),
      );

      await TenantContext.run('tenant-a', () => repo.save(group));

      expect(Array.from(groupAddresses.values()).map((a) => a.id)).toEqual(['addr-1']);

      // Replace with a different address set entirely.
      const reloaded = await TenantContext.run('tenant-a', () => repo.findById(GroupId.of('group-1')));
      const reloadedGroup = reloaded!;
      reloadedGroup.deleteAddress('addr-1');
      reloadedGroup.addAddress(
        GroupAddress.create({
          id: 'addr-2',
          type: GroupAddressType.BUSINESS,
          address1: '456 Oak Ave',
          city: 'Chicago',
          state: 'IL',
          zip: '60601',
        }),
      );

      await TenantContext.run('tenant-a', () => repo.save(reloadedGroup));

      expect(Array.from(groupAddresses.values()).map((a) => a.id)).toEqual(['addr-2']);
    });

    it('upserts the 1:1 display settings row when present', async () => {
      const { prisma, displaySettings } = makeFakeTenantPrismaForGroup([]);
      const repo = new PrismaGroupRepository(prisma, new OutboxService());
      const group = makeGroup();
      group.saveDisplaySettings(GroupDisplaySettings.create({ themeId: 'theme-1' }));

      await TenantContext.run('tenant-a', () => repo.save(group));

      expect(displaySettings.get('group-1')?.themeId).toBe('theme-1');
    });

    it('deletes the display settings row when the aggregate has none', async () => {
      const { prisma, displaySettings } = makeFakeTenantPrismaForGroup([]);
      const repo = new PrismaGroupRepository(prisma, new OutboxService());
      const group = makeGroup();
      group.saveDisplaySettings(GroupDisplaySettings.create({ themeId: 'theme-1' }));
      await TenantContext.run('tenant-a', () => repo.save(group));
      expect(displaySettings.get('group-1')).toBeDefined();

      const reloaded = (await TenantContext.run('tenant-a', () => repo.findById(GroupId.of('group-1'))))!;
      // Simulate an aggregate with no display settings by reconstituting fresh.
      const withoutSettings = Group.reconstitute({
        id: reloaded.id,
        profile: reloaded.profile,
        contact: reloaded.contact,
        status: reloaded.status,
        createdAt: reloaded.createdAt,
        updatedAt: reloaded.updatedAt,
        addresses: [...reloaded.addresses],
        displaySettings: null,
      });

      await TenantContext.run('tenant-a', () => repo.save(withoutSettings));

      expect(displaySettings.get('group-1')).toBeUndefined();
    });
  });
});
