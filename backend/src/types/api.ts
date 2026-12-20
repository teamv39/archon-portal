export type DriftStatus = 'in_sync' | 'drift_detected';
export type DocStatus = 'DOCUMENTED' | 'NEEDS_UPDATE' | 'UNDOCUMENTED';
export type Severity = 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';

// Обертка для пагинации на будущее
export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}


// Сервисы, зависимости и контракты
export interface Contract {
  service: string;
  endpoint: string;
  method: string;
  protocol: string;
  description: string;
  docStatus?: DocStatus;
  architectural_constraints?: string[];
  request_body?: Record<string, unknown>;
  response_body?: Record<string, unknown>;
}

export interface OutgoingCall {
  target: string;
  protocol: string;
  contract?: string;
  topic?: string;
  is_defect_cycle?: boolean;
}

export interface Service {
  id: string;
  name: string;
  owner: string;
  stack: string;
  driftStatus: DriftStatus;
  dependenciesCount: number;
  description?: string;
  tier?: number;
  repoUrl?: string;
  docsUrl?: string;
  databases?: string[];
  brokerTopics?: string[];
  outgoingCalls?: OutgoingCall[];
  contracts?: Contract[];
  endpoints?: string[];
}


// Находки

export type FindingStatus = 'NEW' | 'CONFIRMED' | 'RISK_ACCEPTED' | 'FALSE_POSITIVE';

export interface FindingEvidence {
  docFile?: string;
  docQuote?: string;
  codeFile?: string;
  codeLines?: string;
  codeSnippet?: string;
  verdict: string;
}

export interface Finding {
  id: string;
  serviceId: string;
  title: string;
  category: string;
  severity: Severity;
  status: FindingStatus;
  createdAt: string;
  evidence: FindingEvidence;
}

// Граф C4 (Canvas Graph v1.0)

export type CanvasLevel = 'context' | 'container';
export type CanvasNodeType = 'system' | 'service' | 'database' | 'queue';
export type CanvasNodeRole = 'product' | 'container' | 'external';
export type CanvasContainerKind = 'service' | 'database' | 'cache' | 'queue' | 'storage' | 'job' | 'other';
export type CanvasExternalScope = 'internal' | 'external';
export type CanvasEdgeType = 'dependency' | 'ghost';
export type CanvasRelationshipKind = 'api_call' | 'data' | 'event' | 'sync' | 'async' | 'other';

export interface DiagramNodeData {
  title: string;
  role: CanvasNodeRole;
  kind?: CanvasContainerKind;
  scope?: CanvasExternalScope;
  expanded?: boolean;
  technology: string | null;
  description: string | null;
  owner: string | null;
  evidenceFiles: string[];
  driftCount: number;
  status: DriftStatus;
  needsReview: boolean;
  reviewReasons: string[];
  findingIds: string[];
}

export interface DiagramNode {
  id: string;
  type: CanvasNodeType;
  parentId?: string;
  data: DiagramNodeData;
}

export interface DiagramEdgeData {
  label: string;
  kinds: CanvasRelationshipKind[];
  protocol: string | null;
  isGhost: boolean;
  confidence: number | null;
  needsReview: boolean;
  reviewReasons: string[];
  evidenceFiles: string[];
  findingIds: string[];
  lifted: boolean;
  relationshipIds: string[];
}

export interface DiagramEdge {
  id: string;
  source: string;
  target: string;
  type: CanvasEdgeType;
  data: DiagramEdgeData;
}

export interface DiagramResponse {
  $schema_version: '1.0';
  viewId: string;
  level: CanvasLevel;
  title: string;
  revision: string;
  nodes: DiagramNode[];
  edges: DiagramEdge[];
}

// Структуры моковых фикстур ядра и деталей сервисов

export interface RawOutgoingCall {
  target: string
  protocol: string
  contract?: string
  topic?: string
  is_defect_cycle?: boolean
}

export interface RawContract {
  service: string
  endpoint: string
  method: string
  protocol: string
  description: string
  architectural_constraints?: string[]
}

export interface RawService {
  id: string
  name: string
  tier: number
  language: string
  framework: string
  repo_url: string
  owner_team: string
  outgoing_calls: RawOutgoingCall[]
}

export interface MockDataset {
  services: RawService[]
  contracts: Record<string, RawContract>
  validate_dependency_scenarios: Record<string, unknown>
}

export interface MockContractDetail {
  endpoint: string
  method: string
  protocol: string
  description: string
  docStatus: DocStatus
}

export interface MockServiceDetails {
  descriptions: Record<string, string>
  databases: Record<string, string[]>
  brokerTopics: Record<string, string[]>
  additionalContracts: Record<string, MockContractDetail[]>
}

export type GitProvider = 'github' | 'gitlab' | 'bitbucket'
export type RepositorySyncStatus = 'idle' | 'syncing' | 'synced' | 'error'
export interface Repository {
  id: string
  name: string                 // 'order-service'
  org: string                  // 'teamv39'
  fullName: string             // 'teamv39/order-service'
  url: string                  // 'https://github.com/teamv39/order-service'
  provider: GitProvider        // 'github'
  defaultBranch: string        // 'main'
  
  lastAnalyzedCommit?: string  // '7a5c851234abcd...' хеш коммита
  lastAnalysisTime?: string    // '2026-11-28T19:30:00Z'
  serviceId?: string           // к какому сервису привязан (из связи CONTAINS)
  
  isConnected: boolean         // подключен ли репозиторий в Archon
  syncStatus: RepositorySyncStatus // статус фонового анализа

  visibility: 'Public' | 'Private'
  language: string
  hasAccess?: boolean
}