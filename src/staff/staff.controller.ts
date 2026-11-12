import {
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Query,
} from '@nestjs/common';
import { IsBoolean, IsEnum } from 'class-validator';
import { CurrentActor, Roles } from '../auth/access.js';
import type { Actor } from '../auth/access.js';
import { publicUser } from '../auth/auth.service.js';
import { PaginationDto } from '../common/dto.js';
import { DatabaseService } from '../database/database.service.js';
import { UserRole } from '../generated/prisma/enums.js';

class UserAccessDto {
  @IsEnum(UserRole) role: UserRole;
  @IsBoolean() isActive: boolean;
}

@Roles('ADMIN', 'STAFF')
@Controller('staff')
export class StaffController {
  constructor(private readonly db: DatabaseService) {}
  @Get('dashboard') async dashboard() {
    const day = new Date();
    day.setUTCHours(0, 0, 0, 0);
    const [statuses, payments, unavailable] = await this.db.$transaction([
      this.db.order.groupBy({
        by: ['status'],
        where: { createdAt: { gte: day } },
        _count: true,
      }),
      this.db.order.aggregate({
        where: { createdAt: { gte: day }, paymentStatus: 'PAID' },
        _sum: { total: true },
      }),
      this.db.menuItem.count({ where: { isAvailable: false } }),
    ]);
    return {
      since: day,
      timezone: 'UTC',
      statuses,
      collectedTotal: payments._sum.total?.toFixed(2) ?? '0.00',
      currency: 'MAD',
      unavailableDishes: unavailable,
    };
  }
  @Roles('ADMIN') @Get('users') async users(@Query() query: PaginationDto) {
    const [items, total] = await this.db.$transaction([
      this.db.user.findMany({
        select: { ...publicUser, isActive: true },
        skip: query.offset,
        take: query.limit,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      }),
      this.db.user.count(),
    ]);
    return { items, total, offset: query.offset, limit: query.limit };
  }
  @Roles('ADMIN') @Patch('users/:id/access') async access(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() input: UserAccessDto,
    @CurrentActor() actor: Actor,
  ) {
    if (id === actor.id)
      throw new BadRequestException('You cannot change your own access');
    return this.db.$transaction(
      async (tx) => {
        const target = await tx.user.findUniqueOrThrow({ where: { id } });
        if (
          target.role === 'ADMIN' &&
          target.isActive &&
          (input.role !== 'ADMIN' || !input.isActive)
        ) {
          if (
            (await tx.user.count({
              where: { role: 'ADMIN', isActive: true },
            })) <= 1
          )
            throw new ConflictException(
              'At least one active administrator is required',
            );
        }
        const user = await tx.user.update({
          where: { id },
          data: input,
          select: { ...publicUser, isActive: true },
        });
        await tx.session.deleteMany({ where: { userId: id } });
        return user;
      },
      { isolationLevel: 'Serializable' },
    );
  }
}
