import type { FastifyPluginAsync } from 'fastify'
import { mockStorage } from '../utils/mockStorage.js'
import type { OAuthProvider } from '../types/auth.js'
import { randomBytes } from 'node:crypto'
import { sessionStorage } from '../utils/sessionStorage.js'

const PROVIDERS = {
    github: {
        authUrl: 'https://github.com/login/oauth/authorize',
        tokenUrl: 'https://github.com/login/oauth/access_token',
        scope: 'repo read:user',
    },
    gitlab: {
        authUrl: 'https://gitlab.com/oauth/authorize',
        tokenUrl: 'https://gitlab.com/oauth/token',
        scope: 'read_api read_repository',
    },
} as const

export const integrationRoutes: FastifyPluginAsync = async (fastify) => {
    const creds = (p: OAuthProvider) => ({
        client_id: p === 'github' ? fastify.config.GITHUB_CLIENT_ID : fastify.config.GITLAB_CLIENT_ID,
        client_secret: p === 'github' ? fastify.config.GITHUB_CLIENT_SECRET : fastify.config.GITLAB_CLIENT_SECRET,
        redirect_uri: `${fastify.config.BACKEND_URL}/api/integrations/${p}/callback`,
    })

    fastify.get<{ Params: { provider: OAuthProvider } }>('/integrations/:provider(github|gitlab)', async (req, reply) => {
        const { provider } = req.params
        if (fastify.config.MOCK_MODE) {
            if (mockStorage.getGitConnected()) {
                return { isConnected: true, account: 'teamv39', provider: provider }
            }
            else return { isConnected: false, account: null, provider: provider }
        }

        const sessionId = req.cookies.session_id
        if (!sessionId) return reply.status(401).send({ error: 'Не авторизован' })

        const token = sessionStorage.getOAuthToken(sessionId, provider)
        return { isConnected: Boolean(token), provider }
    })

    fastify.get<{ Params: { provider: OAuthProvider } }>('/integrations/:provider/orgs', async (req, reply) => {
        if (fastify.config.MOCK_MODE) {
            return [ 
                {id: 'org1', login: 'teamv39', repositoriesCount: 5, hasAccess: true},
                {id: 'org2', login: 'oootmiv-deneg', repositoriesCount: 3, hasAccess: false},
            ]
        }

        return reply.status(501).send({ error: 'Not implemented' })
    })

    fastify.get<{ Params: { provider: OAuthProvider } }>('/integrations/:provider/authorize', async (req, reply) => {
        if (fastify.config.MOCK_MODE) {
            mockStorage.setGitConnected(true)
            return reply.redirect(`${fastify.config.FRONTEND_URL}/onboarding?step=repositories`)
        }

        const { provider } = req.params
        const state = randomBytes(16).toString('hex')

        reply.setCookie('oauth_state', state, { path: '/', httpOnly: true, sameSite: 'lax', maxAge: 600 })

        const params = new URLSearchParams({
            client_id: creds(provider).client_id,
            redirect_uri: creds(provider).redirect_uri,
            scope: PROVIDERS[provider].scope,
            response_type: 'code',
            state,
        })

        return reply.redirect(`${PROVIDERS[provider].authUrl}?${params}`)
    })

    fastify.get<{ Params: { provider: OAuthProvider }; Querystring: { code: string; state: string } }>(
        '/integrations/:provider/callback',
        async (req, reply) => {
            const { provider } = req.params
            const { code, state } = req.query
            const sessionId = req.cookies.session_id

            if (!sessionId || !state || state !== req.cookies.oauth_state) {
                return reply.status(400).send({ error: 'Invalid OAuth state or session' })
            }
            reply.clearCookie('oauth_state', { path: '/' })

            const res = await fetch(PROVIDERS[provider].tokenUrl, {
                method: 'POST',
                headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' },
                body: new URLSearchParams({ ...creds(provider), code, grant_type: 'authorization_code' }),
            })

            const { access_token } = (await res.json()) as { access_token?: string }
            if (!access_token) return reply.status(400).send({ error: 'Failed to get token' })

            sessionStorage.setOAuthToken(sessionId, provider, access_token)
            return reply.redirect(`${fastify.config.FRONTEND_URL}/onboarding?step=repositories`)
        }
    )
}