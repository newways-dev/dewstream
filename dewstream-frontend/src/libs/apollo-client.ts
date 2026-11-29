import { ApolloClient, ApolloLink, InMemoryCache } from '@apollo/client'
import { createUploadLink } from 'apollo-upload-client'
import { createClient } from 'graphql-ws'
import { GraphQLWsLink } from '@apollo/client/link/subscriptions'
import { getMainDefinition } from '@apollo/client/utilities'

import { SERVER_URL, WEBSOCKET_URL } from './constants/url.constants'

const httpLink = createUploadLink({
	uri: SERVER_URL,
	credentials: 'include',
	headers: {
		'apollo-require-preflight': 'true'
	}
})

// the server speaks the graphql-transport-ws protocol of the graphql-ws library
const wsLink = new GraphQLWsLink(createClient({ url: WEBSOCKET_URL }))

const splitLink = ApolloLink.split(
	({ query }) => {
		const definition = getMainDefinition(query)
		return (
			definition.kind === 'OperationDefinition' &&
			definition.operation === 'subscription'
		)
	},
	wsLink,
	httpLink
)

export const client = new ApolloClient({
	link: splitLink,
	cache: new InMemoryCache()
})
