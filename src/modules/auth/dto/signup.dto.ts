import { IsEmail, IsString, MaxLength, MinLength } from 'class-validator';

export class SignupDto {
  @IsEmail()
  email: string;

  // 8 char minimum for a baseline policy; 72 byte maximum because bcrypt only
  // considers the first 72 bytes of input — anything longer is silently ignored
  // and would give a false sense of strength.
  @IsString()
  @MinLength(8)
  @MaxLength(72)
  password: string;
}
