import { GetGroupByIdHandler } from './get-group-by-id.handler';
import { GroupDetailView, IGroupReadRepository } from './group-read.port';
import { GroupStatus } from '../../domain/value-objects/group-status';

function makeRepo(result: GroupDetailView | null = null) {
  return {
    findById: jest.fn().mockResolvedValue(result),
    search: jest.fn(),
    findByRep: jest.fn(),
    findDirectory: jest.fn(),
  } as unknown as IGroupReadRepository;
}

function makeDetailView(overrides: Partial<GroupDetailView> = {}): GroupDetailView {
  return {
    groupId: 'group-1',
    groupName: 'Acme Co',
    groupCode: null,
    type: null,
    status: GroupStatus.ACTIVE,
    createdAt: new Date('2025-01-01'),
    taxId: null,
    industry: null,
    contactFirstName: 'Jane',
    contactLastName: 'Doe',
    contactEmail: 'jane@acme.com',
    contactPhone: null,
    contactFax: null,
    logoUrl: null,
    logoUploadedAt: null,
    coverPhotoUrl: null,
    coverPhotoUploadedAt: null,
    displaySettings: null,
    updatedAt: new Date('2025-01-01'),
    ...overrides,
  };
}

describe('GetGroupByIdHandler', () => {
  it('returns null when the group does not exist', async () => {
    const result = await new GetGroupByIdHandler(makeRepo(null)).execute({ groupId: 'group-1' });
    expect(result).toBeNull();
  });

  it('calls findById with the correct groupId', async () => {
    const repo = makeRepo(null);
    await new GetGroupByIdHandler(repo).execute({ groupId: 'group-42' });
    expect(repo.findById).toHaveBeenCalledWith('group-42');
  });

  it('returns the detail view when the group exists', async () => {
    const view = makeDetailView({ groupId: 'group-1', groupName: 'Acme Co' });
    const result = await new GetGroupByIdHandler(makeRepo(view)).execute({ groupId: 'group-1' });
    expect(result).toEqual(view);
  });

  it('surfaces display settings when present', async () => {
    const view = makeDetailView({
      displaySettings: {
        themeId: 'theme-1',
        displayName: 'Acme',
        displayEmail: null,
        displayPhone: null,
        isDisplayAbout: true,
        isDisplayEmail: true,
        isDisplayPhone: true,
        isNoAddCart: false,
        appointmentUrl: null,
      },
    });
    const result = await new GetGroupByIdHandler(makeRepo(view)).execute({ groupId: 'group-1' });
    expect(result?.displaySettings?.themeId).toBe('theme-1');
  });
});
