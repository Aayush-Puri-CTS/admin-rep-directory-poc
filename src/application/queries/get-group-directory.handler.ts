import {
  GroupDirectoryPage,
  GroupSearchFilters,
  IGroupReadRepository,
  PaginationParams,
} from './group-read.port';

export interface GetGroupDirectoryQuery extends GroupSearchFilters {
  page?: number;
  pageSize?: number;
}

const DEFAULT_PAGE = 1;
const DEFAULT_PAGE_SIZE = 20;
const MAX_PAGE_SIZE = 100;

export class GetGroupDirectoryHandler {
  constructor(private readonly groupReadRepository: IGroupReadRepository) {}

  async execute(query: GetGroupDirectoryQuery): Promise<GroupDirectoryPage> {
    const { page, pageSize, ...filters } = query;
    const pagination: PaginationParams = {
      page: page ?? DEFAULT_PAGE,
      pageSize: Math.min(pageSize ?? DEFAULT_PAGE_SIZE, MAX_PAGE_SIZE),
    };
    return this.groupReadRepository.findDirectory(pagination, filters);
  }
}
