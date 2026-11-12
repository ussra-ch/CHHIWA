import {
  ArrayMaxSize,
  ArrayUnique,
  IsArray,
  IsInt,
  IsString,
  IsUUID,
  Length,
  Min,
} from 'class-validator';
import { LocaleDto, Trim } from '../common/dto.js';

export class ConversationDto extends LocaleDto {}
export class MessageDto {
  @IsUUID() requestKey: string;
  @IsInt() @Min(0) expectedVersion: number;
  @Trim() @IsString() @Length(1, 2000) content: string;
}

export class KnowledgeSyncDto {
  @IsArray()
  @ArrayMaxSize(100)
  @ArrayUnique()
  @IsUUID('all', { each: true })
  menuItemIds: string[];
  @IsArray()
  @ArrayMaxSize(100)
  @ArrayUnique()
  @IsUUID('all', { each: true })
  faqIds: string[];
}
