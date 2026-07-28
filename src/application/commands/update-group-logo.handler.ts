import { IGroupRepository } from '../../domain/ports/group-repository.port';
import { GroupId } from '../../domain/value-objects/group-id.vo';

export interface UpdateGroupLogoCommand {
  groupId: string;
  url: string;
}

export class UpdateGroupLogoHandler {
  constructor(private readonly groupRepository: IGroupRepository) {}

  async execute(command: UpdateGroupLogoCommand): Promise<void> {
    const group = await this.groupRepository.findById(GroupId.of(command.groupId));
    if (group === null) {
      throw new Error(`Group not found: ${command.groupId}`);
    }
    group.updateLogo(command.url);
    await this.groupRepository.save(group);
  }
}
