import { Injectable, Logger } from '@nestjs/common'
import { ConfigService } from '@nestjs/config'
import { Action, Command, Ctx, Start, Update } from 'nestjs-telegraf'
import { Context, Telegraf } from 'telegraf'

import { PrismaService } from '@/core/prisma/prisma.service'
import { SponsorshipPlan, User } from '@/generated/prisma/client'
import { TokenType } from '@/generated/prisma/enums'
import { SessionMetadata } from '@/shared/types/session-metadata.types'

import { BUTTONS } from './telegram.buttons'
import { MESSAGES } from './telegram.messages'

@Update()
@Injectable()
export class TelegramService extends Telegraf {
	private readonly _token: string
	private readonly logger = new Logger(TelegramService.name)

	public constructor(
		private readonly prismaService: PrismaService,
		private readonly configService: ConfigService
	) {
		super(configService.getOrThrow<string>('TELEGRAM_BOT_TOKEN'))
		this._token = configService.getOrThrow<string>('TELEGRAM_BOT_TOKEN')
	}

	@Start()
	public async onStart(@Ctx() ctx: any) {
		const chatId = ctx.chat.id.toString()
		const token = ctx.message.text.split(' ')[1]

		if (token) {
			const authToken = await this.prismaService.token.findUnique({
				where: {
					token,
					type: TokenType.TELEGRAM_AUTH
				}
			})

			if (!authToken) {
				await ctx.replyWithHTML(MESSAGES.invalidToken)
				return
			}

			const hasExpired = new Date(authToken.expiresIn) < new Date()

			if (hasExpired) {
				await ctx.replyWithHTML(MESSAGES.invalidToken)
				return
			}

			await this.connectTelegram(authToken.userId, chatId)

			await this.prismaService.token.delete({
				where: {
					id: authToken.id
				}
			})

			await ctx.replyWithHTML(
				MESSAGES.authSuccess,
				BUTTONS.authSuccess(this.siteUrl)
			)
		} else {
			const user = await this.findUserByChatId(chatId)

			if (user) {
				return await this.onMe(ctx)
			} else {
				await this.replyWelcome(ctx)
			}
		}
	}

	@Command('me')
	@Action('me')
	public async onMe(@Ctx() ctx: Context) {
		const chatId = ctx.chat.id.toString()

		const user = await this.findUserByChatId(chatId)

		if (!user) {
			return await this.replyWelcome(ctx)
		}

		const followersCount = await this.prismaService.follow.count({
			where: {
				followingId: user.id
			}
		})

		await ctx.replyWithHTML(
			MESSAGES.profile(user, followersCount),
			BUTTONS.profile(this.siteUrl)
		)
	}

	@Command('follows')
	@Action('follows')
	public async onFollows(@Ctx() ctx: Context) {
		const chatId = ctx.chat.id.toString()

		const user = await this.findUserByChatId(chatId)

		if (!user) {
			return await this.replyWelcome(ctx)
		}

		const follows = await this.prismaService.follow.findMany({
			where: {
				followerId: user.id
			},
			include: {
				following: true
			}
		})

		if (follows.length) {
			const followsList = follows
				.map(follow => MESSAGES.follows(this.siteUrl, follow.following))
				.join('\n')

			const message = `<b>🌟 Channels you're subscribed to:</b>\n\n${followsList}`

			await ctx.replyWithHTML(message)
		} else {
			await ctx.replyWithHTML('<b>❌ You have no subscriptions.</b>')
		}
	}

	public async sendPasswordResetToken(
		chatId: string,
		token: string,
		metadata: SessionMetadata
	) {
		await this.send(
			chatId,
			MESSAGES.resetPassword(this.siteUrl, token, metadata)
		)
	}

	public async sendDeactivateToken(
		chatId: string,
		token: string,
		metadata: SessionMetadata
	) {
		await this.send(chatId, MESSAGES.deactivate(token, metadata))
	}

	public async sendAccountDeletion(chatId: string) {
		await this.send(chatId, MESSAGES.accountDeleted(this.siteUrl))
	}

	public async sendStreamStart(chatId: string, channel: User) {
		await this.send(chatId, MESSAGES.streamStart(this.siteUrl, channel))
	}

	public async sendNewFollowing(chatId: string, follower: User) {
		const user = await this.findUserByChatId(chatId)

		await this.send(
			chatId,
			MESSAGES.newFollowing(
				this.siteUrl,
				follower,
				user.followings.length
			)
		)
	}

	public async sendNewSponsorship(
		chatId: string,
		plan: SponsorshipPlan,
		sponsor: User
	) {
		await this.send(
			chatId,
			MESSAGES.newSponsorship(this.siteUrl, plan, sponsor)
		)
	}

	public async sendEnableTwoFactor(chatId: string) {
		await this.send(chatId, MESSAGES.enableTwoFactor(this.siteUrl))
	}

	public async sendVerifyChannel(chatId: string) {
		await this.send(chatId, MESSAGES.verifyChannel)
	}

	private get siteUrl() {
		return this.configService.getOrThrow<string>('ALLOWED_ORIGIN')
	}

	private async replyWelcome(ctx: Context) {
		await ctx.replyWithHTML(MESSAGES.welcome, BUTTONS.profile(this.siteUrl))
	}

	// a notification that cannot be delivered (blocked bot, Telegram down)
	// must not break the action on the website that triggered it
	private async send(chatId: string, message: string) {
		try {
			await this.telegram.sendMessage(chatId, message, {
				parse_mode: 'HTML'
			})
		} catch (error) {
			this.logger.error(`Telegram message was not sent: ${error}`)
		}
	}

	private async connectTelegram(userId: string, chatId: string) {
		await this.prismaService.user.update({
			where: {
				id: userId
			},
			data: {
				telegramId: chatId
			}
		})
	}

	private async findUserByChatId(chatId: string) {
		const user = await this.prismaService.user.findUnique({
			where: {
				telegramId: chatId
			},
			include: {
				followers: true,
				followings: true
			}
		})

		return user
	}
}
