import type { CodegenConfig } from '@graphql-codegen/cli'
import 'dotenv/config'

const config: CodegenConfig = {
	// The backend writes this file on start, so codegen works without a running server
	schema: '../dewstream-backend/src/core/graphql/schema.gql',
	documents: ['./src/graphql/**/*.graphql'],
	generates: {
		'./src/graphql/generated/output.ts': {
			// typescript-operations (v6) already emits the input types and enums the
			// operations use; adding the `typescript` plugin as well declares them twice
			plugins: ['typescript-operations', 'typescript-react-apollo'],
			config: {
				// the app uses these enums as runtime values (NotificationType.X ...)
				enumType: 'native',
				scalars: {
					DateTime: 'string'
				}
			}
		}
	},
	config: {
		apolloReactHooksImportFrom: '@apollo/client/react',
		apolloReactCommonImportFrom: '@apollo/client/react'
	},
	ignoreNoDocuments: true
}

export default config
