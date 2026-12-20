import '@testing-library/jest-dom/vitest'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { ConnectRepositoryPage } from '@/pages/ConnectRepositoryPage'
import type { GitHubOrganization, GitHubRepository } from '@/types/repository'

const mockUseRepositories = vi.fn()
const mockUseRepositoryAnalysis = vi.fn()

vi.mock('@/hooks/useRepositories', async () => {
  const actual = await vi.importActual<typeof import('@/hooks/useRepositories')>(
    '@/hooks/useRepositories'
  )
  return {
    ...actual,
    useRepositories: () => mockUseRepositories(),
    useRepositoryAnalysis: (repoId: string | null) => mockUseRepositoryAnalysis(repoId),
  }
})

const SAMPLE_ORGS: GitHubOrganization[] = [
  {
    id: 'org1',
    login: 'teamv39',
    letter: 'T',
    repositoriesCount: 5,
    hasAccess: true,
  },
  {
    id: 'org2',
    login: 'oootmiv-deneg',
    letter: 'O',
    repositoriesCount: 3,
    hasAccess: false,
  },
]

const SAMPLE_REPOS: GitHubRepository[] = [
  {
    id: 'repo-1',
    orgId: 'org1',
    org: 'teamv39',
    name: 'order-service',
    fullName: 'teamv39/order-service',
    url: 'https://github.com/teamv39/order-service',
    defaultBranch: 'main',
    visibility: 'Private',
    language: 'Kotlin',
    hasAccess: true,
    isConnected: true,
    syncStatus: 'synced',
    lastAnalysisTime: '2026-11-28T19:30:00Z',
    lastAnalyzedCommit: '7a5c851234abcd9012ef3456',
    serviceId: 'srv-orders',
  },
  {
    id: 'repo-3',
    orgId: 'org1',
    org: 'teamv39',
    name: 'notification-worker',
    fullName: 'teamv39/notification-worker',
    url: 'https://github.com/teamv39/notification-worker',
    defaultBranch: 'develop',
    visibility: 'Public',
    language: 'Go',
    hasAccess: true,
    isConnected: false,
    syncStatus: 'idle',
  },
  {
    id: 'repo-5',
    orgId: 'org1',
    org: 'teamv39',
    name: 'ml-core',
    fullName: 'teamv39/ml-core',
    url: 'https://github.com/teamv39/ml-core',
    defaultBranch: 'main',
    visibility: 'Private',
    language: 'Python',
    hasAccess: false,
    isConnected: false,
    syncStatus: 'idle',
  },
]

function renderPage(initialEntry = '/repositories') {
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <ConnectRepositoryPage />
    </MemoryRouter>
  )
}

