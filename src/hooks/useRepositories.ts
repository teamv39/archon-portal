import * as React from 'react'
import type {
  AccessErrorInfo,
  AnalysisStage,
  ConnectedRepository,
  GitHubOrganization,
  GitHubRepository,
} from '@/types/repository'

// Мок-данные организаций по макету ARCH-63 (1 Organization.svg).
// При готовности ARCH-59 будут заменены на GET /api/integrations/github/orgs.
export const MOCK_ORGANIZATIONS: GitHubOrganization[] = [
  {
    id: 'org-teamv39',
    login: 'teamv39',
    letter: 'T',
    repositoriesCount: 12,
    hasAccess: true,
  },
  {
    id: 'org-archon-lab',
    login: 'archon-lab',
    letter: 'A',
    repositoriesCount: 5,
    hasAccess: true,
  },
  {
    id: 'org-personal-sandbox',
    login: 'personal-sandbox',
    letter: 'P',
    repositoriesCount: 3,
    hasAccess: false,
  },
]

// Мок-данные репозиториев по макету ARCH-63 (2 Repository.svg).
// При готовности ARCH-59 будут заменены на GET /api/integrations/github/orgs/:org/repos.
export const MOCK_REPOSITORIES: GitHubRepository[] = [
  {
    id: 'repo-billing',
    orgId: 'org-teamv39',
    fullName: 'teamv39/billing',
    visibility: 'Private',
    language: 'Kotlin',
    hasAccess: true,
  },
  {
    id: 'repo-auth-gateway',
    orgId: 'org-teamv39',
    fullName: 'teamv39/auth-gateway',
    visibility: 'Private',
    language: 'Kotlin',
    hasAccess: true,
  },
  {
    id: 'repo-notify-worker',
    orgId: 'org-teamv39',
    fullName: 'teamv39/notify-worker',
    visibility: 'Public',
    language: 'Python',
    hasAccess: true,
  },
  {
    id: 'repo-search-api',
    orgId: 'org-teamv39',
    fullName: 'teamv39/search-api',
    visibility: 'Private',
    language: 'Go',
    hasAccess: true,
  },
  {
    id: 'repo-archon-core',
    orgId: 'org-archon-lab',
    fullName: 'archon-lab/archon-core',
    visibility: 'Private',
    language: 'Kotlin',
    hasAccess: true,
  },
  {
    id: 'repo-restricted-vault',
    orgId: 'org-archon-lab',
    fullName: 'archon-lab/security-vault',
    visibility: 'Private',
    language: 'Rust',
    hasAccess: false,
  },
  {
    id: 'repo-sandbox-demo',
    orgId: 'org-personal-sandbox',
    fullName: 'personal-sandbox/demo-shop',
    visibility: 'Public',
    language: 'TypeScript',
    hasAccess: false,
  },
]

// Этапы первичного анализа по макету ARCH-63 (3 Analysis.svg)
export function createInitialAnalysisStages(): AnalysisStage[] {
  return [
    { id: 'clone', label: 'Клонирование репозитория', status: 'done', durationLabel: '12 с' },
    { id: 'parse', label: 'Разбор кода', status: 'done', durationLabel: '28 с' },
    { id: 'docs', label: 'Чтение документации', status: 'running', durationLabel: 'идёт' },
    { id: 'graph', label: 'Построение графа знаний', status: 'pending', durationLabel: 'ожидает' },
    { id: 'drift', label: 'Поиск расхождений', status: 'pending', durationLabel: 'ожидает' },
  ]
}

export function useRepositories() {
  const [connectedRepos, setConnectedRepos] = React.useState<ConnectedRepository[]>([])
  const [accessError, setAccessError] = React.useState<AccessErrorInfo | null>(null)

  const connectRepository = React.useCallback(
    (repo: GitHubRepository, org: GitHubOrganization): { ok: boolean; connected?: ConnectedRepository } => {
      // Проверка прав доступа (имитация 403 Forbidden до интеграции с ARCH-59)
      if (!org.hasAccess || !repo.hasAccess) {
        setAccessError({
          title: 'Ошибка доступа к репозиторию',
          description: `У приложения Archon GitHub App отсутствуют права на чтение "${repo.fullName}". Запросите разрешение read:repo у администратора организации "${org.login}".`,
          targetName: repo.fullName,
          code: 403,
        })
        return { ok: false }
      }

      setAccessError(null)
      const created: ConnectedRepository = {
        id: repo.id,
        fullName: repo.fullName,
        orgLogin: org.login,
        visibility: repo.visibility,
        language: repo.language,
        status: 'analyzing',
        connectedAt: new Date().toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' }),
        progress: 60,
        stages: createInitialAnalysisStages(),
      }

      setConnectedRepos((prev) => {
        const filtered = prev.filter((item) => item.id !== created.id)
        return [created, ...filtered]
      })

      return { ok: true, connected: created }
    },
    []
  )

  const disconnectRepository = React.useCallback((repoId: string) => {
    setConnectedRepos((prev) => prev.filter((item) => item.id !== repoId))
  }, [])

  const completeAnalysis = React.useCallback((repoId: string) => {
    setConnectedRepos((prev) =>
      prev.map((item) =>
        item.id === repoId
          ? {
              ...item,
              status: 'synced',
              progress: 100,
              stages: item.stages.map((st, idx) => ({
                ...st,
                status: 'done',
                durationLabel: st.durationLabel && st.status === 'done' ? st.durationLabel : `${(idx + 1) * 7} с`,
              })),
            }
          : item
      )
    )
  }, [])

  const clearAccessError = React.useCallback(() => {
    setAccessError(null)
  }, [])

  return {
    organizations: MOCK_ORGANIZATIONS,
    repositories: MOCK_REPOSITORIES,
    connectedRepos,
    accessError,
    setAccessError,
    clearAccessError,
    connectRepository,
    disconnectRepository,
    completeAnalysis,
  }
}
