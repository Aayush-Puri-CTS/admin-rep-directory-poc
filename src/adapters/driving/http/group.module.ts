import { Module } from '@nestjs/common';

import { AddGroupAddressHandler } from '../../../application/commands/add-group-address.handler';
import { DeleteGroupAddressHandler } from '../../../application/commands/delete-group-address.handler';
import { RemoveGroupCoverPhotoHandler } from '../../../application/commands/remove-group-cover-photo.handler';
import { RemoveGroupLogoHandler } from '../../../application/commands/remove-group-logo.handler';
import { SaveGroupDisplaySettingsHandler } from '../../../application/commands/save-group-display-settings.handler';
import { SetPrimaryGroupAddressHandler } from '../../../application/commands/set-primary-group-address.handler';
import { UpdateGroupCoverPhotoHandler } from '../../../application/commands/update-group-cover-photo.handler';
import { UpdateGroupDetailsHandler } from '../../../application/commands/update-group-details.handler';
import { UpdateGroupDisplayThemeHandler } from '../../../application/commands/update-group-display-theme.handler';
import { UpdateGroupLogoHandler } from '../../../application/commands/update-group-logo.handler';
import { GetGroupByIdHandler } from '../../../application/queries/get-group-by-id.handler';
import { GetGroupDirectoryHandler } from '../../../application/queries/get-group-directory.handler';
import { GetGroupsByRepHandler } from '../../../application/queries/get-groups-by-rep.handler';
import { GetServicingRepByGroupHandler } from '../../../application/queries/get-servicing-rep-by-group.handler';
import { SearchGroupsHandler } from '../../../application/queries/search-groups.handler';
import { PrismaGroupReadRepository } from '../../driven/prisma/group-read.repository';
import { PrismaGroupRepository } from '../../driven/prisma/group.repository';
import { PrismaPartyRelationshipRepository } from '../../driven/prisma/party-relationship.repository';
import { OutboxService } from '../../../infrastructure/outbox/outbox.service';
import { PrismaService } from '../../../infrastructure/prisma/prisma.service';
import { GroupController } from './group.controller';

@Module({
  controllers: [GroupController],
  providers: [
    OutboxService,
    {
      provide: UpdateGroupDetailsHandler,
      useFactory: (prisma: PrismaService, outbox: OutboxService) =>
        new UpdateGroupDetailsHandler(new PrismaGroupRepository(prisma, outbox)),
      inject: [PrismaService, OutboxService],
    },
    {
      provide: AddGroupAddressHandler,
      useFactory: (prisma: PrismaService, outbox: OutboxService) =>
        new AddGroupAddressHandler(new PrismaGroupRepository(prisma, outbox)),
      inject: [PrismaService, OutboxService],
    },
    {
      provide: DeleteGroupAddressHandler,
      useFactory: (prisma: PrismaService, outbox: OutboxService) =>
        new DeleteGroupAddressHandler(new PrismaGroupRepository(prisma, outbox)),
      inject: [PrismaService, OutboxService],
    },
    {
      provide: SetPrimaryGroupAddressHandler,
      useFactory: (prisma: PrismaService, outbox: OutboxService) =>
        new SetPrimaryGroupAddressHandler(new PrismaGroupRepository(prisma, outbox)),
      inject: [PrismaService, OutboxService],
    },
    {
      provide: SaveGroupDisplaySettingsHandler,
      useFactory: (prisma: PrismaService, outbox: OutboxService) =>
        new SaveGroupDisplaySettingsHandler(new PrismaGroupRepository(prisma, outbox)),
      inject: [PrismaService, OutboxService],
    },
    {
      provide: UpdateGroupDisplayThemeHandler,
      useFactory: (prisma: PrismaService, outbox: OutboxService) =>
        new UpdateGroupDisplayThemeHandler(new PrismaGroupRepository(prisma, outbox)),
      inject: [PrismaService, OutboxService],
    },
    {
      provide: UpdateGroupLogoHandler,
      useFactory: (prisma: PrismaService, outbox: OutboxService) =>
        new UpdateGroupLogoHandler(new PrismaGroupRepository(prisma, outbox)),
      inject: [PrismaService, OutboxService],
    },
    {
      provide: RemoveGroupLogoHandler,
      useFactory: (prisma: PrismaService, outbox: OutboxService) =>
        new RemoveGroupLogoHandler(new PrismaGroupRepository(prisma, outbox)),
      inject: [PrismaService, OutboxService],
    },
    {
      provide: UpdateGroupCoverPhotoHandler,
      useFactory: (prisma: PrismaService, outbox: OutboxService) =>
        new UpdateGroupCoverPhotoHandler(new PrismaGroupRepository(prisma, outbox)),
      inject: [PrismaService, OutboxService],
    },
    {
      provide: RemoveGroupCoverPhotoHandler,
      useFactory: (prisma: PrismaService, outbox: OutboxService) =>
        new RemoveGroupCoverPhotoHandler(new PrismaGroupRepository(prisma, outbox)),
      inject: [PrismaService, OutboxService],
    },
    {
      provide: GetGroupByIdHandler,
      useFactory: (prisma: PrismaService) =>
        new GetGroupByIdHandler(new PrismaGroupReadRepository(prisma)),
      inject: [PrismaService],
    },
    {
      provide: SearchGroupsHandler,
      useFactory: (prisma: PrismaService) =>
        new SearchGroupsHandler(new PrismaGroupReadRepository(prisma)),
      inject: [PrismaService],
    },
    {
      provide: GetGroupDirectoryHandler,
      useFactory: (prisma: PrismaService) =>
        new GetGroupDirectoryHandler(new PrismaGroupReadRepository(prisma)),
      inject: [PrismaService],
    },
    {
      provide: GetGroupsByRepHandler,
      useFactory: (prisma: PrismaService) =>
        new GetGroupsByRepHandler(new PrismaGroupReadRepository(prisma)),
      inject: [PrismaService],
    },
    {
      provide: GetServicingRepByGroupHandler,
      useFactory: (prisma: PrismaService, outbox: OutboxService) =>
        new GetServicingRepByGroupHandler(
          new PrismaPartyRelationshipRepository(prisma, outbox),
        ),
      inject: [PrismaService, OutboxService],
    },
  ],
})
export class GroupModule {}
