import {
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { CurrentActor, OptionalAuth, Public, Roles } from '../auth/access.js';
import type { Actor } from '../auth/access.js';
import {
  BasketDto,
  CreateOrderDto,
  OrdersQueryDto,
  OrderStatusDto,
} from './orders.dto.js';
import { OrdersService } from './orders.service.js';
import { deliveryConfig } from './checkout.js';

@Controller()
export class OrdersController {
  constructor(private readonly orders: OrdersService) {}
  @Public() @Get('store') store() {
    const delivery = deliveryConfig();
    return {
      currency: 'MAD',
      locales: ['fr', 'ar', 'en'],
      paymentMethods: ['CASH'],
      orderTypes: delivery.enabled
        ? ['PICKUP', 'DINE_IN', 'DELIVERY']
        : ['PICKUP', 'DINE_IN'],
      delivery,
    };
  }
  @Public()
  @Post('checkout/quote')
  @HttpCode(200)
  quote(@Body() input: BasketDto) {
    return this.orders.quote(input);
  }
  @OptionalAuth()
  @Post('orders')
  @Throttle({ default: { limit: 10, ttl: 60000 } })
  create(
    @Body() input: CreateOrderDto,
    @CurrentActor() actor: Actor | undefined,
    @Headers('x-guest-token') guestToken?: string,
  ) {
    return this.orders.create(input, actor, guestToken);
  }
  @Get('orders') list(
    @Query() query: OrdersQueryDto,
    @CurrentActor() actor: Actor,
  ) {
    return this.orders.list(query, actor);
  }
  @OptionalAuth()
  @Get('orders/:id')
  get(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentActor() actor: Actor | undefined,
    @Headers('x-guest-token') token?: string,
  ) {
    return this.orders.get(id, actor, token);
  }
}

@Roles('STAFF', 'ADMIN')
@Controller('staff/orders')
export class StaffOrdersController {
  constructor(private readonly orders: OrdersService) {}
  @Get() list(@Query() query: OrdersQueryDto) {
    return this.orders.list(query);
  }
  @Get(':id') get(@Param('id', ParseUUIDPipe) id: string) {
    return this.orders.get(id, undefined, undefined, true);
  }
  @Patch(':id/status') status(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() input: OrderStatusDto,
  ) {
    return this.orders.status(id, input);
  }
  @Post(':id/collect-cash')
  @HttpCode(200)
  collect(@Param('id', ParseUUIDPipe) id: string) {
    return this.orders.collectCash(id);
  }
}
