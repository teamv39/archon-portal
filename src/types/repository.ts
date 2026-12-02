export type RepositoryVisibility = 'Public' | 'Private'

export type ConnectionScreenState = 'empty' | 'wizard' | 'connected' | 'access_error'

export type WizardStep = 'organization' | 'repository' | 'analysis'

export type AnalysisStageStatus = 'done' | 'running' | 'pending' | 'failed'

export interface GitHubOrganization {
  id: string
  login: string
  letter: string
  repositoriesCount: number
  hasAccess: boolean
}

export interface GitHubRepository {
  id: string
  orgId: string
  fullName: string
  visibility: RepositoryVisibility
  language: string
  hasAccess: boolean
}

export interface AnalysisStage {
  id: string
  label: string
  status: AnalysisStageStatus
  durationLabel?: string
}

export interface ConnectedRepository {
  id: string
  fullName: string
  orgLogin: string
  visibility: RepositoryVisibility
  language: string
  status: 'analyzing' | 'synced' | 'access_error'
  connectedAt: string
  progress: number
  stages: AnalysisStage[]
}

export interface AccessErrorInfo {
  title: string
  description: string
  targetName: string
  code: number
}
