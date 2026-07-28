import { IGroupRepository } from '../../domain/ports/group-repository.port';
import { GroupId } from '../../domain/value-objects/group-id.vo';

export interface DeleteGroupAddressCommand {
  groupId: string;
  addressId: string;
}

export class DeleteGroupAddressHandler {
  constructor(private readonly groupRepository: IGroupRepository) {}

  async execute(command: DeleteGroupAddressCommand): Promise<void> {
    const group = await this.groupRepository.findById(GroupId.of(command.groupId));
    if (group === null) {
      throw new Error(`Group not found: ${command.groupId}`);
    }
    group.deleteAddress(command.addressId);
    await this.groupRepository.save(group);
  }
}
