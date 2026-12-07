import * as React from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ApiError, apiFetch } from '@/lib/api-client'
import type {
  AccessErrorInfo,
  AnalysisStage,
  ApiAnalysisStep,
  ApiOrganization,
  ApiRepository,
  GitHubOrganization,
  GitHubRepository,
  GitIntegrationStatus,
  RepositoryAnalysisResponse,
} from '@/types/repository'

const INTEGRATIONS_KEY = ['integrations', 'github'] as const
const ORGS_KEY = ['integrations', 'github', 'orgs'] as const
const REPOSITORIES_KEY = ['repositories'] as const

export function mapAnalysisStepsToStages(steps?: ApiAnalysisStep[]): AnalysisStage[] {
  if (!steps || steps.length === 0) {
    return [
      { id: 'clone', label: 'Клонирование репозитория', status: 'running', durationLabel: 'идёт' },
      { id: 'parse_code', label: 'Парсинг кодовой базы', status: 'pending', durationLabel: 'ожидает' },
      { id: 'read_docs', label: 'Чтение документации', status: 'pending', durationLabel: 'ожидает' },
      { id: 'build_graph', label: 'Построение графа зависимостей', status: 'pending', durationLabel: 'ожидает' },
      { id: 'find_drift', label: 'Поиск архитектурных расхождений', status: 'pending', durationLabel: 'ожидает' },
    ]
  }

  return steps.map((step) => {
    if (step.status === 'completed') {
      return {
        id: step.id,
        label: step.title,
        status: 'done',
        durationLabel: step.durationSeconds !== undefined ? `${step.durationSeconds} с` : undefined,
      }
    }
    if (step.status === 'in_progress') {
      return {
        id: step.id,
        label: step.title,
        status: 'running',
        durationLabel: 'идёт',
      }
    }
    return {
      id: step.id,
      label: step.title,
      status: 'pending',
      durationLabel: 'ожидает',
    }
  })
}

export function useRepositoryAnalysis(repoId: string | null) {
  const queryClient = useQueryClient()

  const query = useQuery({
    queryKey: ['repository-analysis', repoId],
    enabled: Boolean(repoId),
    queryFn: () => apiFetch<RepositoryAnalysisResponse>(`/api/repositories/${repoId}/analysis`),
    refetchInterval: (q) => (q.state.data?.status === 'in_progress' ? 2000 : false),
  })

  React.useEffect(() => {
    if (query.data?.status === 'completed') {
      void queryClient.invalidateQueries({ queryKey: REPOSITORIES_KEY })
    }
  }, [query.data?.status, queryClient])

  return query
}

