import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { CronService } from './cron.service'

const DAY = 24 * 60 * 60 * 1000

const createService = (deactivated: any[] = []) => {
	const prisma = {
		user: {
			findMany: vi.fn().mockResolvedValue(deactivated),
			deleteMany: vi.fn().mockResolvedValue({ count: deactivated.length })
		}
	}
	const mail = { sendAcccountDeletion: vi.fn() }
	const telegram = { sendAccountDeletion: vi.fn() }
	const storage = { remove: vi.fn() }

	const service = new CronService(
		prisma as any,
		mail as any,
		{} as any,
		telegram as any,
		storage as any
	)

	return { service, prisma, mail, telegram, storage }
}

describe('CronService.deleteDeactivatedAccounts', () => {
	beforeEach(() => {
		vi.useFakeTimers()
		// a date whose seconds and day of the month differ, like most real moments
		vi.setSystemTime(new Date('2026-11-17T14:30:42Z'))
	})

	afterEach(() => {
		vi.useRealTimers()
	})

	it('only looks at accounts deactivated at least seven days ago', async () => {
		const { service, prisma } = createService()

		await service.deleteDeactivatedAccounts()

		const { where } = prisma.user.findMany.mock.calls[0][0]
		const cutoff: Date = where.deactivatedAt.lte

		expect(where.isDeactivated).toBe(true)
		expect(Date.now() - cutoff.getTime()).toBe(7 * DAY)
	})

	it('never puts the cutoff in the future (an account deactivated now must survive)', async () => {
		const { service, prisma } = createService()

		await service.deleteDeactivatedAccounts()

		const cutoff: Date = prisma.user.findMany.mock.calls[0][0].where.deactivatedAt.lte

		expect(cutoff.getTime()).toBeLessThan(Date.now())
	})

	it('deletes with the same cutoff it searched with', async () => {
		const { service, prisma } = createService()

		await service.deleteDeactivatedAccounts()

		expect(prisma.user.deleteMany.mock.calls[0][0].where).toEqual(
			prisma.user.findMany.mock.calls[0][0].where
		)
	})

	it('notifies the owner and removes the files of each deleted account', async () => {
		const { service, mail, telegram, storage } = createService([
			{
				email: 'a@example.com',
				telegramId: '1',
				avatar: 'avatars/a.webp',
				notificationSettings: { telegramNotifications: true },
				stream: { thumbnailUrl: 'streams/a.webp' }
			},
			{
				email: 'b@example.com',
				telegramId: null as string | null,
				avatar: null as string | null,
				notificationSettings: { telegramNotifications: true },
				stream: { thumbnailUrl: null as string | null }
			}
		])

		await service.deleteDeactivatedAccounts()

		expect(mail.sendAcccountDeletion).toHaveBeenCalledTimes(2)
		// Telegram only for the user who linked it and enabled it
		expect(telegram.sendAccountDeletion).toHaveBeenCalledTimes(1)
		expect(telegram.sendAccountDeletion).toHaveBeenCalledWith('1')
		expect(storage.remove).toHaveBeenCalledWith('avatars/a.webp')
		expect(storage.remove).toHaveBeenCalledWith('streams/a.webp')
		expect(storage.remove).toHaveBeenCalledTimes(2)
	})

	it('still deletes the accounts when an email cannot be sent', async () => {
		const account = (email: string) => ({
			email,
			telegramId: null as string | null,
			avatar: null as string | null,
			notificationSettings: { telegramNotifications: false },
			stream: { thumbnailUrl: null as string | null }
		})
		const { service, mail, prisma } = createService([
			account('a@example.com'),
			account('b@example.com')
		])
		mail.sendAcccountDeletion.mockRejectedValueOnce(new Error('SMTP is down'))

		await service.deleteDeactivatedAccounts()

		expect(mail.sendAcccountDeletion).toHaveBeenCalledTimes(2)
		expect(prisma.user.deleteMany).toHaveBeenCalledOnce()
	})
})

describe('CronService.verifyChannels', () => {
	it.each([
		[9, false],
		[10, true]
	])('with %i followers verifies the channel: %s', async (followers, verified) => {
		const prisma = {
			user: {
				findMany: vi.fn().mockResolvedValue([
					{
						id: 'user-1',
						isVerified: false,
						notificationSettings: {}
					}
				]),
				update: vi.fn()
			},
			follow: { count: vi.fn().mockResolvedValue(followers) }
		}
		const service = new CronService(
			prisma as any,
			{ sendVerifyChannel: vi.fn() } as any,
			{} as any,
			{} as any,
			{} as any
		)

		await service.verifyChannels()

		expect(prisma.user.update.mock.calls.length > 0).toBe(verified)
	})
})
