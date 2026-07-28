import { ApiProperty } from '@nestjs/swagger';
import { IsUrl } from 'class-validator';

export class UpdateLogoBodyDto {
  @ApiProperty({ example: 'https://cdn.example.com/logos/acme.png' })
  @IsUrl()
  url: string;
}
