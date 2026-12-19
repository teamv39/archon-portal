import * as React from "react"
import { useSearchParams } from "react-router-dom"
import {
  ReactFlow,
  Background,
  Controls,
  MiniMap,
  useNodesState,
  useEdgesState,
  type Node,
  type Edge,
  BackgroundVariant,
  MarkerType,
} from "@xyflow/react"
import "@xyflow/react/dist/style.css"

import { EmptyState } from "@/components/ui/empty-state"
import { useDiagram } from "@/hooks/useDiagram"
import type { C4ViewLevel, DiagramEdge, DiagramNode } from "@/types/diagram"
import {
  computeDiagramLayout,
  formatEdgeDisplayLabel,
  LEAF_WIDTH,
  LEAF_HEIGHT,
  type DiagramLayoutResult,
} from "@/lib/elk-layout"
import { C4Node } from "@/components/diagram/C4Node"
import { C4SystemFrameNode } from "@/components/diagram/C4SystemFrameNode"
import { C4ElkEdge } from "@/components/diagram/C4ElkEdge"
import { ServiceDetailsSheet } from "@/components/diagram/ServiceDetailsSheet"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { ErrorState } from "@/components/ui/error-state"
import { ArchitectureMapSkeleton } from "@/components/ui/screen-skeletons"
import { DesignTokens } from "@/config/designTokens"
import {
  Network,
  Search,
  Maximize2,
  Minimize2,
  Globe,
  Layers,
  Box,
} from "lucide-react"

const nodeTypes = {
  c4Node: C4Node,
  c4SystemFrame: C4SystemFrameNode,
}

const edgeTypes = {
  c4ElkEdge: C4ElkEdge,
}

const miniMapNodeColor = (node: Node) => {
  if (node.type === "c4SystemFrame") return "rgba(99, 102, 241, 0.18)"
  if (node.data?.status === "drift_detected" || Number(node.data?.driftCount ?? 0) > 0) {
    return DesignTokens.c4.minimapColors.drift
  }
  if (node.data?.needsReview) return DesignTokens.c4.minimapColors.review
  if (node.data?.nodeType === "database") return DesignTokens.c4.minimapColors.database
  if (node.data?.nodeType === "queue") return DesignTokens.c4.minimapColors.queue
  if (node.data?.nodeType === "system") return DesignTokens.c4.minimapColors.system
  if (node.data?.status === "in_sync") return DesignTokens.c4.minimapColors.sync
  return DesignTokens.c4.minimapColors.service
}

function isExpandedSystemNode(node: DiagramNode, allNodes: DiagramNode[]): boolean {
  return (
    node.type === "system" &&
    node.data.role === "product" &&
    node.data.expanded === true &&
    allNodes.some((n) => n.parentId === node.id)
  )
}

