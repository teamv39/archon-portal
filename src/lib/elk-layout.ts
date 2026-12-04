import ELK, { type ElkExtendedEdge, type ElkNode } from "elkjs/lib/elk.bundled.js"
import type { C4ViewLevel, DiagramEdge, DiagramNode } from "@/types/diagram"

const elk = new ELK()

export interface Point2D {
  x: number
  y: number
}

export interface NodeLayoutBox {
  x: number
  y: number
  width: number
  height: number
}

export interface EdgeLayoutRoute {
  points: Point2D[]
  labelBox?: NodeLayoutBox
  sourceAbsPos?: Point2D
  targetAbsPos?: Point2D
}

export interface DiagramLayoutResult {
  positions: Record<string, NodeLayoutBox>
  absolutePositions: Record<string, NodeLayoutBox>
  edgeRoutes: Record<string, EdgeLayoutRoute>
}

export const LEAF_WIDTH = 280
export const LEAF_HEIGHT = 144

// Кэш раскладки по ключу <viewId>:<revision>:<level>:v2
const layoutCache = new Map<string, DiagramLayoutResult>()

export function formatEdgeDisplayLabel(edge: DiagramEdge): string {
  const isGhost = edge.type === "ghost" || edge.data.isGhost
  const prefixes: string[] = []
  if (isGhost) prefixes.push("GHOST")
  if (edge.data.needsReview) prefixes.push("?")
  const prefix = prefixes.length > 0 ? `[${prefixes.join("•")}] ` : ""
  return `${prefix}${edge.data.label}`
}

function estimateLabelSize(text: string): { width: number; height: number } {
  const width = Math.min(Math.max(Math.round(text.length * 6.8) + 26, 110), 220)
  return { width, height: 28 }
}

function isExpandedSystemFrame(node: DiagramNode, allNodes: DiagramNode[]): boolean {
  if (node.type !== "system" || node.data.role !== "product" || !node.data.expanded) {
    return false
  }
  return allNodes.some((n) => n.parentId === node.id)
}

function buildElkHierarchy(nodes: DiagramNode[], edges: DiagramEdge[]): ElkNode {
  const childrenByParent = new Map<string, DiagramNode[]>()
  const topLevelNodes: DiagramNode[] = []

  for (const node of nodes) {
    if (node.parentId && nodes.some((p) => p.id === node.parentId)) {
      const list = childrenByParent.get(node.parentId) ?? []
      list.push(node)
      childrenByParent.set(node.parentId, list)
    } else {
      topLevelNodes.push(node)
    }
  }

  const toElkNode = (node: DiagramNode): ElkNode => {
    const childNodes = childrenByParent.get(node.id)
    if (childNodes && childNodes.length > 0 && isExpandedSystemFrame(node, nodes)) {
      return {
        id: node.id,
        layoutOptions: {
          "elk.algorithm": "layered",
          "elk.direction": "RIGHT",
          "elk.padding": "[top=96,left=28,bottom=28,right=28]",
          "elk.spacing.nodeNode": "40",
          "elk.nodeSize.constraints": "MINIMUM_SIZE",
          "elk.nodeSize.minimum": "(380, 260)",
        },
        children: childNodes.map(toElkNode),
      }
    }

    return {
      id: node.id,
      width: LEAF_WIDTH,
      height: LEAF_HEIGHT,
    }
  }

  const elkEdges: ElkExtendedEdge[] = edges.map((edge) => {
    const labelText = formatEdgeDisplayLabel(edge)
    const { width, height } = estimateLabelSize(labelText)
    return {
      id: edge.id,
      sources: [edge.source],
      targets: [edge.target],
      labels: [
        {
          text: labelText,
          width,
          height,
        },
      ],
    }
  })

  return {
    id: "root",
    layoutOptions: {
      "elk.algorithm": "layered",
      "elk.direction": "RIGHT",
      "elk.hierarchyHandling": "INCLUDE_CHILDREN",
      "elk.edgeRouting": "ORTHOGONAL",
      "elk.spacing.nodeNode": "52",
      "elk.layered.spacing.nodeNodeBetweenLayers": "72",
      "elk.layered.spacing.edgeNodeBetweenLayers": "36",
      "elk.spacing.edgeNode": "32",
      "elk.spacing.edgeLabel": "12",
      "elk.layered.nodePlacement.strategy": "BRANDES_KOEPF",
      "elk.padding": "[top=24,left=24,bottom=24,right=24]",
    },
    children: topLevelNodes.map(toElkNode),
    edges: elkEdges,
  }
}

