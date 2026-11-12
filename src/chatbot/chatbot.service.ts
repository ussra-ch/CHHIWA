import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { DatabaseService } from '../database/database.service.js';
import { Prisma } from '../generated/prisma/client.js';
import type { Actor } from '../auth/access.js';
import { digest, validToken } from '../common/crypto.js';
import type { PaginationDto } from '../common/dto.js';
import { AiService } from './ai.service.js';
import { KnowledgeService } from './knowledge.service.js';
import type { ConversationDto, MessageDto } from './chatbot.dto.js';

const safeConversation = {
  id: true,
  title: true,
  locale: true,
  version: true,
  createdAt: true,
  updatedAt: true,
} as const;
const fallback = {
  fr: 'Je n’ai pas d’information confirmée sur ce point. Consultez la carte ou contactez notre équipe.',
  en: 'I do not have confirmed information on this. Please check the menu or contact our team.',
  ar: 'ليست لدي معلومات مؤكدة حول هذا السؤال. يرجى مراجعة القائمة أو التواصل مع الفريق.',
};

@Injectable()
export class ChatbotService {
  constructor(
    private readonly db: DatabaseService,
    private readonly knowledge: KnowledgeService,
    private readonly ai: AiService,
  ) {}

  private owner(actor?: Actor, token?: string) {
    if (actor) return { userId: actor.id };
    if (!validToken(token)) throw new NotFoundException();
    return { userId: null, guestTokenHash: digest(token) };
  }

  create(input: ConversationDto, actor?: Actor, token?: string) {
    if (!actor && !validToken(token))
      throw new BadRequestException(
        'Guests must supply a random 32-byte base64url X-Guest-Token',
      );
    return this.db.chatbotConversation.create({
      data: { ...this.owner(actor, token), locale: input.locale },
      select: safeConversation,
    });
  }
  async list(actor: Actor, query: PaginationDto) {
    const where = { userId: actor.id };
    const [items, total] = await this.db.$transaction([
      this.db.chatbotConversation.findMany({
        where,
        select: safeConversation,
        orderBy: [{ updatedAt: 'desc' }, { id: 'desc' }],
        skip: query.offset,
        take: query.limit,
      }),
      this.db.chatbotConversation.count({ where }),
    ]);
    return { items, total, offset: query.offset, limit: query.limit };
  }
  async get(id: string, query: PaginationDto, actor?: Actor, token?: string) {
    const convo = await this.db.chatbotConversation.findFirst({
      where: { id, ...this.owner(actor, token) },
      select: safeConversation,
    });
    if (!convo) throw new NotFoundException();
    const [messages, total] = await this.db.$transaction([
      this.db.chatbotMessage.findMany({
        where: { conversationId: id },
        orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
        skip: query.offset,
        take: query.limit,
      }),
      this.db.chatbotMessage.count({ where: { conversationId: id } }),
    ]);
    return {
      ...convo,
      messages,
      total,
      offset: query.offset,
      limit: query.limit,
    };
  }

  async remove(id: string, actor?: Actor, token?: string) {
    const result = await this.db.chatbotConversation.deleteMany({
      where: { id, ...this.owner(actor, token) },
    });
    if (!result.count) throw new NotFoundException();
    return { success: true };
  }

