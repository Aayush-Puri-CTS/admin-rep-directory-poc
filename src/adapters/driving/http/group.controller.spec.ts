import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import * as request from 'supertest';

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
import { GroupAddressType } from '../../../domain/value-objects/group-address-type';
import { GroupStatus } from '../../../domain/value-objects/group-status';
import { GroupController } from './group.controller';

const noop = jest.fn().mockResolvedValue(undefined);

function buildProviders() {
  return [
    { provide: UpdateGroupDetailsHandler, useValue: { execute: noop } },
    { provide: AddGroupAddressHandler, useValue: { execute: noop } },
    { provide: DeleteGroupAddressHandler, useValue: { execute: noop } },
    { provide: SetPrimaryGroupAddressHandler, useValue: { execute: noop } },
    { provide: SaveGroupDisplaySettingsHandler, useValue: { execute: noop } },
    { provide: UpdateGroupDisplayThemeHandler, useValue: { execute: noop } },
    { provide: UpdateGroupLogoHandler, useValue: { execute: noop } },
    { provide: RemoveGroupLogoHandler, useValue: { execute: noop } },
    { provide: UpdateGroupCoverPhotoHandler, useValue: { execute: noop } },
    { provide: RemoveGroupCoverPhotoHandler, useValue: { execute: noop } },
    { provide: GetGroupDirectoryHandler, useValue: { execute: jest.fn().mockResolvedValue({ items: [], total: 0, page: 1, pageSize: 20 }) } },
    { provide: SearchGroupsHandler, useValue: { execute: jest.fn().mockResolvedValue([]) } },
    { provide: GetGroupsByRepHandler, useValue: { execute: jest.fn().mockResolvedValue([]) } },
    { provide: GetGroupByIdHandler, useValue: { execute: jest.fn() } },
    { provide: GetServicingRepByGroupHandler, useValue: { execute: jest.fn() } },
  ];
}

async function bootstrap(providers = buildProviders()): Promise<INestApplication> {
  const module = await Test.createTestingModule({
    controllers: [GroupController],
    providers,
  }).compile();
  const app = module.createNestApplication();
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
  await app.init();
  return app;
}

const VALID_GROUP_ID = 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11';

const VALID_GROUP_DETAILS = {
  groupName: 'Acme Corp',
  firstName: 'Jane',
  lastName: 'Smith',
  email: 'jane.smith@acme.com',
};

const VALID_ADDRESS = {
  type: GroupAddressType.MAILING,
  address1: '123 Main St',
  city: 'Springfield',
  state: 'IL',
  zip: '62704',
};

