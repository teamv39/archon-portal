import type { Repository } from "../types/api.js"

const mockRepos: Repository[] = [
  {
    id: 'repo-1',
    name: 'order-service',
    fullName: 'oootmivdeneg/order-service',
    url: 'https://github.com/oootmivdeneg/order-service',
    provider: 'github',
    defaultBranch: 'main',
    lastAnalyzedCommit: '7a5c851234abcd9012ef3456',
    lastAnalysisTime: '2026-11-28T19:30:00Z',
    serviceId: 'srv-orders',
    isConnected: true,
    syncStatus: 'synced',
  },
  {
    id: 'repo-2',
    name: 'payment-gateway',
    fullName: 'oootmivdeneg/payment-gateway',
    url: 'https://github.com/oootmivdeneg/payment-gateway',
    provider: 'github',
    defaultBranch: 'main',
    serviceId: 'srv-payments',
    isConnected: true,
    syncStatus: 'syncing',
  },
  {
    id: 'repo-3',
    name: 'notification-worker',
    fullName: 'oootmivdeneg/notification-worker',
    url: 'https://github.com/oootmivdeneg/notification-worker',
    provider: 'github',
    defaultBranch: 'develop',
    isConnected: false,
    syncStatus: 'idle',
  },
  {
    id: 'repo-4',
    name: 'legacy-monolith',
    fullName: 'oootmivdeneg/legacy-monolith',
    url: 'https://github.com/oootmivdeneg/legacy-monolith',
    provider: 'github',
    defaultBranch: 'master',
    lastAnalyzedCommit: '1f9e8d7c6b5a432109876543',
    lastAnalysisTime: '2026-11-25T10:15:00Z',
    isConnected: true,
    syncStatus: 'error',
  },
]

const STAGES = [
  { id: 'clone', title: 'Клонирование репозитория', start: 0, end: 5 },
  { id: 'parse_code', title: 'Парсинг кодовой базы', start: 5, end: 15 },
  { id: 'read_docs', title: 'Чтение документации', start: 15, end: 20 },
  { id: 'build_graph', title: 'Построение графа зависимостей', start: 20, end: 35 },
  { id: 'find_drift', title: 'Поиск архитектурных расхождений', start: 35, end: 45 },
]

const TOTAL_SEC = 45
let isGitConnected = false
const startedAt: Record<string, number> = {}

const updateRepo = (id: string, patch: Partial<Repository>) => {
  const repo = mockRepos.find((r) => r.id === id)
  return repo ? Object.assign(repo, patch) : null
}

export const mockStorage = {
  getGitConnected: () => isGitConnected,
  setGitConnected: (v: boolean) => { isGitConnected = v },
  getRepositories: () => mockRepos,
  getRepo: (id: string) => mockRepos.find((r) => r.id === id),
  updateRepo,

  startAnalysis: (id: string) => {
    startedAt[id] = Date.now()
    return updateRepo(id, { isConnected: true, syncStatus: 'syncing' })
  },

  getAnalysisStatus: (id: string) => {
    const repo = mockRepos.find((r) => r.id === id)
    if (!repo) return null

    const elapsed = startedAt[id]
      ? (Date.now() - startedAt[id]) / 1000
      : repo.syncStatus === 'synced' ? TOTAL_SEC : 0

    const steps = STAGES.map(({ id, title, start, end }) => ({
      id,
      title,
      status: elapsed >= end ? 'completed' : elapsed >= start ? 'in_progress' : 'pending',
      ...(elapsed >= end && { durationSeconds: end - start }),
    }))

    const completed = elapsed >= TOTAL_SEC
    if (completed && repo.syncStatus === 'syncing') {
      updateRepo(id, {
        syncStatus: 'synced',
        lastAnalysisTime: new Date().toISOString(),
        lastAnalyzedCommit: Math.random().toString(16).slice(2, 14),
      })
    }

    return {
      repositoryId: repo.id,
      repositoryFullName: repo.fullName,
      status: completed ? 'completed' : 'in_progress',
      progressPercent: Math.min(100, Math.round((elapsed / TOTAL_SEC) * 100)),
      steps,
    }
  },
}