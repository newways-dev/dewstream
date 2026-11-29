import { describe, expect, it, vi } from 'vitest'

import { TelegramBotLauncher } from './telegram-bot.launcher'

const createBot = (getMe: () => Promise<unknown>, launch = () => new Promise(() => {})) => ({
	telegram: { getMe: vi.fn(getMe) },
	launch: vi.fn(launch),
	stop: vi.fn()
})

describe('TelegramBotLauncher', () => {
	it('does not start the bot and does not throw when the token is invalid', async () => {
		const bot = createBot(() => Promise.reject(new Error('401: Unauthorized')))
		const launcher = new TelegramBotLauncher(bot as any)

		await expect(launcher.onApplicationBootstrap()).resolves.toBeUndefined()

		expect(bot.launch).not.toHaveBeenCalled()
	})

	it('starts the bot when the token is valid', async () => {
		const bot = createBot(() => Promise.resolve({ id: 1 }))
		const launcher = new TelegramBotLauncher(bot as any)

		await launcher.onApplicationBootstrap()

		expect(bot.launch).toHaveBeenCalledTimes(1)
	})

	it('survives a failure of the running bot', async () => {
		const bot = createBot(
			() => Promise.resolve({ id: 1 }),
			() => Promise.reject(new Error('network down'))
		)
		const launcher = new TelegramBotLauncher(bot as any)

		await expect(launcher.onApplicationBootstrap()).resolves.toBeUndefined()
		// let the rejected launch() promise be handled
		await new Promise(resolve => setTimeout(resolve, 0))

		// the stopped bot is not stopped a second time on shutdown
		launcher.onApplicationShutdown('SIGTERM')
		expect(bot.stop).not.toHaveBeenCalled()
	})

	it('stops a running bot on shutdown', async () => {
		const bot = createBot(() => Promise.resolve({ id: 1 }))
		const launcher = new TelegramBotLauncher(bot as any)

		await launcher.onApplicationBootstrap()
		launcher.onApplicationShutdown('SIGTERM')

		expect(bot.stop).toHaveBeenCalledWith('SIGTERM')
	})

	it('does nothing on shutdown when the bot never started', async () => {
		const bot = createBot(() => Promise.reject(new Error('401')))
		const launcher = new TelegramBotLauncher(bot as any)

		await launcher.onApplicationBootstrap()
		launcher.onApplicationShutdown('SIGTERM')

		expect(bot.stop).not.toHaveBeenCalled()
	})
})
