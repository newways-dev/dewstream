import { describe, expect, it, vi } from 'vitest'

import { generateToken } from './generate-token.util'

const user = { id: 'user-1' } as any
const FIVE_MINUTES = 5 * 60 * 1000

const createPrisma = (existing: { id: string } | null = null) => {
	const token = {
		findFirst: vi.fn().mockResolvedValue(existing),
		delete: vi.fn().mockResolvedValue({}),
		create: vi.fn().mockImplementation(async ({ data }) => ({ ...data }))
	}

	return { token, prisma: { token } as any }
}

describe('generateToken', () => {
	it('creates a UUID token that expires in five minutes', async () => {
		const { prisma, token } = createPrisma()
		const before = Date.now()

		const result = await generateToken(prisma, user, 'EMAIL_VERIFY' as any)

		expect(result.token).toMatch(
			/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/
		)
		expect(result.expiresIn.getTime() - before).toBeGreaterThanOrEqual(
			FIVE_MINUTES - 50
		)
		expect(result.expiresIn.getTime() - before).toBeLessThan(FIVE_MINUTES + 1000)
		expect(token.create).toHaveBeenCalledTimes(1)
		expect(token.delete).not.toHaveBeenCalled()
	})

	it('creates a six-digit numeric code when UUID is turned off', async () => {
		const { prisma } = createPrisma()

		const result = await generateToken(prisma, user, 'TELEGRAM_AUTH' as any, false)

		expect(result.token).toMatch(/^\d{6}$/)
	})

	it('removes the previous token of the same type before creating a new one', async () => {
		const { prisma, token } = createPrisma({ id: 'old-token' })

		await generateToken(prisma, user, 'PASSWORD_RESET' as any)

		expect(token.findFirst).toHaveBeenCalledWith({
			where: { type: 'PASSWORD_RESET', user: { id: 'user-1' } }
		})
		expect(token.delete).toHaveBeenCalledWith({ where: { id: 'old-token' } })
		expect(token.create).toHaveBeenCalledTimes(1)
	})

	it('connects the new token to the user', async () => {
		const { prisma, token } = createPrisma()

		await generateToken(prisma, user, 'EMAIL_VERIFY' as any)

		expect(token.create.mock.calls[0][0].data.user).toEqual({
			connect: { id: 'user-1' }
		})
	})
})
