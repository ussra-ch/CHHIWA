import { Optional } from '../common/dto.js';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsEnum,
  IsInt,
  IsString,
  IsUUID,
  Length,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { Trim, PaginationDto } from '../common/dto.js';
import { OrderStatus, OrderType } from '../generated/prisma/enums.js';

export class AddressDto {
  @Trim() @IsString() @Length(3, 300) street: string;
  @Trim() @IsString() @Length(2, 100) city: string;
  @Optional() @Trim() @IsString() @MaxLength(300) details?: string;
}

export class BasketItemDto {
  @IsUUID() menuItemId: string;
  @IsInt() @Min(1) @Max(20) quantity: number;
  @Optional() @Trim() @IsString() @MaxLength(500) notes?: string;
  @Optional()
  @IsArray()
  @ArrayMaxSize(50)
  @ArrayUnique()
  @IsUUID('all', { each: true })
  excludedIngredientIds?: string[];
}

export class BasketDto {
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(50)
  @ValidateNested({ each: true })
  @Type(() => BasketItemDto)
  items: BasketItemDto[];
  @IsEnum(OrderType) type: OrderType;
  @Optional()
  @ValidateNested()
  @Type(() => AddressDto)
  deliveryAddress?: AddressDto;
}

export class CreateOrderDto extends BasketDto {
  @IsUUID() checkoutKey: string;
  @Trim() @IsString() @Length(1, 160) customerName: string;
  @Trim() @Matches(/^\+[1-9]\d{7,14}$/) customerPhone: string;
  @Optional() @Trim() @IsString() @MaxLength(1000) notes?: string;
  @Matches(/^\d{1,10}\.\d{2}$/) expectedTotal: string;
}

export class OrdersQueryDto extends PaginationDto {
  @Optional() @IsEnum(OrderStatus) status?: OrderStatus;
}

export class OrderStatusDto {
  @IsEnum(OrderStatus) expectedStatus: OrderStatus;
  @IsEnum(OrderStatus) status: OrderStatus;
}