  async message(id: string, input: MessageDto, actor?: Actor, token?: string) {
    const conversation = await this.db.chatbotConversation.findFirst({
      where: { id, ...this.owner(actor, token) },
    });
    if (!conversation) throw new NotFoundException();
    const replay = async () => {
      const existing = await this.db.chatbotMessage.findFirst({
        where: { id: input.requestKey, conversationId: id, role: 'USER' },
      });
      if (!existing) return null;
      if (existing.content !== input.content)
        throw new ConflictException(
          'Message key was already used with different input',
        );
      const response = await this.db.chatbotMessage.findFirst({
        where: {
          conversationId: id,
          role: 'ASSISTANT',
          metadata: { path: ['responseTo'], equals: input.requestKey },
        },
      });
      if (!response) return null;
      const latest = await this.db.chatbotConversation.findUniqueOrThrow({
        where: { id },
        select: { version: true },
      });
      return { message: response, version: latest.version };
    };
    const existing = await replay();
    if (existing) return existing;
    if (conversation.version !== input.expectedVersion)
      throw new ConflictException(
        'Conversation changed; reload it before sending',
      );
    const locale =
      conversation.locale in fallback
        ? (conversation.locale as keyof typeof fallback)
        : 'fr';
    const sensitive = /allerg|gluten|traces|حساس|غلوتين/i.test(input.content);
    const actions =
      /\b(add|ajout|payer|pay|commander|annul|cancel|order status|suivi)\b/i.test(
        input.content,
      );
    const sources =
      sensitive || actions
        ? []
        : await this.knowledge.retrieve(input.content, locale);
    const generated = sources.length
      ? await this.ai.answer(input.content, locale, sources)
      : null;
    const content = sensitive
      ? {
          fr: 'Je ne peux pas garantir l’absence d’allergènes ou de traces. Vérifiez la fiche du plat et confirmez avec notre équipe avant de commander.',
          en: 'I cannot guarantee the absence of allergens or traces. Please confirm with our team before ordering.',
          ar: 'لا يمكنني ضمان غياب مسببات الحساسية أو آثارها. يرجى التأكد مع الفريق قبل الطلب.',
        }[locale]
      : actions
        ? {
            fr: 'Je ne peux pas modifier votre panier ou votre commande ici. Utilisez la carte, le panier ou votre lien de suivi pour confirmer une action.',
            en: 'I cannot modify your basket or order here. Please use the menu, basket or private tracking page to confirm an action.',
            ar: 'لا يمكنني تعديل السلة أو الطلب هنا. يرجى استعمال القائمة أو السلة أو رابط تتبع الطلب لتأكيد أي إجراء.',
          }[locale]
        : (generated?.answer ??
          (sources.length
            ? sources.map((source) => source.content).join('\n\n')
            : fallback[locale]));
    const selected = generated
      ? sources.filter((source) => generated.sourceIds.includes(source.id))
      : sources;
    const metadata = {
      responseTo: input.requestKey,
      mode: generated ? 'AI' : 'RETRIEVAL',
      handoff: sensitive || actions || !sources.length,
      sources: selected.map(({ id: sourceId, title, type, href }) => ({
        id: sourceId,
        title,
        type,
        href,
      })),
    };
    try {
      return await this.db.$transaction(async (tx) => {
        const locked = await tx.chatbotConversation.updateMany({
          where: {
            id,
            version: input.expectedVersion,
            ...this.owner(actor, token),
          },
          data: {
            version: { increment: 1 },
            title: conversation.title ?? input.content.slice(0, 200),
          },
        });
        if (!locked.count)
          throw new ConflictException(
            'Conversation changed; reload it before sending',
          );
        const previous = await tx.chatbotMessage.findFirst({
          where: { conversationId: id },
          select: { createdAt: true },
          orderBy: { createdAt: 'desc' },
        });
        const now = new Date(
          Math.max(Date.now(), (previous?.createdAt.getTime() ?? 0) + 1),
        );
        await tx.chatbotMessage.create({
          data: {
            id: input.requestKey,
            conversationId: id,
            role: 'USER',
            content: input.content,
            createdAt: now,
          },
        });
        const message = await tx.chatbotMessage.create({
          data: {
            conversationId: id,
            role: 'ASSISTANT',
            content,
            metadata,
            createdAt: new Date(now.getTime() + 1),
          },
        });
        return { message, version: input.expectedVersion + 1 };
      });
    } catch (error) {
      if (
        error instanceof ConflictException ||
        (error instanceof Prisma.PrismaClientKnownRequestError &&
          error.code === 'P2002')
      ) {
        const retry = await replay();
        if (retry) return retry;
      }
      throw error;
    }
  }
}
