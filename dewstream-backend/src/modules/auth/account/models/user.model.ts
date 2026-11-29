import { Field, ID, ObjectType } from '@nestjs/graphql'

import { User } from '@/generated/prisma/client'
import { FollowModel } from '@/modules/follow/models/follow.model'
import { NotificationSettingsModel } from '@/modules/notification/models/notification-settings.model'
import { PlanModel } from '@/modules/sponsorship/plan/models/plan.model'
import { StreamModel } from '@/modules/stream/models/stream.model'
import { ownUserField } from '@/shared/middlewares/owner-only.middleware'

import { SocialLinkModel } from '../../profile/models/social-link.model'

@ObjectType()
export class UserModel implements User {
	@Field(() => ID)
	public id: string

	@Field(() => String, { nullable: true, middleware: [ownUserField] })
	public email: string

	// no @Field: the password hash is never part of the API
	public password: string

	@Field(() => String)
	public username: string

	@Field(() => String)
	public displayName: string

	@Field(() => String, { nullable: true })
	public avatar: string

	@Field(() => String, { nullable: true })
	public bio: string

	@Field(() => String, { nullable: true, middleware: [ownUserField] })
	public telegramId: string

	@Field(() => Boolean)
	public isVerified: boolean

	@Field(() => Boolean)
	public isEmailVerified: boolean

	@Field(() => Boolean)
	public isTotpEnabled: boolean

	// no @Field: the two-factor secret is never part of the API
	public totpSecret: string

	@Field(() => Boolean)
	public isDeactivated: boolean

	@Field(() => Date, { nullable: true })
	public deactivatedAt: Date

	@Field(() => [SocialLinkModel])
	public socialLinks: SocialLinkModel[]

	@Field(() => StreamModel)
	public stream: StreamModel

	@Field(() => NotificationSettingsModel)
	public notificationSettings: NotificationSettingsModel

	@Field(() => [PlanModel], { nullable: true })
	public sponsorshipPlans: PlanModel[]

	@Field(() => [FollowModel], { nullable: true })
	public followings: FollowModel[]

	@Field(() => Date)
	public createdAt: Date

	@Field(() => Date)
	public updatedAt: Date
}
