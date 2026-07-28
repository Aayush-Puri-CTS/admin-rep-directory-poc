import { IGroupRepository } from '../../domain/ports/group-repository.port';
import { GroupDisplaySettings } from '../../domain/value-objects/group-display-settings.vo';
import { GroupId } from '../../domain/value-objects/group-id.vo';

export interface SaveGroupDisplaySettingsCommand {
  groupId: string;
  themeId?: string;
  displayName?: string;
  displayEmail?: string;
  displayPhone?: string;
  isDisplayAbout?: boolean;
  isDisplayEmail?: boolean;
  isDisplayPhone?: boolean;
  isNoAddCart?: boolean;
  appointmentUrl?: string;
  skipValidationEmail?: boolean;
}

export class SaveGroupDisplaySettingsHandler {
  constructor(private readonly groupRepository: IGroupRepository) {}

  async execute(command: SaveGroupDisplaySettingsCommand): Promise<void> {
    const group = await this.groupRepository.findById(GroupId.of(command.groupId));
    if (group === null) {
      throw new Error(`Group not found: ${command.groupId}`);
    }
    group.saveDisplaySettings(
      GroupDisplaySettings.create({
        themeId: command.themeId,
        displayName: command.displayName,
        displayEmail: command.displayEmail,
        displayPhone: command.displayPhone,
        isDisplayAbout: command.isDisplayAbout,
        isDisplayEmail: command.isDisplayEmail,
        isDisplayPhone: command.isDisplayPhone,
        isNoAddCart: command.isNoAddCart,
        appointmentUrl: command.appointmentUrl,
        skipValidationEmail: command.skipValidationEmail,
      }),
    );
    await this.groupRepository.save(group);
  }
}
