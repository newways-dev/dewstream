import { describe, expect, it, vi } from 'vitest'

import { StorageService } from './storage.service'

describe('StorageService', () => {
	it('removes the same object that it uploaded', async () => {
		const config = { getOrThrow: () => 'https://storage.example.com' }
		const service = new StorageService(config as any)
		const send = vi.fn().mockResolvedValue({})
		;(service as any).client = { send }

		await service.upload(Buffer.from(''), '/channels/kate.webp', 'image/webp')
		await service.remove('/channels/kate.webp')

		expect(send.mock.calls.map(call => call[0].input.Key)).toEqual([
			'channels/kate.webp',
			'channels/kate.webp'
		])
	})
})
