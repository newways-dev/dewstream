import { ConfigService } from '@nestjs/config'
import type { TelegrafModuleOptions } from 'nestjs-telegraf'

export function getTelegrafConfig(
	configService: ConfigService
): TelegrafModuleOptions {
	return {
		token: configService.getOrThrow<string>('TELEGRAM_BOT_TOKEN'),
		// nestjs-telegraf calls bot.launch() without handling its failure, so an invalid
		// token would crash the whole API. TelegramBotLauncher starts the bot safely.
		launchOptions: false
	}
}
