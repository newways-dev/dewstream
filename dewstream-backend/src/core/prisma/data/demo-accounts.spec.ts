import { describe, expect, it } from 'vitest'

import { demoPassword } from './demo-accounts'

describe('demoPassword', () => {
	const local = 'postgresql://user:pass@localhost:5433/dewstream'
	const remote = 'postgresql://user:pass@db.example.net/dewstream'

	it('is the documented one only for a local database', () => {
		expect(demoPassword(local)).toBe('12345678')

		const first = demoPassword(remote)

		expect(first).not.toBe('12345678')
		expect(first.length).toBeGreaterThanOrEqual(24)
		expect(demoPassword(remote)).not.toBe(first)
	})

	it('can be set explicitly', () => {
		expect(demoPassword(remote, 'chosen-by-owner')).toBe('chosen-by-owner')
	})
})
