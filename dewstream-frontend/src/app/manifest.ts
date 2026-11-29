import type { MetadataRoute } from 'next'

import { SITE_DESCRIPTION, SITE_NAME } from '@/libs/constants/seo.constants'

export default function manifest(): MetadataRoute.Manifest {
	return {
		name: SITE_NAME,
		description: SITE_DESCRIPTION,
		start_url: '/account/login',
		display: 'standalone',
		orientation: 'portrait',
		background_color: '#1F2128',
		theme_color: '#EC4899',
		icons: [192, 512].map(size => ({
			src: `/icons/icon-${size}.png`,
			sizes: `${size}x${size}`,
			type: 'image/png'
		}))
	}
}
