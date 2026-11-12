import { Optional } from '../common/dto.js';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsString,
  IsUrl,
  IsUUID,
  Length,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { SearchDto, Trim } from '../common/dto.js';

export class MenuQueryDto extends SearchDto {
  @Optional() @IsUUID() categoryId?: string;
  @Optional() @IsIn(['true', 'false']) vegetarian?: string;
}

export class CategoryDto {
  @Trim() @IsString() @Length(1, 120) name: string;
  @Matches(/^[a-z0-9]+(?:-[a-z0-9]+)*$/) @MaxLength(160) slug: string;
  @Optional() @Trim() @IsString() @MaxLength(2000) description?: string;
  @Optional() @IsInt() @Min(0) @Max(10000) sortOrder?: number;
  @Optional() @IsBoolean() isActive?: boolean;
}

export class IngredientDto {
  @Trim() @IsString() @Length(1, 120) name: string;
  @Optional() @Trim() @IsString() @MaxLength(2000) description?: string;
  @IsBoolean() isAllergen: boolean;
}

export class ItemIngredientDto {
  @IsUUID() ingredientId: string;
  @Optional() @Matches(/^\d{1,6}(?:\.\d{1,3})?$/) quantity?: string;
  @Optional() @Trim() @IsString() @Length(1, 30) unit?: string;
  @IsBoolean() isOptional: boolean;
}

export class MenuItemDto {
  @IsUUID() categoryId: string;
  @Trim() @IsString() @Length(1, 160) name: string;
  @Matches(/^[a-z0-9]+(?:-[a-z0-9]+)*$/) @MaxLength(200) slug: string;
  @Optional() @Trim() @IsString() @MaxLength(4000) description?: string;
  @Matches(/^\d{1,6}\.\d{2}$/) price: string;
  @Optional() @IsIn(['MAD']) currency?: 'MAD';
  @Optional()
  @IsUrl({ protocols: ['https'], require_protocol: true })
  @MaxLength(2000)
  imageUrl?: string;
  @Optional() @IsBoolean() isAvailable?: boolean;
  @Optional() @IsInt() @Min(0) @Max(480) preparationMinutes?: number;
  @Optional()
  @IsArray()
  @ArrayMaxSize(2)
  @ArrayUnique()
  @IsIn(['VEGETARIAN', 'VEGAN'], { each: true })
  dietaryTags?: string[];
  @IsArray()
  @ArrayMaxSize(50)
  @ArrayUnique((item: ItemIngredientDto) => item.ingredientId)
  @ValidateNested({ each: true })
  @Type(() => ItemIngredientDto)
  ingredients: ItemIngredientDto[];
}

export class AvailabilityDto {
  @IsBoolean() isAvailable: boolean;
}

export class FaqDto {
  @Trim() @IsString() @Length(1, 500) question: string;
  @Trim() @IsString() @Length(1, 6000) answer: string;
  @IsIn(['fr', 'ar', 'en']) locale: string;
  @IsBoolean() isPublished: boolean;
  @Optional() @IsInt() @Min(0) @Max(10000) sortOrder?: number;
}
