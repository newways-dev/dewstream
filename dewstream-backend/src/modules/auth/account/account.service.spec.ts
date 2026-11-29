import { describe, expect, it, vi } from 'vitest'

import { AccountService } from './account.service'

const INPUT = {
	username: 'new-user',
	email: 'new-user@example.com',
	password: 'some-password'
}

const setup = () => {
	const prisma = {
		user: {
			findUnique: vi.fn().mockResolvedValue(null),
			create: vi.fn().mockResolvedValue({ id: 'user-1' }),
			delete: vi.fn().mockResolvedValue({})
		}
	}
	const verification = { sendVerificationToken: vi.fn() }
	const service = new AccountService(prisma as any, verification as any)

	return { service, prisma, verification }
}

describe('AccountService.create', () => {
	it('keeps the account when the verification email is sent', async () => {
		const { service, prisma } = setup()

		await expect(service.create(INPUT)).resolves.toBe(true)
		expect(prisma.user.delete).not.toHaveBeenCalled()
	})

	it('removes the account when the email cannot be sent, so sign-up can be repeated', async () => {
		const { service, prisma, verification } = setup()
		verification.sendVerificationToken.mockRejectedValue(
			new Error('SMTP is down')
		)

		await expect(service.create(INPUT)).rejects.toThrow(
			'Could not send the verification email'
		)
		expect(prisma.user.delete).toHaveBeenCalledWith({
			where: { id: 'user-1' }
		})
	})
})
