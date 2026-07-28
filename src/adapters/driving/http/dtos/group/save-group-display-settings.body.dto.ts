import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsOptional, IsString, IsUrl } from 'class-validator';

export class SaveGroupDisplaySettingsBodyDto {
  @ApiPropertyOptional({ example: 'theme-1' })
  @IsOptional()
  @IsString()
  themeId?: string;

  @ApiPropertyOptional({ example: 'Acme Corp' })
  @IsOptional()
  @IsString()
  displayName?: string;

  @ApiPropertyOptional({ example: 'contact@acme.com' })
  @IsOptional()
  @IsString()
  displayEmail?: string;

  @ApiPropertyOptional({ example: '555-123-4567' })
  @IsOptional()
  @IsString()
  displayPhone?: string;

  @ApiPropertyOptional({ example: true })
  @IsOptional()
  @IsBoolean()
  isDisplayAbout?: boolean;

  @ApiPropertyOptional({ example: true })
  @IsOptional()
  @IsBoolean()
  isDisplayEmail?: boolean;

  @ApiPropertyOptional({ example: true })
  @IsOptional()
  @IsBoolean()
  isDisplayPhone?: boolean;

  @ApiPropertyOptional({ example: false })
  @IsOptional()
  @IsBoolean()
  isNoAddCart?: boolean;

  @ApiPropertyOptional({ example: 'https://calendly.com/acme' })
  @IsOptional()
  @IsUrl()
  appointmentUrl?: string;

  @ApiPropertyOptional({ example: false })
  @IsOptional()
  @IsBoolean()
  skipValidationEmail?: boolean;
}
