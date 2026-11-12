import {
  CanActivate,
  createParamDecorator,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  SetMetadata,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import { UserRole } from '../generated/prisma/enums.js';
import { DatabaseService } from '../database/database.service.js';
import { digest, validToken } from '../common/crypto.js';

export type Actor = { id: string; role: UserRole; sessionId: string };
export type AuthRequest = Request & { actor?: Actor };
const ACCESS = 'chhiwa.access';
const ROLES = 'chhiwa.roles';
export const Public = () => SetMetadata(ACCESS, 'public');
export const OptionalAuth = () => SetMetadata(ACCESS, 'optional');
export const Roles = (...roles: UserRole[]) => SetMetadata(ROLES, roles);
export const CurrentActor = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext) =>
    ctx.switchToHttp().getRequest<AuthRequest>().actor,
);

@Injectable()
export class AccessGuard implements CanActivate {
  constructor(
    private readonly db: DatabaseService,
    private readonly reflector: Reflector,
  ) {}

  async canActivate(ctx: ExecutionContext) {
    const targets = [ctx.getHandler(), ctx.getClass()];
    const access = this.reflector.getAllAndOverride<string>(ACCESS, targets);
    if (access === 'public') return true;
    const req = ctx.switchToHttp().getRequest<AuthRequest>();
    const header = req.headers.authorization;
    if (!header && access === 'optional') return true;
    const [scheme, token, extra] = header?.split(' ') ?? [];
    if (scheme !== 'Bearer' || !validToken(token) || extra)
      throw new UnauthorizedException();
    const session = await this.db.session.findUnique({
      where: { tokenHash: digest(token) },
      include: { user: true },
    });
    if (!session || session.expiresAt <= new Date() || !session.user.isActive)
      throw new UnauthorizedException();
    req.actor = {
      id: session.user.id,
      role: session.user.role,
      sessionId: session.id,
    };
    const roles = this.reflector.getAllAndOverride<UserRole[]>(ROLES, targets);
    if (roles && !roles.includes(session.user.role))
      throw new ForbiddenException();
    return true;
  }
}
