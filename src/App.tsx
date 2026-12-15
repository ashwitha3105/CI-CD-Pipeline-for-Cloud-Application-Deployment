import {useCallback, useEffect, useRef, useState} from 'react';
import {DeploymentsTable} from './components/DeploymentsTable';
import {EnvironmentsView} from './components/EnvironmentsView';
import {GitHubLinkPanel} from './components/GitHubLinkPanel';
import {LogViewer} from './components/LogViewer';
import {PipelineDag} from './components/PipelineDag';
import {PipelineSettingsBar} from './components/PipelineSettingsBar';
import {Sidebar} from './components/Sidebar';
import {TopBar} from './components/TopBar';
import {WorkflowGenerator} from './components/WorkflowGenerator';
import {
  createPipelineStages,
  DEFAULT_PIPELINE_CONFIG,
  INITIAL_DEPLOYMENTS,
  INITIAL_ENVIRONMENTS,
} from './data/initialPipelines';
import {
  DeploymentRecord,
  EnvironmentName,
  EnvironmentTarget,
  GitHubInspectResult,
  NavSection,
  PipelineConfig,
  PipelineStage,
} from './types/pipeline';
import {CLOUD_TARGET_META, getGitHubDeploymentLinks} from './utils/workflowTemplates';

const STORAGE_KEYS = {
  config: 'cloudrail_v1_config',
  deployments: 'cloudrail_v1_deployments',
  environments: 'cloudrail_v1_environments',
};

function readStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) {
      return fallback;
    }
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function generateShortSha(): string {
  const chars = '0123456789abcdef';
  let result = '';
  for (let i = 0; i < 7; i += 1) {
    result += chars[Math.floor(Math.random() * chars.length)];
  }
  return result;
}

