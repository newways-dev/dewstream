import {
	BadRequestException,
	ForbiddenException,
	Injectable,
	NotFoundException
} from '@nestjs/common'

import { PrismaService } from '@/core/prisma/prisma.service'
import { Stream, User } from '@/generated/prisma/client'

import { ChangeChatSettingsInput } from './inputs/change-chat-settings.input'
import { SendMessageInput } from './inputs/send-message.input'

@Injectable()
export class ChatService {
	public constructor(private readonly prismaService: PrismaService) {}

	public async findByStream(streamId: string) {
		const messages = await this.prismaService.chatMessage.findMany({
			where: {
				streamId
			},
			orderBy: {
				createdAt: 'desc'
			},
			include: {
				user: true
			}
		})

		return messages
	}

	public async sendMessage(userId: string, input: SendMessageInput) {
		const { text, streamId } = input

		const stream = await this.prismaService.stream.findUnique({
			where: {
				id: streamId
			}
		})

		if (!stream) {
			throw new NotFoundException('Stream was not found')
		}

		if (!stream.isLive) {
			throw new BadRequestException('Stream is not live')
		}

		await this.assertMayWrite(userId, stream)

		const message = await this.prismaService.chatMessage.create({
			data: {
				text,
				user: {
					connect: {
						id: userId
					}
				},
				stream: {
					connect: {
						id: stream.id
					}
				}
			},
			include: {
				stream: true,
				user: true
			}
		})

		return message
	}

	// the interface disables the input, but only the server can enforce the rules
	private async assertMayWrite(userId: string, stream: Stream) {
		if (!stream.isChatEnabled) {
			throw new ForbiddenException('The chat is turned off')
		}

		const channelId = stream.userId

		if (userId === channelId) return

		if (stream.isChatFollowersOnly) {
			const follow = await this.prismaService.follow.findFirst({
				where: { followerId: userId, followingId: channelId }
			})

			if (!follow) {
				throw new ForbiddenException('Only followers can write here')
			}
		}

		if (stream.isChatPremiumFollowersOnly) {
			const sponsorship =
				await this.prismaService.sponsorshipSubscription.findFirst({
					where: { userId, channelId }
				})

			if (!sponsorship) {
				throw new ForbiddenException('Only sponsors can write here')
			}
		}
	}

	public async changeSettings(user: User, input: ChangeChatSettingsInput) {
		const {
			isChatEnabled,
			isChatFollowersOnly,
			isChatPremiumFollowersOnly
		} = input

		await this.prismaService.stream.update({
			where: {
				userId: user.id
			},
			data: {
				isChatEnabled,
				isChatFollowersOnly,
				isChatPremiumFollowersOnly
			}
		})

		return true
	}
}
