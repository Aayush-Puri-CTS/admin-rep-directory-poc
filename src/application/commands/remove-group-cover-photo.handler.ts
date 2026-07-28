import { IGroupRepository } from '../../domain/ports/group-repository.port';
import { GroupId } from '../../domain/value-objects/group-id.vo';

export interface RemoveGroupCoverPhotoCommand {
  groupId: string;
}

export class RemoveGroupCoverPhotoHandler {
  constructor(private readonly groupRepository: IGroupRepository) {}

  async execute(command: RemoveGroupCoverPhotoCommand): Promise<void> {
    const group = await this.groupRepository.findById(GroupId.of(command.groupId));
    if (group === null) {
      throw new Error(`Group not found: ${command.groupId}`);
    }
    group.removeCoverPhoto();
    await this.groupRepository.save(group);
  }
}
