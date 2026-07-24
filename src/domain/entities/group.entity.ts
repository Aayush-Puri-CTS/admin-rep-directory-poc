import { GroupAddress } from '../value-objects/group-address.vo';
import { GroupContact } from '../value-objects/group-contact.vo';
import { GroupDisplaySettings } from '../value-objects/group-display-settings.vo';
import { GroupId } from '../value-objects/group-id.vo';
import { GroupProfile } from '../value-objects/group-profile.vo';
import { GroupStatus } from '../value-objects/group-status';

export interface GroupDomainEvent {
  type: string;
  groupId: string;
  occurredAt: Date;
  payload?: Record<string, unknown>;
}

export interface GroupProps {
  id: GroupId;
  profile: GroupProfile;
  contact: GroupContact;
  status: GroupStatus;
  createdAt: Date;
  updatedAt: Date;
  addresses?: GroupAddress[];
  displaySettings?: GroupDisplaySettings | null;
  logoUrl?: string | null;
  logoUploadedAt?: Date | null;
  coverPhotoUrl?: string | null;
  coverPhotoUploadedAt?: Date | null;
}

export type CreateGroupProps = Pick<GroupProps, 'id' | 'profile' | 'contact'>;

export class Group {
  private _status: GroupStatus;
  private _profile: GroupProfile;
  private _contact: GroupContact;
  private _updatedAt: Date;
  private _addresses: GroupAddress[];
  private _displaySettings: GroupDisplaySettings | null;
  private _logoUrl: string | null;
  private _logoUploadedAt: Date | null;
  private _coverPhotoUrl: string | null;
  private _coverPhotoUploadedAt: Date | null;
  private readonly _domainEvents: GroupDomainEvent[] = [];

  readonly id: GroupId;
  readonly createdAt: Date;

  private constructor(props: GroupProps) {
    this.id = props.id;
    this._status = props.status;
    this._profile = props.profile;
    this._contact = props.contact;
    this.createdAt = props.createdAt;
    this._updatedAt = props.updatedAt;
    this._addresses = props.addresses ? [...props.addresses] : [];
    this._displaySettings = props.displaySettings ?? null;
    this._logoUrl = props.logoUrl ?? null;
    this._logoUploadedAt = props.logoUploadedAt ?? null;
    this._coverPhotoUrl = props.coverPhotoUrl ?? null;
    this._coverPhotoUploadedAt = props.coverPhotoUploadedAt ?? null;
  }

  /** Creates a new Group in PENDING state. */
  static create(props: CreateGroupProps): Group {
    const now = new Date();
    const group = new Group({
      id: props.id,
      profile: props.profile,
      contact: props.contact,
      status: GroupStatus.PENDING,
      createdAt: now,
      updatedAt: now,
    });
    group.pushEvent({
      type: 'GroupCreated',
      groupId: props.id.value,
      occurredAt: now,
      payload: {
        groupName: props.profile.groupName,
        email: props.contact.email,
      },
    });
    return group;
  }

  /** Reconstitutes a Group from persisted state (no events raised). */
  static reconstitute(props: GroupProps): Group {
    return new Group(props);
  }

  get status(): GroupStatus {
    return this._status;
  }
  get profile(): GroupProfile {
    return this._profile;
  }
  get contact(): GroupContact {
    return this._contact;
  }
  get updatedAt(): Date {
    return this._updatedAt;
  }
  get addresses(): ReadonlyArray<GroupAddress> {
    return this._addresses;
  }
  get displaySettings(): GroupDisplaySettings | null {
    return this._displaySettings;
  }
  get logoUrl(): string | null {
    return this._logoUrl;
  }
  get logoUploadedAt(): Date | null {
    return this._logoUploadedAt;
  }
  get coverPhotoUrl(): string | null {
    return this._coverPhotoUrl;
  }
  get coverPhotoUploadedAt(): Date | null {
    return this._coverPhotoUploadedAt;
  }
  get domainEvents(): ReadonlyArray<GroupDomainEvent> {
    return this._domainEvents;
  }

  /** PENDING or SUSPENDED → ACTIVE. */
  approve(): void {
    if (this._status === GroupStatus.SOFT_DELETED) {
      throw new Error(
        'A soft-deleted Group must be restored via restore() before it can be approved',
      );
    }
    if (this._status !== GroupStatus.PENDING && this._status !== GroupStatus.SUSPENDED) {
      throw new Error(`Cannot approve a Group in status ${this._status}`);
    }
    const from = this._status;
    this._status = GroupStatus.ACTIVE;
    this.touch();
    this.pushEvent({
      type: 'GroupApproved',
      groupId: this.id.value,
      occurredAt: this._updatedAt,
      payload: { from },
    });
  }

  /** ACTIVE → SUSPENDED. */
  suspend(): void {
    if (this._status !== GroupStatus.ACTIVE) {
      throw new Error(`Cannot suspend a Group in status ${this._status}`);
    }
    this._status = GroupStatus.SUSPENDED;
    this.touch();
    this.pushEvent({
      type: 'GroupSuspended',
      groupId: this.id.value,
      occurredAt: this._updatedAt,
    });
  }

  /** ACTIVE | SUSPENDED → SOFT_DELETED. */
  softDelete(): void {
    if (this._status === GroupStatus.SOFT_DELETED) {
      throw new Error('Group is already soft-deleted');
    }
    if (this._status === GroupStatus.PENDING) {
      throw new Error('Cannot soft-delete a Group that is pending approval');
    }
    this._status = GroupStatus.SOFT_DELETED;
    this.touch();
    this.pushEvent({
      type: 'GroupSoftDeleted',
      groupId: this.id.value,
      occurredAt: this._updatedAt,
    });
  }