export function useRepositories() {
  const queryClient = useQueryClient()
  const [accessError, setAccessError] = React.useState<AccessErrorInfo | null>(null)

  const integrationQuery = useQuery({
    queryKey: INTEGRATIONS_KEY,
    queryFn: () => apiFetch<GitIntegrationStatus>('/api/integrations/github'),
  })

  const orgsQuery = useQuery({
    queryKey: ORGS_KEY,
    queryFn: async () => {
      const list = await apiFetch<ApiOrganization[]>('/api/integrations/github/orgs')
      return list.map<GitHubOrganization>((org) => ({
        ...org,
        letter: (org.login.trim()[0] || '?').toUpperCase(),
      }))
    },
  })

  const isGitConnected = integrationQuery.data?.isConnected === true

  const reposQuery = useQuery({
    queryKey: REPOSITORIES_KEY,
    enabled: isGitConnected,
    queryFn: () => apiFetch<ApiRepository[]>('/api/repositories'),
  })

  const organizations = React.useMemo<GitHubOrganization[]>(
    () => orgsQuery.data ?? [],
    [orgsQuery.data]
  )

  const repositories = React.useMemo<GitHubRepository[]>(() => {
    const raw = reposQuery.data ?? []
    return raw.map((repo) => {
      const matchedOrg = organizations.find((o) => o.login === repo.org)
      return {
        id: repo.id,
        orgId: matchedOrg?.id ?? repo.org,
        org: repo.org,
        name: repo.name,
        fullName: repo.fullName,
        url: repo.url,
        defaultBranch: repo.defaultBranch,
        visibility: repo.visibility,
        language: repo.language,
        hasAccess: repo.hasAccess ?? true,
        isConnected: repo.isConnected,
        syncStatus: repo.syncStatus,
        lastAnalyzedCommit: repo.lastAnalyzedCommit,
        lastAnalysisTime: repo.lastAnalysisTime,
        serviceId: repo.serviceId,
      }
    })
  }, [reposQuery.data, organizations])

  const connectedRepos = React.useMemo(
    () => repositories.filter((repo) => repo.isConnected),
    [repositories]
  )

  const connectMutation = useMutation({
    mutationFn: async (repo: GitHubRepository) => {
      await apiFetch<ApiRepository>(`/api/repositories/${repo.id}/connect`, {
        method: 'POST',
      })

      try {
        await apiFetch<ApiRepository>(`/api/repositories/${repo.id}/analyze`, {
          method: 'POST',
        })
      } catch (err) {
        // Если фоновый анализ для этого репозитория уже запущен (409), переходим к его отслеживанию
        if (!(err instanceof ApiError && err.status === 409)) {
          throw err
        }
      }

      return repo
    },
    onSuccess: async (repo) => {
      setAccessError(null)
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: REPOSITORIES_KEY }),
        queryClient.invalidateQueries({ queryKey: ['repository-analysis', repo.id] }),
      ])
    },
  })

  const startAnalysisMutation = useMutation({
    mutationFn: async (repoId: string) => {
      try {
        await apiFetch<ApiRepository>(`/api/repositories/${repoId}/analyze`, {
          method: 'POST',
        })
      } catch (err) {
        if (!(err instanceof ApiError && err.status === 409)) {
          throw err
        }
      }
      return repoId
    },
    onSuccess: async (repoId) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: REPOSITORIES_KEY }),
        queryClient.invalidateQueries({ queryKey: ['repository-analysis', repoId] }),
      ])
    },
  })

  const disconnectMutation = useMutation({
    mutationFn: (repoId: string) =>
      apiFetch<ApiRepository>(`/api/repositories/${repoId}/disconnect`, {
        method: 'POST',
      }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: REPOSITORIES_KEY })
    },
  })

  const connectRepository = React.useCallback(
    async (
      repo: GitHubRepository,
      org: GitHubOrganization
    ): Promise<{ ok: boolean; reason?: 'access_error' | 'error'; error?: unknown }> => {
      if (!org.hasAccess) {
        setAccessError({
          title: 'Нет доступа к организации',
          description: `У приложения Archon GitHub App отсутствуют права на доступ к организации «${org.login}». Запросите разрешение у администратора организации.`,
          targetName: org.login,
          code: 403,
        })
        return { ok: false, reason: 'access_error' }
      }

      try {
        await connectMutation.mutateAsync(repo)
        return { ok: true }
      } catch (err) {
        if (err instanceof ApiError && err.status === 403) {
          setAccessError({
            title: 'Ошибка доступа к репозиторию',
            description:
              err.problem.detail ||
              `У приложения Archon GitHub App отсутствуют права на чтение «${repo.fullName}».`,
            targetName: repo.fullName,
            code: 403,
          })
          return { ok: false, reason: 'access_error', error: err }
        }
        return { ok: false, reason: 'error', error: err }
      }
    },
    [connectMutation]
  )

  const disconnectRepository = React.useCallback(
    async (repoId: string) => {
      await disconnectMutation.mutateAsync(repoId)
    },
    [disconnectMutation]
  )

  const retryAnalysis = React.useCallback(
    async (repoId: string) => {
      await startAnalysisMutation.mutateAsync(repoId)
    },
    [startAnalysisMutation]
  )

  const authorizeGithub = React.useCallback(() => {
    window.location.assign('/api/integrations/github/authorize')
  }, [])

  const clearAccessError = React.useCallback(() => {
    setAccessError(null)
  }, [])

  const isLoading =
    integrationQuery.isLoading ||
    orgsQuery.isLoading ||
    (isGitConnected && reposQuery.isLoading)

  const error =
    integrationQuery.error ||
    orgsQuery.error ||
    (isGitConnected ? reposQuery.error : null)

  const refetch = React.useCallback(async () => {
    await integrationQuery.refetch()
    await orgsQuery.refetch()
    if (isGitConnected) {
      await reposQuery.refetch()
    }
  }, [integrationQuery, orgsQuery, reposQuery, isGitConnected])

  return {
    gitIntegration: integrationQuery.data,
    organizations,
    repositories,
    connectedRepos,
    accessError,
    isLoading,
    error,
    isConnecting: connectMutation.isPending,
    isDisconnectingId: disconnectMutation.isPending ? disconnectMutation.variables : null,
    isRetryingId: startAnalysisMutation.isPending ? startAnalysisMutation.variables : null,
    setAccessError,
    clearAccessError,
    authorizeGithub,
    connectRepository,
    disconnectRepository,
    retryAnalysis,
    refetch,
  }
}
