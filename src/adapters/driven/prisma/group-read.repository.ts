import { Prisma } from '@prisma/client';
import type { Group as PrismaGroup, GroupDisplaySettings as PrismaGroupDisplaySettings } from '@prisma/client';
import {
  GroupDetailView,
  GroupDirectoryPage,
  GroupDisplaySettingsSummaryView,
  GroupSearchFilters,
  GroupSummaryView,
  GroupsByRepFilters,
  IGroupReadRepository,
  PaginationParams,
} from '../../../application/queries/group-read.port';
import { GroupStatus } from '../../../domain/value-objects/group-status';
import { PartyRelationshipType } from '../../../domain/value-objects/party-relationship-type';
import { PrismaService } from '../../../infrastructure/prisma/prisma.service';
import { TenantContext } from '../../../infrastructure/tenant/tenant-context';

type PrismaGroupWithDisplaySettings = PrismaGroup & { displaySettings: PrismaGroupDisplaySettings | null };

function toSummaryView(row: PrismaGroup): GroupSummaryView {
  return {
    groupId: row.id,
    groupName: row.groupName,
    groupCode: row.groupCode,
    type: row.type,
    status: row.status as GroupStatus,
    createdAt: row.createdAt,
  };
}

function toDisplaySettingsSummary(
  row: PrismaGroupDisplaySettings | null,
): GroupDisplaySettingsSummaryView | null {
  if (!row) {
    return null;
  }
  return {
    themeId: row.themeId,
    displayName: row.displayName,
    displayEmail: row.displayEmail,
    displayPhone: row.displayPhone,
    isDisplayAbout: row.isDisplayAbout,
    isDisplayEmail: row.isDisplayEmail,
    isDisplayPhone: row.isDisplayPhone,
    isNoAddCart: row.isNoAddCart,
    appointmentUrl: row.appointmentUrl,
  };
}

function toDetailView(row: PrismaGroupWithDisplaySettings): GroupDetailView {
  return {
    ...toSummaryView(row),
    taxId: row.taxId,
    industry: row.industry,
    contactFirstName: row.contactFirstName,
    contactLastName: row.contactLastName,
    contactEmail: row.contactEmail,
    contactPhone: row.contactPhone,
    contactFax: row.contactFax,
    logoUrl: row.logoUrl,
    logoUploadedAt: row.logoUploadedAt,
    coverPhotoUrl: row.coverPhotoUrl,
    coverPhotoUploadedAt: row.coverPhotoUploadedAt,
    displaySettings: toDisplaySettingsSummary(row.displaySettings),
    updatedAt: row.updatedAt,
  };
}

function buildSearchWhere(filters: GroupSearchFilters): Prisma.GroupWhereInput {
  const where: Prisma.GroupWhereInput = {};

  if (filters.search !== undefined) {
    where.OR = [
      { groupName: { contains: filters.search, mode: 'insensitive' } },
      { groupCode: { contains: filters.search, mode: 'insensitive' } },
    ];
  }

  if (filters.type !== undefined) {
    where.type = filters.type;
  }

  // An explicit `status` filter always wins; `isPendingSubmission` (see
  // group-read.port.ts) only applies when no explicit status was requested.
  if (filters.status !== undefined) {
    where.status = filters.status as Prisma.EnumGroupStatusFilter['equals'];
  } else if (filters.isPendingSubmission !== undefined) {
    where.status = filters.isPendingSubmission
      ? GroupStatus.PENDING
      : ({ not: GroupStatus.PENDING } as Prisma.EnumGroupStatusFilter);
  }

  return where;
}

const DIRECTORY_WHERE: Prisma.GroupWhereInput = {
  status: { not: 'SOFT_DELETED' as Prisma.EnumGroupStatusFilter['equals'] },
};

export class PrismaGroupReadRepository implements IGroupReadRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findById(groupId: string): Promise<GroupDetailView | null> {
    return this.prisma.withTenantTransaction(TenantContext.get(), async (tx) => {
      const row = await tx.group.findUnique({
        where: { id: groupId },
        include: { displaySettings: true },
      });
      return row ? toDetailView(row) : null;
    });
  }

  async search(filters: GroupSearchFilters): Promise<GroupSummaryView[]> {
    return this.prisma.withTenantTransaction(TenantContext.get(), async (tx) => {
      const rows = await tx.group.findMany({
        where: buildSearchWhere(filters),
        orderBy: [{ groupName: 'asc' }],
      });
      return rows.map(toSummaryView);
    });
  }

  /**
   * Resolves the Rep -> Group set via the SERVICES_GROUP PartyRelationship
   * (rule 3: Group is not universal — a Rep with zero serviced Groups must
   * return an empty list, not error).
   */
  async findByRep(filters: GroupsByRepFilters): Promise<GroupSummaryView[]> {
    return this.prisma.withTenantTransaction(TenantContext.get(), async (tx) => {
      const relationships = await tx.partyRelationship.findMany({
        where: { repId: filters.repId, relationshipType: PartyRelationshipType.SERVICES_GROUP },
        select: { groupId: true },
      });

      const groupIds = relationships.map((r) => r.groupId);
      if (groupIds.length === 0) {
        return [];
      }

      const where: Prisma.GroupWhereInput = { id: { in: groupIds } };
      if (filters.groupName !== undefined) {
        where.groupName = { contains: filters.groupName, mode: 'insensitive' };
      }

      const rows = await tx.group.findMany({ where, orderBy: [{ groupName: 'asc' }] });
      return rows.map(toSummaryView);
    });
  }

  async findDirectory(
    pagination: PaginationParams,
    filters: GroupSearchFilters = {},
  ): Promise<GroupDirectoryPage> {
    const skip = (pagination.page - 1) * pagination.pageSize;
    const where: Prisma.GroupWhereInput = { ...DIRECTORY_WHERE, ...buildSearchWhere(filters) };
    return this.prisma.withTenantTransaction(TenantContext.get(), async (tx) => {
      const [rows, total] = await Promise.all([
        tx.group.findMany({
          where,
          orderBy: [{ groupName: 'asc' }],
          skip,
          take: pagination.pageSize,
        }),
        tx.group.count({ where }),
      ]);
      return {
        items: rows.map(toSummaryView),
        total,
        page: pagination.page,
        pageSize: pagination.pageSize,
      };
    });
  }
}
