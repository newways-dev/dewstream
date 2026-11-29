import { Global, Module } from '@nestjs/common'
import { ConfigModule, ConfigService } from '@nestjs/config'
import { TelegrafModule } from 'nestjs-telegraf'

import { getTelegrafConfig } from '@/core/config/telegraf.config'

import { TelegramBotLauncher } from './telegram-bot.launcher'
import { TelegramService } from './telegram.service'

@Global()
@Module({
	imports: [
		TelegrafModule.forRootAsync({
			imports: [ConfigModule],
			useFactory: getTelegrafConfig,
			inject: [ConfigService]
		})
	],
	providers: [TelegramService, TelegramBotLauncher],
	exports: [TelegramService]
})
export class TelegramModule {}