describe('GroupController', () => {
  let app: INestApplication;

  beforeEach(async () => {
    jest.clearAllMocks();
    app = await bootstrap();
  });

  afterEach(async () => app.close());

  // ─── PATCH /groups/:groupId ─────────────────────────────────────────────────

  describe('PATCH /groups/:groupId', () => {
    it('returns 204 on success', async () => {
      const res = await request(app.getHttpServer())
        .patch(`/groups/${VALID_GROUP_ID}`)
        .send(VALID_GROUP_DETAILS);
      expect(res.status).toBe(204);
    });

    it('returns 400 when groupName is missing', async () => {
      const res = await request(app.getHttpServer())
        .patch(`/groups/${VALID_GROUP_ID}`)
        .send({ firstName: 'Jane', lastName: 'Smith', email: 'jane.smith@acme.com' });
      expect(res.status).toBe(400);
    });

    it('returns 404 when handler throws a not-found error', async () => {
      const localApp = await bootstrap([
        { provide: UpdateGroupDetailsHandler, useValue: { execute: jest.fn().mockRejectedValue(new Error('Group not found: missing')) } },
        ...buildProviders().filter((p) => p.provide !== UpdateGroupDetailsHandler),
      ]);
      const res = await request(localApp.getHttpServer())
        .patch('/groups/missing')
        .send(VALID_GROUP_DETAILS);
      expect(res.status).toBe(404);
      await localApp.close();
    });
  });

  // ─── POST /groups/:groupId/addresses ────────────────────────────────────────

  describe('POST /groups/:groupId/addresses', () => {
    it('returns 201 with a server-generated addressId', async () => {
      const res = await request(app.getHttpServer())
        .post(`/groups/${VALID_GROUP_ID}/addresses`)
        .send(VALID_ADDRESS);
      expect(res.status).toBe(201);
      expect(res.body).toHaveProperty('addressId');
      expect(typeof res.body.addressId).toBe('string');
    });

    it('returns 400 for an invalid address type', async () => {
      const res = await request(app.getHttpServer())
        .post(`/groups/${VALID_GROUP_ID}/addresses`)
        .send({ ...VALID_ADDRESS, type: 'INVALID_TYPE' });
      expect(res.status).toBe(400);
    });
  });

  // ─── DELETE /groups/:groupId/addresses/:addressId ───────────────────────────

  describe('DELETE /groups/:groupId/addresses/:addressId', () => {
    it('returns 204 on success', async () => {
      const res = await request(app.getHttpServer()).delete(
        `/groups/${VALID_GROUP_ID}/addresses/addr-1`,
      );
      expect(res.status).toBe(204);
    });

    it('returns 404 when handler throws not-found', async () => {
      const localApp = await bootstrap([
        { provide: DeleteGroupAddressHandler, useValue: { execute: jest.fn().mockRejectedValue(new Error('Group not found: x')) } },
        ...buildProviders().filter((p) => p.provide !== DeleteGroupAddressHandler),
      ]);
      const res = await request(localApp.getHttpServer()).delete(
        '/groups/missing/addresses/addr-1',
      );
      expect(res.status).toBe(404);
      await localApp.close();
    });
  });

  // ─── PUT /groups/:groupId/addresses/:addressId/primary ──────────────────────

  describe('PUT /groups/:groupId/addresses/:addressId/primary', () => {
    it('returns 204 on success', async () => {
      const res = await request(app.getHttpServer()).put(
        `/groups/${VALID_GROUP_ID}/addresses/addr-1/primary`,
      );
      expect(res.status).toBe(204);
    });
  });

  // ─── PUT /groups/:groupId/display-settings ──────────────────────────────────

  describe('PUT /groups/:groupId/display-settings', () => {
    it('returns 200 on success', async () => {
      const res = await request(app.getHttpServer())
        .put(`/groups/${VALID_GROUP_ID}/display-settings`)
        .send({ themeId: 'theme-1' });
      expect(res.status).toBe(200);
    });

    it('returns 400 for an invalid boolean value', async () => {
      const res = await request(app.getHttpServer())
        .put(`/groups/${VALID_GROUP_ID}/display-settings`)
        .send({ isDisplayAbout: 'not-a-boolean' });
      expect(res.status).toBe(400);
    });
  });

  // ─── PATCH /groups/:groupId/display-settings/theme ──────────────────────────

  describe('PATCH /groups/:groupId/display-settings/theme', () => {
    it('returns 200 on success', async () => {
      const res = await request(app.getHttpServer())
        .patch(`/groups/${VALID_GROUP_ID}/display-settings/theme`)
        .send({ themeId: 'theme-2' });
      expect(res.status).toBe(200);
    });

    it('returns 400 when themeId is missing', async () => {
      const res = await request(app.getHttpServer())
        .patch(`/groups/${VALID_GROUP_ID}/display-settings/theme`)
        .send({});
      expect(res.status).toBe(400);
    });
  });

  // ─── PUT /groups/:groupId/logo & DELETE /groups/:groupId/logo ───────────────

  describe('PUT /groups/:groupId/logo', () => {
    it('returns 200 on success', async () => {
      const res = await request(app.getHttpServer())
        .put(`/groups/${VALID_GROUP_ID}/logo`)
        .send({ url: 'https://cdn.example.com/logo.png' });
      expect(res.status).toBe(200);
    });

    it('returns 400 for an invalid url', async () => {
      const res = await request(app.getHttpServer())
        .put(`/groups/${VALID_GROUP_ID}/logo`)
        .send({ url: 'not-a-url' });
      expect(res.status).toBe(400);
    });
  });

  describe('DELETE /groups/:groupId/logo', () => {
    it('returns 204 on success', async () => {
      const res = await request(app.getHttpServer()).delete(`/groups/${VALID_GROUP_ID}/logo`);
      expect(res.status).toBe(204);
    });
  });

  // ─── PUT /groups/:groupId/cover-photo & DELETE /groups/:groupId/cover-photo ─

  describe('PUT /groups/:groupId/cover-photo', () => {
    it('returns 200 on success', async () => {
      const res = await request(app.getHttpServer())
        .put(`/groups/${VALID_GROUP_ID}/cover-photo`)
        .send({ url: 'https://cdn.example.com/cover.png' });
      expect(res.status).toBe(200);
    });
  });

  describe('DELETE /groups/:groupId/cover-photo', () => {
    it('returns 204 on success', async () => {
      const res = await request(app.getHttpServer()).delete(
        `/groups/${VALID_GROUP_ID}/cover-photo`,
      );
      expect(res.status).toBe(204);
    });
  });

  // ─── GET /groups ─────────────────────────────────────────────────────────────

  describe('GET /groups', () => {
    it('returns 200 with a GroupDirectoryPage shape', async () => {
      const res = await request(app.getHttpServer()).get('/groups');
      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty('items');
      expect(res.body).toHaveProperty('total');
    });

    it('passes page and pageSize query params', async () => {
      const directoryHandler = { execute: jest.fn().mockResolvedValue({ items: [], total: 0, page: 2, pageSize: 10 }) };
      const localApp = await bootstrap([
        { provide: GetGroupDirectoryHandler, useValue: directoryHandler },
        ...buildProviders().filter((p) => p.provide !== GetGroupDirectoryHandler),
      ]);
      await request(localApp.getHttpServer()).get('/groups').query({ page: 2, pageSize: 10 });
      expect(directoryHandler.execute).toHaveBeenCalledWith(
        expect.objectContaining({ page: 2, pageSize: 10 }),
      );
      await localApp.close();
    });

    it('returns 400 for an invalid status filter', async () => {
      const res = await request(app.getHttpServer())
        .get('/groups')
        .query({ status: 'INVALID_STATUS' });
      expect(res.status).toBe(400);
    });
  });

  // ─── GET /groups/search ──────────────────────────────────────────────────────

  describe('GET /groups/search', () => {
    it('returns 200 with results', async () => {
      const res = await request(app.getHttpServer()).get('/groups/search');
      expect(res.status).toBe(200);
      expect(Array.isArray(res.body)).toBe(true);
    });

    it('passes status filter to the handler', async () => {
      const searchHandler = { execute: jest.fn().mockResolvedValue([]) };
      const localApp = await bootstrap([
        { provide: SearchGroupsHandler, useValue: searchHandler },
        ...buildProviders().filter((p) => p.provide !== SearchGroupsHandler),
      ]);
      await request(localApp.getHttpServer())
        .get('/groups/search')
        .query({ status: GroupStatus.ACTIVE });
      expect(searchHandler.execute).toHaveBeenCalledWith(
        expect.objectContaining({ status: GroupStatus.ACTIVE }),
      );
      await localApp.close();
    });
  });

  // ─── GET /groups/by-rep ──────────────────────────────────────────────────────

  describe('GET /groups/by-rep', () => {
    it('returns 200 with groups list, mapping agentId -> repId', async () => {
      const byRepHandler = { execute: jest.fn().mockResolvedValue([]) };
      const localApp = await bootstrap([
        { provide: GetGroupsByRepHandler, useValue: byRepHandler },
        ...buildProviders().filter((p) => p.provide !== GetGroupsByRepHandler),
      ]);
      const res = await request(localApp.getHttpServer())
        .get('/groups/by-rep')
        .query({ agentId: 'rep-1' });
      expect(res.status).toBe(200);
      expect(byRepHandler.execute).toHaveBeenCalledWith(
        expect.objectContaining({ repId: 'rep-1' }),
      );
      await localApp.close();
    });

    it('returns 400 when agentId is missing', async () => {
      const res = await request(app.getHttpServer()).get('/groups/by-rep');
      expect(res.status).toBe(400);
    });
  });

  // ─── GET /groups/:groupId ────────────────────────────────────────────────────

  describe('GET /groups/:groupId', () => {
    it('returns 200 with the group when found', async () => {
      const view = { groupId: VALID_GROUP_ID, groupName: 'Acme Corp', status: GroupStatus.ACTIVE };
      const localApp = await bootstrap([
        { provide: GetGroupByIdHandler, useValue: { execute: jest.fn().mockResolvedValue(view) } },
        ...buildProviders().filter((p) => p.provide !== GetGroupByIdHandler),
      ]);
      const res = await request(localApp.getHttpServer()).get(`/groups/${VALID_GROUP_ID}`);
      expect(res.status).toBe(200);
      expect(res.body.groupId).toBe(VALID_GROUP_ID);
      await localApp.close();
    });

    it('returns 404 when the group does not exist', async () => {
      const localApp = await bootstrap([
        { provide: GetGroupByIdHandler, useValue: { execute: jest.fn().mockResolvedValue(null) } },
        ...buildProviders().filter((p) => p.provide !== GetGroupByIdHandler),
      ]);
      const res = await request(localApp.getHttpServer()).get('/groups/group-missing');
      expect(res.status).toBe(404);
      await localApp.close();
    });
  });

  // ─── GET /groups/:groupId/servicing-rep ──────────────────────────────────────

  describe('GET /groups/:groupId/servicing-rep', () => {
    it('returns 200 with the servicing rep view when found', async () => {
      const view = { repId: 'rep-1', relationshipType: 'SERVICES_GROUP', startDate: new Date(), endDate: null };
      const localApp = await bootstrap([
        { provide: GetServicingRepByGroupHandler, useValue: { execute: jest.fn().mockResolvedValue(view) } },
        ...buildProviders().filter((p) => p.provide !== GetServicingRepByGroupHandler),
      ]);
      const res = await request(localApp.getHttpServer()).get(
        `/groups/${VALID_GROUP_ID}/servicing-rep`,
      );
      expect(res.status).toBe(200);
      expect(res.body.repId).toBe('rep-1');
      await localApp.close();
    });

    it('returns 404 when no servicing rep relationship exists', async () => {
      const localApp = await bootstrap([
        { provide: GetServicingRepByGroupHandler, useValue: { execute: jest.fn().mockResolvedValue(null) } },
        ...buildProviders().filter((p) => p.provide !== GetServicingRepByGroupHandler),
      ]);
      const res = await request(localApp.getHttpServer()).get(
        '/groups/group-missing/servicing-rep',
      );
      expect(res.status).toBe(404);
      await localApp.close();
    });
  });
});
