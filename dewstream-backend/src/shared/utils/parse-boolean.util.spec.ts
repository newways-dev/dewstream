import { parseBoolean } from './parse-boolean.util'

describe('parseBoolean', () => {
	it('keeps real booleans as they are', () => {
		expect(parseBoolean(true as unknown as string)).toBe(true)
		expect(parseBoolean(false as unknown as string)).toBe(false)
	})

	it('reads "true" and "false" in any case and ignores spaces', () => {
		expect(parseBoolean('true')).toBe(true)
		expect(parseBoolean('FALSE')).toBe(false)
		expect(parseBoolean('  True  ')).toBe(true)
	})

	it('throws for anything else, so a typo in .env is not silently false', () => {
		expect(() => parseBoolean('yes')).toThrow(/Failed to convert/)
		expect(() => parseBoolean('')).toThrow()
		expect(() => parseBoolean(undefined as unknown as string)).toThrow()
	})
})
