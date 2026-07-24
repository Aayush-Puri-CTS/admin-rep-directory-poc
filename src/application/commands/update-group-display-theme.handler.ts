import { IGroupRepository } from '../../domain/ports/group-repository.port';
import { GroupId } from '../../domain/value-objects/group-id.vo';

export interface UpdateGroupDisplayThemeCommand {
  groupId: string;
  themeId: string;
}

export class UpdateGroupDisplayThemeHandler {
  constructor(private readonly groupRepository: IGroupRepository) {}

  async execute(command: UpdateGroupDisplayThemeCommand): Promise<void> {
    const group = await this.groupRepository.findById(GroupId.of(command.groupId));
    if (group === null) {
      throw new Error(`Group not found: ${command.groupId}`);
    }
    group.updateDisplayTheme(command.themeId);
    await this.groupRepository.save(group);
  }
}
