import * as React from "react"
import { Link } from "react-router-dom"
import { Check, Search } from "lucide-react"
import type {
  AnalysisStage,
  GitHubOrganization,
  GitHubRepository,
  WizardStep,
} from "@/types/repository"

interface ConnectWizardProps {
  step: WizardStep
  organizations: GitHubOrganization[]
  repositories: GitHubRepository[]
  selectedOrgId: string
  selectedRepoId: string
  analysisRepoName: string
  analysisProgress: number
  analysisStages: AnalysisStage[]
  analysisStatus?: 'in_progress' | 'completed'
  isConnecting?: boolean
  connectError?: string | null
  onSelectOrg: (orgId: string) => void
  onSelectRepo: (repoId: string) => void
  onStepChange: (step: WizardStep) => void
  onConnect: () => void
  onCancel?: () => void
  onFinishToList?: () => void
}

const STEP_META: Array<{ id: WizardStep; index: number; label: string }> = [
  { id: "organization", index: 1, label: "Организация" },
  { id: "repository", index: 2, label: "Репозиторий" },
  { id: "analysis", index: 3, label: "Анализ" },
]

function getSubtitle(step: WizardStep): string {
  switch (step) {
    case "organization":
      return "Выберите организацию GitHub, в которой лежит репозиторий"
    case "repository":
      return "Выберите репозиторий для анализа"
    case "analysis":
      return "Archon анализирует код и документацию"
  }
}

function pluralizeRepos(count: number): string {
  const mod10 = count % 10
  const mod100 = count % 100
  if (mod10 === 1 && mod100 !== 11) return `${count} репозиторий`
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 10 || mod100 >= 20)) return `${count} репозитория`
  return `${count} репозиториев`
}

