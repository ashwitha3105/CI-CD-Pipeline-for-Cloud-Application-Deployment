export type CloudTarget = 'gcp-cloud-run' | 'aws-ecs' | 'azure-aca' | 'github-pages';

export type EnvironmentName = 'production' | 'staging' | 'preview';

export type StageStatus = 'queued' | 'running' | 'success' | 'failed' | 'skipped';

export type DeploymentState = 'active' | 'in_progress' | 'queued' | 'failed' | 'inactive';

export type NavSection = 'pipeline' | 'deployments' | 'workflow' | 'environments';

export interface PipelineStage {
  id: string;
  name: string;
  jobKey: string;
  description: string;
  status: StageStatus;
  durationSec: number;
  commands: string[];
  logs: string[];
}

export interface PipelineConfig {
  id: string;
  name: string;
  owner: string;
  repo: string;
  branch: string;
  cloudTarget: CloudTarget;
  environment: EnvironmentName;
  region: string;
  serviceName: string;
  nodeVersion: string;
  port: number;
  buildCommand: string;
  testCommand: string;
  autoDeployOnPush: boolean;
  requireManualApproval: boolean;
}

export interface DeploymentRecord {
  id: string;
  runNumber: number;
  commitSha: string;
  commitMessage: string;
  author: string;
  branch: string;
  environment: EnvironmentName;
  cloudTarget: CloudTarget;
  region: string;
  state: DeploymentState;
  durationSec: number;
  createdAt: string;
  githubDeploymentUrl: string;
  githubActionsUrl: string;
  liveEndpointUrl: string;
  source: 'local' | 'github_api';
}

export interface EnvironmentTarget {
  name: EnvironmentName;
  label: string;
  branchRule: string;
  region: string;
  protectionRule: string;
  replicas: string;
  activeSha: string;
  liveUrl: string;
  githubEnvironmentUrl: string;
  lastDeployedAt: string;
  status: 'healthy' | 'deploying' | 'degraded';
  envVars: Array<{key: string; value: string; isSecret: boolean}>;
}

export interface GitHubInspectResult {
  fullName: string;
  description: string | null;
  defaultBranch: string;
  htmlUrl: string;
  deploymentsUrl: string;
  actionsUrl: string;
  stars: number;
  language: string | null;
  updatedAt: string;
  latestCommitSha: string | null;
  latestCommitMessage: string | null;
  latestCommitAuthor: string | null;
  branches: string[];
  recentDeployments: Array<{
    id: number;
    environment: string;
    sha: string;
    ref: string;
    createdAt: string;
    state: string;
    targetUrl: string | null;
    githubDeploymentUrl: string;
  }>;
  recentWorkflowRuns: Array<{
    id: number;
    name: string;
    status: string;
    conclusion: string | null;
    branch: string;
    sha: string;
    htmlUrl: string;
    createdAt: string;
    updatedAt: string;
  }>;
  source: 'github_api';
}
