import { GroupDetailView, IGroupReadRepository } from './group-read.port';

export interface GetGroupByIdQuery {
  groupId: string;
}

export class GetGroupByIdHandler {
  constructor(private readonly groupReadRepository: IGroupReadRepository) {}

  async execute(query: GetGroupByIdQuery): Promise<GroupDetailView | null> {
    return this.groupReadRepository.findById(query.groupId);
  }
}
