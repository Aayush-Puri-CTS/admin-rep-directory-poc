import { Group } from '../../domain/entities/group.entity';
import { IGroupRepository } from '../../domain/ports/group-repository.port';
import { GroupContact } from '../../domain/value-objects/group-contact.vo';
import { GroupId } from '../../domain/value-objects/group-id.vo';
import { GroupProfile } from '../../domain/value-objects/group-profile.vo';
import {
  UpdateGroupCoverPhotoCommand,
  UpdateGroupCoverPhotoHandler,
} from './update-group-cover-photo.handler';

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

const command: UpdateGroupCoverPhotoCommand = {
  groupId: 'group-1',
  url: 's3://bucket/cover.png',
};

describe('UpdateGroupCoverPhotoHandler', () => {
  it('sets coverPhotoUrl and coverPhotoUploadedAt', async () => {
    const { repo, savedGroup } = makeRepo(makeGroup());
    await new UpdateGroupCoverPhotoHandler(repo).execute(command);
    expect(savedGroup().coverPhotoUrl).toBe('s3://bucket/cover.png');
    expect(savedGroup().coverPhotoUploadedAt).toBeInstanceOf(Date);
  });

  it('accumulates a GroupCoverPhotoUpdated event', async () => {
    const { repo, savedGroup } = makeRepo(makeGroup());
    await new UpdateGroupCoverPhotoHandler(repo).execute(command);
    const evt = savedGroup().domainEvents.find((e) => e.type === 'GroupCoverPhotoUpdated');
    expect(evt?.payload?.url).toBe('s3://bucket/cover.png');
  });

  it('throws when group is not found', async () => {
    const { repo } = makeRepo(null);
    await expect(new UpdateGroupCoverPhotoHandler(repo).execute(command)).rejects.toThrow(
      'Group not found: group-1',
    );
  });
});
