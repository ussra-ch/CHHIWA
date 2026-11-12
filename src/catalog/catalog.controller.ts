import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import { Public, Roles } from '../auth/access.js';
import { LocaleDto, PaginationDto } from '../common/dto.js';
import {
  AvailabilityDto,
  CategoryDto,
  FaqDto,
  IngredientDto,
  MenuItemDto,
  MenuQueryDto,
} from './catalog.dto.js';
import { CatalogService } from './catalog.service.js';

@Public()
@Controller()
export class CatalogController {
  constructor(private readonly catalog: CatalogService) {}
  @Get('menu/categories') categories() {
    return this.catalog.categories();
  }
  @Get('menu/items') items(@Query() query: MenuQueryDto) {
    return this.catalog.items(query);
  }
  @Get('menu/items/:id') item(@Param('id', ParseUUIDPipe) id: string) {
    return this.catalog.item(id);
  }
  @Get('faqs') faqs(@Query() query: LocaleDto) {
    return this.catalog.faqs(query.locale);
  }
}

@Roles('STAFF', 'ADMIN')
@Controller('staff')
export class StaffCatalogController {
  constructor(private readonly catalog: CatalogService) {}
  @Get('categories') categories() {
    return this.catalog.categories(true);
  }
  @Post('categories') createCategory(@Body() body: CategoryDto) {
    return this.catalog.saveCategory(body);
  }
  @Put('categories/:id') category(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: CategoryDto,
  ) {
    return this.catalog.saveCategory(body, id);
  }
  @Get('menu/items') items(@Query() query: MenuQueryDto) {
    return this.catalog.items(query, true);
  }
  @Get('menu/items/:id') item(@Param('id', ParseUUIDPipe) id: string) {
    return this.catalog.item(id, true);
  }
  @Post('menu/items') create(@Body() body: MenuItemDto) {
    return this.catalog.saveItem(body);
  }
  @Put('menu/items/:id') update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: MenuItemDto,
  ) {
    return this.catalog.saveItem(body, id);
  }
  @Patch('menu/items/:id/availability') availability(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: AvailabilityDto,
  ) {
    return this.catalog.availability(id, body.isAvailable);
  }
  @Get('ingredients') ingredients() {
    return this.catalog.ingredients();
  }
  @Post('ingredients') createIngredient(@Body() body: IngredientDto) {
    return this.catalog.saveIngredient(body);
  }
  @Put('ingredients/:id') ingredient(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: IngredientDto,
  ) {
    return this.catalog.saveIngredient(body, id);
  }
  @Get('faqs') faqs(@Query() query: PaginationDto) {
    return this.catalog.staffFaqs(query);
  }
  @Post('faqs') createFaq(@Body() body: FaqDto) {
    return this.catalog.saveFaq(body);
  }
  @Put('faqs/:id') faq(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: FaqDto,
  ) {
    return this.catalog.saveFaq(body, id);
  }
}
