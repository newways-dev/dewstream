import { Markup } from 'telegraf'

// Telegram rejects the whole message if a URL button points to localhost
const isPublic = (url: string) => !/\/\/(localhost|127\.0\.0\.1)/.test(url)

export const BUTTONS = {
	authSuccess: (siteUrl: string) =>
		Markup.inlineKeyboard([
			[
				Markup.button.callback('📜 My subscriptions', 'follows'),
				Markup.button.callback('👤 View profile', 'me')
			],
			isPublic(siteUrl)
				? [Markup.button.url('🌐 Visit website', siteUrl)]
				: []
		]),
	profile: (siteUrl: string) =>
		Markup.inlineKeyboard(
			isPublic(siteUrl)
				? [
						Markup.button.url(
							'⚙️ Account settings',
							`${siteUrl}/dashboard/settings`
						)
					]
				: []
		)
}
