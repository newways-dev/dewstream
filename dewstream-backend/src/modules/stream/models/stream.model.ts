import { Field, ID, ObjectType } from '@nestjs/graphql'

import { Stream } from '@/generated/prisma/client'
import { UserModel } from '@/modules/auth/account/models/user.model'
import { CategoryModel } from '@/modules/category/models/category.model'
import { ChatMessageModel } from '@/modules/chat/models/chat-message.model'
import { ownerOnlyField } from '@/shared/middlewares/owner-only.middleware'

@ObjectType()
export class StreamModel implements Stream {
	@Field(() => ID)
	public id: string

	@Field(() => String)
	public title: string

	@Field(() => String, { nullable: true })
	public thumbnailUrl: string

	@Field(() => String, { nullable: true, middleware: [ownerOnlyField] })
	public ingressId: string

	@Field(() => String, { nullable: true, middleware: [ownerOnlyField] })
	public serverUrl: string

	@Field(() => String, { nullable: true, middleware: [ownerOnlyField] })
	public streamKey: string

	@Field(() => Boolean)
	public isLive: boolean

	@Field(() => Boolean)
	public isChatEnabled: boolean

	@Field(() => Boolean)
	public isChatFollowersOnly: boolean

	@Field(() => Boolean)
	public isChatPremiumFollowersOnly: boolean

	@Field(() => UserModel)
	public user: UserModel

	@Field(() => String)
	public userId: string

	@Field(() => CategoryModel, { nullable: true })
	public category: CategoryModel

	@Field(() => String, { nullable: true })
	public categoryId: string

	@Field(() => [ChatMessageModel])
	public chatMessages: ChatMessageModel[]

	@Field(() => Date)
	public createdAt: Date

	@Field(() => Date)
	public updatedAt: Date
}
