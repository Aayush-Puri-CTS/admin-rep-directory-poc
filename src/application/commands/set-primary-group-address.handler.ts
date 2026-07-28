import { IGroupRepository } from '../../domain/ports/group-repository.port';
import { GroupId } from '../../domain/value-objects/group-id.vo';

export interface SetPrimaryGroupAddressCommand {
  groupId: string;
  addressId: string;
}

export class SetPrimaryGroupAddressHandler {
  constructor(private readonly groupRepository: IGroupRepository) {}

  async execute(command: SetPrimaryGroupAddressCommand): Promise<void> {
    const group = await this.groupRepository.findById(GroupId.of(command.groupId));
    if (group === null) {
      throw new Error(`Group not found: ${command.groupId}`);
    }
    group.setPrimaryAddress(command.addressId);
    await this.groupRepository.save(group);
  }
}
