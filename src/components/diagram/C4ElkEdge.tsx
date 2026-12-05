import { memo } from "react"
import {
  BaseEdge,
  EdgeLabelRenderer,
  getSmoothStepPath,
  useInternalNode,
  type EdgeProps,
} from "@xyflow/react"
import type { Point2D, NodeLayoutBox } from "@/lib/elk-layout"

export interface C4ElkEdgeData {
  labelText: string
  isGhost: boolean
  needsReview: boolean
  isSelected: boolean
  isRelatedToSelectedNode: boolean
  elkPoints?: Point2D[]
  elkLabelBox?: NodeLayoutBox
  sourceAbsPos?: Point2D
  targetAbsPos?: Point2D
  onLabelClick?: (edgeId: string) => void
}

function buildRoundedOrthogonalPath(points: Point2D[], radius = 14): string {
  if (points.length === 0) return ""
  if (points.length === 1) return `M ${points[0].x} ${points[0].y}`
  if (points.length === 2) {
    return `M ${points[0].x} ${points[0].y} L ${points[1].x} ${points[1].y}`
  }

  let d = `M ${points[0].x} ${points[0].y}`

  for (let i = 1; i < points.length - 1; i++) {
    const prev = points[i - 1]
    const curr = points[i]
    const next = points[i + 1]

    const v1x = curr.x - prev.x
    const v1y = curr.y - prev.y
    const len1 = Math.hypot(v1x, v1y)

    const v2x = next.x - curr.x
    const v2y = next.y - curr.y
    const len2 = Math.hypot(v2x, v2y)

    if (len1 < 1 || len2 < 1) {
      d += ` L ${curr.x} ${curr.y}`
      continue
    }

    const r = Math.min(radius, len1 / 2, len2 / 2)
    const p1x = curr.x - (v1x / len1) * r
    const p1y = curr.y - (v1y / len1) * r
    const p2x = curr.x + (v2x / len2) * r
    const p2y = curr.y + (v2y / len2) * r

    d += ` L ${p1x} ${p1y} Q ${curr.x} ${curr.y} ${p2x} ${p2y}`
  }

  const last = points[points.length - 1]
  d += ` L ${last.x} ${last.y}`
  return d
}

function C4ElkEdgeComponent({
  id,
  source,
  target,
  sourceX,
  sourceY,
  targetX,
  targetY,
  sourcePosition,
  targetPosition,
  style,
  markerEnd,
  data,
}: EdgeProps) {
  const edgeData = data as unknown as C4ElkEdgeData | undefined
  const srcInternal = useInternalNode(source)
  const tgtInternal = useInternalNode(target)

  const srcAbs = srcInternal?.internals.positionAbsolute
  const tgtAbs = tgtInternal?.internals.positionAbsolute

  // Используем точные коридоры ELK, пока пользователь не перетащил соединённые узлы
  const canUseElkRoute = Boolean(
    edgeData?.elkPoints &&
      edgeData.elkPoints.length >= 2 &&
      edgeData.sourceAbsPos &&
      edgeData.targetAbsPos &&
      srcAbs &&
      tgtAbs &&
      Math.abs(srcAbs.x - edgeData.sourceAbsPos.x) < 1.5 &&
      Math.abs(srcAbs.y - edgeData.sourceAbsPos.y) < 1.5 &&
      Math.abs(tgtAbs.x - edgeData.targetAbsPos.x) < 1.5 &&
      Math.abs(tgtAbs.y - edgeData.targetAbsPos.y) < 1.5
  )

  let edgePath: string
  let labelCenterX: number
  let labelCenterY: number

  if (canUseElkRoute && edgeData?.elkPoints) {
    const snappedPoints = edgeData.elkPoints.map((p) => ({ ...p }))
    snappedPoints[0].x = sourceX
    snappedPoints[snappedPoints.length - 1].x = targetX

    const srcH = srcInternal?.measured?.height
    if (srcAbs && srcH) {
      snappedPoints[0].y = Math.min(Math.max(snappedPoints[0].y, srcAbs.y + 14), srcAbs.y + srcH - 14)
      if (snappedPoints.length > 2 && Math.abs(snappedPoints[1].y - edgeData.elkPoints[0].y) < 1) {
        snappedPoints[1].y = snappedPoints[0].y
      }
    }

    const tgtH = tgtInternal?.measured?.height
    if (tgtAbs && tgtH) {
      const last = snappedPoints.length - 1
      snappedPoints[last].y = Math.min(Math.max(snappedPoints[last].y, tgtAbs.y + 14), tgtAbs.y + tgtH - 14)
      if (last > 1 && Math.abs(snappedPoints[last - 1].y - edgeData.elkPoints[last].y) < 1) {
        snappedPoints[last - 1].y = snappedPoints[last].y
      }
    }

    edgePath = buildRoundedOrthogonalPath(snappedPoints, 14)
    if (edgeData.elkLabelBox) {
      labelCenterX = edgeData.elkLabelBox.x + edgeData.elkLabelBox.width / 2
      labelCenterY = edgeData.elkLabelBox.y + edgeData.elkLabelBox.height / 2
    } else {
      const mid = snappedPoints[Math.floor(snappedPoints.length / 2)]
      labelCenterX = mid.x
      labelCenterY = mid.y
    }
  } else {
    const [fallbackPath, fallbackX, fallbackY] = getSmoothStepPath({
      sourceX,
      sourceY,
      sourcePosition,
      targetX,
      targetY,
      targetPosition,
      borderRadius: 16,
    })
    edgePath = fallbackPath
    labelCenterX = fallbackX
    labelCenterY = fallbackY
  }

  const isGhost = Boolean(edgeData?.isGhost)
  const needsReview = Boolean(edgeData?.needsReview)
  const isSelected = Boolean(edgeData?.isSelected)
  const labelText = edgeData?.labelText || ""

  const pillClasses = isGhost
    ? "bg-zinc-900/95 border-rose-500/80 text-rose-300 shadow-[0_0_10px_rgba(244,63,94,0.2)]"
    : isSelected
    ? "bg-zinc-900/95 border-indigo-500 text-indigo-200 ring-1 ring-indigo-500/40"
    : needsReview
    ? "bg-zinc-900/95 border-amber-500/80 text-amber-300 shadow-[0_0_10px_rgba(245,158,11,0.15)]"
    : "bg-zinc-900/95 border-zinc-800 text-zinc-200 hover:border-zinc-600"

  return (
    <>
      <BaseEdge id={id} path={edgePath} markerEnd={markerEnd} style={style} />
      {labelText && (
        <EdgeLabelRenderer>
          <div
            style={{
              position: "absolute",
              transform: `translate(-50%, -50%) translate(${labelCenterX}px, ${labelCenterY}px)`,
              pointerEvents: "all",
              zIndex: isGhost || isSelected ? 30 : 15,
            }}
            className="nodrag nopan"
          >
            <button
              type="button"
              title={labelText}
              onClick={(e) => {
                e.stopPropagation()
                edgeData?.onLabelClick?.(id)
              }}
              className={`max-w-[215px] truncate px-2.5 py-1 rounded-md border text-[11px] font-mono font-medium transition-colors cursor-pointer shadow-md ${pillClasses}`}
            >
              {labelText}
            </button>
          </div>
        </EdgeLabelRenderer>
      )}
    </>
  )
}

export const C4ElkEdge = memo(C4ElkEdgeComponent)
