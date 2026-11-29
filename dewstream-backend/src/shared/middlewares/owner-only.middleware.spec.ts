import { readFileSync } from 'fs'
import { resolve } from 'path'
import { describe, expect, it, vi } from 'vitest'

import { ownUserField, ownerOnlyField } from './owner-only.middleware'

const run = (middleware: any, source: object, viewerId?: string) => {
	const next = vi.fn().mockResolvedValue('secret')
	const context = { req: { session: { userId: viewerId } } }

	return middleware({ source, context }, next)
}

describe('owner-only fields', () => {
	it('are readable by their owner', async () => {
		await expect(run(ownUserField, { id: 'me' }, 'me')).resolves.toBe(
			'secret'
		)
		await expect(run(ownerOnlyField, { userId: 'me' }, 'me')).resolves.toBe(
			'secret'
		)
	})

	it('are null for other users and for visitors', async () => {
		await expect(run(ownUserField, { id: 'me' }, 'other')).resolves.toBeNull()
		await expect(run(ownUserField, { id: 'me' })).resolves.toBeNull()
		await expect(run(ownerOnlyField, { userId: 'me' })).resolves.toBeNull()
		// no owner and no viewer must not count as a match
		await expect(run(ownerOnlyField, {})).resolves.toBeNull()
		await expect(
			ownUserField({ source: { id: 'me' }, context: {} } as any, vi.fn())
		).resolves.toBeNull()
	})

	it('and the password hash and two-factor secret are not in the schema at all', () => {
		const schema = readFileSync(
			resolve(__dirname, '../../core/graphql/schema.gql'),
			'utf8'
		)
		const user = schema.match(/type UserModel \{[\s\S]*?\n\}/)![0]

		expect(user).not.toMatch(/^\s+password:/m)
		expect(user).not.toMatch(/^\s+totpSecret:/m)
	})
})
