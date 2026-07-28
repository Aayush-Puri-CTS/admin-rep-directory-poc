export interface GroupDisplaySettingsProps {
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

export class GroupDisplaySettings {
  readonly themeId: string | undefined;
  readonly displayName: string | undefined;
  readonly displayEmail: string | undefined;
  readonly displayPhone: string | undefined;
  readonly isDisplayAbout: boolean;
  readonly isDisplayEmail: boolean;
  readonly isDisplayPhone: boolean;
  readonly isNoAddCart: boolean;
  readonly appointmentUrl: string | undefined;
  readonly skipValidationEmail: boolean;

  private constructor(props: GroupDisplaySettingsProps) {
    this.themeId = props.themeId?.trim() || undefined;
    this.displayName = props.displayName?.trim() || undefined;
    this.displayEmail = props.displayEmail?.trim() || undefined;
    this.displayPhone = props.displayPhone?.trim() || undefined;
    this.isDisplayAbout = props.isDisplayAbout ?? true;
    this.isDisplayEmail = props.isDisplayEmail ?? true;
    this.isDisplayPhone = props.isDisplayPhone ?? true;
    this.isNoAddCart = props.isNoAddCart ?? false;
    this.appointmentUrl = props.appointmentUrl?.trim() || undefined;
    this.skipValidationEmail = props.skipValidationEmail ?? false;
  }

  static create(props: GroupDisplaySettingsProps = {}): GroupDisplaySettings {
    return new GroupDisplaySettings(props);
  }

  /** Returns a copy with themeId replaced. */
  withThemeId(themeId: string): GroupDisplaySettings {
    return new GroupDisplaySettings({ ...this, themeId });
  }
}
