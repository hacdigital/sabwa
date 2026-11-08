import 'reflect-metadata';
import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
   import type { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import { AppModule } from './app.module';
import { PrismaExceptionFilter } from './common/prisma-exception.filter';
import { assertEnv, env } from './config/env';

async function bootstrap() {
  assertEnv();
     const app = await NestFactory.create<NestExpressApplication>(AppModule, { rawBody: true }); // rawBody: verifikasi tanda tangan webhook
  if (env.trustProxy) app.getHttpAdapter().getInstance().set('trust proxy', 1);
  app.useBodyParser('json', { limit: '3mb' }); // impor CSV
  app.use(helmet());
  app.use(cookieParser());
  app.enableCors({ origin: env.webOrigin, credentials: true });
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
  app.useGlobalFilters(new PrismaExceptionFilter());
  app.enableShutdownHooks();

  if (!env.isProd) {
    const doc = SwaggerModule.createDocument(app, new DocumentBuilder().setTitle(`${env.appName} API`).setVersion('0.1').addCookieAuth(env.cookieName).build());
    SwaggerModule.setup('docs', app, doc);
  }
  await app.listen(env.port, '0.0.0.0');
  console.log(`API berjalan di port ${env.port}`);
}
bootstrap();
