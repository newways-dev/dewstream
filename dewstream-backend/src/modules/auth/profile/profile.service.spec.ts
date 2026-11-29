import { describe, expect, it, vi } from 'vitest'

import { ProfileService } from './profile.service'

const USER = { id: 'user-1' } as any

const setup = (matched: number) => {
	const socialLink = {
		updateMany: vi.fn().mockResolvedValue({ count: matched }),
		deleteMany: vi.fn().mockResolvedValue({ count: matched })
	}
	const service = new ProfileService({ socialLink } as any, {} as any)

	return { service, socialLink }
}

describe('ProfileService social links', () => {
	it('only ever changes links of the signed-in user', async () => {
		const { service, socialLink } = setup(1)

		await service.updateSocialLink(USER, 'link-1', { title: 'a', url: 'b' })
		await service.removeSocialLink(USER, 'link-1')
		await service.reorderSocialLinks(USER, [{ id: 'link-1', position: 2 }])

		const filters = [
			...socialLink.updateMany.mock.calls,
			...socialLink.deleteMany.mock.calls
		].map(call => call[0].where)

		expect(filters).toEqual(
			Array(3).fill({ id: 'link-1', userId: 'user-1' })
		)
	})

	it('rejects a link that belongs to someone else', async () => {
		const { service } = setup(0)

		await expect(
			service.updateSocialLink(USER, 'link-2', { title: 'a', url: 'b' })
		).rejects.toThrow('Link not found')
		await expect(service.removeSocialLink(USER, 'link-2')).rejects.toThrow(
			'Link not found'
		)
	})
})
