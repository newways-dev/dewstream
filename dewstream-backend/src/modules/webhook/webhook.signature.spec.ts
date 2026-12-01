import { UnauthorizedException } from '@nestjs/common'
import { createHash, createHmac } from 'crypto'
import { WebhookReceiver } from 'livekit-server-sdk'
import { describe, expect, it, vi } from 'vitest'

import { WebhookService } from './webhook.service'

const API_KEY = 'test-key'
const API_SECRET = 'test-secret-that-is-long-enough-for-hmac'
const BODY = JSON.stringify({
	event: 'ingress_ended',
	ingressInfo: { ingressId: 'ingress-1' }
})

const encode = (value: object) =>
	Buffer.from(JSON.stringify(value)).toString('base64url')

/** Signs a body the way LiveKit does: an HS256 JWT that carries its hash */
const sign = (body: string, secret = API_SECRET) => {
	const token = `${encode({ alg: 'HS256', typ: 'JWT' })}.${encode({
		iss: API_KEY,
		sha256: createHash('sha256').update(body).digest('base64')
	})}`

	return `${token}.${createHmac('sha256', secret).update(token).digest('base64url')}`
}

const createService = () => {
	const prisma = {
		stream: {
			findUnique: vi.fn().mockResolvedValue(null),
			update: vi.fn()
		}
	}
	const livekit = { receiver: new WebhookReceiver(API_KEY, API_SECRET) }
	const service = new WebhookService(
		prisma as any,
		{} as any,
		livekit as any,
		{} as any,
		{} as any,
		{} as any
	)

	return { service, prisma }
}

describe('LiveKit webhook signature', () => {
	it('accepts an event signed with the API secret', async () => {
		const { service, prisma } = createService()

		await service.receiveWebhookLivekit(BODY, sign(BODY))

		expect(prisma.stream.findUnique).toHaveBeenCalled()
	})

	it.each([
		['a made up header', 'wrong'],
		['a signature made with another secret', sign(BODY, `${API_SECRET}!`)],
		['a signature of a different body', sign('{}')]
	])('rejects %s without touching the database', async (_, header) => {
		const { service, prisma } = createService()

		await expect(
			service.receiveWebhookLivekit(BODY, header)
		).rejects.toThrow(UnauthorizedException)
		expect(prisma.stream.findUnique).not.toHaveBeenCalled()
		expect(prisma.stream.update).not.toHaveBeenCalled()
	})
})
