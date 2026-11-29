import { hash } from 'argon2'
import { Secret, TOTP } from 'otpauth'
import { beforeAll, describe, expect, it, vi } from 'vitest'

import { SessionService } from './session.service'

vi.mock('@/shared/utils/session-metadata.util', () => ({
	getSessionMetadata: () => ({})
}))

const PASSWORD = 'correct-password'
const SECRET = 'JBSWY3DPEHPK3PXPJBSWY3DP'

let passwordHash: string

beforeAll(async () => {
	passwordHash = await hash(PASSWORD)
})

const setup = (overrides = {}) => {
	const user = {
		id: 'user-1',
		email: 'user@example.com',
		password: passwordHash,
		isEmailVerified: true,
		isTotpEnabled: true,
		totpSecret: SECRET,
		...overrides
	}
	const prisma = { user: { findFirst: vi.fn().mockResolvedValue(user) } }
	const session = { save: vi.fn((done: () => void) => done()) }
	const service = new SessionService(
		prisma as any,
		{} as any,
		{} as any,
		{} as any
	)
	const login = (pin?: string) =>
		service.login(
			{ session } as any,
			{ login: 'user', password: PASSWORD, pin },
			'test'
		)

	return { login, session }
}

const currentCode = () =>
	new TOTP({ secret: Secret.fromBase32(SECRET) }).generate()

describe('SessionService.login with two-factor authentication', () => {
	it('asks for a code and does not sign in without one', async () => {
		const { login, session } = setup()

		await expect(login()).resolves.toEqual({
			message: 'A two-factor code is required'
		})
		expect(session.save).not.toHaveBeenCalled()
	})

	it('rejects a wrong code', async () => {
		const { login, session } = setup()
		const wrong = currentCode() === '000000' ? '111111' : '000000'

		await expect(login(wrong)).rejects.toThrow('Invalid two-factor code')
		expect(session.save).not.toHaveBeenCalled()
	})

	it('signs in with the right code', async () => {
		const { login, session } = setup()

		await login(currentCode())

		expect(session.save).toHaveBeenCalledOnce()
	})
})

describe('SessionService.login with a deactivated account', () => {
	it('does not sign in', async () => {
		const { login, session } = setup({ isDeactivated: true })

		await expect(login()).rejects.toThrow('User not found')
		expect(session.save).not.toHaveBeenCalled()
	})
})
