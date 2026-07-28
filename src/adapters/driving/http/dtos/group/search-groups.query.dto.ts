import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsEnum, IsOptional, IsString } from 'class-validator';
import { Transform } from 'class-transformer';
import { GroupStatus } from '../../../../../domain/value-objects/group-status';

/** Query params arrive as strings; only coerce recognized "true"/"false" literals, leave anything else untouched so IsBoolean can reject it. */
function toBoolean({ value }: { value: unknown }): unknown {
  if (value === 'true') return true;
  if (value === 'false') return false;
  return value;
}

export class SearchGroupsQueryDto {
  @ApiPropertyOptional({ example: 'Acme', description: 'Case-insensitive match against group name' })
  @IsOptional()
  @IsString()
  search?: string;

  @ApiPropertyOptional({ enum: GroupStatus, enumName: 'GroupStatus' })
  @IsOptional()
  @IsEnum(GroupStatus)
  status?: GroupStatus;

  @ApiPropertyOptional({ example: 'Employer' })
  @IsOptional()
  @IsString()
  type?: string;

  @ApiPropertyOptional({ example: false })
  @IsOptional()
  @Transform(toBoolean)
  @IsBoolean()
  isPendingSubmission?: boolean;
}
