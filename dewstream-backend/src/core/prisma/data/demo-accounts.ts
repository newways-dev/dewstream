import { randomBytes } from 'crypto'

/** Reserved for examples: nobody receives mail there */
export const DEMO_EMAIL_DOMAIN = 'example.com'

export function isLocalDatabase(uri = '') {
	return /@(localhost|127\.0\.0\.1)[:/]/.test(uri)
}

/**
 * The password of the demo accounts. On this computer it is the documented
 * one, anywhere else it is random unless SEED_PASSWORD is set.
 */
export function demoPassword(databaseUri?: string, configured?: string) {
	if (configured) return configured

	return isLocalDatabase(databaseUri)
		? '12345678'
		: randomBytes(24).toString('base64url')
}
