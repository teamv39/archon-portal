import type { FastifyPluginAsync } from 'fastify'
import { readJsonFixture } from '../utils/dataFile.js'
import type { CanvasLevel, DiagramResponse } from '../types/api.js'
import { CoreServiceError } from '../utils/errors.js'

interface DiagramsQuery {
  product?: string
  level?: string
}

const FIXTURES_BY_LEVEL: Record<CanvasLevel, string> = {
  context: 'sample-ecommerce-canvas-context.json',
  container: 'sample-ecommerce-canvas-container.json',
}

export const diagramsRoutes: FastifyPluginAsync = async (fastify) => {
  fastify.get<{ Querystring: DiagramsQuery }>('/diagrams/c4', async (request) => {
    const rawLevel = request.query.level ?? 'container'
    if (rawLevel !== 'context' && rawLevel !== 'container') {
      throw new CoreServiceError(
        400,
        `Неподдерживаемый уровень C4: "${rawLevel}". Допустимые значения: context, container`,
        'Invalid C4 Level'
      )
    }

    const level: CanvasLevel = rawLevel

    if (fastify.config.MOCK_MODE) {
      return readJsonFixture<DiagramResponse>(FIXTURES_BY_LEVEL[level])
    }

    const diagram = await fastify.coreClient.getC4Diagram({
      product: request.query.product,
      level,
    })
    return diagram
  })
}
