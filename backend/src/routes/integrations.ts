import type { FastifyPluginAsync } from 'fastify'
import { mockStorage } from '../utils/mockStorage.js'

export const integrationRoutes: FastifyPluginAsync = async (fastify) => {
    fastify.get('/integrations/github', async (req, reply) => {
        if (fastify.config.MOCK_MODE) {
            if (mockStorage.getGitConnected()) {
                return { isConnected: true, account: 'teamv39', provider: 'github' }
            }
            else return { isConnected: false, account: null, provider: 'github' }
        }

        return reply.status(501).send({ error: 'Not implemented' })
    })
    
    fastify.get('/integrations/github/authorize', async (req, reply) => {
        if (fastify.config.MOCK_MODE) {
            mockStorage.setGitConnected(true)
            return reply.redirect(`${fastify.config.FRONTEND_URL}/onboarding?step=repositories`)
        }
    })
}
