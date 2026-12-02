import { memo } from "react"
import { Handle, Position, type NodeProps } from "@xyflow/react"
import {
  Server,
  Database,
  Radio,
  CheckCircle2,
  AlertTriangle,
  HelpCircle,
  Globe,
  ExternalLink,
} from "lucide-react"
import type { DiagramNodeData, DiagramNodeType } from "@/types/diagram"
import { DesignTokens } from "@/config/designTokens"

export interface C4NodeViewData extends DiagramNodeData {
  entityId: string
  nodeType: DiagramNodeType
  incomingCount?: number
  outgoingCount?: number
}

function C4NodeComponent({ data, selected }: NodeProps) {
  const nodeData = data as unknown as C4NodeViewData
  const {
    entityId,
    nodeType,
    title,
    role,
    kind,
    scope,
    technology,
    owner,
    status,
    driftCount,
    needsReview,
    reviewReasons,
    incomingCount,
    outgoingCount,
  } = nodeData

  const isDrift = status === "drift_detected" || driftCount > 0
  const isExternal = role === "external"

  const getNodeIcon = () => {
    if (nodeType === "database" || kind === "database" || kind === "cache" || kind === "storage") {
      return <Database className={`h-4 w-4 ${DesignTokens.c4.typeColors.database}`} />
    }
    if (nodeType === "queue" || kind === "queue") {
      return <Radio className={`h-4 w-4 ${DesignTokens.c4.typeColors.queue}`} />
    }
    if (nodeType === "system") {
      return isExternal ? (
        <ExternalLink className="h-4 w-4 text-zinc-400" />
      ) : (
        <Globe className={`h-4 w-4 ${DesignTokens.c4.typeColors.system}`} />
      )
    }
    return <Server className={`h-4 w-4 ${DesignTokens.c4.typeColors.service}`} />
  }

  const getTypeLabel = () => {
    if (role === "product") return "Продукт"
    if (role === "external") {
      return scope === "external" ? "Внешний клиент" : "Смежная система"
    }
    switch (kind || nodeType) {
      case "database":
        return "База данных"
      case "cache":
        return "Кэш"
      case "storage":
        return "Хранилище"
      case "queue":
        return "Очередь / Топик"
      case "job":
        return "Фоновая задача"
      case "service":
      default:
        return "Контейнер"
    }
  }

  const stateStyle = selected
    ? DesignTokens.c4.node.selected
    : isDrift
    ? DesignTokens.c4.node.drift
    : needsReview
    ? DesignTokens.c4.node.review
    : status === "in_sync"
    ? DesignTokens.c4.node.sync
    : DesignTokens.c4.node.default

  const externalBorderStyle = isExternal && !selected && !isDrift && !needsReview ? "border-dashed border-zinc-700/90 bg-zinc-900/80" : ""

  return (
    <div
      className={`${DesignTokens.c4.node.base} ${DesignTokens.c4.node.dimensions} ${stateStyle} ${externalBorderStyle} h-[144px] flex flex-col justify-between`}
      style={{
        width: "var(--c4-node-width, 280px)",
        borderRadius: "var(--c4-node-radius, 0.75rem)",
        boxShadow: isDrift ? "var(--c4-drift-glow, 0 0 15px rgba(244,63,94,0.2))" : undefined,
      }}
    >
      {/* Невидимые якоря на всех 4 сторонах */}
      <Handle type="target" id="top" position={Position.Top} isConnectable={false} className="!opacity-0 !pointer-events-none !w-0 !h-0 !border-none" />
      <Handle type="source" id="top-source" position={Position.Top} isConnectable={false} className="!opacity-0 !pointer-events-none !w-0 !h-0 !border-none" />
      <Handle type="source" id="bottom" position={Position.Bottom} isConnectable={false} className="!opacity-0 !pointer-events-none !w-0 !h-0 !border-none" />
      <Handle type="target" id="bottom-target" position={Position.Bottom} isConnectable={false} className="!opacity-0 !pointer-events-none !w-0 !h-0 !border-none" />
      <Handle type="target" id="left" position={Position.Left} isConnectable={false} className="!opacity-0 !pointer-events-none !w-0 !h-0 !border-none" />
      <Handle type="source" id="left-source" position={Position.Left} isConnectable={false} className="!opacity-0 !pointer-events-none !w-0 !h-0 !border-none" />
      <Handle type="source" id="right" position={Position.Right} isConnectable={false} className="!opacity-0 !pointer-events-none !w-0 !h-0 !border-none" />
      <Handle type="target" id="right-target" position={Position.Right} isConnectable={false} className="!opacity-0 !pointer-events-none !w-0 !h-0 !border-none" />

      {/* Верхняя строка: тип + маркер needsReview / owner */}
      <div className={DesignTokens.c4.meta.row}>
        <div className={DesignTokens.c4.meta.typeLabel}>
          {getNodeIcon()}
          <span className="truncate">{getTypeLabel()}</span>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {needsReview && (
            <span
              title={reviewReasons.length > 0 ? reviewReasons.join("\n") : "Требуется проверка"}
              className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-medium bg-amber-500/15 text-amber-300 border border-amber-500/40"
            >
              <HelpCircle className="h-3 w-3 shrink-0" />
              <span>Проверить</span>
            </span>
          )}
          {!needsReview && owner && (
            <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-zinc-800/90 text-zinc-400 border border-zinc-700/70 max-w-[100px] truncate">
              {owner}
            </span>
          )}
        </div>
      </div>

      {/* Название узла и технология */}
      <div className="mb-2.5">
        <div className="font-semibold text-sm text-zinc-100 leading-snug truncate" title={title}>
          {title}
        </div>
        <div className="font-mono text-[11px] text-zinc-400 truncate mt-0.5" title={technology || entityId}>
          {technology || entityId}
        </div>
      </div>

      {/* Нижний статус-бар: дрейф / актуал / счетчики */}
      <div className={DesignTokens.c4.footer.row}>
        {isDrift ? (
          <div className={DesignTokens.c4.footer.drift}>
            <AlertTriangle className={DesignTokens.c4.footer.icon} />
            <span>Дрейф ({driftCount})</span>
          </div>
        ) : (
          <div className={DesignTokens.c4.footer.sync}>
            <CheckCircle2 className={DesignTokens.c4.footer.icon} />
            <span>В актуале</span>
          </div>
        )}

        <span className={DesignTokens.c4.footer.counter}>
          {incomingCount !== undefined && outgoingCount !== undefined
            ? `↓${incomingCount} ↑${outgoingCount}`
            : ""}
        </span>
      </div>
    </div>
  )
}

export const C4Node = memo(C4NodeComponent)
