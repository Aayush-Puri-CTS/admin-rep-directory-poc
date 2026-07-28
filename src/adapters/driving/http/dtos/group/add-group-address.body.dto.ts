import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsEnum, IsOptional, IsString, MinLength } from 'class-validator';
import { GroupAddressType } from '../../../../../domain/value-objects/group-address-type';

export class AddGroupAddressBodyDto {
  @ApiProperty({ enum: GroupAddressType, enumName: 'GroupAddressType' })
  @IsEnum(GroupAddressType)
  type: GroupAddressType;

  @ApiProperty({ example: '123 Main St' })
  @IsString()
  @MinLength(1)
  address1: string;

  @ApiPropertyOptional({ example: 'Suite 200' })
  @IsOptional()
  @IsString()
  address2?: string;

  @ApiProperty({ example: 'Springfield' })
  @IsString()
  @MinLength(1)
  city: string;

  @ApiProperty({ example: 'IL' })
  @IsString()
  @MinLength(1)
  state: string;

  @ApiProperty({ example: '62704' })
  @IsString()
  @MinLength(1)
  zip: string;

  @ApiPropertyOptional({ example: false })
  @IsOptional()
  @IsBoolean()
  isPrimary?: boolean;

  @ApiPropertyOptional({ example: false })
  @IsOptional()
  @IsBoolean()
  uspsVerified?: boolean;
}
