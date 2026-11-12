import {
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { DatabaseService } from '../database/database.service.js';
import {
  digest,
  hashPassword,
  opaqueToken,
  verifyPassword,
} from '../common/crypto.js';
import type { Actor } from './access.js';
import type {
  ChangePasswordDto,
  LoginDto,
  ProfileDto,
  RegisterDto,
} from './auth.dto.js';

export const publicUser = {
  id: true,
  name: true,
  email: true,
  phone: true,
  role: true,
  createdAt: true,
} as const;

@Injectable()
export class AuthService {
  private readonly dummyHash = hashPassword('not-a-real-user-password');
  constructor(private readonly db: DatabaseService) {}

  async register(input: RegisterDto) {
    const user = await this.db.user.create({
      data: {
        name: input.name,
        email: input.email,
        phone: input.phone,
        passwordHash: await hashPassword(input.password),
      },
      select: publicUser,
    });
    return this.issueSession(user.id);
  }

  async login(input: LoginDto) {
    const identifier = input.identifier.toLowerCase();
    const user = await this.db.user.findFirst({
      where: { OR: [{ email: identifier }, { phone: identifier }] },
    });
    const valid = await verifyPassword(
      input.password,
      user?.passwordHash ?? (await this.dummyHash),
    );
    if (!user || !user.isActive || !user.passwordHash || !valid)
      throw new UnauthorizedException('Invalid credentials');
    return this.issueSession(user.id);
  }

  private async issueSession(userId: string) {
    const token = opaqueToken();
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
    await this.db.session.create({
      data: { tokenHash: digest(token), userId, expiresAt },
    });
    return {
      token,
      tokenType: 'Bearer',
      expiresAt,
      user: await this.db.user.findUniqueOrThrow({
        where: { id: userId },
        select: publicUser,
      }),
    };
  }

  me(actor: Actor) {
    return this.db.user.findUniqueOrThrow({
      where: { id: actor.id },
      select: publicUser,
    });
  }
  profile(actor: Actor, input: ProfileDto) {
    return this.db.user.update({
      where: { id: actor.id },
      data: input,
      select: publicUser,
    });
  }
  async logout(actor: Actor) {
    await this.db.session.deleteMany({ where: { id: actor.sessionId } });
    return { success: true };
  }

  async password(actor: Actor, input: ChangePasswordDto) {
    const user = await this.db.user.findUniqueOrThrow({
      where: { id: actor.id },
    });
    if (
      !user.passwordHash ||
      !(await verifyPassword(input.currentPassword, user.passwordHash))
    )
      throw new UnauthorizedException('Invalid credentials');
    const nextHash = await hashPassword(input.newPassword);
    await this.db.$transaction(async (tx) => {
      const result = await tx.user.updateMany({
        where: { id: actor.id, passwordHash: user.passwordHash },
        data: { passwordHash: nextHash },
      });
      if (result.count !== 1)
        throw new ConflictException('Password changed concurrently');
      await tx.session.deleteMany({ where: { userId: actor.id } });
    });
    return { success: true, message: 'Password changed; sign in again' };
  }
}
