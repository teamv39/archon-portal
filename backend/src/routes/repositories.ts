import type { FastifyPluginAsync } from 'fastify'
import { mockStorage } from '../utils/mockStorage.js'

export const repositoryRoutes: FastifyPluginAsync = async (fastify) => {
  // Единая проверка на весь файл вместо копипасты в каждом роуте
  fastify.addHook('onRequest', async (request, reply) => {
    if (!fastify.config.MOCK_MODE) {
      return reply.status(501).send({ error: 'Not implemented' })
    }
  })

  fastify.get('/repositories', async (req, reply) => {
    if (!mockStorage.getGitConnected()) {
      return reply.status(400).send({ error: 'Сначала подключите Git' })
    }
    return mockStorage.getRepositories()
  })

  fastify.post<{ Params: { id: string } }>('/repositories/:id/connect', async (req, reply) => {
    const repo = mockStorage.updateRepo(req.params.id, { isConnected: true })
    return repo ?? reply.status(404).send({ error: 'Репозиторий не найден' })
  })

  fastify.post<{ Params: { id: string } }>('/repositories/:id/analyze', async (req, reply) => {
    const repo = mockStorage.getRepo(req.params.id)
    if (!repo) return reply.status(404).send({ error: 'Репозиторий не найден' })
    if (repo.syncStatus === 'syncing') return reply.status(409).send({ error: 'Анализ уже запущен' })

    return reply.status(202).send(mockStorage.startAnalysis(repo.id))
  })

  fastify.get<{ Params: { id: string } }>('/repositories/:id/analysis', async (req, reply) => {
    const status = mockStorage.getAnalysisStatus(req.params.id)
    if (!status) return reply.status(404).send({ error: 'Репозиторий не найден' })
    return status
  })
}