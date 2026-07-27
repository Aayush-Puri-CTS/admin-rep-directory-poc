import { SearchGroupsHandler, SearchGroupsQuery } from './search-groups.handler';
import { GroupSummaryView, IGroupReadRepository } from './group-read.port';
import { GroupStatus } from '../../domain/value-objects/group-status';

function makeRepo(results: GroupSummaryView[] = []) {
  return {
    findById: jest.fn(),
    search: jest.fn().mockResolvedValue(results),
    findByRep: jest.fn(),
    findDirectory: jest.fn(),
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

describe('SearchGroupsHandler', () => {
  it('passes all provided filters to the repository', async () => {
    const repo = makeRepo();
    const query: SearchGroupsQuery = {
      search: 'Acme',
      status: GroupStatus.ACTIVE,
      type: 'EMPLOYER',
      isPendingSubmission: false,
    };
    await new SearchGroupsHandler(repo).execute(query);
    expect(repo.search).toHaveBeenCalledWith(query);
  });

  it('passes empty filters when no filters are provided', async () => {
    const repo = makeRepo();
    await new SearchGroupsHandler(repo).execute({});
    expect(repo.search).toHaveBeenCalledWith({});
  });

  it('returns the list of matching groups', async () => {
    const views = [makeSummaryView({ groupId: 'group-1' }), makeSummaryView({ groupId: 'group-2' })];
    const result = await new SearchGroupsHandler(makeRepo(views)).execute({});
    expect(result).toHaveLength(2);
    expect(result[0].groupId).toBe('group-1');
  });

  it('returns an empty array when no groups match', async () => {
    const result = await new SearchGroupsHandler(makeRepo([])).execute({ search: 'Nobody' });
    expect(result).toEqual([]);
  });

  it('supports filtering by status only', async () => {
    const repo = makeRepo();
    await new SearchGroupsHandler(repo).execute({ status: GroupStatus.SUSPENDED });
    expect(repo.search).toHaveBeenCalledWith({ status: GroupStatus.SUSPENDED });
  });

  it('supports filtering by type only', async () => {
    const repo = makeRepo();
    await new SearchGroupsHandler(repo).execute({ type: 'EMPLOYER' });
    expect(repo.search).toHaveBeenCalledWith({ type: 'EMPLOYER' });
  });

  it('supports filtering by isPendingSubmission only', async () => {
    const repo = makeRepo();
    await new SearchGroupsHandler(repo).execute({ isPendingSubmission: true });
    expect(repo.search).toHaveBeenCalledWith({ isPendingSubmission: true });
  });
});
