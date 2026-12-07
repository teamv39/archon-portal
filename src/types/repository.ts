export type GitProvider = 'github' | 'gitlab' | 'bitbucket'

export type RepositoryVisibility = 'Public' | 'Private'

export type RepositorySyncStatus = 'idle' | 'syncing' | 'synced' | 'error'

export type ConnectionScreenState = 'empty' | 'wizard' | 'connected' | 'access_error'

export type WizardStep = 'organization' | 'repository' | 'analysis'

export type AnalysisStageStatus = 'done' | 'running' | 'pending' | 'failed'

export interface GitIntegrationStatus {
  isConnected: boolean
  account?: string | null
  provider: GitProvider
}

export interface ApiOrganization {
  id: string
  login: string
  repositoriesCount: number
  hasAccess: boolean
}

export interface GitHubOrganization extends ApiOrganization {
  letter: string
}

export interface ApiRepository {
  id: string
  name: string
  org: string
  fullName: string
  url: string
  provider: GitProvider
  defaultBranch: string
  lastAnalyzedCommit?: string
  lastAnalysisTime?: string
  serviceId?: string
  isConnected: boolean
  syncStatus: RepositorySyncStatus
  visibility: RepositoryVisibility
  language: string
  hasAccess?: boolean
}

export interface GitHubRepository {
  id: string
  orgId: string
  org: string
  name: string
  fullName: string
  url: string
  defaultBranch: string
  visibility: RepositoryVisibility
  language: string
  hasAccess: boolean
  isConnected: boolean
  syncStatus: RepositorySyncStatus
  lastAnalyzedCommit?: string
  lastAnalysisTime?: string
  serviceId?: string
}

export interface ApiAnalysisStep {
  id: string
  title: string
  status: 'completed' | 'in_progress' | 'pending'
  durationSeconds?: number
}

export interface RepositoryAnalysisResponse {
  repositoryId: string
  repositoryFullName: string
  status: 'completed' | 'in_progress'
  progressPercent: number
  steps: ApiAnalysisStep[]
}

export interface AnalysisStage {
  id: string
  label: string
  status: AnalysisStageStatus
  durationLabel?: string
}

export interface AccessErrorInfo {
  title: string
  description: string
  targetName: string
  code: number
}
