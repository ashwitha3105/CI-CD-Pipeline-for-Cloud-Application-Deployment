import {
  AlertCircle,
  CheckCircle2,
  Clock,
  ExternalLink,
  RotateCcw,
  Search,
} from 'lucide-react';
import {useMemo, useState} from 'react';
import {DeploymentRecord, DeploymentState, EnvironmentName} from '../types/pipeline';
import {CLOUD_TARGET_META} from '../utils/workflowTemplates';

interface DeploymentsTableProps {
  deployments: DeploymentRecord[];
  onRollback: (deployment: DeploymentRecord) => void;
  onTriggerRun: () => void;
}

function getStateDisplay(state: DeploymentState) {
  switch (state) {
    case 'active':
      return {label: 'Active', color: 'text-emerald-700', Icon: CheckCircle2};
    case 'in_progress':
    case 'queued':
      return {label: 'In Progress', color: 'text-amber-700', Icon: Clock};
    case 'failed':
      return {label: 'Failed', color: 'text-red-700', Icon: AlertCircle};
    case 'inactive':
    default:
      return {label: 'Superseded', color: 'text-slate-500', Icon: Clock};
  }
}

export function DeploymentsTable({
  deployments,
  onRollback,
  onTriggerRun,
}: DeploymentsTableProps) {
  const [envFilter, setEnvFilter] = useState<'all' | EnvironmentName>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const filtered = useMemo(() => {
    return deployments.filter((item) => {
      const matchesEnv = envFilter === 'all' || item.environment === envFilter;
      const q = searchQuery.trim().toLowerCase();
      const matchesSearch =
        q === '' ||
        item.commitSha.toLowerCase().includes(q) ||
        item.commitMessage.toLowerCase().includes(q) ||
        item.branch.toLowerCase().includes(q) ||
        item.author.toLowerCase().includes(q);
      return matchesEnv && matchesSearch;
    });
  }, [deployments, envFilter, searchQuery]);

  const activeCount = deployments.filter((d) => d.state === 'active').length;
  const failedCount = deployments.filter((d) => d.state === 'failed').length;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-1">
          <div className="text-xs font-medium text-slate-500">Total Deployments</div>
          <div className="font-mono text-2xl font-semibold text-slate-900 tabular-nums">
            {deployments.length}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-1">
          <div className="text-xs font-medium text-slate-500">Active Environments</div>
          <div className="font-mono text-2xl font-semibold text-emerald-700 tabular-nums">
            {activeCount}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-1">
          <div className="text-xs font-medium text-slate-500">Blocked / Failed Runs</div>
          <div className="font-mono text-2xl font-semibold text-slate-900 tabular-nums">
            {failedCount}
          </div>
        </div>
      </div>

      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="p-5 border-b border-slate-200 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start">
            {(['all', 'production', 'staging', 'preview'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setEnvFilter(tab)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 capitalize focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                  envFilter === tab
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab === 'all' ? 'All Environments' : tab}
              </button>
            ))}
          </div>

          <div className="relative w-full md:w-72">
            <Search
              className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter by SHA, branch, or author..."
              aria-label="Filter deployments"
              className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white"
            />
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="p-12 text-center space-y-3">
            <p className="text-sm font-medium text-slate-900">
              No deployments match your current filter.
            </p>
            <p className="text-xs text-slate-500">
              Clear your search filter or trigger a new pipeline run to publish a GitHub deployment link.
            </p>
            <button
              type="button"
              onClick={onTriggerRun}
              className="inline-flex items-center px-4 py-2 rounded-lg bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 transition-colors"
            >
              Run Pipeline
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                  <th className="py-3 px-4 whitespace-nowrap">Run &amp; Commit</th>
                  <th className="py-3 px-4 whitespace-nowrap">Environment</th>
                  <th className="py-3 px-4 whitespace-nowrap">Status</th>
                  <th className="py-3 px-4 whitespace-nowrap">GitHub Deployment Link</th>
                  <th className="py-3 px-4 whitespace-nowrap text-right">Duration</th>
                  <th className="py-3 px-4 whitespace-nowrap text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {filtered.map((dep) => {
                  const statusInfo = getStateDisplay(dep.state);
                  const StatusIcon = statusInfo.Icon;
                  const cloudLabel = CLOUD_TARGET_META[dep.cloudTarget].shortLabel;

                  return (
                    <tr
                      key={dep.id}
                      className="hover:bg-slate-50/80 transition-colors"
                    >
                      <td className="py-3 px-4 min-w-[260px]">
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-semibold text-slate-900 tabular-nums">
                            #{dep.runNumber}
                          </span>
                          <span className="font-mono text-slate-600">
                            {dep.commitSha}
                          </span>
                          <span className="text-slate-300" aria-hidden="true">
                            ·
                          </span>
                          <span className="font-mono text-slate-500">
                            {dep.branch}
                          </span>
                        </div>
                        <div className="text-slate-600 truncate max-w-sm mt-0.5">
                          {dep.commitMessage}
                        </div>
                      </td>

                      <td className="py-3 px-4 whitespace-nowrap">
                        <div className="font-medium text-slate-900 capitalize">
                          {dep.environment}
                        </div>
                        <div className="text-slate-500">
                          {cloudLabel} · <span className="font-mono">{dep.region}</span>
                        </div>
                      </td>

                      <td className="py-3 px-4 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1.5 font-medium ${statusInfo.color}`}
                        >
                          <StatusIcon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          <span>{statusInfo.label}</span>
                        </span>
                      </td>

                      <td className="py-3 px-4 whitespace-nowrap">
                        <div className="flex flex-col gap-0.5">
                          <a
                            href={dep.githubDeploymentUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 font-mono text-blue-700 hover:underline"
                          >
                            <span>GitHub Deployments</span>
                            <ExternalLink className="w-3 h-3 shrink-0" aria-hidden="true" />
                          </a>
                          <span className="font-mono text-slate-500 truncate max-w-[220px]">
                            {dep.liveEndpointUrl}
                          </span>
                        </div>
                      </td>

                      <td className="py-3 px-4 whitespace-nowrap text-right font-mono tabular-nums text-slate-700">
                        {dep.durationSec}s
                      </td>

                      <td className="py-3 px-4 whitespace-nowrap text-right">
                        {dep.state === 'inactive' ? (
                          <button
                            type="button"
                            onClick={() => onRollback(dep)}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-100 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                          >
                            <RotateCcw className="w-3 h-3" aria-hidden="true" />
                            <span>Rollback</span>
                          </button>
                        ) : (
                          <a
                            href={dep.githubActionsUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-100 transition-colors"
                          >
                            <span>Actions</span>
                            <ExternalLink className="w-3 h-3" aria-hidden="true" />
                          </a>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
