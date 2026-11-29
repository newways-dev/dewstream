import type { FieldMiddleware } from '@nestjs/graphql'

/**
 * A field that only its owner may read. Everyone else, including signed-out
 * visitors and subscription clients, gets null. The check sits on the field,
 * so it also covers every query that reaches the object through a relation.
 */
function ownedBy(ownerKey: 'id' | 'userId'): FieldMiddleware {
	return async ({ source, context }, next) => {
		const viewerId = context?.req?.session?.userId

		return viewerId && viewerId === source?.[ownerKey] ? next() : null
	}
}

/** For fields of a user: the viewer has to be that user */
export const ownUserField = ownedBy('id')

/** For fields of something that belongs to a user, such as their stream */
export const ownerOnlyField = ownedBy('userId')
