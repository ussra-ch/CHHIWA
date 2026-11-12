import {
  Body,
  Controller,
  Delete,
  Get,
  Headers,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { CurrentActor, OptionalAuth, Roles } from '../auth/access.js';
import type { Actor } from '../auth/access.js';
import { PaginationDto } from '../common/dto.js';
import {
  ConversationDto,
  KnowledgeSyncDto,
  MessageDto,
} from './chatbot.dto.js';
import { ChatbotService } from './chatbot.service.js';
import { KnowledgeService } from './knowledge.service.js';

@Controller('chatbot/conversations')
export class ChatbotController {
  constructor(private readonly chat: ChatbotService) {}
  @OptionalAuth()
  @Post()
  @Throttle({ default: { limit: 10, ttl: 60000 } })
  create(
    @Body() body: ConversationDto,
    @CurrentActor() actor?: Actor,
    @Headers('x-guest-token') token?: string,
  ) {
    return this.chat.create(body, actor, token);
  }
  @Get() list(@CurrentActor() actor: Actor, @Query() query: PaginationDto) {
    return this.chat.list(actor, query);
  }
  @OptionalAuth()
  @Get(':id')
  get(
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: PaginationDto,
    @CurrentActor() actor?: Actor,
    @Headers('x-guest-token') token?: string,
  ) {
    return this.chat.get(id, query, actor, token);
  }
  @OptionalAuth()
  @Delete(':id')
  remove(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentActor() actor?: Actor,
    @Headers('x-guest-token') token?: string,
  ) {
    return this.chat.remove(id, actor, token);
  }
  @OptionalAuth()
  @Post(':id/messages')
  @HttpCode(200)
  @Throttle({ default: { limit: 12, ttl: 60000 } })
  message(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: MessageDto,
    @CurrentActor() actor?: Actor,
    @Headers('x-guest-token') token?: string,
  ) {
    return this.chat.message(id, body, actor, token);
  }
}

@Roles('ADMIN', 'STAFF')
@Controller('staff/knowledge')
export class KnowledgeController {
  constructor(private readonly knowledge: KnowledgeService) {}
  @Post('synchronize')
  @HttpCode(200)
  @Throttle({ default: { limit: 2, ttl: 60000 } })
  synchronize(@Body() body: KnowledgeSyncDto) {
    return this.knowledge.synchronize(body);
  }
}
