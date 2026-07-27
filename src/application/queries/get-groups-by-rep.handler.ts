import { GroupSummaryView, IGroupReadRepository } from './group-read.port';

/** "Get Group By Rep" (docs/reference/group-directory-matrix-extract.csv): agent_id -> repId. */
export interface GetGroupsByRepQuery {
  repId: string;
  groupName?: string;
  // DEFERRED: size (member count) needs the Member model — see docs/specs/group-phase.md Task 3 Part B
}

export class GetGroupsByRepHandler {
  constructor(private readonly groupReadRepository: IGroupReadRepository) {}

  async execute(query: GetGroupsByRepQuery): Promise<GroupSummaryView[]> {
    return this.groupReadRepository.findByRep(query);
  }
}
