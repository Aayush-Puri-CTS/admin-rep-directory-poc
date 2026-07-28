import { PartyRelationship } from '../../../domain/entities/party-relationship.entity';
import { IPartyRelationshipRepository } from '../../../domain/ports/party-relationship-repository.port';
import { PartyRelationshipType } from '../../../domain/value-objects/party-relationship-type';
import { RepId } from '../../../domain/value-objects/rep-id.vo';
import { OutboxService } from '../../../infrastructure/outbox/outbox.service';
import { PrismaService } from '../../../infrastructure/prisma/prisma.service';
import { TenantContext } from '../../../infrastructure/tenant/tenant-context';

interface PartyRelationshipRow {
  id: string;
  repId: string;
  groupId: string;
  relationshipType: string;
  startDate: Date;
  endDate: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

function toDomain(row: PartyRelationshipRow): PartyRelationship {
  return PartyRelationship.reconstitute({
    id: row.id,
    repId: RepId.of(row.repId),
    groupId: row.groupId,
    relationshipType: row.relationshipType as PartyRelationshipType,
    startDate: row.startDate,
    endDate: row.endDate,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  });
}

export class PrismaPartyRelationshipRepository implements IPartyRelationshipRepository {
  constructor(
    private readonly prisma: PrismaService,
    private readonly outbox: OutboxService,
  ) {}

  async findGroupsByRepId(repId: RepId): Promise<PartyRelationship[]> {
    return this.prisma.withTenantTransaction(TenantContext.get(), async (tx) => {
      const rows = await tx.partyRelationship.findMany({
        where: { repId: repId.value, relationshipType: PartyRelationshipType.SERVICES_GROUP },
      });

      return rows.map((row) => toDomain(row));
    });
  }

  async findServicingRepByGroupId(groupId: string): Promise<PartyRelationship | null> {
    return this.prisma.withTenantTransaction(TenantContext.get(), async (tx) => {
      const rows = await tx.partyRelationship.findMany({
        where: { groupId, relationshipType: PartyRelationshipType.SERVICES_GROUP },
        orderBy: { createdAt: 'asc' },
        take: 1,
      });

      const row = rows[0];
      return row ? toDomain(row) : null;
    });
  }

  async save(relationship: PartyRelationship): Promise<void> {
    const tenantId = TenantContext.get();

    const events = relationship.domainEvents.map((e) => ({
      tenantId,
      eventType: e.type,
      aggregateId: e.repId,
      payload: e.payload ?? {},
      occurredAt: e.occurredAt,
    }));

    await this.prisma.withTenantTransaction(tenantId, async (tx) => {
      await tx.partyRelationship.upsert({
        where: {
          repId_groupId_relationshipType: {
            repId: relationship.repId.value,
            groupId: relationship.groupId,
            relationshipType: relationship.relationshipType,
          },
        },
        create: {
          id: relationship.id,
          tenantId,
          repId: relationship.repId.value,
          groupId: relationship.groupId,
          relationshipType: relationship.relationshipType,
          startDate: relationship.startDate,
          endDate: relationship.endDate,
        },
        update: {
          startDate: relationship.startDate,
          endDate: relationship.endDate,
        },
      });

      await this.outbox.writeAll(events, tx);
    });

    relationship.clearDomainEvents();
  }
}
