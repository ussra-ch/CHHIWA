import { NestFactory } from '@nestjs/core';
import { AppModule, ObserveInstrument } from './app.module.js';
import { configureHttp } from './common/http.js';

async function bootstrap() {
  const app = await NestFactory.create(AppModule, {
    ...(process.env.OBSERVE_ENABLED === 'true'
      ? { instrument: ObserveInstrument }
      : {}),
  });
  configureHttp(app);
  await app.listen(process.env.PORT ?? 3000);
}
await bootstrap();
