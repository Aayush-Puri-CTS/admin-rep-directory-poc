import { Group } from '../../../domain/entities/group.entity';
import { IGroupRepository } from '../../../domain/ports/group-repository.port';
import { GroupAddress } from '../../../domain/value-objects/group-address.vo';
import { GroupAddressType } from '../../../domain/value-objects/group-address-type';
import { GroupContact } from '../../../domain/value-objects/group-contact.vo';
import { GroupDisplaySettings } from '../../../domain/value-objects/group-display-settings.vo';
import { GroupId } from '../../../domain/value-objects/group-id.vo';
import { GroupProfile } from '../../../domain/value-objects/group-profile.vo';
import { GroupStatus } from '../../../domain/value-objects/group-status';
import { OutboxService } from '../../../infrastructure/outbox/outbox.service';
import { PrismaService } from '../../../infrastructure/prisma/prisma.service';
import { TenantContext } from '../../../infrastructure/tenant/tenant-context';

export class PrismaGroupRepository implements IGroupRepository {
  constructor(
    private readonly prisma: PrismaService,
    private readonly outbox: OutboxService,
  ) {}

  async findById(id: GroupId): Promise<Group | null> {
    return this.prisma.withTenantTransaction(TenantContext.get(), async (tx) => {
      const row = await tx.group.findUnique({
        where: { id: id.value },
        include: { addresses: true, displaySettings: true },
      });

      if (!row) return null;

      return Group.reconstitute({
        id: GroupId.of(row.id),
        profile: GroupProfile.create({
          groupName: row.groupName,
          groupCode: row.groupCode ?? undefined,
          taxId: row.taxId ?? undefined,
          industry: row.industry ?? undefined,
          type: row.type ?? undefined,
        }),
        contact: GroupContact.create({
          firstName: row.contactFirstName,
          lastName: row.contactLastName,
          email: row.contactEmail,
          phone: row.contactPhone ?? undefined,
          fax: row.contactFax ?? undefined,
        }),
        status: row.status as GroupStatus,
        addresses: row.addresses.map((a) =>
          GroupAddress.create({
            id: a.id,
            type: a.type as GroupAddressType,
            address1: a.address1,
            address2: a.address2 ?? undefined,
            city: a.city,
            state: a.state,
            zip: a.zip,
            isPrimary: a.isPrimary,
            uspsVerified: a.uspsVerified,
          }),
        ),
        displaySettings: row.displaySettings
          ? GroupDisplaySettings.create({
              themeId: row.displaySettings.themeId ?? undefined,
              displayName: row.displaySettings.displayName ?? undefined,
              displayEmail: row.displaySettings.displayEmail ?? undefined,
              displayPhone: row.displaySettings.displayPhone ?? undefined,
              isDisplayAbout: row.displaySettings.isDisplayAbout,
              isDisplayEmail: row.displaySettings.isDisplayEmail,
              isDisplayPhone: row.displaySettings.isDisplayPhone,
              isNoAddCart: row.displaySettings.isNoAddCart,
              appointmentUrl: row.displaySettings.appointmentUrl ?? undefined,
              skipValidationEmail: row.displaySettings.skipValidationEmail,
            })
          : null,
        logoUrl: row.logoUrl,
        logoUploadedAt: row.logoUploadedAt,
        coverPhotoUrl: row.coverPhotoUrl,
        coverPhotoUploadedAt: row.coverPhotoUploadedAt,
        createdAt: row.createdAt,
        updatedAt: row.updatedAt,
      });
    });
  }

  async save(group: Group): Promise<void> {
    const tenantId = TenantContext.get();

    const events = group.domainEvents.map((e) => ({
      tenantId,
      eventType: e.type,
      aggregateId: e.groupId,
      payload: e.payload ?? {},
      occurredAt: e.occurredAt,
    }));

    const groupData = {
      groupName: group.profile.groupName,
      groupCode: group.profile.groupCode ?? null,
      taxId: group.profile.taxId ?? null,
      industry: group.profile.industry ?? null,
      type: group.profile.type ?? null,
      contactFirstName: group.contact.firstName,
      contactLastName: group.contact.lastName,
      contactEmail: group.contact.email,
      contactPhone: group.contact.phone ?? null,
      contactFax: group.contact.fax ?? null,
      status: group.status,
      logoUrl: group.logoUrl,
      logoUploadedAt: group.logoUploadedAt,
      coverPhotoUrl: group.coverPhotoUrl,
      coverPhotoUploadedAt: group.coverPhotoUploadedAt,
    };

    await this.prisma.withTenantTransaction(tenantId, async (tx) => {
      await tx.group.upsert({
        where: { id: group.id.value },
        create: { id: group.id.value, tenantId, ...groupData },
        update: groupData,
      });

      // Sync addresses as a full replacement
      await tx.groupAddress.deleteMany({ where: { groupId: group.id.value } });
      const addresses = group.addresses;
      if (addresses.length > 0) {
        await tx.groupAddress.createMany({
          data: addresses.map((a) => ({
            id: a.id,
            tenantId,
            groupId: group.id.value,
            type: a.type,
            address1: a.address1,
            address2: a.address2 ?? null,
            city: a.city,
            state: a.state,
            zip: a.zip,
            isPrimary: a.isPrimary,
            uspsVerified: a.uspsVerified,
          })),
        });
      }

      // Display settings are 1:1 with a Group; sync accordingly.
      if (group.displaySettings === null) {
        await tx.groupDisplaySettings.deleteMany({ where: { groupId: group.id.value } });
      } else {
        const settings = group.displaySettings;
        const displaySettingsData = {
          themeId: settings.themeId ?? null,
          displayName: settings.displayName ?? null,
          displayEmail: settings.displayEmail ?? null,
          displayPhone: settings.displayPhone ?? null,
          isDisplayAbout: settings.isDisplayAbout,
          isDisplayEmail: settings.isDisplayEmail,
          isDisplayPhone: settings.isDisplayPhone,
          isNoAddCart: settings.isNoAddCart,
          appointmentUrl: settings.appointmentUrl ?? null,
          skipValidationEmail: settings.skipValidationEmail,
        };
        await tx.groupDisplaySettings.upsert({
          where: { groupId: group.id.value },
          create: { tenantId, groupId: group.id.value, ...displaySettingsData },
          update: displaySettingsData,
        });
      }

      await this.outbox.writeAll(events, tx);
    });

    group.clearDomainEvents();
  }
}
