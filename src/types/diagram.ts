export type C4ViewLevel = 'context' | 'container'

export type DiagramNodeType = 'system' | 'service' | 'database' | 'queue'
export type DiagramNodeRole = 'product' | 'container' | 'external'
export type DiagramContainerKind = 'service' | 'database' | 'cache' | 'queue' | 'storage' | 'job' | 'other'
export type DiagramExternalScope = 'internal' | 'external'

export type DriftStatus = 'in_sync' | 'drift_detected'

export interface DiagramNodeData {
  title: string
  role: DiagramNodeRole
  kind?: DiagramContainerKind
  scope?: DiagramExternalScope
  expanded?: boolean
  technology: string | null
  description: string | null
  owner: string | null
  evidenceFiles: string[]
  driftCount: number
  status: DriftStatus
  needsReview: boolean
  reviewReasons: string[]
  findingIds: string[]
}

export interface DiagramNode {
  id: string
  type: DiagramNodeType
  parentId?: string
  data: DiagramNodeData
}

export type DiagramEdgeType = 'dependency' | 'ghost'
export type DiagramRelationshipKind = 'api_call' | 'data' | 'event' | 'sync' | 'async' | 'other'

export interface DiagramEdgeData {
  label: string
  kinds: DiagramRelationshipKind[]
  protocol: string | null
  isGhost: boolean
  confidence: number | null
  needsReview: boolean
  reviewReasons: string[]
  evidenceFiles: string[]
  findingIds: string[]
  lifted: boolean
  relationshipIds: string[]
}

export interface DiagramEdge {
  id: string
  source: string
  target: string
  type: DiagramEdgeType
  data: DiagramEdgeData
}

export interface DiagramResponse {
  $schema_version: '1.0'
  viewId: string
  level: C4ViewLevel
  title: string
  revision: string
  nodes: DiagramNode[]
  edges: DiagramEdge[]
}
