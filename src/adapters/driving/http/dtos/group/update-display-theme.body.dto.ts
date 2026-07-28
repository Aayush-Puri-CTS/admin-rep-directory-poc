import { ApiProperty } from '@nestjs/swagger';
import { IsString, MinLength } from 'class-validator';

export class UpdateDisplayThemeBodyDto {
  @ApiProperty({ example: 'theme-1' })
  @IsString()
  @MinLength(1)
  themeId: string;
}
