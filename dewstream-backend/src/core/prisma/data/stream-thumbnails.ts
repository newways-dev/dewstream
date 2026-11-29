/** Number of photos in `media/streams` for every category: `<slug>-1.webp` ... */
export const THUMBNAILS_PER_CATEGORY = 4

/**
 * A thumbnail that matches the stream's category. `position` counts the streams
 * already created in that category, so the photos are used evenly.
 */
export function streamThumbnail(categorySlug: string, position: number) {
	const photo = (position % THUMBNAILS_PER_CATEGORY) + 1

	return `/streams/${categorySlug}-${photo}.webp`
}