export function ConnectWizard({
  step,
  organizations,
  repositories,
  selectedOrgId,
  selectedRepoId,
  analysisRepoName,
  analysisProgress,
  analysisStages,
  analysisStatus = 'in_progress',
  isConnecting = false,
  connectError = null,
  onSelectOrg,
  onSelectRepo,
  onStepChange,
  onConnect,
  onCancel,
  onFinishToList,
}: ConnectWizardProps) {
  const [searchState, setSearchState] = React.useState<{ orgId: string; query: string }>({
    orgId: selectedOrgId,
    query: "",
  })
  const searchQuery = searchState.orgId === selectedOrgId ? searchState.query : ""

  const currentStepIndex = STEP_META.find((s) => s.id === step)?.index ?? 1

  const filteredRepos = React.useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return repositories.filter(
      (r) =>
        r.orgId === selectedOrgId &&
        (q === "" || r.fullName.toLowerCase().includes(q) || r.language.toLowerCase().includes(q))
    )
  }, [repositories, selectedOrgId, searchQuery])

  return (
    <div className="flex flex-col items-center justify-center w-full py-6">
      {/* Заголовок и подзаголовок по макетам ARCH-63 */}
      <div className="text-center mb-6">
        <h1 className="text-2xl font-semibold tracking-tight text-[#F4F4F5]">
          Подключить репозиторий
        </h1>
        <p className="text-xs text-[#A1A1AA] mt-1.5">{getSubtitle(step)}</p>
      </div>

      {/* Степпер 1 Организация — 2 Репозиторий — 3 Анализ */}
      <div className="flex items-center justify-center gap-3 mb-7">
        {STEP_META.map((item, idx) => {
          const isDone = item.index < currentStepIndex
          const isActive = item.index === currentStepIndex

          return (
            <React.Fragment key={item.id}>
              <div className="flex items-center gap-2">
                <div
                  className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-semibold transition-colors ${
                    isDone
                      ? "bg-[#10B981] text-zinc-950"
                      : isActive
                      ? "bg-[#F4F4F5] text-zinc-950"
                      : "border border-[#27272A] text-[#A1A1AA] bg-transparent"
                  }`}
                >
                  {isDone ? <Check className="w-3.5 h-3.5 stroke-[2.5]" /> : item.index}
                </div>
                <span
                  className={`text-xs ${
                    isActive || isDone ? "text-[#F4F4F5] font-medium" : "text-[#A1A1AA]"
                  }`}
                >
                  {item.label}
                </span>
              </div>

              {idx < STEP_META.length - 1 && <div className="w-8 h-[1px] bg-[#27272A]" />}
            </React.Fragment>
          )
        })}
      </div>

      {/* Основная карточка мастера (#18181B, граница #27272A, скругление 12px) */}
      <div className="w-full max-w-[560px] bg-[#18181B] border border-[#27272A] rounded-xl p-6 shadow-2xl">
        {/* Шаг 1: Выбор организации */}
        {step === "organization" && (
          <div>
            <div className="space-y-3">
              {organizations.map((org) => {
                const isSelected = org.id === selectedOrgId
                return (
                  <button
                    key={org.id}
                    type="button"
                    onClick={() => onSelectOrg(org.id)}
                    className={`w-full flex items-center justify-between px-3.5 py-3 rounded-lg border text-left transition-colors ${
                      isSelected
                        ? "bg-[#6366F1] border-[#6366F1] text-white"
                        : "bg-transparent border-[#27272A] hover:border-zinc-600 text-zinc-200"
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={`w-8 h-8 rounded-md flex items-center justify-center text-xs font-semibold shrink-0 ${
                          isSelected
                            ? "bg-zinc-900/90 text-[#F4F4F5]"
                            : "bg-[#27272A] text-zinc-200"
                        }`}
                      >
                        {org.letter}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-medium truncate">{org.login}</span>
                          {!org.hasAccess && (
                            <span
                              className={`text-[10px] px-1.5 py-0.5 rounded border ${
                                isSelected
                                  ? "border-white/30 text-indigo-100 bg-white/10"
                                  : "border-rose-500/30 text-rose-400 bg-rose-500/10"
                              }`}
                            >
                              нет прав
                            </span>
                          )}
                        </div>
                        <div
                          className={`text-xs ${
                            isSelected ? "text-indigo-100/80" : "text-[#A1A1AA]"
                          }`}
                        >
                          {pluralizeRepos(org.repositoriesCount)}
                        </div>
                      </div>
                    </div>

                    {!isSelected && (
                      <span className="w-4 h-4 rounded-full border border-zinc-600 shrink-0 ml-3" />
                    )}
                  </button>
                )
              })}
            </div>

            <div className="mt-5 flex items-center gap-2.5">
              {onCancel && (
                <button
                  type="button"
                  onClick={onCancel}
                  className="h-8 px-3.5 rounded-md border border-[#27272A] text-xs text-zinc-300 hover:bg-zinc-800 transition-colors"
                >
                  Отмена
                </button>
              )}
              <button
                type="button"
                disabled={!selectedOrgId}
                onClick={() => onStepChange("repository")}
                className="h-8 px-4 rounded-md bg-[#F4F4F5] hover:bg-white text-zinc-950 text-xs font-medium transition-colors disabled:opacity-50"
              >
                Продолжить
              </button>
            </div>
          </div>
        )}

        {/* Шаг 2: Выбор репозитория */}
        {step === "repository" && (
          <div>
            <div className="relative mb-4">
              <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-zinc-500" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchState({ orgId: selectedOrgId, query: e.target.value })}
                placeholder="Поиск репозитория"
                className="w-full h-9 pl-8 pr-3 rounded-md bg-[#09090B] border border-[#27272A] text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-zinc-500 outline-none transition-colors"
              />
            </div>

            <div className="space-y-2.5">
              {filteredRepos.length === 0 ? (
                <div className="py-6 text-center text-xs text-[#A1A1AA] border border-dashed border-[#27272A] rounded-lg">
                  Репозитории по запросу «{searchQuery}» не найдены
                </div>
              ) : (
                filteredRepos.map((repo) => {
                  const isSelected = repo.id === selectedRepoId
                  return (
                    <button
                      key={repo.id}
                      type="button"
                      onClick={() => onSelectRepo(repo.id)}
                      className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-lg border text-left transition-colors ${
                        isSelected
                          ? "bg-[#6366F1] border-[#6366F1] text-white"
                          : "bg-transparent border-[#27272A] hover:border-zinc-600 text-zinc-200"
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        {!isSelected && (
                          <span className="w-3.5 h-3.5 rounded-full border border-zinc-500 shrink-0" />
                        )}
                        <span className="font-mono text-xs truncate">{repo.fullName}</span>
                        <span
                          className={`text-[10px] px-2 py-0.5 rounded-full border shrink-0 ${
                            isSelected
                              ? "border-indigo-200/40 text-indigo-100"
                              : "border-[#27272A] text-[#A1A1AA]"
                          }`}
                        >
                          {repo.visibility}
                        </span>
                        {repo.isConnected && (
                          <span
                            className={`text-[10px] px-1.5 py-0.5 rounded border shrink-0 ${
                              isSelected
                                ? "border-white/30 text-white bg-white/15"
                                : "border-emerald-500/30 text-emerald-400 bg-emerald-500/10"
                            }`}
                          >
                            подключён
                          </span>
                        )}
                        {!repo.hasAccess && (
                          <span
                            className={`text-[10px] px-1.5 py-0.5 rounded border shrink-0 ${
                              isSelected
                                ? "border-white/30 text-white bg-white/15"
                                : "border-rose-500/30 text-rose-400 bg-rose-500/10"
                            }`}
                          >
                            Нет доступа
                          </span>
                        )}
                      </div>
                      <span
                        className={`text-xs shrink-0 ml-3 ${
                          isSelected ? "text-indigo-100" : "text-[#A1A1AA]"
                        }`}
                      >
                        {repo.language}
                      </span>
                    </button>
                  )
                })
              )}
            </div>

            {connectError && (
              <div className="mt-4 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
                {connectError}
              </div>
            )}

            <div className="mt-5 flex items-center gap-2.5">
              <button
                type="button"
                disabled={isConnecting}
                onClick={() => onStepChange("organization")}
                className="h-8 px-3.5 rounded-md border border-[#27272A] text-xs text-zinc-300 hover:bg-zinc-800 transition-colors disabled:opacity-50"
              >
                Назад
              </button>
              <button
                type="button"
                disabled={!selectedRepoId || isConnecting}
                onClick={onConnect}
                className="h-8 px-4 rounded-md bg-[#F4F4F5] hover:bg-white text-zinc-950 text-xs font-medium transition-colors disabled:opacity-50"
              >
                {isConnecting ? "Подключение..." : "Подключить"}
              </button>
            </div>
          </div>
        )}

        {/* Шаг 3: Идёт анализ */}
        {step === "analysis" && (
          <div>
            <div className="flex items-center gap-2 text-sm mb-3">
              <span className="font-medium text-[#F4F4F5]">Первый анализ</span>
              <span className="font-mono text-xs text-[#A1A1AA]">{analysisRepoName}</span>
            </div>

            {/* Прогресс-бар */}
            <div className="w-full h-1.5 rounded-full bg-[#27272A] overflow-hidden mb-5">
              <div
                className="h-full bg-[#6366F1] transition-all duration-500 rounded-full"
                style={{ width: `${analysisProgress}%` }}
              />
            </div>

            {/* Этапы пайплайна */}
            <div className="space-y-3 mb-5">
              {analysisStages.map((stage) => (
                <div key={stage.id} className="flex items-center gap-3 text-xs">
                  <span
                    className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                      stage.status === "done"
                        ? "bg-[#10B981]"
                        : stage.status === "running"
                        ? "bg-[#6366F1] animate-pulse"
                        : "border border-zinc-700 bg-transparent"
                    }`}
                  />
                  <span
                    className={
                      stage.status === "pending" ? "text-[#A1A1AA]" : "text-[#F4F4F5]"
                    }
                  >
                    {stage.label}
                  </span>
                  {stage.durationLabel && (
                    <span className="text-[#A1A1AA] font-mono text-[11px]">
                      {stage.durationLabel}
                    </span>
                  )}
                </div>
              ))}
            </div>

            <p className="text-xs text-[#A1A1AA] mb-4">
              {analysisStatus === "completed"
                ? "Первичный анализ завершён — данные доступны в каталоге сервисов."
                : "Можно закрыть страницу, анализ продолжится в фоне"}
            </p>

            <div className="flex items-center gap-2.5">
              <Link
                to="/services"
                className="inline-flex items-center justify-center h-8 px-3.5 rounded-md border border-[#27272A] text-xs font-medium text-[#F4F4F5] hover:bg-zinc-800 transition-colors"
              >
                Перейти в каталог
              </Link>
              {onFinishToList && (
                <button
                  type="button"
                  onClick={onFinishToList}
                  className="h-8 px-3.5 rounded-md bg-zinc-800 hover:bg-zinc-700 text-xs text-zinc-200 transition-colors"
                >
                  К списку репозиториев
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
