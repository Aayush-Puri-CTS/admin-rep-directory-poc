import { IGroupRepository } from '../../domain/ports/group-repository.port';
import { GroupId } from '../../domain/value-objects/group-id.vo';

export interface RemoveGroupLogoCommand {
  groupId: string;
}

export class RemoveGroupLogoHandler {
  constructor(private readonly groupRepository: IGroupRepository) {}

  async execute(command: RemoveGroupLogoCommand): Promise<void> {
    const group = await this.groupRepository.findById(GroupId.of(command.groupId));
    if (group === null) {
      throw new Error(`Group not found: ${command.groupId}`);
    }
    group.removeLogo();
    await this.groupRepository.save(group);
  }
}
