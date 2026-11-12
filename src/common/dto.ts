import { Transform, Type } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsString,
  Max,
  MaxLength,
  Min,
  ValidateIf,
} from 'class-validator';

// Omitted fields are optional; explicit null still has to pass validation.
export const Optional = () =>
  ValidateIf((_object, value) => value !== undefined);

export const Trim = () =>
  Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  );
export const Lowercase = () =>
  Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  );

export class PaginationDto {
  @Optional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(100000)
  offset = 0;

  @Optional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(50)
  limit = 20;
}

export class LocaleDto {
  @Optional()
  @IsIn(['fr', 'ar', 'en'])
  locale: 'fr' | 'ar' | 'en' = 'fr';
}

export class SearchDto extends PaginationDto {
  @Optional()
  @Trim()
  @IsString()
  @MaxLength(100)
  search?: string;
}
