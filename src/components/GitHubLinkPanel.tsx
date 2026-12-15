import {Check, Copy, ExternalLink, GitBranch, Globe, RefreshCw} from 'lucide-react';
import {useState} from 'react';
import {GitHubInspectResult, PipelineConfig} from '../types/pipeline';
import {CLOUD_TARGET_META, getGitHubDeploymentLinks} from '../utils/workflowTemplates';

interface GitHubLinkPanelProps {
  config: PipelineConfig;
  activeSha: string;
  activeRunId: number;
  inspectData: GitHubInspectResult | null;
  inspectLoading: boolean;
  inspectError: string | null;
  onRepoChange: (owner: string, repo: string) => void;
  onSyncGitHub: (ownerOverride?: string, repoOverride?: string) => void;
}

const PRESET_REPOS = [
  {owner: 'vercel', repo: 'next.js'},
  {owner: 'vitejs', repo: 'vite'},
  {owner: 'expressjs', repo: 'express'},
];

export function GitHubLinkPanel({
  config,
  activeSha,
  activeRunId,
  inspectData,
  inspectLoading,
  inspectError,
  onRepoChange,
  onSyncGitHub,
}: GitHubLinkPanelProps) {
  const [repoInput, setRepoInput] = useState(`${config.owner}/${config.repo}`);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const links = getGitHubDeploymentLinks(config, activeRunId);
  const cloudMeta = CLOUD_TARGET_META[config.cloudTarget];

  const handleCopy = async (key: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      // Fallback ignored if clipboard is restricted
    }
  };

  const handleRepoSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = repoInput
      .trim()
      .replace(/^https?:\/\/(www\.)?github\.com\//i, '')
      .replace(/\.git$/i, '')
      .replace(/^\/+|\/+$/g, '');
    const parts = cleaned.split('/');
    if (parts.length >= 2 && parts[0] && parts[1]) {
      onRepoChange(parts[0], parts[1]);
      onSyncGitHub(parts[0], parts[1]);
    }
  };

  return (
    <section
      aria-label="GitHub Deployment Link and Repository Sync"
      className="bg-white border border-slate-200 rounded-xl p-6 space-y-5"
    >
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <h2 className="font-display text-base font-semibold text-slate-900">
            GitHub Deployment Link &amp; Repository Source
          </h2>
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
            <span>{cloudMeta.label}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono">{config.branch}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">Commit {activeSha}</span>
            {inspectData && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-emerald-700 font-medium">
                  Synced with GitHub REST API
                </span>
              </>
            )}
          </div>
        </div>

        <form onSubmit={handleRepoSubmit} className="flex flex-wrap sm:flex-nowrap items-center gap-2">
          <label htmlFor="github-repo-input" className="sr-only">
            GitHub repository (owner/repo or URL)
          </label>
          <input
            id="github-repo-input"
            type="text"
            value={repoInput}
            onChange={(e) => setRepoInput(e.target.value)}
            placeholder="owner/repo or github.com/owner/repo"
            className="w-full sm:w-64 px-3 py-2 text-sm font-mono bg-slate-50 border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white"
          />
          <button
            type="submit"
            disabled={inspectLoading}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${inspectLoading ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            <span>{inspectLoading ? 'Syncing...' : 'Sync GitHub'}</span>
          </button>
        </form>
      </div>

      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
        <span>Quick presets:</span>
        {PRESET_REPOS.map((preset) => (
          <button
            key={`${preset.owner}/${preset.repo}`}
            type="button"
            onClick={() => {
              const value = `${preset.owner}/${preset.repo}`;
              setRepoInput(value);
              onRepoChange(preset.owner, preset.repo);
              onSyncGitHub(preset.owner, preset.repo);
            }}
            className="px-2.5 py-1 rounded-md bg-slate-100 hover:bg-slate-200 text-slate-700 font-mono transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
          >
            {preset.owner}/{preset.repo}
          </button>
        ))}
      </div>

      {inspectError && (
        <div className="px-4 py-3 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-800">
          {inspectError}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2 border-t border-slate-100">
        <div className="space-y-1.5 min-w-0">
          <div className="text-xs font-medium text-slate-500">
            GitHub Deployments URL
          </div>
          <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-slate-50 border border-slate-200">
            <a
              href={links.deploymentsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1.5 text-xs font-mono text-blue-700 hover:underline truncate"
            >
              <GitBranch className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span className="truncate">{links.deploymentsUrl}</span>
              <ExternalLink className="w-3 h-3 shrink-0" aria-hidden="true" />
            </a>
            <button
              type="button"
              onClick={() => handleCopy('deployments', links.deploymentsUrl)}
              aria-label="Copy GitHub Deployments URL"
              className="p-1 text-slate-500 hover:text-slate-900 rounded shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
            >
              {copiedKey === 'deployments' ? (
                <Check className="w-3.5 h-3.5 text-emerald-600" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
            </button>
          </div>
        </div>

        <div className="space-y-1.5 min-w-0">
          <div className="text-xs font-medium text-slate-500">
            GitHub Actions Workflow URL
          </div>
          <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-slate-50 border border-slate-200">
            <a
              href={links.actionsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1.5 text-xs font-mono text-blue-700 hover:underline truncate"
            >
              <span className="truncate">{links.actionsUrl}</span>
              <ExternalLink className="w-3 h-3 shrink-0" aria-hidden="true" />
            </a>
            <button
              type="button"
              onClick={() => handleCopy('actions', links.actionsUrl)}
              aria-label="Copy GitHub Actions URL"
              className="p-1 text-slate-500 hover:text-slate-900 rounded shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
            >
              {copiedKey === 'actions' ? (
                <Check className="w-3.5 h-3.5 text-emerald-600" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
            </button>
          </div>
        </div>

        <div className="space-y-1.5 min-w-0">
          <div className="text-xs font-medium text-slate-500">
            Target Cloud Endpoint
          </div>
          <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-slate-50 border border-slate-200">
            <div className="flex items-center gap-1.5 text-xs font-mono text-slate-800 truncate">
              <Globe className="w-3.5 h-3.5 text-emerald-600 shrink-0" aria-hidden="true" />
              <span className="truncate">{links.liveEndpointUrl}</span>
            </div>
            <button
              type="button"
              onClick={() => handleCopy('endpoint', links.liveEndpointUrl)}
              aria-label="Copy Cloud Endpoint URL"
              className="p-1 text-slate-500 hover:text-slate-900 rounded shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
            >
              {copiedKey === 'endpoint' ? (
                <Check className="w-3.5 h-3.5 text-emerald-600" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
            </button>
          </div>
        </div>
      </div>

      {inspectData && (
        <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-600">
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            <span className="font-semibold text-slate-900">{inspectData.fullName}</span>
            {inspectData.latestCommitMessage && (
              <>
                <span aria-hidden="true">·</span>
                <span className="truncate max-w-md">{inspectData.latestCommitMessage}</span>
              </>
            )}
          </div>
          <div className="flex items-center gap-3 font-mono tabular-nums text-slate-500 shrink-0">
            <span>{inspectData.language || 'TypeScript'}</span>
            <span aria-hidden="true">·</span>
            <span>{inspectData.recentWorkflowRuns.length} recent runs fetched</span>
          </div>
        </div>
      )}
    </section>
  );
}
