import { GroupAddress } from './group-address.vo';
import { GroupAddressType } from './group-address-type';

function makeProps(overrides?: Partial<Parameters<typeof GroupAddress.create>[0]>) {
  return {
    id: 'addr-1',
    type: GroupAddressType.MAILING,
    address1: '123 Main St',
    city: 'Springfield',
    state: 'IL',
    zip: '62701',
    ...overrides,
  };
}

describe('GroupAddress.create()', () => {
  it('trims and sets required fields', () => {
    const address = GroupAddress.create(makeProps({ address1: '  123 Main St  ' }));
    expect(address.address1).toBe('123 Main St');
  });

  it('defaults isPrimary and uspsVerified to false', () => {
    const address = GroupAddress.create(makeProps());
    expect(address.isPrimary).toBe(false);
    expect(address.uspsVerified).toBe(false);
  });

  it('sets address2 when provided, undefined otherwise', () => {
    expect(GroupAddress.create(makeProps()).address2).toBeUndefined();
    expect(GroupAddress.create(makeProps({ address2: 'Suite 2' })).address2).toBe('Suite 2');
  });

  it('throws when address1 is empty', () => {
    expect(() => GroupAddress.create(makeProps({ address1: '  ' }))).toThrow(
      'address1 is required',
    );
  });

  it('throws when city is empty', () => {
    expect(() => GroupAddress.create(makeProps({ city: '' }))).toThrow('city is required');
  });

  it('throws when state is empty', () => {
    expect(() => GroupAddress.create(makeProps({ state: '' }))).toThrow('state is required');
  });

  it('throws when zip is empty', () => {
    expect(() => GroupAddress.create(makeProps({ zip: '' }))).toThrow('zip is required');
  });

  it('throws when id is empty', () => {
    expect(() => GroupAddress.create(makeProps({ id: '' }))).toThrow('id is required');
  });
});

describe('GroupAddress.withPrimary()', () => {
  it('returns a new instance with isPrimary set', () => {
    const address = GroupAddress.create(makeProps());
    const primary = address.withPrimary(true);
    expect(primary.isPrimary).toBe(true);
    expect(address.isPrimary).toBe(false);
    expect(primary.id).toBe(address.id);
  });
});
