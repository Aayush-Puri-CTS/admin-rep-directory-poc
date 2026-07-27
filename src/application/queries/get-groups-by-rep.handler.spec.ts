import { GetGroupsByRepHandler } from './get-groups-by-rep.handler';
import { GroupSummaryView, IGroupReadRepository } from './group-read.port';
import { GroupStatus } from '../../domain/value-objects/group-status';

function makeRepo(results: GroupSummaryView[] = []) {
  return {
    findById: jest.fn(),
    search: jest.fn(),
    findByRep: jest.fn().mockResolvedValue(results),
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

describe('GetGroupsByRepHandler', () => {
  it('calls findByRep with the repId (agent_id)', async () => {
    const repo = makeRepo([]);
    await new GetGroupsByRepHandler(repo).execute({ repId: 'rep-42' });
    expect(repo.findByRep).toHaveBeenCalledWith({ repId: 'rep-42' });
  });

  it('forwards the optional groupName filter', async () => {
    const repo = makeRepo([]);
    await new GetGroupsByRepHandler(repo).execute({ repId: 'rep-42', groupName: 'Acme' });
    expect(repo.findByRep).toHaveBeenCalledWith({ repId: 'rep-42', groupName: 'Acme' });
  });

  it('returns the groups serviced by the rep', async () => {
    const views = [makeSummaryView({ groupId: 'group-1' }), makeSummaryView({ groupId: 'group-2' })];
    const result = await new GetGroupsByRepHandler(makeRepo(views)).execute({ repId: 'rep-1' });
    expect(result).toHaveLength(2);
    expect(result.map((v) => v.groupId)).toEqual(['group-1', 'group-2']);
  });

  it('returns an empty array when the rep services no groups', async () => {
    const result = await new GetGroupsByRepHandler(makeRepo([])).execute({ repId: 'rep-1' });
    expect(result).toEqual([]);
  });
});
