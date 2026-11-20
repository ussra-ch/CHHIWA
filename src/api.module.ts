import { Module } from '@nestjs/common';
import { AuthController } from './auth/auth.controller.js';
import { AuthService } from './auth/auth.service.js';
import {
  CatalogController,
  StaffCatalogController,
} from './catalog/catalog.controller.js';
import { CatalogService } from './catalog/catalog.service.js';
import {
  OrdersController,
  StaffOrdersController,
} from './orders/orders.controller.js';
import { OrdersService } from './orders/orders.service.js';
import {
  ChatbotController,
  KnowledgeController,
} from './chatbot/chatbot.controller.js';
import { ChatbotService } from './chatbot/chatbot.service.js';
import { KnowledgeService } from './chatbot/knowledge.service.js';
import { AiService } from './chatbot/ai.service.js';
import { DashboardService } from './staff/dashboard.service.js';
import { StaffController } from './staff/staff.controller.js';

@Module({
  controllers: [
    AuthController,
    CatalogController,
    StaffCatalogController,
    OrdersController,
    StaffOrdersController,
    ChatbotController,
    KnowledgeController,
    StaffController,
  ],
  providers: [
    AuthService,
    CatalogService,
    OrdersService,
    ChatbotService,
    KnowledgeService,
    AiService,
    DashboardService,
  ],
})
export class ApiModule {}
