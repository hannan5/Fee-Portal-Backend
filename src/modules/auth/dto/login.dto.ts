import { IsEmail, IsNotEmpty, IsString } from 'class-validator';

export class LoginDto {
  @IsEmail()
  email: string;

  // Deliberately no length rules here: the login endpoint must not leak the
  // password policy, and any rejection should look identical regardless of why
  // the credentials are wrong.
  @IsString()
  @IsNotEmpty()
  password: string;
}
