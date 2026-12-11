import {
  ConflictException,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { type JwtPayload, Role } from '@workspace/common';
import * as argon2 from 'argon2';
import { PrismaService } from '../prisma/prisma.service';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';

export interface SanitizedUser {
  id: string;
  email: string;
  role: string;
  isActive: boolean;
  createdAt: unknown;
}

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
  ) {}

  async register(dto: RegisterDto) {
    const email = dto.email.trim().toLowerCase();
    const requestedRole = dto.role ?? Role.CUSTOMER;

    if (requestedRole === Role.ADMIN) {
      throw new ForbiddenException('Admin accounts cannot be self-registered');
    }

    const existing = await this.prisma.db.orm.public.User.where({
      email,
    }).first();
    if (existing) {
      throw new ConflictException('Email is already registered');
    }

    const passwordHash = await argon2.hash(dto.password);
    const created = await this.prisma.db.orm.public.User.create({
      email,
      passwordHash,
      role: requestedRole,
    });

    const accessToken = await this.signAccessToken(
      created.id,
      created.email,
      created.role as Role,
    );

    return {
      user: this.sanitizeUser(created),
      accessToken,
    };
  }

  async login(dto: LoginDto) {
    const email = dto.email.trim().toLowerCase();
    const user = await this.prisma.db.orm.public.User.where({ email }).first();

    if (!user) {
      throw new UnauthorizedException('Invalid credentials');
    }

    const valid = await argon2.verify(user.passwordHash, dto.password);
    if (!valid) {
      throw new UnauthorizedException('Invalid credentials');
    }

    if (!user.isActive) {
      throw new ForbiddenException('Account is disabled');
    }

    const accessToken = await this.signAccessToken(
      user.id,
      user.email,
      user.role as Role,
    );

    return {
      user: this.sanitizeUser(user),
      accessToken,
    };
  }

  async getMe(userId: string): Promise<SanitizedUser> {
    const user = await this.prisma.db.orm.public.User.where({
      id: userId,
    }).first();

    if (!user) {
      throw new UnauthorizedException('User not found');
    }

    return this.sanitizeUser(user);
  }

  private signAccessToken(
    sub: string,
    email: string,
    role: Role,
  ): Promise<string> {
    const payload: JwtPayload = {
      sub,
      email,
      role,
      type: 'access',
    };
    return this.jwt.signAsync(payload);
  }

  private sanitizeUser(user: Record<string, unknown>): SanitizedUser {
    return {
      id: String(user.id),
      email: String(user.email),
      role: String(user.role),
      isActive: Boolean(user.isActive),
      createdAt: user.createdAt,
    };
  }
}
