import { BadRequestException, Logger } from '@nestjs/common'
import { PrismaPg } from '@prisma/adapter-pg'
import { hash } from 'argon2'
import { config } from 'dotenv'
import { expand } from 'dotenv-expand'

import { Prisma, PrismaClient } from '@/generated/prisma/client'

import { CATEGORIES } from './data/categories.data'
import { DEMO_EMAIL_DOMAIN, demoPassword, isLocalDatabase } from './data/demo-accounts'
import { streamThumbnail } from './data/stream-thumbnails'
import { STREAMS } from './data/streams.data'
import { USERNAMES } from './data/users.data'

expand(config())

const adapter = new PrismaPg({
	connectionString: process.env.POSTGRES_URI
})

const prisma = new PrismaClient({
	adapter,
	transactionOptions: {
		maxWait: 5000,
		// one transaction for all channels: a hosted database needs far longer than a local one
		timeout: 180000,
		isolationLevel: Prisma.TransactionIsolationLevel.Serializable
	}
})
async function main() {
	try {
		Logger.log('Start of database population')

		// the seed starts by deleting all users: never do that to a live site
		if (
			!isLocalDatabase(process.env.POSTGRES_URI) &&
			(await prisma.user.count()) > 0
		) {
			throw new Error(
				'This is not a local database and it already has users. The seed would delete them.'
			)
		}

		const passwordHash = await hash(
			demoPassword(process.env.POSTGRES_URI, process.env.SEED_PASSWORD)
		)

		await prisma.$transaction([
			prisma.user.deleteMany(),
			prisma.socialLink.deleteMany(),
			prisma.stream.deleteMany(),
			prisma.category.deleteMany()
		])

		await prisma.category.createMany({
			data: CATEGORIES
		})

		Logger.log('Categories successfully created')

		const categories = await prisma.category.findMany()

		const categoriesBySlug = Object.fromEntries(
			categories.map(category => [category.slug, category])
		)

		// how many streams each category already has, to rotate its thumbnails
		const streamsPerCategory: Record<string, number> = {}

		await prisma.$transaction(async tx => {
			for (const username of USERNAMES) {
				const randomCategory =
					categoriesBySlug[
						Object.keys(categoriesBySlug)[
							Math.floor(
								Math.random() *
									Object.keys(categoriesBySlug).length
							)
						]
					]

				const userExists = await tx.user.findUnique({
					where: {
						username
					}
				})

				if (!userExists) {
					const createdUser = await tx.user.create({
						data: {
							email: `${username}@${DEMO_EMAIL_DOMAIN}`,
							password: passwordHash,
							username,
							displayName: username,
							avatar: `/channels/${username}.webp`,
							isEmailVerified: true,
							socialLinks: {
								createMany: {
									data: [
										{
											title: 'Telegram',
											url: `https://t.me/${username}`,
											position: 1
										},
										{
											title: 'YouTube',
											url: `https://youtube.com/@${username}`,
											position: 2
										}
									]
								}
							},
							notificationSettings: {
								create: {}
							}
						}
					})

					const randomTitles =
						STREAMS[randomCategory.slug as keyof typeof STREAMS] ??
						[]
					const randomTitle =
						randomTitles[
							Math.floor(Math.random() * randomTitles.length)
						]

					const position = streamsPerCategory[randomCategory.slug] ?? 0
					streamsPerCategory[randomCategory.slug] = position + 1

					await tx.stream.create({
						data: {
							title: randomTitle,
							thumbnailUrl: streamThumbnail(
								randomCategory.slug,
								position
							),
							user: {
								connect: {
									id: createdUser.id
								}
							},
							category: {
								connect: {
									id: randomCategory.id
								}
							}
						}
					})

					Logger.log(
						`The user "${createdUser.username}" and their stream have been successfully created.`
					)
				}
			}
		})

		Logger.log('Database population completed successfully.')
	} catch (error) {
		Logger.error(error)
		throw new BadRequestException('Error while populating the database')
	} finally {
		Logger.log('Closing the database connection...')
		await prisma.$disconnect()
		Logger.log(
			'The connection to the database has been successfully closed.'
		)
	}
}

main()
