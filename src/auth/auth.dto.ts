import { Optional } from '../common/dto.js';
import { IsEmail, IsString, Length, Matches, MaxLength } from 'class-validator';
import { Lowercase, Trim } from '../common/dto.js';

export class RegisterDto {
  @Trim() @IsString() @Length(1, 160) name: string;
  @Lowercase() @IsEmail() @MaxLength(254) email: string;
  @Optional() @Trim() @Matches(/^\+[1-9]\d{7,14}$/) phone?: string;
  @IsString() @Length(12, 128) password: string;
}

export class LoginDto {
  @Trim() @IsString() @Length(3, 254) identifier: string;
  @IsString() @Length(1, 128) password: string;
}

export class ProfileDto {
  @Trim() @IsString() @Length(1, 160) name: string;
  @Optional() @Trim() @Matches(/^\+[1-9]\d{7,14}$/) phone?: string;
}

export class ChangePasswordDto {
  @IsString() @Length(1, 128) currentPassword: string;
  @IsString() @Length(12, 128) newPassword: string;
}
