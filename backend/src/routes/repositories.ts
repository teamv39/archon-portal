import type { FastifyPluginAsync } from 'fastify'
import { mockStorage } from '../utils/mockStorage.js'

export const repositoryRoutes: FastifyPluginAsync = async (fastify) => {
  fastify.get<{
    Querystring: { org?: string }
  }>('/repositories', async (req, reply) => {
    const org = req.query.org
    if (fastify.config.MOCK_MODE) {
      if (!mockStorage.getGitConnected()) {
        return reply.status(400).send({ error: 'Сначала подключите Git' })
      }
      const repos = mockStorage.getRepositories()
      return org ? repos.filter((repo) => repo.org === org) : repos
    }

    return reply.status(501).send({ error: 'Not implemented' })
  })

  fastify.post<{ Params: { id: string } }>('/repositories/:id/connect', async (req, reply) => {
    if (fastify.config.MOCK_MODE) {
      const repo = mockStorage.getRepo(req.params.id)
      if (!repo) return reply.status(404).send({ error: 'Репозиторий не найден' })
      if (repo.hasAccess === false) return reply.status(403).send({ error: 'Нет прав доступа к репозиторию' })
      return mockStorage.updateRepo(req.params.id, { isConnected: true })
    }

    return reply.status(501).send({ error: 'Not implemented' })
  })

  fastify.post<{ Params: { id: string } }>('/repositories/:id/disconnect', async (req, reply) => {
    if (fastify.config.MOCK_MODE) {
      const repo = mockStorage.updateRepo(req.params.id, { isConnected: false, syncStatus: 'idle' })
      return repo ?? reply.status(404).send({ error: 'Репозиторий не найден' })
    }

    return reply.status(501).send({ error: 'Not implemented' })
  })

  fastify.post<{ Params: { id: string } }>('/repositories/:id/analyze', async (req, reply) => {
    if (fastify.config.MOCK_MODE) {
      const repo = mockStorage.getRepo(req.params.id)
      if (!repo) return reply.status(404).send({ error: 'Репозиторий не найден' })
      if (repo.syncStatus === 'syncing') return reply.status(409).send({ error: 'Анализ уже запущен' })
      if (repo.hasAccess === false) return reply.status(403).send({ error: 'Нет прав доступа к репозиторию' })

      return reply.status(202).send(mockStorage.startAnalysis(repo.id))
    }

    return reply.status(501).send({ error: 'Not implemented' })
  })

  fastify.get<{ Params: { id: string } }>('/repositories/:id/analysis', async (req, reply) => {
    if (fastify.config.MOCK_MODE) {
      const status = mockStorage.getAnalysisStatus(req.params.id)
      if (!status) return reply.status(404).send({ error: 'Репозиторий не найден' })
      return status
    }

    return reply.status(501).send({ error: 'Not implemented' })
  })
}