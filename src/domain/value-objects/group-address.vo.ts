import { GroupAddressType } from './group-address-type';

export interface GroupAddressProps {
  id: string;
  type: GroupAddressType;
  address1: string;
  address2?: string;
  city: string;
  state: string;
  zip: string;
  isPrimary?: boolean;
  uspsVerified?: boolean;
}

export class GroupAddress {
  readonly id: string;
  readonly type: GroupAddressType;
  readonly address1: string;
  readonly address2: string | undefined;
  readonly city: string;
  readonly state: string;
  readonly zip: string;
  readonly isPrimary: boolean;
  readonly uspsVerified: boolean;

  private constructor(props: GroupAddressProps) {
    if (!props.id.trim()) throw new Error('id is required');
    if (!props.address1.trim()) throw new Error('address1 is required');
    if (!props.city.trim()) throw new Error('city is required');
    if (!props.state.trim()) throw new Error('state is required');
    if (!props.zip.trim()) throw new Error('zip is required');
    this.id = props.id.trim();
    this.type = props.type;
    this.address1 = props.address1.trim();
    this.address2 = props.address2?.trim() || undefined;
    this.city = props.city.trim();
    this.state = props.state.trim();
    this.zip = props.zip.trim();
    this.isPrimary = props.isPrimary ?? false;
    this.uspsVerified = props.uspsVerified ?? false;
  }

  static create(props: GroupAddressProps): GroupAddress {
    return new GroupAddress(props);
  }

  /** Returns a copy with isPrimary set to the given value. */
  withPrimary(isPrimary: boolean): GroupAddress {
    return new GroupAddress({ ...this, isPrimary });
  }
}
