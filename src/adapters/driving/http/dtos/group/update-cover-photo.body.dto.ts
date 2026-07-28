import { ApiProperty } from '@nestjs/swagger';
import { IsUrl } from 'class-validator';

export class UpdateCoverPhotoBodyDto {
  @ApiProperty({ example: 'https://cdn.example.com/covers/acme.png' })
  @IsUrl()
  url: string;
}
