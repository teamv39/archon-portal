import * as React from "react"
import { Link, useSearchParams } from "react-router-dom"
import {
  FolderGit2,
  Plus,
  Trash2,
  CheckCircle2,
  Clock,
  AlertTriangle,
  ExternalLink,
  RefreshCw,
  ArrowLeft,
  Loader2,
  GitBranch,
  RotateCw,
} from "lucide-react"
import { EmptyState } from "@/components/ui/empty-state"
import { ErrorState } from "@/components/ui/error-state"
import { Button } from "@/components/ui/button"
import { ApiError, getSafeErrorMessage } from "@/lib/api-client"
import { ConnectWizard } from "@/components/repositories/ConnectWizard"
import {
  mapAnalysisStepsToStages,
  useRepositories,
  useRepositoryAnalysis,
} from "@/hooks/useRepositories"
import type { ConnectionScreenState, WizardStep } from "@/types/repository"

function formatAnalysisTime(iso?: string): string | null {
  if (!iso) return null
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return null
  return date.toLocaleString("ru-RU", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  })
}

export function ConnectRepositoryPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const stepParam = searchParams.get("step")
  const isOnboardingOrg = stepParam === "organization"
  const isOnboardingReturn = stepParam === "repositories"
  const isOnboardingWizard = isOnboardingOrg || isOnboardingReturn

  const {
    gitIntegration,
    organizations,
    repositories,
    connectedRepos,
    accessError,
    isLoading,
    error,
    isConnecting,
    isDisconnectingId,
    isRetryingId,
    setAccessError,
    clearAccessError,
    authorizeGithub,
    connectRepository,
    disconnectRepository,
    retryAnalysis,
    refetch,
  } = useRepositories()

  const [screenOverride, setScreenOverride] = React.useState<ConnectionScreenState | null>(null)
  const [wizardStepOverride, setWizardStepOverride] = React.useState<WizardStep | null>(null)
  const [manualOrgId, setManualOrgId] = React.useState<string>("")
  const [manualRepoId, setManualRepoId] = React.useState<string>("")
  const [activeAnalysisRepoId, setActiveAnalysisRepoId] = React.useState<string | null>(null)
  const [connectError, setConnectError] = React.useState<string | null>(null)
  const [actionError, setActionError] = React.useState<string | null>(null)

  const isGitConnected = gitIntegration?.isConnected === true

  const screenState: ConnectionScreenState =
    screenOverride ??
    (!isGitConnected
      ? "empty"
      : isOnboardingWizard
      ? "wizard"
      : connectedRepos.length > 0
      ? "connected"
      : "empty")

  const wizardStep: WizardStep =
    wizardStepOverride ?? (isOnboardingReturn ? "repository" : "organization")

  const selectedOrgId = React.useMemo(() => {
    if (manualOrgId && organizations.some((o) => o.id === manualOrgId)) {
      return manualOrgId
    }
    const preferred = organizations.find((o) => o.hasAccess) ?? organizations[0]
    return preferred?.id ?? ""
  }, [manualOrgId, organizations])

  const selectedRepoId = React.useMemo(() => {
    const orgRepos = repositories.filter((r) => r.orgId === selectedOrgId)
    if (orgRepos.length === 0) return ""
    if (manualRepoId && orgRepos.some((r) => r.id === manualRepoId)) {
      return manualRepoId
    }
    const preferred = orgRepos.find((r) => !r.isConnected && r.hasAccess) ?? orgRepos[0]
    return preferred.id
  }, [repositories, selectedOrgId, manualRepoId])

  const analysisQuery = useRepositoryAnalysis(
    screenState === "wizard" && wizardStep === "analysis" ? activeAnalysisRepoId : null
  )

  const clearOnboardingParam = React.useCallback(() => {
    if (isOnboardingWizard) {
      setSearchParams({}, { replace: true })
    }
  }, [isOnboardingWizard, setSearchParams])

  const handleSelectOrg = (orgId: string) => {
    setManualOrgId(orgId)
    setManualRepoId("")
    setConnectError(null)
  }

  const handleStartWizard = () => {
    if (!isGitConnected) {
      authorizeGithub()
      return
    }
    clearAccessError()
    clearOnboardingParam()
    setConnectError(null)
    setActionError(null)
    setWizardStepOverride("organization")
    setScreenOverride("wizard")
  }

  const handleStepChange = (nextStep: WizardStep) => {
    setConnectError(null)
    if (nextStep === "repository") {
      const org = organizations.find((o) => o.id === selectedOrgId)
      if (org && !org.hasAccess) {
        setAccessError({
          title: "Нет доступа к организации",
          description: `У приложения Archon GitHub App отсутствуют права на доступ к организации «${org.login}». Запросите разрешение у администратора организации.`,
          targetName: org.login,
          code: 403,
        })
        setScreenOverride("access_error")
        return
      }
    }
    setWizardStepOverride(nextStep)
  }

  const handleConnect = async () => {
    const org = organizations.find((o) => o.id === selectedOrgId)
    const repo = repositories.find((r) => r.id === selectedRepoId)
    if (!org || !repo) return

    setConnectError(null)
    const result = await connectRepository(repo, org)
    if (result.ok) {
      clearOnboardingParam()
      setActiveAnalysisRepoId(repo.id)
      setWizardStepOverride("analysis")
      setScreenOverride("wizard")
      return
    }

    if (result.reason === "access_error") {
      setScreenOverride("access_error")
      return
    }

    const safe = getSafeErrorMessage(result.error)
    setConnectError(safe.description)
  }

  const handleDisconnect = async (repoId: string) => {
    setActionError(null)
    try {
      await disconnectRepository(repoId)
      if (connectedRepos.length <= 1) {
        setScreenOverride("empty")
      }
    } catch (err) {
      setActionError(getSafeErrorMessage(err).description)
    }
  }

  const handleRetryAnalysis = async (repoId: string) => {
    setActionError(null)
    try {
      await retryAnalysis(repoId)
      setActiveAnalysisRepoId(repoId)
      setWizardStepOverride("analysis")
      setScreenOverride("wizard")
    } catch (err) {
      if (err instanceof ApiError && err.status === 403) {
        const repo = repositories.find((r) => r.id === repoId)
        setAccessError({
          title: "Ошибка доступа к репозиторию",
          description: err.problem.detail || "Нет прав доступа к репозиторию.",
          targetName: repo?.fullName ?? repoId,
          code: 403,
        })
        setScreenOverride("access_error")
        return
      }
      setActionError(getSafeErrorMessage(err).description)
    }
  }

  const activeAnalysisRepo = React.useMemo(
    () =>
      repositories.find((r) => r.id === activeAnalysisRepoId) ??
      connectedRepos[0] ??
      null,
    [repositories, connectedRepos, activeAnalysisRepoId]
  )

  const analysisStages = React.useMemo(
    () => mapAnalysisStepsToStages(analysisQuery.data?.steps),
    [analysisQuery.data?.steps]
  )

  const accessApiError = React.useMemo(
    () =>
      new ApiError({
        type: "https://archon.internal/errors/github-access-denied",
        title: "Forbidden",
        status: accessError?.code ?? 403,
        detail:
          accessError?.description ||
          "Нет прав на чтение выбранного репозитория GitHub.",
        instance: accessError?.targetName,
      }),
    [accessError]
  )

  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center py-24 text-zinc-400 gap-3">
        <Loader2 className="h-6 w-6 animate-spin text-indigo-400" />
        <p className="text-xs">Загрузка репозиториев...</p>
      </div>
    )
  }

  if (error) {
    return (
      <div className="max-w-xl mx-auto pt-8">
        <ErrorState
          title="Не удалось загрузить репозитории"
          error={error}
          onRetry={() => {
            void refetch()
          }}
        />
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Заголовок и статус интеграции с GitHub */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-zinc-800/80">
        <div className="flex items-center gap-2.5 text-xs text-zinc-400 flex-wrap">
          <FolderGit2 className="h-4 w-4 text-indigo-400" />
          <span className="font-medium text-zinc-200">Подключение репозиториев</span>
          {isGitConnected ? (
            <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-emerald-500/10 border border-emerald-500/30 text-emerald-300">
              GitHub: {gitIntegration?.account || "подключён"}
            </span>
          ) : (
            <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-zinc-900 border border-zinc-800 text-zinc-400">
              GitHub не подключён
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          {!isGitConnected ? (
            <Button size="sm" onClick={authorizeGithub} className="h-8 text-xs">
              <Plus className="h-3.5 w-3.5 mr-1.5" />
              Подключить GitHub
            </Button>
          ) : screenState === "wizard" && connectedRepos.length > 0 ? (
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                clearOnboardingParam()
                setScreenOverride("connected")
              }}
              className="h-8 text-xs border-zinc-700"
            >
              Подключённые ({connectedRepos.length})
            </Button>
          ) : null}
        </div>
      </div>

      {actionError && (
        <div className="max-w-4xl mx-auto rounded-lg border border-rose-500/30 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-300">
          {actionError}
        </div>
      )}

      {/* Состояние 1: Нет подключённых репозиториев или не авторизован GitHub */}
      {screenState === "empty" && (
        <div className="max-w-2xl mx-auto pt-8">
          {!isGitConnected ? (
            <div className="space-y-3">
              <EmptyState
                icon={FolderGit2}
                title="Подключите аккаунт GitHub"
                description="Чтобы выбрать организацию и подключить репозитории для анализа, авторизуйте интеграцию с GitHub."
                actionLabel="Подключить GitHub"
                actionIcon={Plus}
                onAction={authorizeGithub}
              />
              <p className="text-center text-xs text-zinc-500">
                Или{" "}
                <Link
                  to="/services"
                  className="text-indigo-400 hover:text-indigo-300 underline underline-offset-4 transition-colors"
                >
                  посмотрите демонстрационный каталог сервисов →
                </Link>
              </p>
            </div>
          ) : (
            <EmptyState
              icon={FolderGit2}
              title="Нет подключённых репозиториев"
              description="Подключите репозиторий GitHub, чтобы Archon проанализировал исходный код, документацию и построил архитектурный граф сервисов."
              actionLabel="Подключить репозиторий"
              actionIcon={Plus}
              onAction={handleStartWizard}
            />
          )}
        </div>
      )}

      {/* Состояние 2: Мастер подключения (Шаги 1, 2, 3 по макетам ARCH-63) */}
      {screenState === "wizard" && (
        <ConnectWizard
          step={wizardStep}
          organizations={organizations}
          repositories={repositories}
          selectedOrgId={selectedOrgId}
          selectedRepoId={selectedRepoId}
          analysisRepoName={
            analysisQuery.data?.repositoryFullName ??
            activeAnalysisRepo?.fullName ??
            "teamv39/order-service"
          }
          analysisProgress={analysisQuery.data?.progressPercent ?? 0}
          analysisStages={analysisStages}
          analysisStatus={analysisQuery.data?.status ?? "in_progress"}
          isConnecting={isConnecting}
          connectError={connectError}
          onSelectOrg={handleSelectOrg}
          onSelectRepo={(repoId) => {
            setConnectError(null)
            setManualRepoId(repoId)
          }}
          onStepChange={handleStepChange}
          onConnect={() => {
            void handleConnect()
          }}
          onCancel={() => {
            clearOnboardingParam()
            setScreenOverride(connectedRepos.length > 0 ? "connected" : "empty")
          }}
          onFinishToList={() => {
            clearOnboardingParam()
            setScreenOverride(connectedRepos.length > 0 ? "connected" : "empty")
          }}
        />
      )}

      {/* Состояние 3: Ошибка доступа (403 / нет прав к организации или репозиторию) */}
      {screenState === "access_error" && (
        <div className="max-w-xl mx-auto pt-6">
          <ErrorState
            title={accessError?.title || "Ошибка доступа к репозиторию"}
            description={
              accessError?.description ||
              "Нет прав на чтение выбранного репозитория GitHub."
            }
            error={accessApiError}
          >
            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              {organizations.find((o) => o.id === selectedOrgId)?.hasAccess && (
                <Button
                  size="sm"
                  onClick={() => {
                    clearAccessError()
                    setWizardStepOverride("repository")
                    setScreenOverride("wizard")
                  }}
                >
                  <RefreshCw className="mr-2 h-4 w-4" />
                  Выбрать другой репозиторий
                </Button>
              )}
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  clearAccessError()
                  setWizardStepOverride("organization")
                  setScreenOverride("wizard")
                }}
              >
                <ArrowLeft className="mr-2 h-4 w-4" />
                К выбору организации
              </Button>
            </div>
          </ErrorState>
        </div>
      )}

      {/* Состояние 4: Список подключённых репозиториев (подключение / отключение в UI) */}
      {screenState === "connected" && (
        <div className="max-w-4xl mx-auto space-y-4">
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <div>
              <h2 className="text-lg font-semibold text-zinc-100">
                Подключённые репозитории ({connectedRepos.length})
              </h2>
              <p className="text-xs text-zinc-400">
                Репозитории, отслеживаемые платформой Archon для контроля архитектурного дрейфа.
              </p>
            </div>
            <Button size="sm" onClick={handleStartWizard} className="h-9 text-xs">
              <Plus className="h-3.5 w-3.5 mr-1.5" />
              Подключить репозиторий
            </Button>
          </div>

          {connectedRepos.length === 0 ? (
            <EmptyState
              icon={FolderGit2}
              title="Нет подключённых репозиториев"
              description="Все репозитории отключены. Подключите новый репозиторий для анализа."
              actionLabel="Подключить репозиторий"
              actionIcon={Plus}
              onAction={handleStartWizard}
            />
          ) : (
            <div className="rounded-xl border border-zinc-800 bg-[#18181B] divide-y divide-zinc-800/80">
              {connectedRepos.map((repo) => {
                const formattedTime = formatAnalysisTime(repo.lastAnalysisTime)
                const isBusyDisconnecting = isDisconnectingId === repo.id
                const isBusyRetrying = isRetryingId === repo.id

                return (
                  <div
                    key={repo.id}
                    className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div className="space-y-1.5 min-w-0">
                      <div className="flex items-center gap-2.5 flex-wrap">
                        <span className="font-mono text-sm font-semibold text-zinc-100">
                          {repo.fullName}
                        </span>
                        <span className="text-[10px] px-2 py-0.5 rounded-full border border-zinc-700 text-zinc-400">
                          {repo.visibility}
                        </span>
                        <span className="text-xs text-zinc-400 font-mono">{repo.language}</span>
                        <span className="inline-flex items-center gap-1 text-[11px] text-zinc-500 font-mono">
                          <GitBranch className="h-3 w-3" />
                          {repo.defaultBranch}
                        </span>
                      </div>

                      <div className="flex items-center gap-3 text-xs flex-wrap">
                        {repo.syncStatus === "syncing" ? (
                          <span className="inline-flex items-center gap-1.5 text-indigo-400">
                            <Clock className="h-3.5 w-3.5 animate-spin" />
                            Идёт анализ
                          </span>
                        ) : repo.syncStatus === "error" ? (
                          <span className="inline-flex items-center gap-1.5 text-rose-400">
                            <AlertTriangle className="h-3.5 w-3.5" />
                            Ошибка анализа
                          </span>
                        ) : repo.syncStatus === "synced" ? (
                          <span className="inline-flex items-center gap-1.5 text-emerald-400">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Синхронизирован
                            {formattedTime ? ` (${formattedTime})` : ""}
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 text-zinc-400">
                            Ожидает анализа
                          </span>
                        )}

                        {repo.lastAnalyzedCommit && (
                          <span className="text-[11px] font-mono text-zinc-500">
                            #{repo.lastAnalyzedCommit.slice(0, 7)}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0 flex-wrap">
                      {repo.syncStatus === "syncing" && (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            setActiveAnalysisRepoId(repo.id)
                            setWizardStepOverride("analysis")
                            setScreenOverride("wizard")
                          }}
                          className="h-8 text-xs border-zinc-700"
                        >
                          Прогресс анализа
                        </Button>
                      )}
                      {(repo.syncStatus === "error" || repo.syncStatus === "idle") && (
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={isBusyRetrying}
                          onClick={() => {
                            void handleRetryAnalysis(repo.id)
                          }}
                          className="h-8 text-xs border-zinc-700"
                        >
                          <RotateCw
                            className={`h-3.5 w-3.5 mr-1.5 ${
                              isBusyRetrying ? "animate-spin" : ""
                            }`}
                          />
                          {repo.syncStatus === "error" ? "Повторить анализ" : "Запустить анализ"}
                        </Button>
                      )}
                      <Button variant="outline" size="sm" asChild className="h-8 text-xs border-zinc-700">
                        <Link to={repo.serviceId ? `/services/${repo.serviceId}` : "/services"}>
                          <ExternalLink className="h-3.5 w-3.5 mr-1.5" />
                          В каталог
                        </Link>
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        disabled={isBusyDisconnecting}
                        onClick={() => {
                          void handleDisconnect(repo.id)
                        }}
                        className="h-8 text-xs text-rose-400 hover:text-rose-300 hover:bg-rose-500/10"
                      >
                        <Trash2 className="h-3.5 w-3.5 mr-1.5" />
                        {isBusyDisconnecting ? "Отключение..." : "Отключить"}
                      </Button>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
