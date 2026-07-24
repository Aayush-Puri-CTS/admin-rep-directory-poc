import { Group } from '../../domain/entities/group.entity';
import { IGroupRepository } from '../../domain/ports/group-repository.port';
import { GroupContact } from '../../domain/value-objects/group-contact.vo';
import { GroupId } from '../../domain/value-objects/group-id.vo';
import { GroupProfile } from '../../domain/value-objects/group-profile.vo';
import {
  RemoveGroupCoverPhotoCommand,
  RemoveGroupCoverPhotoHandler,
} from './remove-group-cover-photo.handler';

function makeGroup(): Group {
  const group = Group.create({
    id: GroupId.of('group-1'),
    profile: GroupProfile.create({ groupName: 'Acme Employer' }),
    contact: GroupContact.create({ firstName: 'Alice', lastName: 'Smith', email: 'alice@example.com' }),
  });
  group.updateCoverPhoto('s3://bucket/cover.png');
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

const command: RemoveGroupCoverPhotoCommand = { groupId: 'group-1' };

describe('RemoveGroupCoverPhotoHandler', () => {
  it('clears coverPhotoUrl and coverPhotoUploadedAt', async () => {
    const { repo, savedGroup } = makeRepo(makeGroup());
    await new RemoveGroupCoverPhotoHandler(repo).execute(command);
    expect(savedGroup().coverPhotoUrl).toBeNull();
    expect(savedGroup().coverPhotoUploadedAt).toBeNull();
  });

  it('accumulates a GroupCoverPhotoRemoved event', async () => {
    const { repo, savedGroup } = makeRepo(makeGroup());
    await new RemoveGroupCoverPhotoHandler(repo).execute(command);
    expect(savedGroup().domainEvents.map((e) => e.type)).toContain('GroupCoverPhotoRemoved');
  });

  it('throws when group is not found', async () => {
    const { repo } = makeRepo(null);
    await expect(new RemoveGroupCoverPhotoHandler(repo).execute(command)).rejects.toThrow(
      'Group not found: group-1',
    );
  });
});
