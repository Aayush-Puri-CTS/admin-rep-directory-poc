/**
 * Address categories for a Group (Employer).
 * Mirrors RepAddressType; the matrix uses a free-text `type` field — this enum
 * enforces consistency at the domain layer.
 */
export enum GroupAddressType {
  MAILING = 'MAILING',
  BUSINESS = 'BUSINESS',
  HOME = 'HOME',
  BILLING = 'BILLING',
}