export function ArchitecturePage() {
  const [searchParams] = useSearchParams()
  const initialServiceId = searchParams.get("serviceId") ?? ""

  const [viewLevel, setViewLevel] = React.useState<C4ViewLevel>("container")
  const { data: diagramData, isLoading, isError, error, refetch } = useDiagram(viewLevel)

  const [searchQuery, setSearchQuery] = React.useState(initialServiceId)
  const [selectedNodeId, setSelectedNodeId] = React.useState<string | null>(null)
  const [selectedEdgeId, setSelectedEdgeId] = React.useState<string | null>(null)
  const [isSheetOpen, setIsSheetOpen] = React.useState(false)
  const [isFullscreen, setIsFullscreen] = React.useState(false)
  const [layoutResult, setLayoutResult] = React.useState<DiagramLayoutResult>({
    positions: {},
    absolutePositions: {},
    edgeRoutes: {},
  })
  const [isLayouting, setIsLayouting] = React.useState(false)

  const activeNodesData = React.useMemo<DiagramNode[]>(
    () => diagramData?.nodes ?? [],
    [diagramData]
  )
  const activeEdgesData = React.useMemo<DiagramEdge[]>(
    () => diagramData?.edges ?? [],
    [diagramData]
  )

  // Автораскладка elkjs с поддержкой parentId, габаритами лейблов и кэшем по (viewId, revision, level)
  React.useEffect(() => {
    if (!diagramData) return
    let cancelled = false

    void computeDiagramLayout(
      diagramData.viewId,
      diagramData.revision,
      diagramData.level,
      diagramData.nodes,
      diagramData.edges
    )
      .then((res) => {
        if (!cancelled) {
          setLayoutResult(res)
          setIsLayouting(false)
        }
      })
      .catch(() => {
        if (!cancelled) {
          setIsLayouting(false)
        }
      })

    return () => {
      cancelled = true
    }
  }, [diagramData])

  const openEdgeInspector = React.useCallback((edgeId: string) => {
    setSelectedNodeId(null)
    setSelectedEdgeId(edgeId)
    setIsSheetOpen(true)
  }, [])

  // Конвертация в React Flow Nodes (родительские рамки строго ДО дочерних узлов)
  const initialNodes: Node[] = React.useMemo(() => {
    const query = searchQuery.trim().toLowerCase()

    const ordered = [...activeNodesData].sort((a, b) => {
      const aHasParent = a.parentId ? 1 : 0
      const bHasParent = b.parentId ? 1 : 0
      return aHasParent - bHasParent
    })

    return ordered.map((node) => {
      const box = layoutResult.positions[node.id] || {
        x: 80,
        y: 80,
        width: LEAF_WIDTH,
        height: LEAF_HEIGHT,
      }
      const expandedFrame = isExpandedSystemNode(node, activeNodesData)

      const incomingCount = activeEdgesData.filter((e) => e.target === node.id).length
      const outgoingCount = activeEdgesData.filter((e) => e.source === node.id).length

      const isMatchingSearch =
        query !== "" &&
        (node.data.title.toLowerCase().includes(query) ||
          node.id.toLowerCase().includes(query) ||
          (node.data.technology?.toLowerCase().includes(query) ?? false) ||
          (node.data.owner?.toLowerCase().includes(query) ?? false))

      const rfNode: Node = {
        id: node.id,
        type: expandedFrame ? "c4SystemFrame" : "c4Node",
        position: { x: box.x, y: box.y },
        data: {
          ...node.data,
          entityId: node.id,
          nodeType: node.type,
          incomingCount,
          outgoingCount,
        },
        selected: node.id === selectedNodeId || isMatchingSearch,
      }

      if (expandedFrame) {
        rfNode.width = box.width
        rfNode.height = box.height
        rfNode.zIndex = 0
      } else {
        rfNode.zIndex = 10
      }

      if (node.parentId && activeNodesData.some((p) => p.id === node.parentId)) {
        rfNode.parentId = node.parentId
        rfNode.extent = "parent"
      }

      return rfNode
    })
  }, [activeNodesData, activeEdgesData, layoutResult, selectedNodeId, searchQuery])

  // Конвертация в React Flow Edges с маршрутами от ELK без пересечений
  const initialEdges: Edge[] = React.useMemo(() => {
    return activeEdgesData.map((edge) => {
      const isGhost = edge.type === "ghost" || edge.data.isGhost
      const needsReview = edge.data.needsReview
      const isSelected = edge.id === selectedEdgeId
      const isRelatedToSelectedNode =
        Boolean(selectedNodeId) && (edge.source === selectedNodeId || edge.target === selectedNodeId)

      const elkRoute = layoutResult.edgeRoutes[edge.id]

      const strokeColor = isGhost
        ? "#f43f5e"
        : isSelected || isRelatedToSelectedNode
        ? "#6366f1"
        : needsReview
        ? "#f59e0b"
        : "#52525b"

      return {
        id: edge.id,
        source: edge.source,
        target: edge.target,
        sourceHandle: "right",
        targetHandle: "left",
        type: "c4ElkEdge",
        animated: isGhost,
        data: {
          labelText: formatEdgeDisplayLabel(edge),
          isGhost,
          needsReview,
          isSelected,
          isRelatedToSelectedNode,
          elkPoints: elkRoute?.points,
          elkLabelBox: elkRoute?.labelBox,
          sourceAbsPos: elkRoute?.sourceAbsPos,
          targetAbsPos: elkRoute?.targetAbsPos,
          onLabelClick: openEdgeInspector,
        },
        style: {
          stroke: strokeColor,
          strokeWidth: isGhost || isSelected ? 2.5 : isRelatedToSelectedNode || needsReview ? 2 : 1.5,
          strokeDasharray: isGhost ? "6 4" : needsReview ? "4 3" : undefined,
        },
        markerEnd: {
          type: MarkerType.ArrowClosed,
          color: strokeColor,
          width: 14,
          height: 14,
        },
        zIndex: isGhost || isSelected ? 20 : 5,
      }
    })
  }, [activeEdgesData, layoutResult, selectedNodeId, selectedEdgeId, openEdgeInspector])

  const [nodes, setNodes, onNodesChange] = useNodesState(initialNodes)
  const [edges, setEdges, onEdgesChange] = useEdgesState(initialEdges)

  React.useEffect(() => {
    setNodes(initialNodes)
  }, [initialNodes, setNodes])

  React.useEffect(() => {
    setEdges(initialEdges)
  }, [initialEdges, setEdges])

  const handleNodeClick = (_event: React.MouseEvent, node: Node) => {
    setSelectedEdgeId(null)
    setSelectedNodeId(node.id)
    setIsSheetOpen(true)
  }

  const handleEdgeClick = (_event: React.MouseEvent, edge: Edge) => {
    openEdgeInspector(edge.id)
  }

  const handlePaneClick = () => {
    setSelectedNodeId(null)
    setSelectedEdgeId(null)
    setIsSheetOpen(false)
  }

  const selectedNodeObject = React.useMemo(
    () => activeNodesData.find((n) => n.id === selectedNodeId) || null,
    [activeNodesData, selectedNodeId]
  )

  const selectedEdgeObject = React.useMemo(
    () => activeEdgesData.find((e) => e.id === selectedEdgeId) || null,
    [activeEdgesData, selectedEdgeId]
  )

  const handleSelectLevel = (nextLevel: C4ViewLevel) => {
    if (nextLevel === viewLevel) return
    setIsLayouting(true)
    setViewLevel(nextLevel)
    setSelectedNodeId(null)
    setSelectedEdgeId(null)
    setIsSheetOpen(false)
  }

  return (
    <div
      className={`flex flex-col space-y-4 ${
        isFullscreen
          ? "fixed inset-0 z-50 bg-zinc-950 p-6 overflow-hidden"
          : "h-[calc(100vh-6rem)]"
      }`}
    >
      {/* 1. Header & C4 View Level Switcher */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 shrink-0">
        <div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="text-2xl font-bold tracking-tight text-zinc-100 flex items-center gap-2.5">
              <Network className="h-6 w-6 text-indigo-400" />
              {diagramData?.title || "Архитектурная карта"}
            </h1>
            {diagramData?.revision && (
              <span className="font-mono text-[11px] px-2 py-0.5 rounded bg-zinc-900 border border-zinc-800 text-zinc-400">
                rev: {diagramData.revision}
              </span>
            )}
          </div>
          <p className="text-sm text-zinc-400 mt-0.5">
            Интерактивная схема сервисов, зависимостей и расхождений между кодом и документацией.
          </p>
        </div>

        {/* C4 View Level Navigation Buttons */}
        <div className="inline-flex shrink-0 rounded-lg border border-zinc-800 bg-zinc-900 p-1 text-xs shadow-sm">
          <button
            type="button"
            onClick={() => handleSelectLevel("context")}
            className={`px-3 py-1.5 rounded-md font-medium transition-all flex items-center gap-1.5 whitespace-nowrap ${
              viewLevel === "context"
                ? "bg-indigo-600 text-white shadow"
                : "text-zinc-400 hover:text-zinc-200"
            }`}
          >
            <Globe className="h-3.5 w-3.5 shrink-0" />
            1. System Context
          </button>
          <button
            type="button"
            onClick={() => handleSelectLevel("container")}
            className={`px-3 py-1.5 rounded-md font-medium transition-all flex items-center gap-1.5 whitespace-nowrap ${
              viewLevel === "container"
                ? "bg-indigo-600 text-white shadow"
                : "text-zinc-400 hover:text-zinc-200"
            }`}
          >
            <Box className="h-3.5 w-3.5 shrink-0" />
            2. Containers
          </button>
          <button
            type="button"
            disabled
            title="Уровень Component появится в версии контракта v1.1"
            className="px-3 py-1.5 rounded-md font-medium flex items-center gap-1.5 whitespace-nowrap text-zinc-500 opacity-60 cursor-not-allowed"
          >
            <Layers className="h-3.5 w-3.5 shrink-0" />
            <span>3. Components</span>
            <span className="text-[9px] font-mono px-1 py-0.2 rounded bg-zinc-800 text-zinc-400">v1.1</span>
          </button>
        </div>
      </div>

      {/* 2. Toolbar & Legend */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 shrink-0">
        <div className="relative w-full sm:w-72">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-zinc-500" />
          <Input
            placeholder="Подсветить узел на карте..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-9 h-9 text-xs bg-zinc-900 border-zinc-800 text-zinc-100 placeholder:text-zinc-500 focus-visible:ring-indigo-500"
          />
        </div>

        <div className="flex items-center gap-3 flex-wrap">
          <div className="hidden lg:flex items-center gap-3.5 px-3 py-1.5 rounded-lg border border-zinc-800 bg-zinc-900/80 text-xs text-zinc-400">
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" />
              В актуале
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-4 h-0.5 border-b-2 border-dashed border-rose-500" />
              Ghost / дрейф (нет в доках)
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-amber-500" />
              Проверить (needsReview)
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-3.5 h-2.5 rounded border border-dashed border-indigo-400/70" />
              Рамка продукта
            </span>
          </div>

          <Button
            variant="outline"
            size="sm"
            onClick={() => setIsFullscreen(!isFullscreen)}
            className="h-9 px-3 text-xs border-zinc-800 bg-zinc-900 hover:bg-zinc-800 text-zinc-300"
          >
            {isFullscreen ? (
              <>
                <Minimize2 className="h-3.5 w-3.5 mr-1.5" />
                Свернуть
              </>
            ) : (
              <>
                <Maximize2 className="h-3.5 w-3.5 mr-1.5" />
                Во весь экран
              </>
            )}
          </Button>
        </div>
      </div>

      {/* 3. Main Interactive Diagram Canvas */}
      <div className="flex-1 rounded-xl border border-zinc-800 bg-zinc-950/90 overflow-hidden relative shadow-inner">
        {(isLoading || isLayouting) && <ArchitectureMapSkeleton />}

        {isError && (
          <div className="absolute inset-0 z-20 flex items-center justify-center p-6 bg-zinc-950">
            <ErrorState error={error} title="Не удалось построить архитектурный граф" onRetry={() => refetch()} />
          </div>
        )}

        {!isLoading && !isLayouting && !isError && nodes.length === 0 && (
          <div className="absolute inset-0 z-20 flex items-center justify-center p-6 bg-zinc-950">
            <EmptyState
              title="Архитектурный граф пуст"
              description="В системе еще нет зафиксированных сервисов. Граф сформируется автоматически после подключения репозиториев."
            />
          </div>
        )}

        <ReactFlow
          key={`${viewLevel}-${diagramData?.revision ?? "init"}-${Object.keys(layoutResult.positions).length}`}
          nodes={nodes}
          edges={edges}
          onNodesChange={onNodesChange}
          onEdgesChange={onEdgesChange}
          nodesConnectable={false}
          onlyRenderVisibleElements={false}
          elevateNodesOnSelect={false}
          elevateEdgesOnSelect={false}
          onNodeClick={handleNodeClick}
          onEdgeClick={handleEdgeClick}
          onPaneClick={handlePaneClick}
          nodeTypes={nodeTypes}
          edgeTypes={edgeTypes}
          fitView
          fitViewOptions={{ padding: 0.14 }}
          minZoom={0.2}
          maxZoom={2}
          proOptions={{ hideAttribution: true }}
          className="bg-zinc-950"
        >
          <Background
            variant={BackgroundVariant.Dots}
            gap={24}
            size={1.5}
            color="#27272a"
          />

          <Controls
            position="bottom-left"
            className="!bg-zinc-900 !border-zinc-800 !rounded-lg !shadow-lg [&>button]:!bg-zinc-900 [&>button]:!border-zinc-800 [&>button]:!text-zinc-300 [&>button]:!fill-zinc-300 [&>button]:hover:!bg-zinc-800"
            showInteractive={false}
          />

          <MiniMap
            position="bottom-right"
            className="!bg-zinc-900/95 !border-zinc-800 !rounded-lg shadow-lg hidden md:block"
            nodeColor={miniMapNodeColor}
            maskColor="rgba(9, 9, 11, 0.75)"
          />
        </ReactFlow>

        <div className="absolute bottom-3.5 left-1/2 -translate-x-1/2 pointer-events-none text-[11px] text-zinc-400 bg-zinc-900/95 px-3 py-1 rounded-md border border-zinc-800 shadow-lg hidden sm:block whitespace-nowrap z-10 select-none">
          Кликните по узлу или связи, чтобы открыть детали и доказательства (Evidence Review).
        </div>
      </div>

      {/* 4. Slide-out Inspector Sheet (Node & Edge) */}
      <ServiceDetailsSheet
        node={selectedNodeObject}
        edge={selectedEdgeObject}
        edges={activeEdgesData}
        allNodes={activeNodesData}
        open={isSheetOpen && Boolean(selectedNodeObject || selectedEdgeObject)}
        onSelectEdge={(edge) => {
          setSelectedNodeId(null)
          setSelectedEdgeId(edge.id)
        }}
        onClose={() => {
          setIsSheetOpen(false)
          setSelectedNodeId(null)
          setSelectedEdgeId(null)
        }}
      />
    </div>
  )
}
