import { Link } from "react-router-dom"
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from "@/components/ui/sheet"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import {
  Server,
  Database,
  Radio,
  Globe,
  ExternalLink,
  AlertTriangle,
  HelpCircle,
  GitFork,
  ArrowRight,
  ShieldAlert,
  FileCode2,
  Link2,
} from "lucide-react"
import type { DiagramNode, DiagramEdge } from "@/types/diagram"

interface ServiceDetailsSheetProps {
  node: DiagramNode | null
  edge: DiagramEdge | null
  edges: DiagramEdge[]
  allNodes: DiagramNode[]
  open: boolean
  onClose: () => void
  onSelectEdge?: (edge: DiagramEdge) => void
}

function resolvePassportSlug(node: DiagramNode): string | null {
  if (node.data.role === "container" && node.parentId?.startsWith("product:")) {
    return node.parentId.replace(/^product:/, "")
  }
  if (node.data.role === "container" && !node.parentId) return node.id.replace(/^container:/, "")
  if (node.data.role === "product") {
    return node.id.replace(/^product:/, "")
  }
  if (node.data.role === "external" && node.data.scope === "internal") {
    const slug = node.id.replace(/^external:/, "")
    if (slug.endsWith("-service")) return slug
  }
  return null
}

function getEdgeStyleBadge(edge: DiagramEdge) {
  const isGhost = edge.type === "ghost" || edge.data.isGhost
  if (isGhost) {
    return "bg-rose-500/10 border-rose-500/40 text-rose-200"
  }
  if (edge.data.needsReview) {
    return "bg-amber-500/10 border-amber-500/40 text-amber-200"
  }
  return "bg-zinc-800/60 border-zinc-700/60 text-zinc-300"
}

