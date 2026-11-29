import { describe, expect, it, vi } from 'vitest'

import { BUTTONS } from './telegram.buttons'
import { TelegramService } from './telegram.service'

const setup = (siteUrl = 'https://stream.example.com') => {
	const prisma = { user: { findUnique: vi.fn().mockResolvedValue(null) } }
	const config = {
		getOrThrow: (key: string) =>
			key === 'ALLOWED_ORIGIN' ? siteUrl : '1:test-token'
	}
	const service = new TelegramService(prisma as any, config as any)
	const sendMessage = vi
		.spyOn(service.telegram, 'sendMessage')
		.mockResolvedValue({} as any)

	return { service, sendMessage }
}

describe('TelegramService', () => {
	it('links to the address of this deployment', async () => {
		const { service, sendMessage } = setup()

		await service.sendAccountDeletion('42')

		expect(sendMessage.mock.calls[0][1]).toContain(
			'href="https://stream.example.com/account/create"'
		)
	})

	it('does not throw when a message cannot be delivered', async () => {
		const { service, sendMessage } = setup()
		sendMessage.mockRejectedValue(new Error('bot was blocked by the user'))

		await expect(service.sendVerifyChannel('42')).resolves.toBeUndefined()
	})

	it('answers a chat that is not linked to an account', async () => {
		const { service } = setup()
		const ctx = { chat: { id: 42 }, replyWithHTML: vi.fn() }

		await service.onMe(ctx as any)
		await service.onFollows(ctx as any)

		expect(ctx.replyWithHTML).toHaveBeenCalledTimes(2)
	})

	it('leaves out URL buttons that Telegram would reject on localhost', () => {
		const urls = (siteUrl: string) =>
			BUTTONS.profile(siteUrl).reply_markup.inline_keyboard.flat().length

		expect(urls('http://localhost:3000')).toBe(0)
		expect(urls('https://stream.example.com')).toBe(1)
	})
})
