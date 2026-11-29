import { ms, StringValue } from './ms.util'

const SECOND = 1000
const MINUTE = 60 * SECOND
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR

describe('ms', () => {
	it('converts common units to milliseconds', () => {
		expect(ms('500ms')).toBe(500)
		expect(ms('2s')).toBe(2 * SECOND)
		expect(ms('15m')).toBe(15 * MINUTE)
		expect(ms('3h')).toBe(3 * HOUR)
		expect(ms('30d')).toBe(30 * DAY)
		expect(ms('2w')).toBe(14 * DAY)
	})

	it('accepts long unit names, spaces and a different case', () => {
		expect(ms('1 day')).toBe(DAY)
		expect(ms('2 Hours')).toBe(2 * HOUR)
		expect(ms('10 MINS')).toBe(10 * MINUTE)
	})

	it('treats a bare number as milliseconds and supports decimals', () => {
		expect(ms('250')).toBe(250)
		expect(ms('1.5h')).toBe(1.5 * HOUR)
	})

	it('returns NaN for text it cannot read (used for the session lifetime)', () => {
		expect(ms('soon' as StringValue)).toBeNaN()
	})

	it('rejects an empty or oversized value', () => {
		expect(() => ms('' as StringValue)).toThrow(/must be a string/)
		expect(() => ms('1'.repeat(101) as StringValue)).toThrow()
	})
})
