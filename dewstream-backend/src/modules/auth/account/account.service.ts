import {
	ConflictException,
	Injectable,
	Logger,
	ServiceUnavailableException,
	UnauthorizedException
} from '@nestjs/common'
import { hash, verify } from 'argon2'

import { PrismaService } from '@/core/prisma/prisma.service'
import { User } from '@/generated/prisma/client'

import { VerificationService } from '../verification/verification.service'

import { ChangeEmailInput } from './inputs/change-email.input'
import { ChangePasswordInput } from './inputs/change-password.input'
import { CreateUserInput } from './inputs/create-user.input'

@Injectable()
export class AccountService {
	private readonly logger = new Logger(AccountService.name)

	public constructor(
		private readonly prismaService: PrismaService,
		private readonly verificationService: VerificationService
	) {}

	public async me(id: string) {
		const user = await this.prismaService.user.findUnique({
			where: {
				id
			},
			include: {
				stream: true,
				notificationSettings: true
			}
		})

		return user
	}

	public async create(input: CreateUserInput) {
		const { username, email, password } = input

		const isUsernameExists = await this.prismaService.user.findUnique({
			where: {
				username
			}
		})

		if (isUsernameExists) {
			throw new ConflictException('This username is already taken')
		}

		const isEmailExists = await this.prismaService.user.findUnique({
			where: {
				email
			}
		})

		if (isEmailExists) {
			throw new ConflictException('This email is already taken')
		}

		const user = await this.prismaService.user.create({
			data: {
				username,
				email,
				password: await hash(password),
				displayName: username,
				stream: {
					create: {
						title: `Stream ${username}`
					}
				},
				notificationSettings: {
					create: {}
				}
			}
		})

		try {
			await this.verificationService.sendVerificationToken(user)
		} catch (error) {
			// without the email the account cannot be confirmed, and keeping it
			// would block the username and the address for the next attempt
			await this.prismaService.user.delete({ where: { id: user.id } })
			this.logger.error(`Verification email was not sent: ${error}`)

			throw new ServiceUnavailableException(
				'Could not send the verification email'
			)
		}

		return true
	}

	public async changeEmail(user: User, input: ChangeEmailInput) {
		const { email } = input

		await this.prismaService.user.update({
			where: {
				id: user.id
			},
			data: {
				email
			}
		})

		return true
	}

	public async changePassword(user: User, input: ChangePasswordInput) {
		const { oldPassword, newPassword } = input

		const isValidPassword = await verify(user.password, oldPassword)

		if (!isValidPassword) {
			throw new UnauthorizedException('Old password is incorrect')
		}

		await this.prismaService.user.update({
			where: {
				id: user.id
			},
			data: {
				password: await hash(newPassword)
			}
		})

		return true
	}
}