describe('Подключение репозиториев (ConnectRepositoryPage)', () => {
  const authorizeGithub = vi.fn()
  const connectRepository = vi.fn()
  const disconnectRepository = vi.fn()
  const retryAnalysis = vi.fn()
  const refetch = vi.fn()

  beforeEach(() => {
    vi.clearAllMocks()
    mockUseRepositoryAnalysis.mockReturnValue({ data: undefined })
  })

  it('показывает пустое состояние с авторизацией GitHub, если интеграция не подключена', async () => {
    const user = userEvent.setup()
    mockUseRepositories.mockReturnValue({
      gitIntegration: { isConnected: false, account: null, provider: 'github' },
      organizations: SAMPLE_ORGS,
      repositories: [],
      connectedRepos: [],
      accessError: null,
      isLoading: false,
      error: null,
      isConnecting: false,
      isDisconnectingId: null,
      isRetryingId: null,
      setAccessError: vi.fn(),
      clearAccessError: vi.fn(),
      authorizeGithub,
      connectRepository,
      disconnectRepository,
      retryAnalysis,
      refetch,
    })

    renderPage()

    expect(screen.getByText('Подключите аккаунт GitHub')).toBeInTheDocument()
    const buttons = screen.getAllByRole('button', { name: /Подключить GitHub/i })
    await user.click(buttons[buttons.length - 1])
    expect(authorizeGithub).toHaveBeenCalledTimes(1)
  })

  it('отображает подключённые репозитории и вызывает disconnectRepository при отключении', async () => {
    const user = userEvent.setup()
    disconnectRepository.mockResolvedValue(undefined)

    mockUseRepositories.mockReturnValue({
      gitIntegration: { isConnected: true, account: 'teamv39', provider: 'github' },
      organizations: SAMPLE_ORGS,
      repositories: SAMPLE_REPOS,
      connectedRepos: [SAMPLE_REPOS[0]],
      accessError: null,
      isLoading: false,
      error: null,
      isConnecting: false,
      isDisconnectingId: null,
      isRetryingId: null,
      setAccessError: vi.fn(),
      clearAccessError: vi.fn(),
      authorizeGithub,
      connectRepository,
      disconnectRepository,
      retryAnalysis,
      refetch,
    })

    renderPage()

    expect(screen.getByText('Подключённые репозитории (1)')).toBeInTheDocument()
    expect(screen.getByText('teamv39/order-service')).toBeInTheDocument()
    expect(screen.getByText('GitHub: teamv39')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /Отключить/i }))
    expect(disconnectRepository).toHaveBeenCalledWith('repo-1')
  })

  it('проходит мастер /onboarding?step=repositories до этапа анализа с поллингом', async () => {
    const user = userEvent.setup()
    connectRepository.mockResolvedValue({ ok: true })
    mockUseRepositoryAnalysis.mockReturnValue({
      data: {
        repositoryId: 'repo-3',
        repositoryFullName: 'teamv39/notification-worker',
        status: 'in_progress',
        progressPercent: 45,
        steps: [
          { id: 'clone', title: 'Клонирование репозитория', status: 'completed', durationSeconds: 5 },
          { id: 'parse_code', title: 'Парсинг кодовой базы', status: 'in_progress' },
        ],
      },
    })

    mockUseRepositories.mockReturnValue({
      gitIntegration: { isConnected: true, account: 'teamv39', provider: 'github' },
      organizations: SAMPLE_ORGS,
      repositories: SAMPLE_REPOS,
      connectedRepos: [SAMPLE_REPOS[0]],
      accessError: null,
      isLoading: false,
      error: null,
      isConnecting: false,
      isDisconnectingId: null,
      isRetryingId: null,
      setAccessError: vi.fn(),
      clearAccessError: vi.fn(),
      authorizeGithub,
      connectRepository,
      disconnectRepository,
      retryAnalysis,
      refetch,
    })

    renderPage('/onboarding?step=repositories')

    expect(screen.getByText('teamv39/notification-worker')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /^Подключить$/i }))

    expect(connectRepository).toHaveBeenCalledWith(SAMPLE_REPOS[1], SAMPLE_ORGS[0])
    expect(await screen.findByText('Первый анализ')).toBeInTheDocument()
    expect(screen.getByText('Клонирование репозитория')).toBeInTheDocument()
    expect(screen.getByText('5 с')).toBeInTheDocument()
  })

  it('показывает экран ошибки доступа 403 при отказе от BFF', async () => {
    const user = userEvent.setup()
    const setAccessError = vi.fn()
    connectRepository.mockResolvedValue({ ok: false, reason: 'access_error' })

    mockUseRepositories.mockReturnValue({
      gitIntegration: { isConnected: true, account: 'teamv39', provider: 'github' },
      organizations: SAMPLE_ORGS,
      repositories: SAMPLE_REPOS,
      connectedRepos: [],
      accessError: {
        title: 'Ошибка доступа к репозиторию',
        description: 'Нет прав доступа к репозиторию',
        targetName: 'teamv39/ml-core',
        code: 403,
      },
      isLoading: false,
      error: null,
      isConnecting: false,
      isDisconnectingId: null,
      isRetryingId: null,
      setAccessError,
      clearAccessError: vi.fn(),
      authorizeGithub,
      connectRepository,
      disconnectRepository,
      retryAnalysis,
      refetch,
    })

    renderPage()

    await user.click(screen.getByRole('button', { name: /Подключить репозиторий/i }))
    await user.click(screen.getByRole('button', { name: /Продолжить/i }))
    await user.click(screen.getByText('teamv39/ml-core'))
    await user.click(screen.getByRole('button', { name: /^Подключить$/i }))

    expect(await screen.findByText('Ошибка доступа к репозиторию')).toBeInTheDocument()
    expect(screen.getByText('Нет прав доступа к репозиторию')).toBeInTheDocument()
  })
})
