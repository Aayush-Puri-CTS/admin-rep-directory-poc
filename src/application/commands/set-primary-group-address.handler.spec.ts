import { Group } from '../../domain/entities/group.entity';
import { IGroupRepository } from '../../domain/ports/group-repository.port';
import { GroupAddress } from '../../domain/value-objects/group-address.vo';
import { GroupAddressType } from '../../domain/value-objects/group-address-type';
import { GroupContact } from '../../domain/value-objects/group-contact.vo';
import { GroupId } from '../../domain/value-objects/group-id.vo';
import { GroupProfile } from '../../domain/value-objects/group-profile.vo';
import {
  SetPrimaryGroupAddressCommand,
  SetPrimaryGroupAddressHandler,
} from './set-primary-group-address.handler';

function makeGroup(): Group {
  const group = Group.create({
    id: GroupId.of('group-1'),
    profile: GroupProfile.create({ groupName: 'Acme Employer' }),
    contact: GroupContact.create({ firstName: 'Alice', lastName: 'Smith', email: 'alice@example.com' }),
  });
  group.addAddress(
    GroupAddress.create({
      id: 'addr-1',
      type: GroupAddressType.MAILING,
      address1: '123 Main St',
      city: 'Springfield',
      state: 'IL',
      zip: '62701',
      isPrimary: true,
    }),
  );
  group.addAddress(
    GroupAddress.create({
      id: 'addr-2',
      type: GroupAddressType.BILLING,
      address1: '456 Elm St',
      city: 'Springfield',
      state: 'IL',
      zip: '62701',
    }),
  );
  group.clearDomainEvents();
  return group;
}

function makeRepo(group: Group | null): { repo: IGroupRepository; savedGroup: () => Group } {
  let saved: Group;
  const repo: IGroupRepository = {
    findById: jest.fn<Promise<Group | null>, [GroupId]>().mockResolvedValue(group),
    save: jest.fn<Promise<void>, [Group]>().mockImplementation(async (g) => {
      saved = g;
    }),
  };
  return { repo, savedGroup: () => saved };
}

const command: SetPrimaryGroupAddressCommand = {
  groupId: 'group-1',
  addressId: 'addr-2',
};

describe('SetPrimaryGroupAddressHandler', () => {
  it('sets the target address as primary and unsets the previous primary', async () => {
    const { repo, savedGroup } = makeRepo(makeGroup());
    await new SetPrimaryGroupAddressHandler(repo).execute(command);
    const addresses = savedGroup().addresses;
    expect(addresses.find((a) => a.id === 'addr-2')?.isPrimary).toBe(true);
    expect(addresses.find((a) => a.id === 'addr-1')?.isPrimary).toBe(false);
  });

  it('accumulates a GroupPrimaryAddressSet event', async () => {
    const { repo, savedGroup } = makeRepo(makeGroup());
    await new SetPrimaryGroupAddressHandler(repo).execute(command);
    const evt = savedGroup().domainEvents.find((e) => e.type === 'GroupPrimaryAddressSet');
    expect(evt?.payload?.addressId).toBe('addr-2');
  });

  it('throws when group is not found', async () => {
    const { repo } = makeRepo(null);
    await expect(new SetPrimaryGroupAddressHandler(repo).execute(command)).rejects.toThrow(
      'Group not found: group-1',
    );
  });

  it('throws when address is not found', async () => {
    const { repo } = makeRepo(makeGroup());
    await expect(
      new SetPrimaryGroupAddressHandler(repo).execute({ ...command, addressId: 'missing' }),
    ).rejects.toThrow('Address not found: missing');
  });
});
