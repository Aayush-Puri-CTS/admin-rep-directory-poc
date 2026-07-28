import { Group } from '../../domain/entities/group.entity';
import { IGroupRepository } from '../../domain/ports/group-repository.port';
import { GroupAddress } from '../../domain/value-objects/group-address.vo';
import { GroupAddressType } from '../../domain/value-objects/group-address-type';
import { GroupContact } from '../../domain/value-objects/group-contact.vo';
import { GroupId } from '../../domain/value-objects/group-id.vo';
import { GroupProfile } from '../../domain/value-objects/group-profile.vo';
import { DeleteGroupAddressCommand, DeleteGroupAddressHandler } from './delete-group-address.handler';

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

const command: DeleteGroupAddressCommand = {
  groupId: 'group-1',
  addressId: 'addr-1',
};

describe('DeleteGroupAddressHandler', () => {
  it('removes the address and saves the group', async () => {
    const { repo, savedGroup } = makeRepo(makeGroup());
    await new DeleteGroupAddressHandler(repo).execute(command);
    expect(savedGroup().addresses).toHaveLength(0);
  });

  it('accumulates a GroupAddressDeleted event', async () => {
    const { repo, savedGroup } = makeRepo(makeGroup());
    await new DeleteGroupAddressHandler(repo).execute(command);
    const evt = savedGroup().domainEvents.find((e) => e.type === 'GroupAddressDeleted');
    expect(evt?.payload?.addressId).toBe('addr-1');
  });

  it('throws when group is not found', async () => {
    const { repo } = makeRepo(null);
    await expect(new DeleteGroupAddressHandler(repo).execute(command)).rejects.toThrow(
      'Group not found: group-1',
    );
  });

  it('throws when address is not found', async () => {
    const { repo } = makeRepo(makeGroup());
    await expect(
      new DeleteGroupAddressHandler(repo).execute({ ...command, addressId: 'missing' }),
    ).rejects.toThrow('Address not found: missing');
  });
});
