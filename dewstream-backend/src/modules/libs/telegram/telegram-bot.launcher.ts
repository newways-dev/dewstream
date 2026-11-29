import {
	Injectable,
	Logger,
	OnApplicationBootstrap,
	OnApplicationShutdown
} from '@nestjs/common'
import { InjectBot } from 'nestjs-telegraf'
import { Context, Telegraf } from 'telegraf'

/**
 * Starts the Telegram bot without letting a bad token take the API down.
 *
 * The bot is optional: if the token is missing or invalid, the API logs a warning
 * and keeps running, only without Telegram notifications and login.
 */
@Injectable()
export class TelegramBotLauncher
	implements OnApplicationBootstrap, OnApplicationShutdown
{
	private readonly logger = new Logger(TelegramBotLauncher.name)
	private isRunning = false

	public constructor(
		@InjectBot() private readonly bot: Telegraf<Context>
	) {}

	public async onApplicationBootstrap() {
		try {
			await this.bot.telegram.getMe()
		} catch (error) {
			this.logger.warn(
				`Telegram bot is disabled: ${(error as Error).message}. ` +
					'Set a valid TELEGRAM_BOT_TOKEN to enable it.'
			)
			return
		}

		this.isRunning = true

		// launch() resolves only when the bot stops, so it must not be awaited
		this.bot.launch().catch(error => {
			this.isRunning = false
			this.logger.error(
				`Telegram bot stopped: ${(error as Error).message}`
			)
		})

		this.logger.log('Telegram bot started')
	}

	public onApplicationShutdown(signal?: string) {
		if (!this.isRunning) return

		this.isRunning = false
		this.bot.stop(signal)
	}
}
