import type { CoreServiceClient } from '../clients/coreClient.js'

export interface AppConfig {
  CORE_SERVICE_URL: string
  FRONTEND_URL: string
  MOCK_MODE: boolean
  BACKEND_URL: string
  GITHUB_CLIENT_ID: string
  GITHUB_CLIENT_SECRET: string
  GITLAB_CLIENT_ID: string
  GITLAB_CLIENT_SECRET: string
}

declare module 'fastify' {
  interface FastifyInstance {
    config: AppConfig
    coreClient: CoreServiceClient
  }
}
