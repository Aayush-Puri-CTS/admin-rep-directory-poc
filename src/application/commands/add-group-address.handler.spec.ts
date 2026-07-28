import { Group } from '../../domain/entities/group.entity';
import { IGroupRepository } from '../../domain/ports/group-repository.port';
import { GroupAddressType } from '../../domain/value-objects/group-address-type';
import { GroupContact } from '../../domain/value-objects/group-contact.vo';
import { GroupId } from '../../domain/value-objects/group-id.vo';
import { GroupProfile } from '../../domain/value-objects/group-profile.vo';
import { AddGroupAddressCommand, AddGroupAddressHandler } from './add-group-address.handler';

function makeGroup(): Group {
  return Group.create({
    id: GroupId.of('group-1'),
    profile: GroupProfile.create({ groupName: 'Acme Employer' }),
    contact: GroupContact.create({ firstName: 'Alice', lastName: 'Smith', email: 'alice@example.com' }),
  });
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

const command: AddGroupAddressCommand = {
  groupId: 'group-1',
  addressId: 'addr-1',
  type: GroupAddressType.MAILING,
  address1: '123 Main St',
  city: 'Springfield',
  state: 'IL',
  zip: '62701',
};

describe('AddGroupAddressHandler', () => {
  it('adds the address and saves the group', async () => {
    const { repo, savedGroup } = makeRepo(makeGroup());
    await new AddGroupAddressHandler(repo).execute(command);
    expect(savedGroup().addresses).toHaveLength(1);
    expect(savedGroup().addresses[0].id).toBe('addr-1');
    expect(savedGroup().addresses[0].address1).toBe('123 Main St');
  });

  it('accumulates a GroupAddressAdded event', async () => {
    const { repo, savedGroup } = makeRepo(makeGroup());
    await new AddGroupAddressHandler(repo).execute(command);
    const evt = savedGroup().domainEvents.find((e) => e.type === 'GroupAddressAdded');
    expect(evt?.payload?.addressId).toBe('addr-1');
  });

  it('throws when group is not found', async () => {
    const { repo } = makeRepo(null);
    await expect(new AddGroupAddressHandler(repo).execute(command)).rejects.toThrow(
      'Group not found: group-1',
    );
  });

  it('propagates domain validation errors (empty address1)', async () => {
    const { repo } = makeRepo(makeGroup());
    await expect(
      new AddGroupAddressHandler(repo).execute({ ...command, address1: '' }),
    ).rejects.toThrow('address1 is required');
  });
});
