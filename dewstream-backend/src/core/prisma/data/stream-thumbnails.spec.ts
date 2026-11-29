import { existsSync } from 'fs'
import { resolve } from 'path'

import { CATEGORIES } from './categories.data'
import { streamThumbnail, THUMBNAILS_PER_CATEGORY } from './stream-thumbnails'

const MEDIA = resolve(__dirname, '../../../../../media')

describe('streamThumbnail', () => {
	it('uses the photos of the category in turn', () => {
		expect([0, 1, 2, 3, 4].map(i => streamThumbnail('cooking', i))).toEqual([
			'/streams/cooking-1.webp',
			'/streams/cooking-2.webp',
			'/streams/cooking-3.webp',
			'/streams/cooking-4.webp',
			'/streams/cooking-1.webp'
		])
	})

	it('has every photo in the media folder for every category', () => {
		const missing = CATEGORIES.flatMap(category =>
			Array.from({ length: THUMBNAILS_PER_CATEGORY }, (_, i) =>
				streamThumbnail(category.slug, i)
			).filter(file => !existsSync(MEDIA + file))
		)

		expect(missing).toEqual([])
	})
})
