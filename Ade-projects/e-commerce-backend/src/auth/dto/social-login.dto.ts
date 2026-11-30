import { IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';

export class SocialLoginDto {
  // The ID token Google or Apple gave the browser.
  @IsString()
  @IsNotEmpty()
  @MaxLength(8192)
  idToken!: string;

  // Apple sends the person's name only the first time, and only to the browser.
  @IsOptional()
  @IsString()
  @MaxLength(80)
  firstname?: string;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  lastname?: string;
}
