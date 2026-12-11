import {
  ConflictException,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { type JwtPayload, Role } from '@workspace/common';
import * as argon2 from 'argon2';
import { randomUUID } from 'node:crypto';
import { PrismaService } from '../prisma/prisma.service';
import { RedisService } from '../redis/redis.service';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';

export interface SanitizedUser {
  id: string;
  email: string;
  role: string;
  isActive: boolean;
  createdAt: unknown;
}

const REFRESH_TTL_SECONDS = 7 * 24 * 60 * 60;

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
    private readonly redis: RedisService,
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

    const sanitized = this.sanitizeUser(created);
    const tokens = await this.createSessionTokens(
      sanitized.id,
      sanitized.email,
      sanitized.role as Role,
    );

    return {
      user: sanitized,
      ...tokens,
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

    const sanitized = this.sanitizeUser(user);
    const tokens = await this.createSessionTokens(
      sanitized.id,
      sanitized.email,
      sanitized.role as Role,
    );

    return {
      user: sanitized,
      ...tokens,
    };
  }

  async refresh(refreshToken: string) {
    const payload = await this.verifyRefreshToken(refreshToken);
    if (!payload.jti || !payload.familyId) {
      throw new UnauthorizedException('Malformed refresh token');
    }

    const stored = await this.redis.getRefreshToken(payload.jti);
    if (!stored) {
      const wasActiveFamily = await this.redis.revokeFamily(
        payload.sub,
        payload.familyId,
      );
      if (wasActiveFamily) {
        throw new UnauthorizedException(
          'Refresh token reuse detected; session revoked',
        );
      }
      throw new UnauthorizedException('Refresh token revoked or expired');
    }

    const user = await this.prisma.db.orm.public.User.where({
      id: payload.sub,
    }).first();
    if (!user || !user.isActive) {
      await this.redis.revokeFamily(payload.sub, payload.familyId);
      throw new UnauthorizedException('Account unavailable');
    }

    const sanitized = this.sanitizeUser(user);
    const newJti = randomUUID();
    await this.redis.rotateRefreshToken(
      payload.jti,
      sanitized.id,
      payload.familyId,
      newJti,
      REFRESH_TTL_SECONDS,
    );

    const [accessToken, nextRefreshToken] = await Promise.all([
      this.signAccessToken(sanitized.id, sanitized.email, sanitized.role as Role),
      this.signRefreshToken(
        sanitized.id,
        sanitized.email,
        sanitized.role as Role,
        newJti,
        payload.familyId,
      ),
    ]);

    return {
      user: sanitized,
      accessToken,
      refreshToken: nextRefreshToken,
    };
  }

  async logout(refreshToken: string): Promise<{ success: boolean }> {
    const payload = await this.verifyRefreshToken(refreshToken);
    if (payload.familyId) {
      await this.redis.revokeFamily(payload.sub, payload.familyId);
    }
    return { success: true };
  }

  async logoutAll(userId: string): Promise<{ success: boolean }> {
    await this.redis.revokeAllUserFamilies(userId);
    return { success: true };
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

  private async createSessionTokens(
    userId: string,
    email: string,
    role: Role,
  ): Promise<{ accessToken: string; refreshToken: string }> {
    const familyId = randomUUID();
    const jti = randomUUID();

    await this.redis.storeRefreshToken(
      userId,
      familyId,
      jti,
      REFRESH_TTL_SECONDS,
    );

    const [accessToken, refreshToken] = await Promise.all([
      this.signAccessToken(userId, email, role),
      this.signRefreshToken(userId, email, role, jti, familyId),
    ]);

    return { accessToken, refreshToken };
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

  private signRefreshToken(
    sub: string,
    email: string,
    role: Role,
    jti: string,
    familyId: string,
  ): Promise<string> {
    const payload: JwtPayload = {
      sub,
      email,
      role,
      type: 'refresh',
      jti,
      familyId,
    };
    return this.jwt.signAsync(payload, {
      secret: this.config.getOrThrow<string>('JWT_REFRESH_SECRET'),
      expiresIn: this.config.get('JWT_REFRESH_TTL', '7d') as '7d',
    });
  }

  private async verifyRefreshToken(token: string): Promise<JwtPayload> {
    try {
      const payload = await this.jwt.verifyAsync<JwtPayload>(token, {
        secret: this.config.getOrThrow<string>('JWT_REFRESH_SECRET'),
      });
      if (payload.type !== 'refresh' || !payload.sub) {
        throw new UnauthorizedException('Invalid refresh token');
      }
      return payload;
    } catch (err) {
      if (err instanceof UnauthorizedException) {
        throw err;
      }
      throw new UnauthorizedException('Invalid or expired refresh token');
    }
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
