import { GetGroupDirectoryHandler } from './get-group-directory.handler';
import { GroupDirectoryPage, GroupSummaryView, IGroupReadRepository } from './group-read.port';
import { GroupStatus } from '../../domain/value-objects/group-status';

function makeRepo(page: Partial<GroupDirectoryPage> = {}) {
  const defaultPage: GroupDirectoryPage = {
    items: [],
    total: 0,
    page: 1,
    pageSize: 20,
    ...page,
  };
  return {
    findById: jest.fn(),
    search: jest.fn(),
    findByRep: jest.fn(),
    findDirectory: jest.fn().mockResolvedValue(defaultPage),
  } as unknown as IGroupReadRepository;
}

function makeSummaryView(overrides: Partial<GroupSummaryView> = {}): GroupSummaryView {
  return {
    groupId: 'group-1',
    groupName: 'Acme Co',
    groupCode: null,
    type: null,
    status: GroupStatus.ACTIVE,
    createdAt: new Date('2025-01-01'),
    ...overrides,
  };
}

describe('GetGroupDirectoryHandler', () => {
  it('uses page 1 and pageSize 20 by default', async () => {
    const repo = makeRepo();
    await new GetGroupDirectoryHandler(repo).execute({});
    expect(repo.findDirectory).toHaveBeenCalledWith({ page: 1, pageSize: 20 }, {});
  });

  it('forwards explicit page and pageSize to the repository', async () => {
    const repo = makeRepo();
    await new GetGroupDirectoryHandler(repo).execute({ page: 3, pageSize: 50 });
    expect(repo.findDirectory).toHaveBeenCalledWith({ page: 3, pageSize: 50 }, {});
  });

  it('caps pageSize at 100', async () => {
    const repo = makeRepo();
    await new GetGroupDirectoryHandler(repo).execute({ pageSize: 999 });
    expect(repo.findDirectory).toHaveBeenCalledWith(
      expect.objectContaining({ pageSize: 100 }),
      {},
    );
  });

  it('returns the paginated page from the repository', async () => {
    const items = [makeSummaryView()];
    const repo = makeRepo({ items, total: 1, page: 1, pageSize: 20 });
    const result = await new GetGroupDirectoryHandler(repo).execute({});
    expect(result.items).toHaveLength(1);
    expect(result.total).toBe(1);
  });

  it('accepts a custom query without mutating unspecified defaults', async () => {
    const repo = makeRepo();
    await new GetGroupDirectoryHandler(repo).execute({ page: 2 });
    expect(repo.findDirectory).toHaveBeenCalledWith({ page: 2, pageSize: 20 }, {});
  });

  it('passes search, status, type, and isPendingSubmission filters through', async () => {
    const repo = makeRepo();
    await new GetGroupDirectoryHandler(repo).execute({
      search: 'Acme',
      status: GroupStatus.ACTIVE,
      type: 'EMPLOYER',
      isPendingSubmission: true,
    });
    expect(repo.findDirectory).toHaveBeenCalledWith(
      { page: 1, pageSize: 20 },
      { search: 'Acme', status: GroupStatus.ACTIVE, type: 'EMPLOYER', isPendingSubmission: true },
    );
  });
});