function collectPositions(
  elkNode: ElkNode,
  offsetX: number,
  offsetY: number,
  positions: Record<string, NodeLayoutBox>,
  absolutePositions: Record<string, NodeLayoutBox>
) {
  if (!elkNode.children) return

  for (const child of elkNode.children) {
    const x = child.x ?? 0
    const y = child.y ?? 0
    const width = child.width ?? LEAF_WIDTH
    const height = child.height ?? LEAF_HEIGHT

    positions[child.id] = { x, y, width, height }
    const absX = offsetX + x
    const absY = offsetY + y
    absolutePositions[child.id] = { x: absX, y: absY, width, height }

    if (child.children && child.children.length > 0) {
      collectPositions(child, absX, absY, positions, absolutePositions)
    }
  }
}

function collectEdgeRoutes(
  elkNode: ElkNode,
  offsetX: number,
  offsetY: number,
  absolutePositions: Record<string, NodeLayoutBox>,
  edgeRoutes: Record<string, EdgeLayoutRoute>
) {
  if (elkNode.edges) {
    for (const edge of elkNode.edges) {
      const section = edge.sections?.[0]
      if (section) {
        const points: Point2D[] = [
          { x: section.startPoint.x + offsetX, y: section.startPoint.y + offsetY },
          ...(section.bendPoints ?? []).map((bp) => ({ x: bp.x + offsetX, y: bp.y + offsetY })),
          { x: section.endPoint.x + offsetX, y: section.endPoint.y + offsetY },
        ]
        const firstLabel = edge.labels?.[0]
        const labelBox =
          firstLabel && firstLabel.x !== undefined && firstLabel.y !== undefined
            ? {
                x: firstLabel.x + offsetX,
                y: firstLabel.y + offsetY,
                width: firstLabel.width ?? 140,
                height: firstLabel.height ?? 28,
              }
            : undefined

        const srcId = edge.sources[0]
        const tgtId = edge.targets[0]
        const srcBox = srcId ? absolutePositions[srcId] : undefined
        const tgtBox = tgtId ? absolutePositions[tgtId] : undefined

        edgeRoutes[edge.id] = {
          points,
          labelBox,
          sourceAbsPos: srcBox ? { x: srcBox.x, y: srcBox.y } : undefined,
          targetAbsPos: tgtBox ? { x: tgtBox.x, y: tgtBox.y } : undefined,
        }
      }
    }
  }

  if (elkNode.children) {
    for (const child of elkNode.children) {
      const cx = offsetX + (child.x ?? 0)
      const cy = offsetY + (child.y ?? 0)
      collectEdgeRoutes(child, cx, cy, absolutePositions, edgeRoutes)
    }
  }
}

export async function computeDiagramLayout(
  viewId: string,
  revision: string,
  level: C4ViewLevel,
  nodes: DiagramNode[],
  edges: DiagramEdge[]
): Promise<DiagramLayoutResult> {
  const cacheKey = `${viewId}:${revision}:${level}:v2`
  const cached = layoutCache.get(cacheKey)
  if (cached) {
    return cached
  }

  if (nodes.length === 0) {
    return { positions: {}, absolutePositions: {}, edgeRoutes: {} }
  }

  const graph = buildElkHierarchy(nodes, edges)
  const laidOut = await elk.layout(graph)

  const positions: Record<string, NodeLayoutBox> = {}
  const absolutePositions: Record<string, NodeLayoutBox> = {}
  const edgeRoutes: Record<string, EdgeLayoutRoute> = {}

  collectPositions(laidOut, 0, 0, positions, absolutePositions)
  collectEdgeRoutes(laidOut, 0, 0, absolutePositions, edgeRoutes)

  const result = { positions, absolutePositions, edgeRoutes }
  layoutCache.set(cacheKey, result)
  return result
}