  /** SOFT_DELETED → ACTIVE. The only valid path out of SOFT_DELETED. */
  restore(): void {
    if (this._status !== GroupStatus.SOFT_DELETED) {
      throw new Error(
        `Cannot restore a Group that is not soft-deleted (current: ${this._status})`,
      );
    }
    this._status = GroupStatus.ACTIVE;
    this.touch();
    this.pushEvent({
      type: 'GroupRestored',
      groupId: this.id.value,
      occurredAt: this._updatedAt,
    });
  }

  updateProfile(profile: GroupProfile): void {
    this._profile = profile;
    this.touch();
    this.pushEvent({
      type: 'GroupProfileUpdated',
      groupId: this.id.value,
      occurredAt: this._updatedAt,
      payload: {
        groupName: profile.groupName,
        groupCode: profile.groupCode ?? null,
      },
    });
  }

  updateContact(contact: GroupContact): void {
    this._contact = contact;
    this.touch();
    this.pushEvent({
      type: 'GroupContactUpdated',
      groupId: this.id.value,
      occurredAt: this._updatedAt,
      payload: {
        firstName: contact.firstName,
        lastName: contact.lastName,
        email: contact.email,
      },
    });
  }

  /** Convenience method updating both profile and contact in one call. */
  updateDetails(profile: GroupProfile, contact: GroupContact): void {
    this.updateProfile(profile);
    this.updateContact(contact);
  }

  // -------------------------------------------------------------------------
  // Addresses
  // -------------------------------------------------------------------------

  addAddress(address: GroupAddress): void {
    this._addresses.push(address);
    this.touch();
    this.pushEvent({
      type: 'GroupAddressAdded',
      groupId: this.id.value,
      occurredAt: this._updatedAt,
      payload: { addressId: address.id, type: address.type },
    });
  }

  deleteAddress(addressId: string): void {
    const index = this._addresses.findIndex((a) => a.id === addressId);
    if (index === -1) {
      throw new Error(`Address not found: ${addressId}`);
    }
    this._addresses.splice(index, 1);
    this.touch();
    this.pushEvent({
      type: 'GroupAddressDeleted',
      groupId: this.id.value,
      occurredAt: this._updatedAt,
      payload: { addressId },
    });
  }

  /** Marks the given address as primary and clears isPrimary on all others. */
  setPrimaryAddress(addressId: string): void {
    const target = this._addresses.find((a) => a.id === addressId);
    if (!target) {
      throw new Error(`Address not found: ${addressId}`);
    }
    this._addresses = this._addresses.map((a) => a.withPrimary(a.id === addressId));
    this.touch();
    this.pushEvent({
      type: 'GroupPrimaryAddressSet',
      groupId: this.id.value,
      occurredAt: this._updatedAt,
      payload: { addressId },
    });
  }

  // -------------------------------------------------------------------------
  // Display settings
  // -------------------------------------------------------------------------

  saveDisplaySettings(settings: GroupDisplaySettings): void {
    this._displaySettings = settings;
    this.touch();
    this.pushEvent({
      type: 'GroupDisplaySettingsSaved',
      groupId: this.id.value,
      occurredAt: this._updatedAt,
      payload: { themeId: settings.themeId ?? null },
    });
  }

  /**
   * Updates only the theme on existing display settings.
   * Judgement call: display settings must already exist (via
   * saveDisplaySettings()) before a theme can be set — this method does NOT
   * create-on-write, to avoid silently materializing a settings row with
   * defaults the caller never chose.
   */
  updateDisplayTheme(themeId: string): void {
    if (!this._displaySettings) {
      throw new Error(
        'Cannot update display theme: Group has no display settings saved yet',
      );
    }
    this._displaySettings = this._displaySettings.withThemeId(themeId);
    this.touch();
    this.pushEvent({
      type: 'GroupDisplayThemeUpdated',
      groupId: this.id.value,
      occurredAt: this._updatedAt,
      payload: { themeId },
    });
  }

  // -------------------------------------------------------------------------
  // Logo / cover photo (metadata only — file bytes live in external storage)
  // -------------------------------------------------------------------------

  updateLogo(url: string): void {
    this._logoUrl = url;
    this._logoUploadedAt = new Date();
    this.touch();
    this.pushEvent({
      type: 'GroupLogoUpdated',
      groupId: this.id.value,
      occurredAt: this._updatedAt,
      payload: { url },
    });
  }

  removeLogo(): void {
    this._logoUrl = null;
    this._logoUploadedAt = null;
    this.touch();
    this.pushEvent({
      type: 'GroupLogoRemoved',
      groupId: this.id.value,
      occurredAt: this._updatedAt,
    });
  }

  updateCoverPhoto(url: string): void {
    this._coverPhotoUrl = url;
    this._coverPhotoUploadedAt = new Date();
    this.touch();
    this.pushEvent({
      type: 'GroupCoverPhotoUpdated',
      groupId: this.id.value,
      occurredAt: this._updatedAt,
      payload: { url },
    });
  }

  removeCoverPhoto(): void {
    this._coverPhotoUrl = null;
    this._coverPhotoUploadedAt = null;
    this.touch();
    this.pushEvent({
      type: 'GroupCoverPhotoRemoved',
      groupId: this.id.value,
      occurredAt: this._updatedAt,
    });
  }

  /** Call after the outbox has dispatched the accumulated events. */
  clearDomainEvents(): void {
    this._domainEvents.length = 0;
  }

  private touch(): void {
    this._updatedAt = new Date();
  }

  private pushEvent(event: GroupDomainEvent): void {
    this._domainEvents.push(event);
  }
}