export default function App() {
  const [activeSection, setActiveSection] = useState<NavSection>('pipeline');
  const [config, setConfig] = useState<PipelineConfig>(() =>
    readStorage(STORAGE_KEYS.config, DEFAULT_PIPELINE_CONFIG),
  );
  const [deployments, setDeployments] = useState<DeploymentRecord[]>(() =>
    readStorage(STORAGE_KEYS.deployments, INITIAL_DEPLOYMENTS),
  );
  const [environments, setEnvironments] = useState<EnvironmentTarget[]>(() =>
    readStorage(STORAGE_KEYS.environments, INITIAL_ENVIRONMENTS),
  );

  const [activeSha, setActiveSha] = useState<string>('a8f42c1');
  const [activeRunId, setActiveRunId] = useState<number>(1042891402);
  const [stages, setStages] = useState<PipelineStage[]>(() =>
    createPipelineStages(
      readStorage(STORAGE_KEYS.config, DEFAULT_PIPELINE_CONFIG),
      'a8f42c1',
    ),
  );
  const [selectedStageId, setSelectedStageId] = useState<string>('cloud-deploy');
  const [isRunning, setIsRunning] = useState<boolean>(false);
  const [simulateFailure, setSimulateFailure] = useState<boolean>(false);
  const [copiedHeaderLink, setCopiedHeaderLink] = useState<boolean>(false);

  const [inspectData, setInspectData] = useState<GitHubInspectResult | null>(null);
  const [inspectLoading, setInspectLoading] = useState<boolean>(false);
  const [inspectError, setInspectError] = useState<string | null>(null);

  const runTimersRef = useRef<number[]>([]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.config, JSON.stringify(config));
    } catch {
      // Ignore storage quota errors
    }
  }, [config]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.deployments, JSON.stringify(deployments));
    } catch {
      // Ignore storage quota errors
    }
  }, [deployments]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.environments, JSON.stringify(environments));
    } catch {
      // Ignore storage quota errors
    }
  }, [environments]);

  const clearRunTimers = useCallback(() => {
    runTimersRef.current.forEach((timerId) => window.clearTimeout(timerId));
    runTimersRef.current = [];
  }, []);

  useEffect(() => {
    return () => clearRunTimers();
  }, [clearRunTimers]);

  const handleUpdateConfig = useCallback(
    (patch: Partial<PipelineConfig>) => {
      setConfig((prev) => {
        const next = {...prev, ...patch};
        if (!isRunning) {
          setStages(createPipelineStages(next, activeSha));
        }
        return next;
      });
    },
    [activeSha, isRunning],
  );

  const handleRepoChange = useCallback(
    (owner: string, repo: string) => {
      handleUpdateConfig({owner, repo});
    },
    [handleUpdateConfig],
  );

  const handleSyncGitHub = useCallback(
    async (ownerOverride?: string, repoOverride?: string) => {
      const targetOwner = (ownerOverride ?? config.owner).trim();
      const targetRepo = (repoOverride ?? config.repo).trim();
      if (!targetOwner || !targetRepo) {
        return;
      }

      setInspectLoading(true);
      setInspectError(null);

      try {
        const response = await fetch(
          `/api/github/inspect?owner=${encodeURIComponent(targetOwner)}&repo=${encodeURIComponent(targetRepo)}`,
        );
        const payload = (await response.json()) as GitHubInspectResult & {
          error?: string;
        };

        if (!response.ok) {
          setInspectData(null);
          setInspectError(
            payload.error ||
              `Could not fetch metadata for ${targetOwner}/${targetRepo}. Local pipeline generation and deployment links remain available.`,
          );
          return;
        }

        setInspectData(payload);
        const syncedSha = payload.latestCommitSha || activeSha;
        const syncedBranch = payload.defaultBranch || config.branch;
        setActiveSha(syncedSha);
        if (payload.recentWorkflowRuns[0]?.id) {
          setActiveRunId(payload.recentWorkflowRuns[0].id);
        }

        setConfig((prev) => {
          const next = {
            ...prev,
            owner: targetOwner,
            repo: targetRepo,
            branch: syncedBranch,
          };
          setStages(createPipelineStages(next, syncedSha));
          return next;
        });

        if (payload.recentDeployments.length > 0) {
          const mapped: DeploymentRecord[] = payload.recentDeployments.map((dep, idx) => ({
            id: `gh-${dep.id}`,
            runNumber: 200 - idx,
            commitSha: dep.sha,
            commitMessage:
              idx === 0 && payload.latestCommitMessage
                ? payload.latestCommitMessage
                : `GitHub deployment to ${dep.environment}`,
            author: payload.latestCommitAuthor || targetOwner,
            branch: dep.ref,
            environment:
              dep.environment === 'staging' || dep.environment === 'preview'
                ? dep.environment
                : 'production',
            cloudTarget: config.cloudTarget,
            region: config.region,
            state:
              dep.state === 'success' || dep.state === 'active'
                ? 'active'
                : dep.state === 'failure' || dep.state === 'error'
                  ? 'failed'
                  : 'inactive',
            durationSec: 94 + idx * 7,
            createdAt: dep.createdAt,
            githubDeploymentUrl: dep.githubDeploymentUrl,
            githubActionsUrl: payload.actionsUrl,
            liveEndpointUrl:
              dep.targetUrl || CLOUD_TARGET_META[config.cloudTarget].endpointExample(config),
            source: 'github_api',
          }));
          setDeployments((prev) => {
            const localOnly = prev.filter((item) => item.source === 'local').slice(0, 6);
            return [...mapped, ...localOnly];
          });
        }
      } catch {
        setInspectError(
          'Network error reaching GitHub API proxy. Local workflow generation and pipeline simulation remain active.',
        );
      } finally {
        setInspectLoading(false);
      }
    },
    [activeSha, config],
  );

  const handleCopyGitHubLink = useCallback(async () => {
    const links = getGitHubDeploymentLinks(config, activeRunId);
    try {
      await navigator.clipboard.writeText(links.deploymentsUrl);
      setCopiedHeaderLink(true);
      window.setTimeout(() => setCopiedHeaderLink(false), 1800);
    } catch {
      // Clipboard fallback ignored
    }
  }, [activeRunId, config]);

  const handleStopRun = useCallback(() => {
    clearRunTimers();
    setIsRunning(false);
    setStages((prev) =>
      prev.map((stage) =>
        stage.status === 'running' || stage.status === 'queued'
          ? {
              ...stage,
              status: 'skipped',
              logs: [...stage.logs, 'Execution cancelled by operator.'],
            }
          : stage,
      ),
    );
  }, [clearRunTimers]);

  const handleTriggerRun = useCallback(() => {
    clearRunTimers();
    setActiveSection('pipeline');
    const nextSha = generateShortSha();
    const nextRunId = Math.floor(1042892000 + Math.random() * 90000);
    setActiveSha(nextSha);
    setActiveRunId(nextRunId);
    setIsRunning(true);

    const templateStages = createPipelineStages(config, nextSha);
    const queuedStages: PipelineStage[] = templateStages.map((stage) => ({
      ...stage,
      status: 'queued',
      durationSec: 0,
      logs: [],
    }));
    setStages(queuedStages);
    setSelectedStageId(queuedStages[0].id);

    const stepDelayMs = 650;
    const failAtIndex = simulateFailure ? 2 : -1;

    templateStages.forEach((finalStage, index) => {
      if (failAtIndex !== -1 && index > failAtIndex) {
        return;
      }

      const startTimer = window.setTimeout(() => {
        setSelectedStageId(finalStage.id);
        setStages((prev) =>
          prev.map((s, idx) =>
            idx === index
              ? {
                  ...s,
                  status: 'running',
                  logs: [`Dispatching job ${finalStage.jobKey} on ubuntu-latest...`],
                }
              : s,
          ),
        );
      }, index * stepDelayMs);
      runTimersRef.current.push(startTimer);

      const finishTimer = window.setTimeout(() => {
        const isFailingStep = failAtIndex === index;

        setStages((prev) =>
          prev.map((s, idx) => {
            if (idx === index) {
              return {
                ...s,
                status: isFailingStep ? 'failed' : 'success',
                durationSec: finalStage.durationSec,
                logs: isFailingStep
                  ? [
                      `Running ${config.testCommand}`,
                      `FAIL src/routes/health.test.ts`,
                      `Error: Expected HTTP 200 on /api/health, received 503`,
                      `Pipeline halted before container push. GitHub deployment status marked as failure.`,
                    ]
                  : finalStage.logs,
              };
            }
            if (isFailingStep && idx > index) {
              return {
                ...s,
                status: 'skipped',
                durationSec: 0,
                logs: ['Skipped due to upstream test failure gate.'],
              };
            }
            return s;
          }),
        );

        if (isFailingStep || index === templateStages.length - 1) {
          setIsRunning(false);
          const links = getGitHubDeploymentLinks(config, nextRunId);
          const runNumber =
            deployments.reduce((max, item) => Math.max(max, item.runNumber), 140) + 1;
          const totalDuration = isFailingStep
            ? templateStages
                .slice(0, index + 1)
                .reduce((sum, s) => sum + s.durationSec, 0)
            : templateStages.reduce((sum, s) => sum + s.durationSec, 0);

          const newRecord: DeploymentRecord = {
            id: `dep-${Date.now()}`,
            runNumber,
            commitSha: nextSha,
            commitMessage: isFailingStep
              ? `ci(${config.environment}): blocked by automated test failure`
              : `deploy(${config.environment}): rollout ${config.serviceName} to ${config.region}`,
            author: config.owner,
            branch: config.branch,
            environment: config.environment,
            cloudTarget: config.cloudTarget,
            region: config.region,
            state: isFailingStep ? 'failed' : 'active',
            durationSec: totalDuration,
            createdAt: new Date().toISOString(),
            githubDeploymentUrl: links.deploymentsUrl,
            githubActionsUrl: links.runUrl,
            liveEndpointUrl: links.liveEndpointUrl,
            source: 'local',
          };

          setDeployments((prev) => {
            const updatedPrev = isFailingStep
              ? prev
              : prev.map((item) =>
                  item.environment === config.environment && item.state === 'active'
                    ? {...item, state: 'inactive' as const}
                    : item,
                );
            return [newRecord, ...updatedPrev];
          });

          if (!isFailingStep) {
            setEnvironments((prev) =>
              prev.map((env) =>
                env.name === config.environment
                  ? {
                      ...env,
                      activeSha: nextSha,
                      region: config.region,
                      liveUrl: links.liveEndpointUrl,
                      githubEnvironmentUrl: links.environmentDeploymentsUrl,
                      lastDeployedAt: new Date().toISOString(),
                      status: 'healthy',
                    }
                  : env,
              ),
            );
          }
        }
      }, index * stepDelayMs + 500);
      runTimersRef.current.push(finishTimer);
    });
  }, [clearRunTimers, config, deployments, simulateFailure]);

  const handleRollback = useCallback(
    (target: DeploymentRecord) => {
      const links = getGitHubDeploymentLinks(config, activeRunId + 1);
      const nextRunNumber =
        deployments.reduce((max, item) => Math.max(max, item.runNumber), 140) + 1;

      const rollbackRecord: DeploymentRecord = {
        ...target,
        id: `dep-rb-${Date.now()}`,
        runNumber: nextRunNumber,
        commitMessage: `rollback(${target.environment}): restore ${target.commitSha}`,
        state: 'active',
        durationSec: 28,
        createdAt: new Date().toISOString(),
        githubDeploymentUrl: links.deploymentsUrl,
        githubActionsUrl: links.actionsUrl,
        source: 'local',
      };

      setDeployments((prev) => [
        rollbackRecord,
        ...prev.map((item) =>
          item.environment === target.environment && item.state === 'active'
            ? {...item, state: 'inactive' as const}
            : item,
        ),
      ]);
      setActiveSha(target.commitSha);
      setEnvironments((prev) =>
        prev.map((env) =>
          env.name === target.environment
            ? {
                ...env,
                activeSha: target.commitSha,
                lastDeployedAt: new Date().toISOString(),
                status: 'healthy',
              }
            : env,
        ),
      );
    },
    [activeRunId, config, deployments],
  );

  const handleAddEnvVar = useCallback(
    (envName: EnvironmentName, key: string, value: string, isSecret: boolean) => {
      setEnvironments((prev) =>
        prev.map((env) => {
          if (env.name !== envName) {
            return env;
          }
          const filtered = env.envVars.filter((item) => item.key !== key);
          return {
            ...env,
            envVars: [...filtered, {key, value, isSecret}],
          };
        }),
      );
    },
    [],
  );

  const handleResetDefaults = useCallback(() => {
    clearRunTimers();
    setIsRunning(false);
    setConfig(DEFAULT_PIPELINE_CONFIG);
    setDeployments(INITIAL_DEPLOYMENTS);
    setEnvironments(INITIAL_ENVIRONMENTS);
    setActiveSha('a8f42c1');
    setStages(createPipelineStages(DEFAULT_PIPELINE_CONFIG, 'a8f42c1'));
    setInspectData(null);
    setInspectError(null);
    try {
      localStorage.removeItem(STORAGE_KEYS.config);
      localStorage.removeItem(STORAGE_KEYS.deployments);
      localStorage.removeItem(STORAGE_KEYS.environments);
    } catch {
      // Ignore storage errors
    }
  }, [clearRunTimers]);

  const selectedStage =
    stages.find((s) => s.id === selectedStageId) || stages[0];

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col lg:flex-row">
      <Sidebar
        activeSection={activeSection}
        onSelectSection={setActiveSection}
        config={config}
        deploymentsCount={deployments.length}
        onResetDefaults={handleResetDefaults}
      />

      <div className="flex-1 min-w-0 flex flex-col">
        <TopBar
          activeSection={activeSection}
          config={config}
          isRunning={isRunning}
          copiedHeaderLink={copiedHeaderLink}
          onCopyGitHubLink={handleCopyGitHubLink}
          onTriggerRun={handleTriggerRun}
          onStopRun={handleStopRun}
        />

        <main className="flex-1 p-6 lg:p-8 max-w-[1440px] w-full mx-auto space-y-6">
          <GitHubLinkPanel
            config={config}
            activeSha={activeSha}
            activeRunId={activeRunId}
            inspectData={inspectData}
            inspectLoading={inspectLoading}
            inspectError={inspectError}
            onRepoChange={handleRepoChange}
            onSyncGitHub={handleSyncGitHub}
          />

          {activeSection === 'pipeline' && (
            <div className="space-y-6">
              <PipelineSettingsBar
                config={config}
                simulateFailure={simulateFailure}
                onUpdateConfig={handleUpdateConfig}
                onToggleSimulateFailure={() => setSimulateFailure((prev) => !prev)}
              />
              <PipelineDag
                stages={stages}
                selectedStageId={selectedStageId}
                onSelectStage={setSelectedStageId}
              />
              <LogViewer stage={selectedStage} />
            </div>
          )}

          {activeSection === 'deployments' && (
            <DeploymentsTable
              deployments={deployments}
              onRollback={handleRollback}
              onTriggerRun={handleTriggerRun}
            />
          )}

          {activeSection === 'workflow' && (
            <WorkflowGenerator
              config={config}
              onUpdateConfig={handleUpdateConfig}
            />
          )}

          {activeSection === 'environments' && (
            <EnvironmentsView
              config={config}
              environments={environments}
              onAddEnvVar={handleAddEnvVar}
            />
          )}
        </main>
      </div>
    </div>
  );
}
