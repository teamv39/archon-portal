import { memo } from "react"
import { Handle, Position, type NodeProps } from "@xyflow/react"
import { Globe, AlertTriangle, CheckCircle2, HelpCircle } from "lucide-react"
import type { DiagramNodeData } from "@/types/diagram"
import { DesignTokens } from "@/config/designTokens"

export interface C4SystemFrameData extends DiagramNodeData {
  entityId: string
}

function C4SystemFrameComponent({ data, selected }: NodeProps) {
  const frameData = data as unknown as C4SystemFrameData
  const isDrift = frameData.status === "drift_detected" || frameData.driftCount > 0

  const frameStateClass = selected
    ? DesignTokens.c4.systemFrame.selected
    : isDrift
    ? DesignTokens.c4.systemFrame.drift
    : frameData.needsReview
    ? DesignTokens.c4.systemFrame.review
    : DesignTokens.c4.systemFrame.default

  return (
    <div className={`w-full h-full relative ${DesignTokens.c4.systemFrame.base} ${frameStateClass}`}>
      {/* Невидимые якоря */}
      <Handle type="target" id="top" position={Position.Top} isConnectable={false} className="!opacity-0 !pointer-events-none !w-0 !h-0 !border-none" />
      <Handle type="source" id="top-source" position={Position.Top} isConnectable={false} className="!opacity-0 !pointer-events-none !w-0 !h-0 !border-none" />
      <Handle type="source" id="bottom" position={Position.Bottom} isConnectable={false} className="!opacity-0 !pointer-events-none !w-0 !h-0 !border-none" />
      <Handle type="target" id="bottom-target" position={Position.Bottom} isConnectable={false} className="!opacity-0 !pointer-events-none !w-0 !h-0 !border-none" />
      <Handle type="target" id="left" position={Position.Left} isConnectable={false} className="!opacity-0 !pointer-events-none !w-0 !h-0 !border-none" />
      <Handle type="source" id="left-source" position={Position.Left} isConnectable={false} className="!opacity-0 !pointer-events-none !w-0 !h-0 !border-none" />
      <Handle type="source" id="right" position={Position.Right} isConnectable={false} className="!opacity-0 !pointer-events-none !w-0 !h-0 !border-none" />
      <Handle type="target" id="right-target" position={Position.Right} isConnectable={false} className="!opacity-0 !pointer-events-none !w-0 !h-0 !border-none" />

      {/* Двухстрочная шапка рамки продукта: заголовок никогда не сжимается в 'O...' */}
      <div className="px-4 py-2.5 border-b border-zinc-800/80 bg-zinc-900/85 rounded-t-2xl space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <div className="h-6 w-6 rounded-md bg-indigo-500/15 border border-indigo-500/30 flex items-center justify-center shrink-0">
              <Globe className="h-3.5 w-3.5 text-indigo-400" />
            </div>
            <span className="font-semibold text-sm text-zinc-100 truncate" title={frameData.title}>
              {frameData.title}
            </span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {frameData.needsReview && (
              <span
                title={frameData.reviewReasons.join("\n")}
                className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-medium bg-amber-500/15 text-amber-300 border border-amber-500/40"
              >
                <HelpCircle className="h-3 w-3" />
                Проверить
              </span>
            )}
            {isDrift ? (
              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-medium bg-rose-500/15 text-rose-300 border border-rose-500/40">
                <AlertTriangle className="h-3 w-3" />
                Дрейф ({frameData.driftCount})
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-medium bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">
                <CheckCircle2 className="h-3 w-3" />
                В актуале
              </span>
            )}
          </div>
        </div>

        <div className="flex items-center justify-between gap-2 text-[11px]">
          <span className="text-zinc-400 truncate" title={frameData.technology || ""}>
            {frameData.technology || "Контейнеры продукта"}
          </span>
          <div className="flex items-center gap-1.5 shrink-0">
            <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-indigo-500/15 text-indigo-300 border border-indigo-500/30">
              product
            </span>
            {frameData.owner && (
              <span className="text-[10px] font-mono text-zinc-400">
                @{frameData.owner}
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

export const C4SystemFrameNode = memo(C4SystemFrameComponent)
