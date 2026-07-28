import { IGroupRepository } from '../../domain/ports/group-repository.port';
import { GroupAddress } from '../../domain/value-objects/group-address.vo';
import { GroupAddressType } from '../../domain/value-objects/group-address-type';
import { GroupId } from '../../domain/value-objects/group-id.vo';

export interface AddGroupAddressCommand {
  groupId: string;
  addressId: string;
  type: GroupAddressType;
  address1: string;
  address2?: string;
  city: string;
  state: string;
  zip: string;
  isPrimary?: boolean;
  uspsVerified?: boolean;
}

export class AddGroupAddressHandler {
  constructor(private readonly groupRepository: IGroupRepository) {}

  async execute(command: AddGroupAddressCommand): Promise<void> {
    const group = await this.groupRepository.findById(GroupId.of(command.groupId));
    if (group === null) {
      throw new Error(`Group not found: ${command.groupId}`);
    }
    group.addAddress(
      GroupAddress.create({
        id: command.addressId,
        type: command.type,
        address1: command.address1,
        address2: command.address2,
        city: command.city,
        state: command.state,
        zip: command.zip,
        isPrimary: command.isPrimary,
        uspsVerified: command.uspsVerified,
      }),
    );
    await this.groupRepository.save(group);
  }
}
