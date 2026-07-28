import { Group } from '../../domain/entities/group.entity';
import { IGroupRepository } from '../../domain/ports/group-repository.port';
import { GroupContact } from '../../domain/value-objects/group-contact.vo';
import { GroupDisplaySettings } from '../../domain/value-objects/group-display-settings.vo';
import { GroupId } from '../../domain/value-objects/group-id.vo';
import { GroupProfile } from '../../domain/value-objects/group-profile.vo';
import {
  UpdateGroupDisplayThemeCommand,
  UpdateGroupDisplayThemeHandler,
} from './update-group-display-theme.handler';

function makeGroup(withDisplaySettings: boolean): Group {
  const group = Group.create({
    id: GroupId.of('group-1'),
    profile: GroupProfile.create({ groupName: 'Acme Employer' }),
    contact: GroupContact.create({ firstName: 'Alice', lastName: 'Smith', email: 'alice@example.com' }),
  });
  if (withDisplaySettings) {
    group.saveDisplaySettings(GroupDisplaySettings.create({ themeId: 'old-theme' }));
  }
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

const command: UpdateGroupDisplayThemeCommand = {
  groupId: 'group-1',
  themeId: 'new-theme',
};

describe('UpdateGroupDisplayThemeHandler', () => {
  it('updates the theme when display settings already exist', async () => {
    const { repo, savedGroup } = makeRepo(makeGroup(true));
    await new UpdateGroupDisplayThemeHandler(repo).execute(command);
    expect(savedGroup().displaySettings?.themeId).toBe('new-theme');
  });

  it('accumulates a GroupDisplayThemeUpdated event', async () => {
    const { repo, savedGroup } = makeRepo(makeGroup(true));
    await new UpdateGroupDisplayThemeHandler(repo).execute(command);
    const evt = savedGroup().domainEvents.find((e) => e.type === 'GroupDisplayThemeUpdated');
    expect(evt?.payload?.themeId).toBe('new-theme');
  });

  it('throws when group is not found', async () => {
    const { repo } = makeRepo(null);
    await expect(new UpdateGroupDisplayThemeHandler(repo).execute(command)).rejects.toThrow(
      'Group not found: group-1',
    );
  });

  it('throws when the group has no display settings yet', async () => {
    const { repo } = makeRepo(makeGroup(false));
    await expect(new UpdateGroupDisplayThemeHandler(repo).execute(command)).rejects.toThrow(
      'Cannot update display theme: Group has no display settings saved yet',
    );
  });
});
