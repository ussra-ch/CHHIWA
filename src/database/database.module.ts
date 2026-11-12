import { Global, Module } from '@nestjs/common';
import { DatabaseService } from './database.service.js';
import { VectorSearchService } from './vector-search.service.js';

@Global()
@Module({
  providers: [DatabaseService, VectorSearchService],
  exports: [DatabaseService, VectorSearchService],
})
export class DatabaseModule {}
