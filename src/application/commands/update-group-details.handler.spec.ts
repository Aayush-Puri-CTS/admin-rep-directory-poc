import { Group } from '../../domain/entities/group.entity';
import { IGroupRepository } from '../../domain/ports/group-repository.port';
import { GroupContact } from '../../domain/value-objects/group-contact.vo';
import { GroupId } from '../../domain/value-objects/group-id.vo';
import { GroupProfile } from '../../domain/value-objects/group-profile.vo';
import { UpdateGroupDetailsCommand, UpdateGroupDetailsHandler } from './update-group-details.handler';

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

const command: UpdateGroupDetailsCommand = {
  groupId: 'group-1',
  groupName: 'New Name Inc',
  firstName: 'Bob',
  lastName: 'Jones',
  email: 'bob@example.com',
};

describe('UpdateGroupDetailsHandler', () => {
  it('updates profile and contact and saves the group', async () => {
    const { repo, savedGroup } = makeRepo(makeGroup());
    await new UpdateGroupDetailsHandler(repo).execute(command);
    expect(savedGroup().profile.groupName).toBe('New Name Inc');
    expect(savedGroup().contact.firstName).toBe('Bob');
    expect(savedGroup().contact.email).toBe('bob@example.com');
  });

  it('accumulates GroupProfileUpdated and GroupContactUpdated events', async () => {
    const { repo, savedGroup } = makeRepo(makeGroup());
    await new UpdateGroupDetailsHandler(repo).execute(command);
    const types = savedGroup().domainEvents.map((e) => e.type);
    expect(types).toContain('GroupProfileUpdated');
    expect(types).toContain('GroupContactUpdated');
  });

  it('throws when group is not found', async () => {
    const { repo } = makeRepo(null);
    await expect(new UpdateGroupDetailsHandler(repo).execute(command)).rejects.toThrow(
      'Group not found: group-1',
    );
  });

  it('propagates domain validation errors (empty groupName)', async () => {
    const { repo } = makeRepo(makeGroup());
    await expect(
      new UpdateGroupDetailsHandler(repo).execute({ ...command, groupName: '' }),
    ).rejects.toThrow('groupName is required');
  });
});
