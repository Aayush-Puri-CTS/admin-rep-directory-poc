import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsNotEmpty, IsOptional, IsString } from 'class-validator';

export class GroupsByRepQueryDto {
  @ApiProperty({ example: 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11', description: 'ID of the servicing Rep' })
  @IsString()
  @IsNotEmpty()
  agentId: string;

  @ApiPropertyOptional({ example: 'Acme', description: 'Case-insensitive match against group name' })
  @IsOptional()
  @IsString()
  groupName?: string;
}
