import crypto from 'node:crypto'
import type { AuthUser, SessionData, OAuthProvider } from '../types/auth.js'

const sessions = new Map<string, SessionData>()

export const sessionStorage = {
  create(user: AuthUser): string {
    const sessionId = crypto.randomUUID()
    sessions.set(sessionId, { user })
    return sessionId
  },

  get(sessionId: string): AuthUser | undefined {
    return sessions.get(sessionId)?.user
  },

  delete(sessionId: string): void {
    sessions.delete(sessionId)
  },

  setOAuthToken(sessionId: string, provider: OAuthProvider, token: string): void {
    const data = sessions.get(sessionId)
    if (!data) return
    sessions.set(sessionId, {
      ...data,
      oauthTokens: {
        ...data.oauthTokens,
        [provider]: token,
      },
    })
  },
  getOAuthToken(sessionId: string, provider: OAuthProvider): string | undefined {
    return sessions.get(sessionId)?.oauthTokens?.[provider]
  }
}
