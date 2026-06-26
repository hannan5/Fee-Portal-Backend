import {
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import { compare, hash, hashSync } from 'bcryptjs';
import { Repository } from 'typeorm';

import { Admin, AdminRole } from './entities/admin.entity';
import { LoginDto } from './dto/login.dto';
import { SignupDto } from './dto/signup.dto';
import { AuthUser, JwtPayload } from './types/jwt-payload.interface';

const BCRYPT_SALT_ROUNDS = 12;

// Pre-computed once at module load. Used to run a comparison even when the email
// is unknown, so login responds in roughly constant time and does not leak which
// emails exist (user-enumeration / timing side-channel mitigation).
const DUMMY_HASH = hashSync('a-non-matching-dummy-password', BCRYPT_SALT_ROUNDS);

export interface AuthResponse {
  accessToken: string;
  admin: AuthUser;
}

@Injectable()
export class AuthService {
  constructor(
    @InjectRepository(Admin)
    private readonly adminRepository: Repository<Admin>,
    private readonly jwtService: JwtService,
  ) {}

  async signup(dto: SignupDto): Promise<AuthResponse> {
    const email = this.normalizeEmail(dto.email);

    const existing = await this.adminRepository.findOne({ where: { email } });
    if (existing) {
      throw new ConflictException('An account with this email already exists');
    }

    const passwordHash = await hash(dto.password, BCRYPT_SALT_ROUNDS);

    // Bootstrap rule: the very first admin to register becomes the OWNER so the
    // portal has a privileged administrator out of the box. Everyone after that
    // defaults to STAFF, which prevents anyone from self-promoting to OWNER via
    // public signup once the system is set up.
    const adminCount = await this.adminRepository.count();
    const role = adminCount === 0 ? AdminRole.OWNER : AdminRole.STAFF;

    const admin = await this.adminRepository.save(
      this.adminRepository.create({ email, password: passwordHash, role }),
    );

    return this.buildAuthResponse(admin);
  }

  async login(dto: LoginDto): Promise<AuthResponse> {
    const email = this.normalizeEmail(dto.email);
    const admin = await this.adminRepository.findOne({ where: { email } });

    if (!admin) {
      // Spend the same work comparing against a dummy hash, then fail with the
      // exact same generic error the wrong-password branch uses.
      await compare(dto.password, DUMMY_HASH);
      throw new UnauthorizedException('Invalid email or password');
    }

    const passwordMatches = await compare(dto.password, admin.password);
    if (!passwordMatches) {
      throw new UnauthorizedException('Invalid email or password');
    }

    return this.buildAuthResponse(admin);
  }

  private buildAuthResponse(admin: Admin): AuthResponse {
    const payload: JwtPayload = {
      sub: admin.id,
      email: admin.email,
      role: admin.role,
    };

    return {
      accessToken: this.jwtService.sign(payload),
      // Never return the password hash to the client.
      admin: { id: admin.id, email: admin.email, role: admin.role },
    };
  }

  private normalizeEmail(email: string): string {
    return email.trim().toLowerCase();
  }
}
