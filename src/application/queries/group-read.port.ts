import { GroupStatus } from '../../domain/value-objects/group-status';

export interface GroupSummaryView {
  groupId: string;
  groupName: string;
  groupCode: string | null;
  type: string | null;
  status: GroupStatus;
  createdAt: Date;
}

export interface GroupDisplaySettingsSummaryView {
  themeId: string | null;
  displayName: string | null;
  displayEmail: string | null;
  displayPhone: string | null;
  isDisplayAbout: boolean;
  isDisplayEmail: boolean;
  isDisplayPhone: boolean;
  isNoAddCart: boolean;
  appointmentUrl: string | null;
}

export interface GroupDetailView extends GroupSummaryView {
  taxId: string | null;
  industry: string | null;
  contactFirstName: string;
  contactLastName: string;
  contactEmail: string;
  contactPhone: string | null;
  contactFax: string | null;
  /** Metadata only — external storage reference; file bytes are never stored here. */
  logoUrl: string | null;
  logoUploadedAt: Date | null;
  coverPhotoUrl: string | null;
  coverPhotoUploadedAt: Date | null;
  displaySettings: GroupDisplaySettingsSummaryView | null;
  updatedAt: Date;
}

export interface GroupSearchFilters {
  search?: string;
  status?: GroupStatus;
  type?: string;
  /**
   * "Get All Employer And Group" (docs/reference/group-directory-matrix-extract.csv)
   * lists `isPendingSubmission` alongside `status`/`type`. There is no distinct
   * "pending submission" column on Group — it maps to GroupStatus.PENDING (the
   * only pre-approval status in the schema). See group-read.repository.ts.
   */
  isPendingSubmission?: boolean;
  // NOTE: `from_dashboard` (also listed on the "Get All Employer And Group" CSV
  // row) is a dashboard display-context flag, not a data filter — out of scope
  // for this read-repository query layer.
}

export interface GroupsByRepFilters {
  repId: string;
  groupName?: string;
  // DEFERRED: size (member count) needs the Member model — see docs/specs/group-phase.md Task 3 Part B
}

export interface PaginationParams {
  page: number;
  pageSize: number;
}

export interface GroupDirectoryPage {
  items: GroupSummaryView[];
  total: number;
  page: number;
  pageSize: number;
}

export const GROUP_READ_REPOSITORY = Symbol('IGroupReadRepository');

export interface IGroupReadRepository {
  findById(groupId: string): Promise<GroupDetailView | null>;
  search(filters: GroupSearchFilters): Promise<GroupSummaryView[]>;
  findByRep(filters: GroupsByRepFilters): Promise<GroupSummaryView[]>;
  findDirectory(pagination: PaginationParams, filters?: GroupSearchFilters): Promise<GroupDirectoryPage>;
}
