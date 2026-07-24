import { Group } from '../../domain/entities/group.entity';
import { IGroupRepository } from '../../domain/ports/group-repository.port';
import { GroupContact } from '../../domain/value-objects/group-contact.vo';
import { GroupId } from '../../domain/value-objects/group-id.vo';
import { GroupProfile } from '../../domain/value-objects/group-profile.vo';
import {
  SaveGroupDisplaySettingsCommand,
  SaveGroupDisplaySettingsHandler,
} from './save-group-display-settings.handler';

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

const command: SaveGroupDisplaySettingsCommand = {
  groupId: 'group-1',
  themeId: 'theme-1',
  displayName: 'Acme',
  isNoAddCart: true,
};

describe('SaveGroupDisplaySettingsHandler', () => {
  it('saves display settings on the group', async () => {
    const { repo, savedGroup } = makeRepo(makeGroup());
    await new SaveGroupDisplaySettingsHandler(repo).execute(command);
    expect(savedGroup().displaySettings?.themeId).toBe('theme-1');
    expect(savedGroup().displaySettings?.displayName).toBe('Acme');
    expect(savedGroup().displaySettings?.isNoAddCart).toBe(true);
  });

  it('accumulates a GroupDisplaySettingsSaved event', async () => {
    const { repo, savedGroup } = makeRepo(makeGroup());
    await new SaveGroupDisplaySettingsHandler(repo).execute(command);
    expect(savedGroup().domainEvents.map((e) => e.type)).toContain('GroupDisplaySettingsSaved');
  });

  it('throws when group is not found', async () => {
    const { repo } = makeRepo(null);
    await expect(new SaveGroupDisplaySettingsHandler(repo).execute(command)).rejects.toThrow(
      'Group not found: group-1',
    );
  });
});
