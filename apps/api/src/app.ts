import 'reflect-metadata'
import { Module } from '@nestjs/common'
import { NestFactory } from '@nestjs/core'
import type { NestExpressApplication } from '@nestjs/platform-express'
import { toNodeHandler } from 'better-auth/node'
import { auth } from './auth.js'
import { PatternsController } from './patterns.controller.js'
import { PublicController } from './public.controller.js'

@Module({ controllers: [PublicController, PatternsController] })
class AppModule {}

export async function createApp() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, { bodyParser: false })
  // Better Auth reads the raw body, so it must come before the JSON parser.
  app.getHttpAdapter().getInstance().all('/api/auth/{*path}', toNodeHandler(auth))
  // Room for the largest chart people really write; the default is 100 kB.
  app.useBodyParser('json', { limit: '1mb' })
  return app
}
