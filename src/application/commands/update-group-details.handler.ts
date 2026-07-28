import { IGroupRepository } from '../../domain/ports/group-repository.port';
import { GroupContact } from '../../domain/value-objects/group-contact.vo';
import { GroupId } from '../../domain/value-objects/group-id.vo';
import { GroupProfile } from '../../domain/value-objects/group-profile.vo';

export interface UpdateGroupDetailsCommand {
  groupId: string;
  groupName: string;
  groupCode?: string;
  taxId?: string;
  industry?: string;
  type?: string;
  firstName: string;
  lastName: string;
  email: string;
  phone?: string;
  fax?: string;
}

export class UpdateGroupDetailsHandler {
  constructor(private readonly groupRepository: IGroupRepository) {}

  async execute(command: UpdateGroupDetailsCommand): Promise<void> {
    const group = await this.groupRepository.findById(GroupId.of(command.groupId));
    if (group === null) {
      throw new Error(`Group not found: ${command.groupId}`);
    }
    group.updateDetails(
      GroupProfile.create({
        groupName: command.groupName,
        groupCode: command.groupCode,
        taxId: command.taxId,
        industry: command.industry,
        type: command.type,
      }),
      GroupContact.create({
        firstName: command.firstName,
        lastName: command.lastName,
        email: command.email,
        phone: command.phone,
        fax: command.fax,
      }),
    );
    await this.groupRepository.save(group);
  }
}
