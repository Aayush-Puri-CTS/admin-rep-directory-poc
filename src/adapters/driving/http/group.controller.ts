import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  NotFoundException,
  Param,
  Patch,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import {
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { randomUUID } from 'crypto';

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

import { AddGroupAddressBodyDto } from './dtos/group/add-group-address.body.dto';
import { GroupDirectoryQueryDto } from './dtos/group/group-directory.query.dto';
import { GroupsByRepQueryDto } from './dtos/group/groups-by-rep.query.dto';
import { SaveGroupDisplaySettingsBodyDto } from './dtos/group/save-group-display-settings.body.dto';
import { SearchGroupsQueryDto } from './dtos/group/search-groups.query.dto';
import { UpdateCoverPhotoBodyDto } from './dtos/group/update-cover-photo.body.dto';
import { UpdateDisplayThemeBodyDto } from './dtos/group/update-display-theme.body.dto';
import { UpdateGroupDetailsBodyDto } from './dtos/group/update-group-details.body.dto';
import { UpdateLogoBodyDto } from './dtos/group/update-logo.body.dto';

@ApiTags('Groups')
@Controller('groups')
export class GroupController {
  constructor(
    private readonly updateGroupDetailsHandler: UpdateGroupDetailsHandler,
    private readonly addGroupAddressHandler: AddGroupAddressHandler,
    private readonly deleteGroupAddressHandler: DeleteGroupAddressHandler,
    private readonly setPrimaryGroupAddressHandler: SetPrimaryGroupAddressHandler,
    private readonly saveGroupDisplaySettingsHandler: SaveGroupDisplaySettingsHandler,
    private readonly updateGroupDisplayThemeHandler: UpdateGroupDisplayThemeHandler,
    private readonly updateGroupLogoHandler: UpdateGroupLogoHandler,
    private readonly removeGroupLogoHandler: RemoveGroupLogoHandler,
    private readonly updateGroupCoverPhotoHandler: UpdateGroupCoverPhotoHandler,
    private readonly removeGroupCoverPhotoHandler: RemoveGroupCoverPhotoHandler,
    private readonly getGroupDirectoryHandler: GetGroupDirectoryHandler,
    private readonly searchGroupsHandler: SearchGroupsHandler,
    private readonly getGroupsByRepHandler: GetGroupsByRepHandler,
    private readonly getGroupByIdHandler: GetGroupByIdHandler,
    private readonly getServicingRepByGroupHandler: GetServicingRepByGroupHandler,
  ) {}

  // Declared before :groupId to prevent "search"/"by-rep" being matched as a path param
  @Get('search')
  @ApiOperation({ summary: 'Search / filter Groups', description: 'All filters are optional and AND-combined' })
  @ApiResponse({ status: 200, description: 'Matching Groups' })
  @ApiResponse({ status: 400, description: 'Invalid filter value' })
  async searchGroups(@Query() query: SearchGroupsQueryDto) {
    return this.searchGroupsHandler.execute(query);
  }

  @Get('by-rep')
  @ApiOperation({ summary: 'Get Groups serviced by a Rep' })
  @ApiResponse({ status: 200, description: 'List of Groups' })
  @ApiResponse({ status: 400, description: 'Missing/invalid agentId' })
  async getGroupsByRep(@Query() query: GroupsByRepQueryDto) {
    return this.getGroupsByRepHandler.execute({
      repId: query.agentId,
      groupName: query.groupName,
    });
  }

  @Get()
  @ApiOperation({ summary: 'Paginated Group directory', description: 'Lists Groups; defaults to page 1, page size 20' })
  @ApiResponse({ status: 200, description: 'Directory page' })
  @ApiResponse({ status: 400, description: 'Invalid pagination params' })
  async getDirectory(@Query() query: GroupDirectoryQueryDto) {
    return this.getGroupDirectoryHandler.execute(query);
  }

  @Get(':groupId')
  @ApiOperation({ summary: 'Get a Group by ID' })
  @ApiParam({ name: 'groupId', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Group detail view' })
  @ApiResponse({ status: 404, description: 'Group not found' })
  async getGroupById(@Param('groupId') groupId: string) {
    const group = await this.getGroupByIdHandler.execute({ groupId });
    if (group === null) throw new NotFoundException(`Group ${groupId} not found`);
    return group;
  }

  @Get(':groupId/servicing-rep')
  @ApiOperation({ summary: 'Get the Rep servicing a Group' })
  @ApiParam({ name: 'groupId', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Servicing Rep relationship' })
  @ApiResponse({ status: 404, description: 'No servicing Rep relationship found for this Group' })
  async getServicingRep(@Param('groupId') groupId: string) {
    const view = await this.getServicingRepByGroupHandler.execute({ groupId });
    if (view === null) {
      throw new NotFoundException(`No servicing Rep found for Group ${groupId}`);
    }
    return view;
  }

  @Patch(':groupId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Replace profile and contact details for a Group' })
  @ApiParam({ name: 'groupId', format: 'uuid' })
  @ApiResponse({ status: 204, description: 'Updated' })
  @ApiResponse({ status: 400, description: 'Validation error' })
  @ApiResponse({ status: 404, description: 'Group not found' })
  async updateGroupDetails(
    @Param('groupId') groupId: string,
    @Body() dto: UpdateGroupDetailsBodyDto,
  ): Promise<void> {
    await this.updateGroupDetailsHandler
      .execute({
        groupId,
        groupName: dto.groupName,
        groupCode: dto.groupCode,
        taxId: dto.taxId,
        industry: dto.industry,
        type: dto.type,
        firstName: dto.firstName,
        lastName: dto.lastName,
        email: dto.email,
        phone: dto.phone,
        fax: dto.fax,
      })
      .catch((err: unknown) => this.rethrowAsHttp(err));
  }

  @Post(':groupId/addresses')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Add an address to a Group' })
  @ApiParam({ name: 'groupId', format: 'uuid' })
  @ApiResponse({ status: 201, description: 'Address created', schema: { example: { addressId: 'uuid' } } })
  @ApiResponse({ status: 400, description: 'Validation error' })
  @ApiResponse({ status: 404, description: 'Group not found' })
  async addAddress(
    @Param('groupId') groupId: string,
    @Body() dto: AddGroupAddressBodyDto,
  ): Promise<{ addressId: string }> {
    const addressId = randomUUID();
    await this.addGroupAddressHandler
      .execute({
        groupId,
        addressId,
        type: dto.type,
        address1: dto.address1,
        address2: dto.address2,
        city: dto.city,
        state: dto.state,
        zip: dto.zip,
        isPrimary: dto.isPrimary,
        uspsVerified: dto.uspsVerified,
      })
      .catch((err: unknown) => this.rethrowAsHttp(err));
    return { addressId };
  }

  @Delete(':groupId/addresses/:addressId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Delete an address from a Group' })
  @ApiParam({ name: 'groupId', format: 'uuid' })
  @ApiParam({ name: 'addressId', format: 'uuid' })
  @ApiResponse({ status: 204, description: 'Deleted' })
  @ApiResponse({ status: 404, description: 'Group or Address not found' })
  async deleteAddress(
    @Param('groupId') groupId: string,
    @Param('addressId') addressId: string,
  ): Promise<void> {
    await this.deleteGroupAddressHandler
      .execute({ groupId, addressId })
      .catch((err: unknown) => this.rethrowAsHttp(err));
  }

  @Put(':groupId/addresses/:addressId/primary')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Set an address as the primary address for a Group' })
  @ApiParam({ name: 'groupId', format: 'uuid' })
  @ApiParam({ name: 'addressId', format: 'uuid' })
  @ApiResponse({ status: 204, description: 'Updated' })
  @ApiResponse({ status: 404, description: 'Group or Address not found' })
  async setPrimaryAddress(
    @Param('groupId') groupId: string,
    @Param('addressId') addressId: string,
  ): Promise<void> {
    await this.setPrimaryGroupAddressHandler
      .execute({ groupId, addressId })
      .catch((err: unknown) => this.rethrowAsHttp(err));
  }

  @Put(':groupId/display-settings')
  @ApiOperation({ summary: 'Replace display settings for a Group' })
  @ApiParam({ name: 'groupId', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Updated' })
  @ApiResponse({ status: 400, description: 'Validation error' })
  @ApiResponse({ status: 404, description: 'Group not found' })
  async saveDisplaySettings(
    @Param('groupId') groupId: string,
    @Body() dto: SaveGroupDisplaySettingsBodyDto,
  ): Promise<void> {
    await this.saveGroupDisplaySettingsHandler
      .execute({
        groupId,
        themeId: dto.themeId,
        displayName: dto.displayName,
        displayEmail: dto.displayEmail,
        displayPhone: dto.displayPhone,
        isDisplayAbout: dto.isDisplayAbout,
        isDisplayEmail: dto.isDisplayEmail,
        isDisplayPhone: dto.isDisplayPhone,
        isNoAddCart: dto.isNoAddCart,
        appointmentUrl: dto.appointmentUrl,
        skipValidationEmail: dto.skipValidationEmail,
      })
      .catch((err: unknown) => this.rethrowAsHttp(err));
  }

  @Patch(':groupId/display-settings/theme')
  @ApiOperation({ summary: 'Update only the theme on existing display settings' })
  @ApiParam({ name: 'groupId', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Updated' })
  @ApiResponse({ status: 400, description: 'Validation error, or no display settings saved yet' })
  @ApiResponse({ status: 404, description: 'Group not found' })
  async updateDisplayTheme(
    @Param('groupId') groupId: string,
    @Body() dto: UpdateDisplayThemeBodyDto,
  ): Promise<void> {
    await this.updateGroupDisplayThemeHandler
      .execute({ groupId, themeId: dto.themeId })
      .catch((err: unknown) => this.rethrowAsHttp(err));
  }

  @Put(':groupId/logo')
  @ApiOperation({ summary: 'Update the logo URL for a Group' })
  @ApiParam({ name: 'groupId', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Updated' })
  @ApiResponse({ status: 400, description: 'Validation error' })
  @ApiResponse({ status: 404, description: 'Group not found' })
  async updateLogo(
    @Param('groupId') groupId: string,
    @Body() dto: UpdateLogoBodyDto,
  ): Promise<void> {
    await this.updateGroupLogoHandler
      .execute({ groupId, url: dto.url })
      .catch((err: unknown) => this.rethrowAsHttp(err));
  }

  @Delete(':groupId/logo')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Remove the logo from a Group' })
  @ApiParam({ name: 'groupId', format: 'uuid' })
  @ApiResponse({ status: 204, description: 'Removed' })
  @ApiResponse({ status: 404, description: 'Group not found' })
  async removeLogo(@Param('groupId') groupId: string): Promise<void> {
    await this.removeGroupLogoHandler
      .execute({ groupId })
      .catch((err: unknown) => this.rethrowAsHttp(err));
  }

  @Put(':groupId/cover-photo')
  @ApiOperation({ summary: 'Update the cover photo URL for a Group' })
  @ApiParam({ name: 'groupId', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Updated' })
  @ApiResponse({ status: 400, description: 'Validation error' })
  @ApiResponse({ status: 404, description: 'Group not found' })
  async updateCoverPhoto(
    @Param('groupId') groupId: string,
    @Body() dto: UpdateCoverPhotoBodyDto,
  ): Promise<void> {
    await this.updateGroupCoverPhotoHandler
      .execute({ groupId, url: dto.url })
      .catch((err: unknown) => this.rethrowAsHttp(err));
  }

  @Delete(':groupId/cover-photo')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Remove the cover photo from a Group' })
  @ApiParam({ name: 'groupId', format: 'uuid' })
  @ApiResponse({ status: 204, description: 'Removed' })
  @ApiResponse({ status: 404, description: 'Group not found' })
  async removeCoverPhoto(@Param('groupId') groupId: string): Promise<void> {
    await this.removeGroupCoverPhotoHandler
      .execute({ groupId })
      .catch((err: unknown) => this.rethrowAsHttp(err));
  }

  private rethrowAsHttp(err: unknown): never {
    if (err instanceof Error && /not found/i.test(err.message)) {
      throw new NotFoundException(err.message);
    }
    throw err;
  }
}
