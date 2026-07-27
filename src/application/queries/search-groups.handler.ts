import { GroupStatus } from '../../domain/value-objects/group-status';
import { GroupSummaryView, IGroupReadRepository } from './group-read.port';

export interface SearchGroupsQuery {
  search?: string;
  status?: GroupStatus;
  type?: string;
  isPendingSubmission?: boolean;
}

export class SearchGroupsHandler {
  constructor(private readonly groupReadRepository: IGroupReadRepository) {}

  async execute(query: SearchGroupsQuery): Promise<GroupSummaryView[]> {
    return this.groupReadRepository.search(query);
  }
}
