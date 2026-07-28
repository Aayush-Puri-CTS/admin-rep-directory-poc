import { Group } from '../entities/group.entity';
import { GroupId } from '../value-objects/group-id.vo';

export const GROUP_REPOSITORY = Symbol('IGroupRepository');

export interface IGroupRepository {
  findById(id: GroupId): Promise<Group | null>;
  save(group: Group): Promise<void>;
}
