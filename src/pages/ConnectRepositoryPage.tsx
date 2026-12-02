import * as React from "react"
import { Link } from "react-router-dom"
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
} from "lucide-react"
import { EmptyState } from "@/components/ui/empty-state"
import { ErrorState } from "@/components/ui/error-state"
import { Button } from "@/components/ui/button"
import { ApiError } from "@/lib/api-client"
import { ConnectWizard } from "@/components/repositories/ConnectWizard"
import { createInitialAnalysisStages, useRepositories } from "@/hooks/useRepositories"
import type { ConnectionScreenState, WizardStep } from "@/types/repository"

export function ConnectRepositoryPage() {
  const {
    organizations,
    repositories,
    connectedRepos,
    accessError,
    setAccessError,
    clearAccessError,
    connectRepository,
    disconnectRepository,
    completeAnalysis,
  } = useRepositories()

  const [screenState, setScreenState] = React.useState<ConnectionScreenState>("wizard")
  const [wizardStep, setWizardStep] = React.useState<WizardStep>("organization")
  const [selectedOrgId, setSelectedOrgId] = React.useState<string>(organizations[0]?.id ?? "")
  const [selectedRepoId, setSelectedRepoId] = React.useState<string>("repo-billing")
  const [activeAnalysisRepoId, setActiveAnalysisRepoId] = React.useState<string | null>(null)

  const handleSelectOrg = (orgId: string) => {
    setSelectedOrgId(orgId)
    const firstRepo = repositories.find((r) => r.orgId === orgId)
    setSelectedRepoId(firstRepo?.id ?? "")
  }

  const handleStartWizard = () => {
    clearAccessError()
    setWizardStep("organization")
    setScreenState("wizard")
  }

  const handleConnect = () => {
    const org = organizations.find((o) => o.id === selectedOrgId)
    const repo = repositories.find((r) => r.id === selectedRepoId)
    if (!org || !repo) return

    const result = connectRepository(repo, org)
    if (!result.ok) {
      setScreenState("access_error")
      return
    }

    if (result.connected) {
      setActiveAnalysisRepoId(result.connected.id)
      setWizardStep("analysis")
      setScreenState("wizard")
    }
  }

  const handleDisconnect = (repoId: string) => {
    disconnectRepository(repoId)
    if (connectedRepos.length <= 1) {
      setScreenState("empty")
    }
  }

  const activeAnalysisRepo = React.useMemo(
    () => connectedRepos.find((r) => r.id === activeAnalysisRepoId) ?? connectedRepos[0] ?? null,
    [connectedRepos, activeAnalysisRepoId]
  )

  const previewAccessError = () => {
    setAccessError({
      title: "Нет доступа к репозиторию",
      description:
        "GitHub App не получил разрешение read:repo для выбранного репозитория. Проверьте настройки доступа в организации.",
      targetName: "archon-lab/security-vault",
      code: 403,
    })
    setScreenState("access_error")
  }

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

  return (
    <div className="space-y-6">
      {/* Панель переключения состояний для ревью и демонстрации ARCH-61 */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-zinc-800/80">
        <div className="flex items-center gap-2 text-xs text-zinc-400">
          <FolderGit2 className="h-4 w-4 text-indigo-400" />
          <span className="font-medium text-zinc-200">Подключение репозиториев</span>
          <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-zinc-900 border border-zinc-800 text-zinc-500">
            UI Mock (без ARCH-59)
          </span>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap text-[11px]">
          <span className="text-zinc-500 mr-1">Состояния:</span>
          <button
            type="button"
            onClick={() => setScreenState("empty")}
            className={`px-2.5 py-1 rounded-md border transition-colors ${
              screenState === "empty"
                ? "bg-zinc-800 border-zinc-600 text-zinc-100"
                : "border-zinc-800 text-zinc-400 hover:text-zinc-200"
            }`}
          >
            Нет репозиториев
          </button>
          <button
            type="button"
            onClick={handleStartWizard}
            className={`px-2.5 py-1 rounded-md border transition-colors ${
              screenState === "wizard" && wizardStep !== "analysis"
                ? "bg-zinc-800 border-zinc-600 text-zinc-100"
                : "border-zinc-800 text-zinc-400 hover:text-zinc-200"
            }`}
          >
            Мастер подключения
          </button>
          <button
            type="button"
            onClick={() => {
              setWizardStep("analysis")
              setScreenState("wizard")
            }}
            className={`px-2.5 py-1 rounded-md border transition-colors ${
              screenState === "wizard" && wizardStep === "analysis"
                ? "bg-zinc-800 border-zinc-600 text-zinc-100"
                : "border-zinc-800 text-zinc-400 hover:text-zinc-200"
            }`}
          >
            Идёт анализ
          </button>
          <button
            type="button"
            onClick={previewAccessError}
            className={`px-2.5 py-1 rounded-md border transition-colors ${
              screenState === "access_error"
                ? "bg-rose-500/15 border-rose-500/40 text-rose-300"
                : "border-zinc-800 text-zinc-400 hover:text-zinc-200"
            }`}
          >
            Ошибка доступа
          </button>
          {connectedRepos.length > 0 && (
            <button
              type="button"
              onClick={() => setScreenState("connected")}
              className={`px-2.5 py-1 rounded-md border transition-colors ${
                screenState === "connected"
                  ? "bg-zinc-800 border-zinc-600 text-zinc-100"
                  : "border-zinc-800 text-zinc-400 hover:text-zinc-200"
              }`}
            >
              Подключённые ({connectedRepos.length})
            </button>
          )}
        </div>
      </div>

      {/* Состояние 1: Нет подключённых репозиториев */}
      {screenState === "empty" && (
        <div className="max-w-2xl mx-auto pt-8">
          <EmptyState
            icon={FolderGit2}
            title="Нет подключённых репозиториев"
            description="Подключите репозиторий GitHub, чтобы Archon проанализировал исходный код, документацию и построил архитектурный граф сервисов."
            actionLabel="Подключить репозиторий"
            actionIcon={Plus}
            onAction={handleStartWizard}
          />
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
          analysisRepoName={activeAnalysisRepo?.fullName ?? "teamv39/billing"}
          analysisProgress={activeAnalysisRepo?.progress ?? 60}
          analysisStages={activeAnalysisRepo?.stages ?? createInitialAnalysisStages()}
          onSelectOrg={handleSelectOrg}
          onSelectRepo={setSelectedRepoId}
          onStepChange={setWizardStep}
          onConnect={handleConnect}
          onCancel={() =>
            setScreenState(connectedRepos.length > 0 ? "connected" : "empty")
          }
          onFinishToList={() => {
            if (activeAnalysisRepo) {
              completeAnalysis(activeAnalysisRepo.id)
            }
            setScreenState("connected")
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
              <Button
                size="sm"
                onClick={() => {
                  clearAccessError()
                  setWizardStep("repository")
                  setScreenState("wizard")
                }}
              >
                <RefreshCw className="mr-2 h-4 w-4" />
                Выбрать другой репозиторий
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  clearAccessError()
                  setWizardStep("organization")
                  setScreenState("wizard")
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
          <div className="flex items-center justify-between">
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
              {connectedRepos.map((repo) => (
                <div
                  key={repo.id}
                  className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2.5 flex-wrap">
                      <span className="font-mono text-sm font-semibold text-zinc-100">
                        {repo.fullName}
                      </span>
                      <span className="text-[10px] px-2 py-0.5 rounded-full border border-zinc-700 text-zinc-400">
                        {repo.visibility}
                      </span>
                      <span className="text-xs text-zinc-400 font-mono">{repo.language}</span>
                    </div>

                    <div className="flex items-center gap-3 text-xs">
                      {repo.status === "analyzing" ? (
                        <span className="inline-flex items-center gap-1.5 text-indigo-400">
                          <Clock className="h-3.5 w-3.5 animate-spin" />
                          Идёт анализ ({repo.progress}%)
                        </span>
                      ) : repo.status === "access_error" ? (
                        <span className="inline-flex items-center gap-1.5 text-rose-400">
                          <AlertTriangle className="h-3.5 w-3.5" />
                          Ошибка доступа
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 text-emerald-400">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Синхронизирован (в {repo.connectedAt})
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {repo.status === "analyzing" && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          setActiveAnalysisRepoId(repo.id)
                          setWizardStep("analysis")
                          setScreenState("wizard")
                        }}
                        className="h-8 text-xs border-zinc-700"
                      >
                        Прогресс анализа
                      </Button>
                    )}
                    <Button variant="outline" size="sm" asChild className="h-8 text-xs border-zinc-700">
                      <Link to="/services">
                        <ExternalLink className="h-3.5 w-3.5 mr-1.5" />
                        В каталог
                      </Link>
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => handleDisconnect(repo.id)}
                      className="h-8 text-xs text-rose-400 hover:text-rose-300 hover:bg-rose-500/10"
                    >
                      <Trash2 className="h-3.5 w-3.5 mr-1.5" />
                      Отключить
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
