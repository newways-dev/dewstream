import { describe, expect, it, vi } from 'vitest'

import { ChatService } from './chat.service'

interface Case {
	enabled?: boolean
	followersOnly?: boolean
	sponsorsOnly?: boolean
	follows?: boolean
	sponsors?: boolean
	userId?: string
}

const send = ({
	enabled = true,
	followersOnly = false,
	sponsorsOnly = false,
	follows = false,
	sponsors = false,
	userId = 'viewer'
}: Case) => {
	const prisma = {
		stream: {
			findUnique: vi.fn().mockResolvedValue({
				id: 'stream-1',
				userId: 'owner',
				isLive: true,
				isChatEnabled: enabled,
				isChatFollowersOnly: followersOnly,
				isChatPremiumFollowersOnly: sponsorsOnly
			})
		},
		follow: {
			findFirst: vi.fn().mockResolvedValue(follows ? { id: 'f' } : null)
		},
		sponsorshipSubscription: {
			findFirst: vi.fn().mockResolvedValue(sponsors ? { id: 's' } : null)
		},
		chatMessage: { create: vi.fn().mockResolvedValue({ id: 'message' }) }
	}
	const result = new ChatService(prisma as any).sendMessage(userId, {
		text: 'hi',
		streamId: 'stream-1'
	})

	return { result, prisma }
}

describe('ChatService.sendMessage chat rules', () => {
	it.each<[string, Case]>([
		['an open chat', {}],
		['a follower in followers-only mode', { followersOnly: true, follows: true }],
		['a sponsor in sponsors-only mode', { sponsorsOnly: true, sponsors: true }],
		[
			'the owner in both restricted modes',
			{ followersOnly: true, sponsorsOnly: true, userId: 'owner' }
		]
	])('accepts %s', async (_, options) => {
		const { result, prisma } = send(options)

		await expect(result).resolves.toEqual({ id: 'message' })
		expect(prisma.chatMessage.create).toHaveBeenCalledOnce()
	})

	it.each<[string, Case, string]>([
		['a chat that is turned off', { enabled: false }, 'turned off'],
		[
			'the owner while the chat is off',
			{ enabled: false, userId: 'owner' },
			'turned off'
		],
		['a stranger in followers-only mode', { followersOnly: true }, 'followers'],
		[
			'a follower in sponsors-only mode',
			{ sponsorsOnly: true, follows: true },
			'sponsors'
		]
	])('refuses %s', async (_, options, reason) => {
		const { result, prisma } = send(options)

		await expect(result).rejects.toThrow(reason)
		expect(prisma.chatMessage.create).not.toHaveBeenCalled()
	})
})