export function ServiceDetailsSheet({
  node,
  edge,
  edges,
  allNodes,
  open,
  onClose,
  onSelectEdge,
}: ServiceDetailsSheetProps) {
  if (!node && !edge) return null

  const getNodeTitle = (id: string) => {
    return allNodes.find((n) => n.id === id)?.data.title || id
  }

  // Режим инспектора ребра (ghost / needsReview / Evidence Review)
  if (edge && !node) {
    const isGhost = edge.type === "ghost" || edge.data.isGhost
    const {
      label,
      kinds,
      protocol,
      confidence,
      needsReview,
      reviewReasons,
      evidenceFiles,
      findingIds,
      lifted,
      relationshipIds,
    } = edge.data

    return (
      <Sheet open={open} onOpenChange={(val) => !val && onClose()}>
        <SheetContent className="w-full sm:max-w-md bg-zinc-900 border-zinc-800 text-zinc-100 p-6 overflow-y-auto">
          <SheetHeader className="text-left space-y-2 pb-4 border-b border-zinc-800">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-mono text-xs text-zinc-400 bg-zinc-800 px-2 py-0.5 rounded border border-zinc-700">
                {edge.id}
              </span>
              {isGhost ? (
                <Badge variant="outline" className="bg-rose-500/15 text-rose-300 border-rose-500/40 text-xs">
                  Ghost-связь (doc_drift)
                </Badge>
              ) : (
                <Badge variant="outline" className="bg-indigo-500/15 text-indigo-300 border-indigo-500/30 text-xs">
                  Задокументировано
                </Badge>
              )}
              {needsReview && (
                <Badge variant="outline" className="bg-amber-500/15 text-amber-300 border-amber-500/40 text-xs">
                  Проверить
                </Badge>
              )}
              {lifted && (
                <Badge variant="outline" className="bg-zinc-800 text-zinc-300 border-zinc-700 text-xs">
                  Lifted
                </Badge>
              )}
            </div>

            <SheetTitle className="text-lg font-bold text-zinc-100 flex items-center gap-2 pt-1">
              <Link2 className={`h-5 w-5 shrink-0 ${isGhost ? "text-rose-400" : needsReview ? "text-amber-400" : "text-indigo-400"}`} />
              <span className="truncate">{getNodeTitle(edge.source)} → {getNodeTitle(edge.target)}</span>
            </SheetTitle>

            <SheetDescription className="text-xs text-zinc-300">
              {label}
            </SheetDescription>
          </SheetHeader>

          {/* Атрибуты связи */}
          <div className="mt-4 grid grid-cols-2 gap-2 text-xs">
            <div className="p-2.5 rounded-lg bg-zinc-950/60 border border-zinc-800">
              <div className="text-zinc-500 text-[11px] mb-0.5">Протокол</div>
              <div className="font-mono text-zinc-200">{protocol || "Не указан"}</div>
            </div>
            <div className="p-2.5 rounded-lg bg-zinc-950/60 border border-zinc-800">
              <div className="text-zinc-500 text-[11px] mb-0.5">Уверенность (confidence)</div>
              <div className="font-mono text-zinc-200">
                {confidence !== null ? `${Math.round(confidence * 100)}% (${confidence})` : "Детерминированный факт"}
              </div>
            </div>
          </div>

          <div className="mt-2 flex flex-wrap gap-1.5">
            {kinds.map((k) => (
              <span key={k} className="font-mono text-[11px] px-2 py-0.5 rounded bg-zinc-800 text-zinc-300 border border-zinc-700">
                {k}
              </span>
            ))}
          </div>

          {/* Блок doc_drift для ghost-ребра */}
          {isGhost && (
            <div className="my-4 p-3 rounded-lg border border-rose-500/40 bg-rose-500/10 text-rose-200 space-y-2 text-xs">
              <div className="flex items-center gap-2 font-semibold text-rose-300">
                <ShieldAlert className="h-4 w-4 text-rose-400 shrink-0" />
                <span>Связь отсутствует в документации (Ghost Edge)</span>
              </div>
              <p className="text-[11px] text-zinc-300 leading-relaxed">
                Вызов зафиксирован при анализе исходного кода, но не отражён в архитектурных документах продукта.
              </p>
              {findingIds.length > 0 && (
                <div className="flex flex-wrap gap-1 pt-0.5">
                  {findingIds.map((fid) => (
                    <span key={fid} className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-rose-950/70 border border-rose-500/30 text-rose-300">
                      {fid}
                    </span>
                  ))}
                </div>
              )}
              <Button
                asChild
                variant="outline"
                size="sm"
                className="w-full h-8 text-xs border-rose-500/40 text-rose-200 hover:bg-rose-500/20"
              >
                <Link to="/findings">Перейти к разбору в Инбоксе</Link>
              </Button>
            </div>
          )}

          {/* Блок needsReview (сомнения / низкий confidence) */}
          {needsReview && (
            <div className="my-4 p-3 rounded-lg border border-amber-500/40 bg-amber-500/10 text-amber-200 space-y-2 text-xs">
              <div className="flex items-center gap-2 font-semibold text-amber-300">
                <HelpCircle className="h-4 w-4 text-amber-400 shrink-0" />
                <span>Требует проверки (needsReview)</span>
              </div>
              {reviewReasons.length > 0 ? (
                <ul className="space-y-1 text-[11px] text-amber-100/90 list-disc list-inside">
                  {reviewReasons.map((reason, idx) => (
                    <li key={idx}>{reason}</li>
                  ))}
                </ul>
              ) : (
                <p className="text-[11px] text-zinc-300">Требуется ручное подтверждение факта связи.</p>
              )}
              <Button
                asChild
                variant="outline"
                size="sm"
                className="w-full h-8 text-xs border-amber-500/40 text-amber-200 hover:bg-amber-500/20"
              >
                <Link to="/findings">Перейти к разбору в Инбоксе</Link>
              </Button>
            </div>
          )}

          {/* Доказательства (Evidence Files) */}
          <div className="mt-5 space-y-2">
            <div className="flex items-center justify-between text-xs font-semibold text-zinc-300 uppercase tracking-wider">
              <span>Доказательства в коде ({evidenceFiles.length})</span>
              <FileCode2 className="h-3.5 w-3.5 text-zinc-500" />
            </div>
            <div className="space-y-1.5">
              {evidenceFiles.map((file, idx) => (
                <div key={idx} className="font-mono text-[11px] px-2.5 py-1.5 rounded bg-zinc-950 border border-zinc-800 text-zinc-300 break-all">
                  {file}
                </div>
              ))}
            </div>
          </div>

          {/* Исходные relationshipIds */}
          <div className="mt-4 space-y-1.5">
            <div className="text-[11px] font-semibold text-zinc-400 uppercase tracking-wider">
              Связи в графе ядра ({relationshipIds.length})
            </div>
            <div className="flex flex-wrap gap-1.5">
              {relationshipIds.map((rid) => (
                <span key={rid} className="font-mono text-[11px] px-2 py-0.5 rounded bg-zinc-800/80 border border-zinc-700 text-zinc-300">
                  {rid}
                </span>
              ))}
            </div>
          </div>
        </SheetContent>
      </Sheet>
    )
  }

  // Режим инспектора узла (Node)
  if (!node) return null

  const { data } = node
  const isDrift = data.status === "drift_detected" || data.driftCount > 0
  const isSync = data.status === "in_sync" && !isDrift
  const passportSlug = resolvePassportSlug(node)

  const outgoing = edges.filter((e) => e.source === node.id)
  const incoming = edges.filter((e) => e.target === node.id)
  const hasAnyDriftInEdges = outgoing.some((e) => e.type === "ghost" || e.data.isGhost) || incoming.some((e) => e.type === "ghost" || e.data.isGhost)

  return (
    <Sheet open={open} onOpenChange={(val) => !val && onClose()}>
      <SheetContent className="w-full sm:max-w-md bg-zinc-900 border-zinc-800 text-zinc-100 p-6 overflow-y-auto">
        <SheetHeader className="text-left space-y-2 pb-4 border-b border-zinc-800">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-mono text-xs text-zinc-400 bg-zinc-800 px-2 py-0.5 rounded border border-zinc-700">
              {node.id}
            </span>
            <span className="text-xs font-mono font-medium px-2 py-0.5 rounded bg-indigo-500/15 text-indigo-300 border border-indigo-500/30">
              {data.role}
            </span>
            {data.needsReview && (
              <Badge variant="outline" className="bg-amber-500/15 text-amber-300 border-amber-500/40 text-xs">
                Проверить
              </Badge>
            )}
            {isDrift && (
              <Badge variant="outline" className="bg-rose-500/10 text-rose-400 border-rose-500/30 text-xs">
                Дрейф ({data.driftCount})
              </Badge>
            )}
            {isSync && (
              <Badge variant="outline" className="bg-emerald-500/10 text-emerald-400 border-emerald-500/30 text-xs">
                В актуале
              </Badge>
            )}
          </div>

          <SheetTitle className="text-xl font-bold text-zinc-100 flex items-center gap-2">
            {node.type === "database" ? (
              <Database className="h-5 w-5 text-sky-400 shrink-0" />
            ) : node.type === "queue" ? (
              <Radio className="h-5 w-5 text-amber-400 shrink-0" />
            ) : node.type === "system" ? (
              <Globe className="h-5 w-5 text-indigo-400 shrink-0" />
            ) : (
              <Server className="h-5 w-5 text-indigo-400 shrink-0" />
            )}
            <span>{data.title}</span>
          </SheetTitle>

          {data.description && (
            <SheetDescription className="text-xs text-zinc-400 leading-relaxed">
              {data.description}
            </SheetDescription>
          )}
        </SheetHeader>

        {/* Метаданные узла */}
        <div className="mt-4 grid grid-cols-2 gap-2 text-xs">
          <div className="p-2.5 rounded-lg bg-zinc-950/60 border border-zinc-800">
            <div className="text-zinc-500 text-[11px] mb-0.5">Технология</div>
            <div className="font-mono text-zinc-200 truncate" title={data.technology || "—"}>
              {data.technology || "—"}
            </div>
          </div>
          <div className="p-2.5 rounded-lg bg-zinc-950/60 border border-zinc-800">
            <div className="text-zinc-500 text-[11px] mb-0.5">Владелец</div>
            <div className="font-mono text-zinc-200 truncate" title={data.owner || "—"}>
              {data.owner || "—"}
            </div>
          </div>
        </div>

        {/* Кнопка перехода к Паспорту */}
        <div className="pt-4 pb-2">
          {passportSlug ? (
            <Button asChild className="w-full bg-indigo-600 hover:bg-indigo-500 text-white font-medium text-xs h-9">
              <Link to={`/services/${passportSlug}`}>
                <ExternalLink className="h-3.5 w-3.5 mr-2" />
                Открыть паспорт сервиса ({passportSlug})
              </Link>
            </Button>
          ) : (
            <div className="text-xs text-zinc-500 italic">
              {data.role === "external"
                ? `Внешняя система (${data.scope || "external"})`
                : "Инфраструктурный ресурс архитектуры"}
            </div>
          )}
        </div>

        {/* Предупреждение needsReview с причинами */}
        {data.needsReview && (
          <div className="my-3 p-3 rounded-lg border border-amber-500/40 bg-amber-500/10 text-amber-200 space-y-2 text-xs">
            <div className="flex items-center gap-2 font-semibold text-amber-300">
              <HelpCircle className="h-4 w-4 text-amber-400 shrink-0" />
              <span>Требует проверки (needsReview)</span>
            </div>
            {data.reviewReasons.length > 0 && (
              <ul className="space-y-1 text-[11px] text-amber-100/90 list-disc list-inside">
                {data.reviewReasons.map((reason, idx) => (
                  <li key={idx}>{reason}</li>
                ))}
              </ul>
            )}
          </div>
        )}

        {/* Предупреждение о дрейфе / находках */}
        {(isDrift || hasAnyDriftInEdges) && (
          <div className="my-3 p-3 rounded-lg border border-rose-500/30 bg-rose-500/10 text-rose-300 space-y-2 text-xs">
            <div className="flex items-center gap-2 font-semibold">
              <ShieldAlert className="h-4 w-4 text-rose-400 shrink-0" />
              <span>Зафиксированы расхождения (doc_drift / policy)</span>
            </div>
            {data.findingIds.length > 0 && (
              <div className="flex flex-wrap gap-1">
                {data.findingIds.map((fid) => (
                  <span key={fid} className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-rose-950/70 border border-rose-500/30 text-rose-300">
                    {fid}
                  </span>
                ))}
              </div>
            )}
            <Button
              asChild
              variant="outline"
              size="sm"
              className="w-full h-7 text-xs border-rose-500/40 text-rose-300 hover:bg-rose-500/20"
            >
              <Link to="/findings">Перейти в Инбокс находок</Link>
            </Button>
          </div>
        )}

        {/* Доказательства (Evidence Files) */}
        <div className="mt-4 space-y-2">
          <div className="flex items-center justify-between text-xs font-semibold text-zinc-300 uppercase tracking-wider">
            <span>Файлы-источники ({data.evidenceFiles.length})</span>
            <FileCode2 className="h-3.5 w-3.5 text-zinc-500" />
          </div>
          <div className="space-y-1">
            {data.evidenceFiles.map((file, idx) => (
              <div key={idx} className="font-mono text-[11px] px-2.5 py-1 rounded bg-zinc-950 border border-zinc-800 text-zinc-300 break-all">
                {file}
              </div>
            ))}
          </div>
        </div>

        {/* Исходящие связи */}
        <div className="mt-5 space-y-3">
          <div className="flex items-center justify-between text-xs font-semibold text-zinc-300 uppercase tracking-wider">
            <span>Исходящие связи ({outgoing.length})</span>
            <GitFork className="h-3.5 w-3.5 text-zinc-500" />
          </div>

          {outgoing.length === 0 ? (
            <p className="text-xs text-zinc-500 italic">Нет исходящих вызовов</p>
          ) : (
            <div className="space-y-2">
              {outgoing.map((outEdge) => {
                const isGhost = outEdge.type === "ghost" || outEdge.data.isGhost
                return (
                  <button
                    type="button"
                    key={outEdge.id}
                    onClick={() => onSelectEdge?.(outEdge)}
                    className={`w-full text-left p-2.5 rounded-lg border text-xs flex flex-col gap-1 transition-colors hover:brightness-110 ${getEdgeStyleBadge(outEdge)}`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-zinc-100 flex items-center gap-1.5 truncate">
                        <ArrowRight className="h-3 w-3 text-zinc-400 shrink-0" />
                        <span className="truncate">{getNodeTitle(outEdge.target)}</span>
                      </span>
                      <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-zinc-800 border border-zinc-700 shrink-0">
                        {outEdge.data.protocol || outEdge.data.kinds[0]}
                      </span>
                    </div>
                    <span className="font-mono text-[11px] text-zinc-400 truncate">
                      {outEdge.data.label}
                    </span>
                    {isGhost && (
                      <div className="flex items-center gap-1 text-[11px] font-semibold text-rose-400 pt-0.5">
                        <AlertTriangle className="h-3 w-3 shrink-0" />
                        <span>Ghost-связь (нет в доках)</span>
                      </div>
                    )}
                    {outEdge.data.needsReview && (
                      <div className="flex items-center gap-1 text-[11px] font-semibold text-amber-400 pt-0.5">
                        <HelpCircle className="h-3 w-3 shrink-0" />
                        <span>Требует проверки</span>
                      </div>
                    )}
                  </button>
                )
              })}
            </div>
          )}
        </div>

        {/* Входящие связи */}
        <div className="mt-5 space-y-3">
          <div className="flex items-center justify-between text-xs font-semibold text-zinc-300 uppercase tracking-wider">
            <span>Входящие связи ({incoming.length})</span>
            <GitFork className="h-3.5 w-3.5 text-zinc-500 rotate-180" />
          </div>

          {incoming.length === 0 ? (
            <p className="text-xs text-zinc-500 italic">Нет входящих вызовов</p>
          ) : (
            <div className="space-y-2">
              {incoming.map((inEdge) => {
                const isGhost = inEdge.type === "ghost" || inEdge.data.isGhost
                return (
                  <button
                    type="button"
                    key={inEdge.id}
                    onClick={() => onSelectEdge?.(inEdge)}
                    className={`w-full text-left p-2.5 rounded-lg border text-xs flex flex-col gap-1 transition-colors hover:brightness-110 ${getEdgeStyleBadge(inEdge)}`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-zinc-100 flex items-center gap-1.5 truncate">
                        <ArrowRight className="h-3 w-3 text-zinc-400 shrink-0" />
                        <span className="truncate">От: {getNodeTitle(inEdge.source)}</span>
                      </span>
                      <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-zinc-800 border border-zinc-700 shrink-0">
                        {inEdge.data.protocol || inEdge.data.kinds[0]}
                      </span>
                    </div>
                    <span className="font-mono text-[11px] text-zinc-400 truncate">
                      {inEdge.data.label}
                    </span>
                    {isGhost && (
                      <div className="flex items-center gap-1 text-[11px] font-semibold text-rose-400 pt-0.5">
                        <AlertTriangle className="h-3 w-3 shrink-0" />
                        <span>Ghost-связь (нет в доках)</span>
                      </div>
                    )}
                    {inEdge.data.needsReview && (
                      <div className="flex items-center gap-1 text-[11px] font-semibold text-amber-400 pt-0.5">
                        <HelpCircle className="h-3 w-3 shrink-0" />
                        <span>Требует проверки</span>
                      </div>
                    )}
                  </button>
                )
              })}
            </div>
          )}
        </div>
      </SheetContent>
    </Sheet>
  )
}
