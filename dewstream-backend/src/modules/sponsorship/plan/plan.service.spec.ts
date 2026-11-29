import { describe, expect, it, vi } from 'vitest'

import { PlanService } from './plan.service'

describe('PlanService.remove', () => {
	it('does not touch a plan of another channel', async () => {
		const prisma = {
			sponsorshipPlan: {
				findFirst: vi.fn().mockResolvedValue(null),
				delete: vi.fn()
			}
		}
		const stripe = { plans: { del: vi.fn() }, products: { del: vi.fn() } }
		const service = new PlanService(prisma as any, stripe as any)

		await expect(
			service.remove({ id: 'user-1' } as any, 'plan-1')
		).rejects.toThrow('Plan not found')

		expect(prisma.sponsorshipPlan.findFirst).toHaveBeenCalledWith({
			where: { id: 'plan-1', channelId: 'user-1' }
		})
		expect(stripe.plans.del).not.toHaveBeenCalled()
		expect(prisma.sponsorshipPlan.delete).not.toHaveBeenCalled()
	})
})
